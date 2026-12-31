import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import { ExtensionBridge } from './bridge.js';

const bridgeUrl = 'ws://127.0.0.1:38471/extension';

test('bridge accepts extension origins and routes requests', async t => {
    const bridge = new ExtensionBridge();
    await bridge.start();
    t.after(() => bridge.close());

    await assert.rejects(connectWebSocket('https://example.com'), /403/);

    const extension = new WebSocket(bridgeUrl, {
        origin: `chrome-extension://${'a'.repeat(32)}`,
    });
    extension.on('message', data => {
        const message = JSON.parse(data.toString());
        if (message.type === 'request') {
            extension.send(JSON.stringify({
                type: 'response',
                id: message.id,
                ok: true,
                result: { sessions: [] },
            }));
        }
    });
    extension.once('open', () => extension.send(JSON.stringify({
        type: 'hello',
        protocol: 1,
        extensionId: 'a'.repeat(32),
    })));
    await waitForMessage(extension, message => message.type === 'hello');

    assert.deepEqual(await bridge.request('list_sessions'), { sessions: [] });
    extension.close();
});

test('bridge pins the first extension identity and rejects takeover attempts', async t => {
    const bridge = new ExtensionBridge();
    await bridge.start();
    t.after(() => bridge.close());

    const extension = await connectExtension('c'.repeat(32));
    t.after(() => extension.close());

    await assert.rejects(connectWebSocket(`chrome-extension://${'d'.repeat(32)}`), /403/);

    const duplicate = new WebSocket(bridgeUrl, {
        origin: `chrome-extension://${'c'.repeat(32)}`,
    });
    duplicate.once('open', () => duplicate.send(JSON.stringify({
        type: 'hello',
        protocol: 1,
        extensionId: 'c'.repeat(32),
    })));
    const [code] = await waitForClose(duplicate);
    assert.equal(code, 1013);
    assert.equal(extension.readyState, WebSocket.OPEN);
});

test('bridge supports an extension allowlist and shared token', async t => {
    const extensionId = 'e'.repeat(32);
    const bridge = new ExtensionBridge({
        allowedExtensionIds: [extensionId],
        bridgeToken: 'test-token-with-at-least-32-bytes',
    });
    await bridge.start();
    t.after(() => bridge.close());

    await assert.rejects(connectWebSocket(`chrome-extension://${'f'.repeat(32)}`), /403/);

    const unauthenticated = new WebSocket(bridgeUrl, {
        origin: `chrome-extension://${extensionId}`,
    });
    unauthenticated.once('open', () => unauthenticated.send(JSON.stringify({
        type: 'hello',
        protocol: 1,
        extensionId,
        token: 'wrong-token',
    })));
    const [code] = await waitForClose(unauthenticated);
    assert.equal(code, 1008);

    const extension = await connectExtension(extensionId, 'test-token-with-at-least-32-bytes');
    t.after(() => extension.close());
    assert.equal(extension.readyState, WebSocket.OPEN);
});

