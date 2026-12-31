#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { ExtensionBridge } from './bridge.js';

const server = new McpServer({
    name: 'reprokit',
    version: '1.1.0',
});
const bridge = new ExtensionBridge();
const registeredTools = [];

const sessionId = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
    .describe('The session_id returned by reprokit_list_sessions.');
const sessionInput = { session_id: sessionId };
const imageData = z.string().max(16 * 1024 * 1024).refine(isSupportedImageDataUrl, {
    message: 'image_data must be a valid PNG, JPEG, or WebP base64 data URL.',
});
const elementInput = z.object({
    tag: z.string().min(1).max(80),
    id: z.string().max(200).optional(),
    class_name: z.string().max(300).optional(),
    role: z.string().max(200).optional(),
    label: z.string().max(500).optional(),
    text: z.string().max(1000).optional(),
    attributes: z.record(z.string(), z.string().max(300)).optional(),
    styles: z.record(z.string(), z.string().max(100)).optional(),
    bounds: z.object({
        x: z.number().finite(),
        y: z.number().finite(),
        width: z.number().finite().min(1),
        height: z.number().finite().min(1),
    }),
}).strict();

function registerTool(name, description, inputSchema, handler) {
    registeredTools.push({ name, description });
    server.registerTool(name, { description, inputSchema }, async args => {
        try {
            const result = await handler(args);
            return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
        } catch (error) {
            return {
                content: [{ type: 'text', text: String(error?.message || 'ReproKit MCP request failed.') }],
                isError: true,
            };
        }
    });
}

function extensionTool(method) {
    return args => bridge.request(method, args);
}

registerTool(
    'reprokit_list_sessions',
    'List ReproKit sessions already initialized by clicking the extension toolbar icon. Does not open or inspect other tabs.',
    {},
    extensionTool('list_sessions'),
);
registerTool(
    'reprokit_open_login',
    'Open the configured Products login page in Chrome.',
    {},
    extensionTool('open_login'),
);
registerTool(
    'reprokit_create_account',
    'Open the configured Products account creation page in Chrome.',
    {},
    extensionTool('open_register'),
);
registerTool(
    'reprokit_get_session',
    'Get debugging-first structured session data: reported issues, actionable diagnostics, synchronized replay, interaction timeline, visual evidence, and notes. Diagnostics can include structured JavaScript errors, safe request and response headers, request methods and URLs, and performance metrics. Approved 5xx screenshots share an event_id with their matching server-error diagnostic.',
    sessionInput,
    extensionTool('get_session'),
);
registerTool(
    'reprokit_start_recording',
    'Start recording in a session the user already initialized from the browser toolbar. When console capture is enabled, the extension includes up to 100 console errors buffered after the user activated ReproKit on the current page, without requiring a refresh.',
    sessionInput,
    extensionTool('start_recording'),
);
registerTool(
    'reprokit_pause_recording',
    'Pause recording for an existing ReproKit session.',
    sessionInput,
    extensionTool('pause_recording'),
);
registerTool(
    'reprokit_resume_recording',
    'Resume a paused ReproKit session.',
    sessionInput,
    extensionTool('resume_recording'),
);
registerTool(
    'reprokit_stop_recording',
    'Capture the final performance snapshot when enabled, stop recording, finalize its replay and evidence, and open the browser Export session panel at the top for an existing ReproKit session.',
    sessionInput,
    extensionTool('stop_recording'),
);
registerTool(
    'reprokit_start_new_recording',
    'Clear a stopped session and its prior evidence and return it to idle so the user can start a new recording on the same tab. Requires explicit confirmation.',
    { ...sessionInput, confirm_reset: z.boolean() },
    ({ confirm_reset, ...args }) => {
        if (!confirm_reset) throw new Error('Set confirm_reset to true to clear the stopped session and its evidence.');
        return bridge.request('start_new_recording', args);
    },
);
registerTool(
    'reprokit_set_capture_modes',
    'Set capture modes for clicks and navigation, computed styles, structured console errors, slow or failed network requests and their whole-second threshold, automatic server-error detection, and element capture. Performance summaries are optional. Replay finalization is automatic. Omitted settings keep their current values.',
    {
        ...sessionInput,
        text: z.boolean().optional().describe('Capture clicks, navigation, forms, and safe input metadata.'),
        styling: z.boolean().optional().describe('Capture computed styles for interacted elements.'),
        console: z.boolean().optional().describe('Capture console errors, uncaught errors, and rejected promises with error type, stack, generated location, optional verified original location, and build metadata, including up to 100 errors buffered after the user activated ReproKit and before recording starts.'),
        network: z.boolean().optional().describe('Capture slow requests and HTTP 4xx or 5xx failures with URL, actual method when available, status, duration, and selected safe diagnostic headers. Credentials, cookies, API keys, and bodies are excluded.'),
        slow_request_threshold_ms: z.number().int().min(1000).max(300000).multipleOf(1000).optional().describe('Mark successful requests as slow after this duration in milliseconds. Use a whole-second value from 1000 to 300000. The extension defaults to 1000.'),
        performance: z.boolean().optional().describe('Collect a performance summary when recording stops. Off by default in ReproKit v1.1.0.'),
        server_error: z.boolean().optional().describe('Detect main-page HTTP 5xx errors for screenshot review. Approved screenshots are linked to their matching server-error diagnostic by event_id.'),
        element: z.boolean().optional().describe('Enable element capture.'),
    },
    ({ session_id, ...modes }) => bridge.request('set_capture_modes', {
        session_id,
        modes,
    }),
);
const stepId = z.string().min(1).max(128);
const recipients = z.array(z.string().trim().email().max(254)).min(1).max(20);

