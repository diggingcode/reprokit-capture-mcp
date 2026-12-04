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

test('MCP server lists tools and reports a disconnected extension', async t => {
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [fileURLToPath(new URL('./server.js', import.meta.url))],
    });
    const client = new Client({ name: 'reprokit-test-client', version: '1.0.0' });
    t.after(() => client.close());

    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.ok(tools.some(tool => tool.name === 'reprokit_list_sessions'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_open_login'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_create_account'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_list_commands'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_select_element'));
    assert.ok(tools.some(tool => tool.name === 'reprokit_send_to_agent'));
    assert.equal(tools.length, 26);

    const disconnected = await client.callTool({ name: 'reprokit_list_sessions', arguments: {} });
    assert.equal(disconnected.isError, true);
    assert.match(disconnected.content[0].text, /not connected/i);

    const extension = new WebSocket(bridgeUrl, {
        origin: `chrome-extension://${'b'.repeat(32)}`,
    });
    extension.on('message', data => {
        const message = JSON.parse(data.toString());
        if (message.type === 'request') {
            const result = message.method === 'open_login'
                ? { opened: true, url: 'http://accounts.test/login?client=products&tool=reprokit-capture', tab_id: 42 }
                : message.method === 'open_register'
                ? { opened: true, url: 'http://accounts.test/register?client=products&tool=reprokit-capture', tab_id: 43 }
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
    const opened = await client.callTool({ name: 'reprokit_open_login', arguments: {} });
    assert.deepEqual(JSON.parse(opened.content[0].text), {
        opened: true,
        url: 'http://accounts.test/login?client=products&tool=reprokit-capture',
        tab_id: 42,
    });
    const account = await client.callTool({ name: 'reprokit_create_account', arguments: {} });
    assert.deepEqual(JSON.parse(account.content[0].text), {
        opened: true,
        url: 'http://accounts.test/register?client=products&tool=reprokit-capture',
        tab_id: 43,
    });
    const commands = await client.callTool({ name: 'reprokit_list_commands', arguments: {} });
    const commandList = JSON.parse(commands.content[0].text).commands;
    assert.ok(commandList.some(command => command.name === 'reprokit_create_account'));
    assert.ok(commandList.some(command => command.name === 'reprokit_list_commands'));
    const unconfirmed = await client.callTool({
        name: 'reprokit_send_to_agent',
        arguments: { session_id: 17, confirm_send: false },
    });
    assert.equal(unconfirmed.isError, true);
    assert.match(unconfirmed.content[0].text, /confirm_send/i);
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