test('MCP server lists tools and reports a disconnected extension', async t => {
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [fileURLToPath(new URL('./server.js', import.meta.url))],
    });
    const client = new Client({ name: 'reprokit-test-client', version: '1.0.0' });
    t.after(() => client.close());

    await client.connect(transport);
    assert.equal(client.getServerVersion()?.name, 'reprokit');
    assert.equal(client.getServerVersion()?.version, '1.1.0');
    const { tools } = await client.listTools();
    assert.ok(tools.some(tool => tool.name === 'reprokit_list_sessions'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_open_login'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_create_account'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_list_commands'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_select_element'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_send_to_agent'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_send_session_email'));
    assert.match(tools.find(tool => tool.name === 'reprokit_start_recording').description, /100 console errors.*after the user activated ReproKit.*without requiring a refresh/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_get_session').description, /actionable diagnostics.*synchronized replay/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_get_session').description, /safe request and response headers.*performance metrics/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_get_session').description, /5xx screenshots.*event_id.*server-error diagnostic/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_stop_recording').description, /final performance snapshot.*Export session panel at the top/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_get_report').description, /reported issues.*actionable diagnostics.*performance summary.*replay.*visual evidence.*supporting notes/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_download_report').description, /prioritized issues.*diagnostics.*performance.*replay.*evidence.*notes/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_download_session_json').description, /performance summary.*synchronized replay/i);
    assert.equal(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.performance.type, 'boolean');
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.console.description, /error type.*stack.*generated location.*build metadata/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.console.description, /100 errors.*after the user activated ReproKit.*before recording starts/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.network.description, /URL.*actual method.*safe diagnostic headers/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.network.description, /Credentials, cookies, API keys, and bodies are excluded/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.slow_request_threshold_ms.description, /whole-second value from 1000 to 300000.*defaults to 1000/i);
    assert.match(tools.find(tool => tool.name === 'reprokit_set_capture_modes').inputSchema.properties.server_error.description, /screenshots.*matching server-error diagnostic.*event_id/i);
    assert.ok(tools.some(tool => tool.name === 'reprokit_get_reproduction_steps'));
    assert.doesNotMatch(tools.find(tool => tool.name === 'reprokit_get_session').description, /reproduction_steps|step_markers/);
    assert.doesNotMatch(tools.find(tool => tool.name === 'reprokit_stop_recording').description, /reproduction steps/i);
    assert.doesNotMatch(tools.find(tool => tool.name === 'reprokit_get_report').description, /reproduction steps/i);
    assert.doesNotMatch(tools.find(tool => tool.name === 'reprokit_download_session_json').description, /reproduction_steps|step_markers/i);
    assert.doesNotMatch(tools.find(tool => tool.name === 'reprokit_download_context_package').description, /numbered in the current step order/i);
    assert.equal(tools.length, 41);

    const disconnected = await client.callTool({ name: 'reprokit_list_sessions', arguments: {} });
    assert.equal(disconnected.isError, true);
    assert.match(disconnected.content[0].text, /not connected/i);

    const extensionRequests = [];
    const structuredSession = {
        title: 'Checkout failure',
        evidence: [
            { id: 'image-1', note: 'Checkout screenshot' },
            { id: 'image-2', note: 'Unmarked evidence' },
        ],
        diagnostics: {
            console_errors: [{
                event_type: 'console_error',
                payload: {
                    error_type: 'TypeError',
                    stack: 'TypeError: failure\n    at checkout.js:1:20',
                    generated_location: { url: 'https://example.com/checkout.js', line: 1, column: 20 },
                    build: { id: 'build-123', commit: 'abc123', environment: 'production' },
                },
            }],
            failed_requests: [{
                event_type: 'failed_network',
                payload: {
                    url: 'https://example.com/api/orders',
                    method: 'POST',
                    status: 503,
                    duration_ms: 1840,
                    request_headers: { 'x-request-id': 'req-123' },
                    response_headers: { 'retry-after': '10' },
                },
            }],
            performance: [{
                event_type: 'performance_summary',
                payload: { web_vitals: { lcp_ms: 2850, cls: 0.18, inp_ms: 310 } },
            }],
        },
        replay: {
            started_at: '2026-12-15T12:00:00.000Z',
            duration_ms: 5000,
            events: [{ offset_ms: 1200, type: 'click', payload: { text: 'Checkout' } }],
        },
    };
    const extension = new WebSocket(bridgeUrl, {
        origin: `chrome-extension://${'b'.repeat(32)}`,
    });
    extension.on('message', data => {
        const message = JSON.parse(data.toString());
        if (message.type === 'request') {
            extensionRequests.push(message);
            const result = message.method === 'open_login'
                ? { opened: true, url: 'http://accounts.test/login?client=products&tool=reprokit', tab_id: 42 }
                : message.method === 'open_register'
                ? { opened: true, url: 'http://accounts.test/register?client=products&tool=reprokit', tab_id: 43 }
                : message.method === 'get_session'
                ? structuredSession
                : message.method === 'set_capture_modes'
                ? { modes: message.params.modes }
                : { sessions: [{ session_id: 17, status: 'recording' }] };
            extension.send(JSON.stringify({
                type: 'response',
                id: message.id,
                ok: true,
                result,
            }));
        }
    });
    extension.once('open', () => extension.send(JSON.stringify({
        type: 'hello',
        protocol: 1,
        extensionId: 'b'.repeat(32),
    })));
    await waitForMessage(extension, message => message.type === 'hello');
    t.after(() => extension.close());

    const connected = await client.callTool({ name: 'reprokit_list_sessions', arguments: {} });
    assert.deepEqual(JSON.parse(connected.content[0].text), {
        sessions: [{ session_id: 17, status: 'recording' }],
    });
    const session = await client.callTool({
        name: 'reprokit_get_session', arguments: { session_id: 17 },
    });
    assert.deepEqual(JSON.parse(session.content[0].text), structuredSession);
    assert.deepEqual(extensionRequests.at(-1).params, { session_id: 17 });    const opened = await client.callTool({ name: 'reprokit_open_login', arguments: {} });
    assert.deepEqual(JSON.parse(opened.content[0].text), {
        opened: true,
        url: 'http://accounts.test/login?client=products&tool=reprokit',
        tab_id: 42,
    });
    const account = await client.callTool({ name: 'reprokit_create_account', arguments: {} });
    assert.deepEqual(JSON.parse(account.content[0].text), {
        opened: true,
        url: 'http://accounts.test/register?client=products&tool=reprokit',
        tab_id: 43,
    });
    const commands = await client.callTool({ name: 'reprokit_list_commands', arguments: {} });
    const commandList = JSON.parse(commands.content[0].text).commands;
    assert.ok(commandList.some(command => command.name === 'reprokit_create_account'));
    assert.ok(commandList.some(command => command.name === 'reprokit_list_commands'));
    assert.deepEqual(commandList.map(command => command.name).sort(), tools.map(tool => tool.name).sort());
    const initialCount = extensionRequests.length;
    for (const [method, params] of [
        ['start_step_recording', { confirm_reset: false }],
        ['cancel_step_recording', {}],
        ['update_reproduction_steps', { step_ids: [], delete_ids: ['a'] }],
        ['update_reproduction_steps', { step_ids: ['a', 'a'] }],
        ['share_reproducer', { recipients: ['a@example.org'] }],
        ['share_reproducer', { recipients: Array(21).fill('a@example.org'), confirm_send: true }],
        ['share_reproducer', { recipients: ['invalid'], confirm_send: true }],
        ['get_evidence_preview', { evidence_id: 'a' }],
        ['discard_server_error_screenshot', {}],
        ['get_drafts', {}],
        ['update_drafts', { confirm_update: true }],
        ['update_drafts', { note: 'Unsent' }],
    ]) {
        const response = await client.callTool({ name: 'reprokit_' + method, arguments: { session_id: 17, ...params } });
        assert.equal(response.isError, true, method);
    }
    assert.equal(extensionRequests.length, initialCount);
    for (const [method, params] of Object.entries({
        get_reproduction_steps: {},
        start_step_recording: { confirm_reset: true },
        stop_step_recording: {},
        cancel_step_recording: { confirm_discard: true },
        update_reproduction_steps: { step_ids: ['b'], delete_ids: ['a'], confirm_delete: true },
        get_reproducer: {},
        share_reproducer: { recipients: ['a@example.org'], capture_id: 'saved', confirm_send: true },
        set_step_markers: { visible: true },
        review_server_error_screenshot: {},
        discard_server_error_screenshot: { confirm_discard: true },
        get_evidence_preview: { evidence_id: 'a', confirm_read: true },
        cancel_send_to_agent: {},
        get_drafts: { confirm_read: true },
        update_drafts: { confirm_update: true, bug: { title: 'Draft title' } },
    })) {
        const args = { session_id: 17, ...params };
        const response = await client.callTool({ name: 'reprokit_' + method, arguments: args });
        assert.ok(!response.isError, method);
        assert.equal(extensionRequests.at(-1).method, method);
        assert.deepEqual(extensionRequests.at(-1).params, args);
    }
    const modes = {
        text: true,
        styling: true,
        console: true,
        network: true,
        slow_request_threshold_ms: 16000,
        performance: false,
        server_error: true,
        element: false,
    };
    const updatedModes = await client.callTool({
        name: 'reprokit_set_capture_modes',
        arguments: { session_id: 17, ...modes },
    });
    assert.deepEqual(JSON.parse(updatedModes.content[0].text), { modes });
    const performance = await client.callTool({
        name: 'reprokit_set_capture_modes', arguments: { session_id: 17, performance: true },
    });
    assert.deepEqual(JSON.parse(performance.content[0].text), { modes: { performance: true } });
    const invalidThreshold = await client.callTool({
        name: 'reprokit_set_capture_modes',
        arguments: { session_id: 17, slow_request_threshold_ms: 1500 },
    });
    assert.equal(invalidThreshold.isError, true);
    const legacyModes = await client.callTool({
        name: 'reprokit_set_capture_modes',
        arguments: { session_id: 17, text: true, element: true },
    });
    assert.deepEqual(JSON.parse(legacyModes.content[0].text), {
        modes: { text: true, element: true },
    });
    await client.callTool({
        name: 'reprokit_start_recording',
        arguments: { session_id: 17 },
    });
    await client.callTool({
        name: 'reprokit_stop_recording',
        arguments: { session_id: 17 },
    });
    assert.ok(extensionRequests.some(message => message.method === 'start_recording' && message.params.session_id === 17));
    assert.ok(extensionRequests.some(message => message.method === 'stop_recording' && message.params.session_id === 17));
    const incompleteIssue = await client.callTool({
        name: 'reprokit_mark_issue',
        arguments: { session_id: 17, title: 'Example issue' },
    });
    assert.equal(incompleteIssue.isError, true);
    const unconfirmed = await client.callTool({
        name: 'reprokit_send_to_agent',
        arguments: { session_id: 17, confirm_send: false },
    });
    assert.equal(unconfirmed.isError, true);
    assert.match(unconfirmed.content[0].text, /confirm_send/i);
    const unconfirmedEmail = await client.callTool({
        name: 'reprokit_send_session_email',
        arguments: {
            session_id: 17,
            recipients: ['developer@example.com'],
            confirm_send: false,
        },
    });
    assert.equal(unconfirmedEmail.isError, true);
    assert.match(unconfirmedEmail.content[0].text, /confirm_send/i);
    await client.callTool({
        name: 'reprokit_send_session_email',
        arguments: {
            session_id: 17,
            recipients: ['developer@example.com', 'team@example.com'],
            confirm_send: true,
        },
    });
    assert.ok(extensionRequests.some(message => message.method === 'send_session_email'
        && message.params.session_id === 17
        && message.params.recipients.join(',') === 'developer@example.com,team@example.com'
        && message.params.confirm_send === undefined));
});