registerTool(
    'reprokit_get_reproduction_steps',
    'Read local numbered steps, marker anchors and step recording status separately from session exports.',
    sessionInput,
    extensionTool('get_reproduction_steps'),
);
registerTool(
    'reprokit_start_step_recording',
    'Start numbering clicks on an idle or stopped session. This clears previous local steps and requires explicit confirmation.',
    { ...sessionInput, confirm_reset: z.literal(true) },
    extensionTool('start_step_recording'),
);
registerTool(
    'reprokit_stop_step_recording',
    'Stop numbering clicks and keep the local steps and page markers.',
    sessionInput,
    extensionTool('stop_step_recording'),
);
registerTool(
    'reprokit_cancel_step_recording',
    'Discard the current step recording after explicit confirmation and restore the matching Products preview.',
    { ...sessionInput, confirm_discard: z.literal(true) },
    extensionTool('cancel_step_recording'),
);
registerTool(
    'reprokit_update_reproduction_steps',
    'Reorder local steps by supplying every retained ID in order. List removed IDs separately and explicitly confirm deletion. Step text and anchors stay unchanged.',
    {
        ...sessionInput,
        step_ids: z.array(stepId).max(10000),
        delete_ids: z.array(stepId).max(10000).optional(),
        confirm_delete: z.boolean().optional(),
    },
    args => {
        if (args.delete_ids?.length && !args.confirm_delete) throw new Error('Set confirm_delete to true to remove steps.');
        const ids = [...args.step_ids, ...(args.delete_ids || [])];
        if (new Set(ids).size !== ids.length) throw new Error('Each step ID must appear only once.');
        return bridge.request('update_reproduction_steps', args);
    },
);
registerTool(
    'reprokit_set_step_markers',
    'Show the Record steps panel with numbered page markers or return to the chooser after step recording stops.',
    { ...sessionInput, visible: z.boolean() },
    extensionTool('set_step_markers'),
);
registerTool(
    'reprokit_get_reproducer',
    'Retrieve the latest Products reproducer accessible to your account for the current page, including received shares. Matches origin and path.',
    sessionInput,
    extensionTool('get_reproducer'),
);
registerTool(
    'reprokit_share_reproducer',
    'Grant up to 20 recipients access in Products with explicit confirmation. Shares local steps by default. Supply the capture_id from get_reproducer to share a matching Products preview when local steps are empty. No email is sent.',
    { ...sessionInput, recipients, capture_id: stepId.optional(), confirm_send: z.literal(true) },
    extensionTool('share_reproducer'),
);
registerTool(
    'reprokit_review_server_error_screenshot',
    'Open a pending HTTP 5xx screenshot preview locally in the active Chrome tab. Only the user can approve upload in Chrome.',
    sessionInput,
    extensionTool('review_server_error_screenshot'),
);
registerTool(
    'reprokit_discard_server_error_screenshot',
    'Discard the local HTTP 5xx preview without uploading it.',
    { ...sessionInput, confirm_discard: z.literal(true) },
    extensionTool('discard_server_error_screenshot'),
);
registerTool(
    'reprokit_get_evidence_preview',
    'Return a small local WebP thumbnail for an existing session evidence ID. Requires explicit consent to share the image with the MCP client.',
    { ...sessionInput, evidence_id: z.string().min(1).max(200), confirm_read: z.literal(true) },
    extensionTool('get_evidence_preview'),
);
registerTool(
    'reprokit_cancel_send_to_agent',
    'Cancel an in-progress agent request for this session. Data already sent cannot be recalled.',
    sessionInput,
    extensionTool('cancel_send_to_agent'),
);
registerTool(
    'reprokit_get_drafts',
    'Read unsent note and issue fields from this tab with explicit consent.',
    { ...sessionInput, confirm_read: z.literal(true) },
    extensionTool('get_drafts'),
);
registerTool(
    'reprokit_update_drafts',
    'Update only the supplied draft fields during recording with explicit confirmation. Empty strings clear fields. Does not submit the note or issue.',
    {
        ...sessionInput,
        confirm_update: z.literal(true),
        note: z.string().max(2000).optional(),
        bugOpen: z.boolean().optional(),
        bug: z.object({
            title: z.string().max(160).optional(),
            description: z.string().max(10000).optional(),
            expected_behavior: z.string().max(10000).optional(),
            actual_behavior: z.string().max(10000).optional(),
        }).strict().optional(),
    },
    args => {
        if (args.note === undefined && args.bugOpen === undefined && !Object.keys(args.bug || {}).length) {
            throw new Error('Provide at least one draft field.');
        }
        return bridge.request('update_drafts', args);
    },
);
registerTool(
    'reprokit_add_note',
    'Add a user-provided note to the timeline of a recording.',
    { ...sessionInput, note: z.string().trim().min(1).max(5000) },
    extensionTool('add_note'),
);
registerTool(
    'reprokit_mark_issue',
    'Add a marked issue with expected and actual behavior to an active recording.',
    {
        ...sessionInput,
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().min(1).max(10000),
        expected_behavior: z.string().trim().min(1).max(10000),
        actual_behavior: z.string().trim().min(1).max(10000),
    },
    extensionTool('mark_issue'),
);
registerTool(
    'reprokit_capture_screenshot',
    'Capture the current viewport of a recording session. The tab must be active in its window; Chrome downloads a PNG and keeps an editable local copy.',
    sessionInput,
    extensionTool('capture_screenshot'),
);
registerTool(
    'reprokit_select_element',
    'Start the existing element picker on the active recording session tab with element capture enabled. The user must click the page element to capture it; pressing Escape cancels.',
    sessionInput,
    extensionTool('select_element_interactive'),
);
registerTool(
    'reprokit_capture_element',
    'Capture a supplied element description and its viewport bounds during recording with element capture enabled. The session tab must be active; the image is downloaded locally.',
    { ...sessionInput, element: elementInput },
    extensionTool('capture_element'),
);
registerTool(
    'reprokit_import_evidence',
    'Upload a user-provided PNG, JPEG, or WebP data URL to the configured Products evidence endpoint and attach it to an active, unpaused recording. Requires explicit confirmation.',
    {
        ...sessionInput,
        image_data: imageData,
        note: z.string().max(2000).optional(),
        confirm_upload: z.boolean(),
    },
    ({ confirm_upload, ...args }) => {
        if (!confirm_upload) throw new Error('Set confirm_upload to true to upload this image to Products.');
        return bridge.request('import_evidence', args);
    },
);

