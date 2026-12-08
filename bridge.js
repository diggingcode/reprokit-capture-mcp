import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';

const HOST = '127.0.0.1';
const PORT = 38471;
const EXTENSION_ORIGIN = /^chrome-extension:\/\/([a-p]{32})$/;
const REQUEST_TIMEOUT_MS = 120000;

function configuredExtensionIds(value = process.env.REPROKIT_EXTENSION_ID) {
    if (!value) return undefined;
    const ids = value.split(',').map(id => id.trim()).filter(Boolean);
    if (!ids.length || ids.some(id => !/^[a-p]{32}$/.test(id))) {
        throw new Error('REPROKIT_EXTENSION_ID must contain one or more comma-separated Chrome extension IDs.');
    }
    return new Set(ids);
}

function secretsMatch(actual, expected) {
    if (typeof actual !== 'string') return false;
    const actualBytes = Buffer.from(actual);
    const expectedBytes = Buffer.from(expected);
    return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export class ExtensionBridge {
    #httpServer;
    #webSocketServer;
    #extension;
    #extensionId;
    #allowedExtensionIds;
    #bridgeToken;
    #pending = new Map();
    #nextId = 0;

    constructor({ allowedExtensionIds = configuredExtensionIds(), bridgeToken = process.env.REPROKIT_BRIDGE_TOKEN } = {}) {
        const ids = allowedExtensionIds ? [...allowedExtensionIds] : undefined;
        if (ids?.some(id => typeof id !== 'string' || !/^[a-p]{32}$/.test(id))) {
            throw new Error('Every allowed extension ID must be a valid 32-character Chrome extension ID.');
        }
        if (bridgeToken && (typeof bridgeToken !== 'string' || Buffer.byteLength(bridgeToken) < 32)) {
            throw new Error('REPROKIT_BRIDGE_TOKEN must contain at least 32 bytes.');
        }
        this.#allowedExtensionIds = ids ? new Set(ids) : undefined;
        this.#bridgeToken = bridgeToken || undefined;
    }

    async start() {
        this.#httpServer = createServer((_request, response) => {
            response.writeHead(404, { 'Content-Type': 'text/plain' });
            response.end('Not found');
        });
        this.#httpServer.maxConnections = 16;
        this.#webSocketServer = new WebSocketServer({
            noServer: true,
            maxPayload: 20 * 1024 * 1024,
            perMessageDeflate: false,
        });

        this.#httpServer.on('upgrade', (request, socket, head) => {
            const originMatch = EXTENSION_ORIGIN.exec(request.headers.origin || '');
            const extensionId = originMatch?.[1];
            if (request.url !== '/extension'
                || request.headers.host !== `${HOST}:${PORT}`
                || !extensionId
                || (this.#allowedExtensionIds && !this.#allowedExtensionIds.has(extensionId))
                || (this.#extensionId && this.#extensionId !== extensionId)) {
                socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
                socket.destroy();
                return;
            }
            this.#webSocketServer.handleUpgrade(request, socket, head, webSocket => {
                this.#webSocketServer.emit('connection', webSocket, request);
            });
        });
        this.#webSocketServer.on('connection', (webSocket, request) => {
            this.#acceptExtension(webSocket, request.headers.origin);
        });

        await new Promise((resolve, reject) => {
            this.#httpServer.once('error', reject);
            this.#httpServer.listen(PORT, HOST, () => {
                this.#httpServer.removeListener('error', reject);
                resolve();
            });
        });
    }

    async close() {
        this.#rejectPending(new Error('The ReproKit extension bridge is shutting down.'));
        this.#extension?.close();
        if (this.#webSocketServer) {
            await new Promise(resolve => this.#webSocketServer.close(() => resolve()));
        }
        if (this.#httpServer) {
            await new Promise(resolve => this.#httpServer.close(() => resolve()));
        }
    }

    request(method, params = {}) {
        if (this.#extension?.readyState !== WebSocket.OPEN) {
            throw new Error('ReproKit is not connected. Start this MCP server, then click the ReproKit toolbar icon on the tab to capture.');
        }

        const id = String(++this.#nextId);
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.#pending.delete(id);
                reject(new Error('The ReproKit extension did not respond within two minutes.'));
            }, REQUEST_TIMEOUT_MS);
            this.#pending.set(id, { resolve, reject, timer });
            this.#extension.send(JSON.stringify({ type: 'request', id, method, params }), error => {
                if (!error) return;
                clearTimeout(timer);
                this.#pending.delete(id);
                reject(error);
            });
        });
    }

    #acceptExtension(webSocket, origin) {
        let authenticated = false;
        const handshakeTimer = setTimeout(() => {
            if (!authenticated) webSocket.close(1008, 'Extension handshake timed out');
        }, 5000);
        webSocket.on('message', data => this.#receive(webSocket, origin, data, () => {
            authenticated = true;
            clearTimeout(handshakeTimer);
        }));
        webSocket.on('close', () => {
            clearTimeout(handshakeTimer);
            if (this.#extension !== webSocket) return;
            this.#extension = undefined;
            this.#rejectPending(new Error('The ReproKit extension disconnected.'));
        });
        webSocket.on('error', error => {
            process.stderr.write(`ReproKit extension bridge error: ${error.message}\n`);
        });
    }

    #receive(webSocket, origin, data, markAuthenticated) {
        let message;
        try {
            message = JSON.parse(data.toString());
        } catch {
            webSocket.close(1007, 'Invalid JSON');
            return;
        }

        if (message?.type === 'hello' && message.protocol === 1) {
            const extensionId = origin.slice('chrome-extension://'.length);
            if (message.extensionId !== extensionId) {
                webSocket.close(1008, 'Extension identity mismatch');
                return;
            }
            if (this.#bridgeToken && !secretsMatch(message.token, this.#bridgeToken)) {
                webSocket.close(1008, 'Extension authentication failed');
                return;
            }
            if (this.#extensionId && this.#extensionId !== extensionId) {
                webSocket.close(1008, 'A different extension identity is already pinned');
                return;
            }
            if (this.#extension && this.#extension !== webSocket
                && this.#extension.readyState === WebSocket.OPEN) {
                webSocket.close(1013, 'Another extension connection is active');
                return;
            }
            markAuthenticated();
            this.#extensionId = extensionId;
            this.#extension = webSocket;
            webSocket.send(JSON.stringify({ type: 'hello', protocol: 1 }));
            return;
        }
        if (this.#extension !== webSocket) return;
        if (message?.type === 'ping') {
            webSocket.send(JSON.stringify({ type: 'pong' }));
            return;
        }
        if (message?.type !== 'response' || typeof message.id !== 'string') return;

        const pending = this.#pending.get(message.id);
        if (!pending) return;
        clearTimeout(pending.timer);
        this.#pending.delete(message.id);
        if (message.ok === true) pending.resolve(message.result);
        else pending.reject(new Error(String(message.error || 'The ReproKit extension request failed.')));
    }

    #rejectPending(error) {
        for (const [id, pending] of this.#pending) {
            clearTimeout(pending.timer);
            pending.reject(error);
            this.#pending.delete(id);
        }
    }
}