function connectWebSocket(origin) {
    return new Promise((resolve, reject) => {
        const socket = new WebSocket(bridgeUrl, { origin });
        socket.once('open', () => {
            socket.close();
            resolve();
        });
        socket.once('error', reject);
    });
}

function connectExtension(extensionId, token) {
    return new Promise((resolve, reject) => {
        const socket = new WebSocket(bridgeUrl, {
            origin: `chrome-extension://${extensionId}`,
        });
        socket.once('open', () => socket.send(JSON.stringify({
            type: 'hello',
            protocol: 1,
            extensionId,
            ...(token ? { token } : {}),
        })));
        waitForMessage(socket, message => message.type === 'hello').then(() => resolve(socket), reject);
        socket.once('error', reject);
    });
}

function waitForClose(socket) {
    return new Promise((resolve, reject) => {
        socket.once('close', (code, reason) => resolve([code, reason.toString()]));
        socket.once('error', reject);
    });
}

function waitForMessage(socket, predicate) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out waiting for bridge hello.')), 5000);
        socket.on('message', data => {
            const message = JSON.parse(data.toString());
            if (!predicate(message)) return;
            clearTimeout(timer);
            resolve(message);
        });
        socket.once('error', error => {
            clearTimeout(timer);
            reject(error);
        });
    });
}