function isSupportedImageDataUrl(value) {
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match || match[2].length % 4 !== 0) return false;

    const bytes = Buffer.from(match[2], 'base64');
    if (match[1] === 'png') {
        return bytes.length >= 8
            && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    }
    if (match[1] === 'jpeg') {
        return bytes.length >= 3
            && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    return bytes.length >= 12
        && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
        && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
}
registerTool(
    'reprokit_update_evidence_note',
    'Update the description of an evidence item while the recording is not stopped.',
    {
        ...sessionInput,
        evidence_id: z.string().min(1).max(100),
        note: z.string().max(2000),
    },
    extensionTool('update_evidence_note'),
);
registerTool(
    'reprokit_delete_evidence',
    'Delete an evidence item while the recording is not stopped. Requires explicit confirmation.',
    {
        ...sessionInput,
        evidence_id: z.string().min(1).max(100),
        confirm_delete: z.boolean(),
    },
    ({ confirm_delete, ...args }) => {
        if (!confirm_delete) throw new Error('Set confirm_delete to true to delete this evidence item.');
        return bridge.request('delete_evidence', args);
    },
);
registerTool(
    'reprokit_get_report',
    'Return the debugging-first Markdown report, ordered as reported issues, actionable diagnostics with approved 5xx screenshots beneath their matching server errors and an optional performance summary, replay and reproduction context, unrelated visual evidence, then supporting notes.',
    sessionInput,
    extensionTool('get_report'),
);
registerTool(
    'reprokit_get_ai_prompt',
    'Return the AI debugging prompt with prioritized diagnostics, replay, performance metrics, and evidence for a ReproKit session. This returns text; it does not write to the clipboard.',
    sessionInput,
    extensionTool('get_ai_prompt'),
);
registerTool(
    'reprokit_get_image_links',
    'List original uploaded image links for a ReproKit session.',
    sessionInput,
    extensionTool('get_image_links'),
);
registerTool(
    'reprokit_download_report',
    'Download the debugging-first Markdown report (session-report.md) with prioritized issues, diagnostics, performance, replay, evidence, and notes through Chrome for a ReproKit session.',
    sessionInput,
    extensionTool('download_report'),
);
registerTool(
    'reprokit_download_session_json',
    'Download debugging-first structured session JSON, including available diagnostics, performance summary, and synchronized replay, through Chrome.',
    sessionInput,
    extensionTool('download_session_json'),
);
registerTool(
    'reprokit_download_context_package',
    'Download the prioritized report, prompt, structured session JSON with diagnostics and replay, evidence links, and available screenshots as a ZIP through Chrome.',
    sessionInput,
    extensionTool('download_context_package'),
);
registerTool(
    'reprokit_send_to_agent',
    'Send this session, including prioritized diagnostics, performance metrics, replay, timeline, and evidence links, to the AI agent configured in Products. This can transmit session data externally and requires explicit confirmation.',
    { ...sessionInput, confirm_send: z.boolean() },
    ({ confirm_send, ...args }) => {
        if (!confirm_send) throw new Error('Set confirm_send to true to send this session to the configured agent.');
        return bridge.request('send_to_agent', args);
    },
);
registerTool(
    'reprokit_send_session_email',
    'Email the Markdown report and structured session data to up to 20 recipients through the signed-in user\'s SMTP profile in Products. This transmits session data externally and requires explicit confirmation.',
    {
        ...sessionInput,
        recipients,
        confirm_send: z.boolean(),
    },
    ({ confirm_send, ...args }) => {
        if (!confirm_send) throw new Error('Set confirm_send to true to email this session through your SMTP profile.');
        return bridge.request('send_session_email', args);
    },
);
registerTool(
    'reprokit_list_commands',
    'List all ReproKit commands registered by this MCP server.',
    {},
    () => ({ commands: registeredTools }),
);

async function main() {
    await bridge.start();
    const transport = new StdioServerTransport();
    transport.onclose = () => {
        void bridge.close();
    };
    await server.connect(transport);
}

main().catch(error => {
    process.stderr.write(`ReproKit MCP server failed to start: ${error.message}\n`);
    process.exitCode = 1;
});
