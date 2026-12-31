# ReproKit MCP

Connect ReproKit to your MCP-compatible editor or AI assistant to manage browser sessions, inspect diagnostics and evidence, and retrieve debugging reports.

## Contents

- [Requirements](#requirements)
- [Configure your MCP client](#configure-your-mcp-client)
- [Getting started](#getting-started)
- [Available tools](#available-tools)
- [Capture modes](#capture-modes)
- [Structured debugging output](#structured-debugging-output)
- [Recording and evidence requirements](#recording-and-evidence-requirements)
- [Bridge security](#bridge-security)
- [Local development](#local-development)

## Requirements

- Node.js 20+
- ReproKit extension v1.0.6 or later loaded in Chrome. Use v1.1.0 or later for the current MCP bridge name and optional performance capture.

## Configure your MCP client

Upgrading from ReproKit Capture MCP? Replace `@diggingcode/reprokit-capture-mcp` with `@diggingcode/reprokit-mcp` in your existing client configuration. If you run the executable directly, change `reprokit-capture-mcp` to `reprokit-mcp`. Restart your client with only one server enabled. The bridge address stays the same. `reprokit_get_reproduction_steps` now reads the separate Record steps workflow. Session exports still exclude steps and numbered markers.

Choose your client below. Each configuration runs the published package with `npx` over standard input/output (stdio), so no global installation is required.

### VS Code

Add this to `.vscode/mcp.json` in your project:

```json
{
  "servers": {
    "reprokit": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@diggingcode/reprokit-mcp"]
    }
  }
}
```

### Cursor and Antigravity

Add this to `.cursor/mcp.json` for Cursor or `~/.gemini/config/mcp_config.json` for Antigravity:

```json
{
  "mcpServers": {
    "reprokit": {
      "command": "npx",
      "args": ["-y", "@diggingcode/reprokit-mcp"]
    }
  }
}
```

### Claude Code

Run this command in your terminal:

```powershell
claude mcp add reprokit -- npx -y @diggingcode/reprokit-mcp
```

### Codex

Add this to `~/.codex/config.toml`:

```toml
[mcp_servers.reprokit]
command = "npx"
args = ["-y", "@diggingcode/reprokit-mcp"]
```

> **Windows:** If your client cannot spawn `npx`, use `npx.cmd` instead in the configuration.

## Getting started

1. Configure your MCP client using one of the examples above and start the server through that client.
2. Open an HTTP or HTTPS page in Chrome.
3. Click the ReproKit extension icon to initialize the tab.
4. Choose **Record a session**, open **Settings** in **Capture session**, and enable **MCP bridge**.
5. Use the `reprokit_*` tools from your configured client.

MCP is disabled by default, so normal extension use does not attempt to connect to localhost. Disable **MCP bridge** when you are finished. The settings popover also provides a copyable VS Code configuration.

## Available tools

### Account access and discovery

| Command | Description |
| --- | --- |
| `reprokit_open_login` | Open the configured Products sign-in page. |
| `reprokit_create_account` | Open the account creation page. |
| `reprokit_list_commands` | List all registered ReproKit commands. |

### Sessions and recording

| Command | Description |
| --- | --- |
| `reprokit_list_sessions` | List initialized sessions. |
| `reprokit_get_session` | Inspect prioritized issues, diagnostics, replay, interactions, evidence, and notes, including `event_id` links between approved 5xx screenshots and server errors. |
| `reprokit_start_recording` | Start recording a session and include errors buffered after ReproKit activation when console capture is enabled. |
| `reprokit_pause_recording` | Pause an active recording. |
| `reprokit_resume_recording` | Resume a paused recording. |
| `reprokit_stop_recording` | Capture final performance metrics when enabled, finalize replay, stop recording, and open the Export session panel at the top. |
| `reprokit_start_new_recording` | Clear a stopped session’s evidence and return it to idle. |
| `reprokit_set_capture_modes` | Configure the [capture modes](#capture-modes) and slow-request threshold. |

### Steps and Products sharing

Use the matching development builds of the extension and MCP server for these commands and the draft, preview, and cancellation tools below. The released v1.1.0 extension lacks these bridge handlers. Reload the unpacked extension, refresh the target tab, and restart your MCP client after updating both projects.

| Command | Description |
| --- | --- |
| `reprokit_start_step_recording` | Start on an idle or stopped session with `confirm_reset: true`. This clears the previous local list and starts numbering clicks at 1. |
| `reprokit_get_reproduction_steps` | Read local `steps` with their IDs and available marker anchors, plus `step_recording` and any `capture_id`. |
| `reprokit_update_reproduction_steps` | Supply retained `step_ids` in order. To remove steps, also provide `delete_ids` and `confirm_delete: true`. Include every current ID exactly once. |
| `reprokit_stop_step_recording` | Keep the recorded steps locally. |
| `reprokit_cancel_step_recording` | Discard the active list with `confirm_discard: true` and reload the matching Products preview in the panel. |
| `reprokit_set_step_markers` | Use `visible: true` to show Record steps or `false` to return to the chooser after stopping. |
| `reprokit_get_reproducer` | Fetch the latest accessible Products match for the tab's origin and path, including received shares. Stop recording first. |
| `reprokit_share_reproducer` | Grant 1–20 `recipients` access in Products with `confirm_send: true`. No email is sent. |

Use the `session_id` from `reprokit_list_sessions` for every command. For example, after recording three clicks, read their IDs. If they are `a`, `b`, and `c`, keep the last click first and remove the middle click with this input to `reprokit_update_reproduction_steps`.

```json
{ "session_id": 17, "step_ids": ["c", "a"], "delete_ids": ["b"], "confirm_delete": true }
```

Step text and marker locations are read-only. Step recording is separate from session exports. Stop recording steps before sharing. Omit `capture_id` to share local steps. With an empty local list, pass the `capture_id` from `reprokit_get_reproducer` to share that match. Open **My Account → Received Reproducers** in Products for the full inbox.

### Drafts, previews and cancellation

| Command | Description |
| --- | --- |
| `reprokit_get_drafts` | Read unsent note and issue fields with `confirm_read: true`. |
| `reprokit_update_drafts` | During recording, use `confirm_update: true` to change `note`, `bugOpen` or fields in `bug` without submitting. Omitted fields stay unchanged. |
| `reprokit_get_evidence_preview` | Return a saved evidence thumbnail as a WebP data URL with `evidence_id` and `confirm_read: true`. |
| `reprokit_review_server_error_screenshot` | Open the pending 5xx screenshot preview in the active tab. The image stays in Chrome until the user chooses **Approve & Upload**. |
| `reprokit_discard_server_error_screenshot` | Close the local preview without uploading it using `confirm_discard: true`. |
| `reprokit_cancel_send_to_agent` | Cancel an in-progress agent request. Cancellation cannot recall data already sent. |

Keep the extension panel open for widget actions. Session listings include `step_recording`, `step_count`, and `sending_agent` so clients can check the current state.

### Notes and issues

| Command | Description |
| --- | --- |
| `reprokit_add_note` | Add a timeline note. |
| `reprokit_mark_issue` | Record an issue with expected and actual behavior. |

### Capture and evidence

| Command | Description |
| --- | --- |
| `reprokit_capture_screenshot` | Capture the active tab's viewport, download the PNG, and retain an editable copy. |
| `reprokit_select_element` | Start interactive element selection. |
| `reprokit_capture_element` | Capture a supplied element description. |
| `reprokit_import_evidence` | Upload an image as evidence. |
| `reprokit_update_evidence_note` | Update an evidence description. |
| `reprokit_delete_evidence` | Remove evidence. |

### Reports and exports

| Command | Description |
| --- | --- |
| `reprokit_get_report` | Retrieve the debugging-first report with issues, diagnostics, performance, replay, evidence, and notes. |
| `reprokit_get_ai_prompt` | Retrieve the AI prompt with prioritized diagnostics, performance, replay, and evidence. |
| `reprokit_get_image_links` | Retrieve original uploaded image links. |
| `reprokit_download_report` | Download the debugging-first report (`session-report.md`) with issues, diagnostics, performance, replay, evidence, and notes through Chrome. |
| `reprokit_download_session_json` | Download structured diagnostics, performance metrics, and synchronized replay through Chrome. |
| `reprokit_download_context_package` | Download a ZIP containing the report, structured session data, AI prompt, evidence links, and available screenshots. |

### External delivery

| Command | Description |
| --- | --- |
| `reprokit_send_to_agent` | Send session data and evidence links to the agent configured in Products, with explicit confirmation. |
| `reprokit_send_session_email` | Send the report and structured session data to up to 20 recipients through the signed-in user's SMTP profile, with explicit confirmation. |

## Capture modes

`reprokit_set_capture_modes` accepts a `session_id`, seven optional boolean modes, and an optional slow-request threshold:

| Setting | Records | Required |
| --- | --- | --- |
| `text` | Clicks, navigation, forms, and safe input metadata | No |
| `styling` | Computed styles of interacted elements | No |
| `console` | Structured console errors, uncaught errors, and rejected promises with stacks and source/build context, including up to 100 errors buffered after ReproKit activation and before recording starts | No |
| `network` | URL, actual method when known, status, duration, and selected safe headers for requests meeting the configured threshold and HTTP 4xx or 5xx failures | No |
| `slow_request_threshold_ms` | Whole-second threshold from `1000` to `300000` milliseconds for marking successful requests as slow; defaults to `1000` in the extension | No |
| `performance` | Performance summary on stop. Defaults to off in extension v1.1.0. | No |
| `server_error` | Main-page HTTP 5xx detection and screenshot review; approved screenshots link to the matching diagnostic by `event_id` | No |
| `element` | Element capture | No |

Settings omitted by the client keep their current values in the extension. This lets a client change one capture mode or the slow-request threshold without resetting the others.

When MCP starts a recording with `console` enabled, errors buffered since ReproKit was activated are captured without refreshing the page. Events that occurred before activation are unavailable. Errors emitted while the recording is paused remain excluded.

Set `performance: true` to collect navigation timings, Web Vitals, long tasks, resource totals, viewport, connection type, and active recording duration on stop. Replay finalization is automatic.

## Structured debugging output

These structured diagnostics and replay fields require ReproKit extension v1.0.6 or later. Older extension versions can still connect, but their session responses omit fields they do not capture.

`reprokit_get_session` and the JSON exports follow a debugging-first order:

1. Reported issues
2. Actionable diagnostics: console errors, 5xx failures, 4xx/network failures, performance metrics, then slow requests
3. Synchronized replay
4. Interaction timeline
5. Visual evidence
6. Supporting notes

Console diagnostics can contain `error_type`, `stack`, `generated_location`, an optional verified `original_location`, and `build` metadata. Original source locations appear only when the extension receives a real source-map resolution; they are never guessed.

Network diagnostics can contain `url`, `method`, `status`, `duration_ms`, `request_headers`, and `response_headers`. Only allowlisted debugging headers such as content type, request IDs, trace context, cache information, retry hints, and server timing are retained. Authorization, cookies, API keys, and request or response bodies are excluded. Browser and CORS restrictions may limit available response headers, and timing-only resource entries omit methods and headers that the browser does not expose.

When the user approves a screenshot captured for automatic main-page 5xx detection, the screenshot evidence and server-error diagnostic contain the same `event_id`. Markdown reports display that screenshot beneath the matching **5xx Server Errors** entry instead of repeating it under generic **Visual Evidence**; unrelated evidence remains in that section.

The `replay` value is a chronological, timestamp-offset event stream assembled from captured interactions, errors, requests, and performance data. It is structured data rather than screen-recording video and retains the extension's existing input and URL privacy protections.

## Recording and evidence requirements

- `reprokit_mark_issue` requires an active recording and non-empty `title`, `description`, `expected_behavior`, and `actual_behavior` fields.
- Screenshots require an active recording and the session tab to be active. Element capture also requires the element capture mode to be enabled.
- Evidence imports require an active, unpaused recording, a PNG, JPEG, or WebP data URL, and `confirm_upload: true`.
- Evidence notes and deletion are available before the recording stops. Deletion requires `confirm_delete: true`.
- `reprokit_start_new_recording` requires a stopped session and `confirm_reset: true`. It clears prior evidence and returns the session to idle; call `reprokit_start_recording` to begin again.
- Sending session data to the configured agent requires `confirm_send: true`.
- Cancel an active agent request from the extension panel or with `reprokit_cancel_send_to_agent`.
- Emailing a session requires one to 20 valid `recipients` and `confirm_send: true`.

## Bridge security

The MCP server communicates with the extension over a WebSocket bound to `127.0.0.1:38471`. The Chrome extension is maintained in the separate [ReproKit extension project](https://github.com/diggingcode/reprokit).

For defense in depth, set `REPROKIT_EXTENSION_ID` to the expected 32-character Chrome extension ID (shown in `chrome://extensions` with Developer mode enabled). Multiple IDs can be comma-separated. If it is not set, the bridge pins the first accepted extension identity for the lifetime of the server. An active connection cannot be replaced by another connection. Configure an explicit ID for stronger protection before the first connection.

Deployments that configure the extension to send a shared token in its `hello` message can also set `REPROKIT_BRIDGE_TOKEN`. When set, the bridge rejects connections that do not provide the same token. The token must be at least 32 bytes; keep it secret and generate it with a cryptographically secure random generator.

## Local development

To run the server from this repository, first install its dependencies:

```powershell
npm install
```

Start the local server:

```powershell
npm start
```

To test unreleased tools from your editor, set the MCP command to `node` and the arguments to an array containing the absolute path to this checkout's `server.js`. Disable the published server first so only one process listens on port 38471.

### Tests

Run the test suite:

```powershell
npm test
```
