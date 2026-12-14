# ReproKit Capture MCP

Connect the ReproKit Capture Chrome extension to your MCP-compatible editor or AI assistant to manage recordings, capture evidence, and retrieve session reports.

## Contents

- [Requirements](#requirements)
- [Configure your MCP client](#configure-your-mcp-client)
- [Getting started](#getting-started)
- [Available tools](#available-tools)
- [Capture modes](#capture-modes)
- [Recording and evidence requirements](#recording-and-evidence-requirements)
- [Bridge security](#bridge-security)
- [Local development](#local-development)

## Requirements

- Node.js 20+
- The ReproKit Capture extension loaded in Chrome

## Configure your MCP client

Choose your client below. Each configuration runs the published package with `npx` over standard input/output (stdio), so no global installation is required.

### VS Code

Add this to `.vscode/mcp.json` in your project:

```json
{
  "servers": {
    "reprokit": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@diggingcode/reprokit-capture-mcp"]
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
      "args": ["-y", "@diggingcode/reprokit-capture-mcp"]
    }
  }
}
```

### Claude Code

Run this command in your terminal:

```powershell
claude mcp add reprokit -- npx -y @diggingcode/reprokit-capture-mcp
```

### Codex

Add this to `~/.codex/config.toml`:

```toml
[mcp_servers.reprokit]
command = "npx"
args = ["-y", "@diggingcode/reprokit-capture-mcp"]
```

> **Windows:** If your client cannot spawn `npx`, use `npx.cmd` instead in the configuration.

## Getting started

1. Configure your MCP client using one of the examples above and start the server through that client.
2. Open an HTTP or HTTPS page in Chrome.
3. Click the ReproKit extension icon to initialize the tab.
4. Open **Settings** (gear icon) in the ReproKit panel and enable **MCP bridge**.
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
| `reprokit_get_session` | Inspect a session. |
| `reprokit_start_recording` | Start recording a session and include buffered page errors when console capture is enabled. |
| `reprokit_pause_recording` | Pause an active recording. |
| `reprokit_resume_recording` | Resume a paused recording. |
| `reprokit_stop_recording` | Stop a recording and open the Export session panel at the top. |
| `reprokit_start_new_recording` | Reset a stopped session for a new recording. |
| `reprokit_set_capture_modes` | Configure the [capture modes](#capture-modes). |

### Notes and issues

| Command | Description |
| --- | --- |
| `reprokit_add_note` | Add a timeline note. |
| `reprokit_mark_issue` | Record an issue with expected and actual behavior. |

### Capture and evidence

| Command | Description |
| --- | --- |
| `reprokit_capture_screenshot` | Capture the active tab's viewport. |
| `reprokit_select_element` | Start interactive element selection. |
| `reprokit_capture_element` | Capture a supplied element description. |
| `reprokit_import_evidence` | Upload an image as evidence. |
| `reprokit_update_evidence_note` | Update an evidence description. |
| `reprokit_delete_evidence` | Remove evidence. |

### Reports and exports

| Command | Description |
| --- | --- |
| `reprokit_get_report` | Retrieve the session report. |
| `reprokit_get_ai_prompt` | Retrieve the AI prompt. |
| `reprokit_get_image_links` | Retrieve evidence image links. |
| `reprokit_download_report` | Download the report through Chrome. |
| `reprokit_download_session_json` | Download session JSON through Chrome. |
| `reprokit_download_context_package` | Download a ZIP containing the report, prompt, session data, evidence links, and available screenshots. |

### External delivery

| Command | Description |
| --- | --- |
| `reprokit_send_to_agent` | Send session data and evidence links to the agent configured in Products, with explicit confirmation. |
| `reprokit_send_session_email` | Send the report and structured session data to up to 20 recipients through the signed-in user's SMTP profile, with explicit confirmation. |

## Capture modes

`reprokit_set_capture_modes` accepts a `session_id` and six optional boolean settings:

| Setting | Records | Required |
| --- | --- | --- |
| `text` | Clicks, navigation, forms, and safe input metadata | No |
| `styling` | Computed styles of interacted elements | No |
| `console` | Console errors, uncaught errors, and rejected promises, including up to 100 errors already seen on the current page before recording starts | No |
| `network` | Metadata for requests taking at least one second and HTTP 4xx or 5xx failures | No |
| `server_error` | Main-page HTTP 5xx detection and screenshot review | No |
| `element` | Element capture | No |

Modes omitted by the client keep their current values in the extension. This lets a client change one capture mode without resetting the others.

When MCP starts a recording with `console` enabled, buffered errors are captured without refreshing the page. Errors emitted while the recording is paused remain excluded.

## Recording and evidence requirements

- `reprokit_mark_issue` requires an active recording and non-empty `title`, `description`, `expected_behavior`, and `actual_behavior` fields.
- Screenshots require an active recording and the session tab to be active. Element capture also requires the element capture mode to be enabled.
- Evidence imports require an active, unpaused recording, a PNG, JPEG, or WebP data URL, and `confirm_upload: true`.
- Evidence notes and deletion are available before the recording stops. Deletion requires `confirm_delete: true`.
- `reprokit_start_new_recording` requires a stopped session and `confirm_reset: true`. It clears prior evidence and returns the session to idle; call `reprokit_start_recording` to begin again.
- Sending session data to the configured agent requires `confirm_send: true`.
- Emailing a session requires one to 20 valid `recipients` and `confirm_send: true`.

## Bridge security

The MCP server communicates with the extension over a WebSocket bound to `127.0.0.1:38471`. The Chrome extension is maintained in the separate ReproKit Capture extension project.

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

### Tests

Run the test suite:

```powershell
npm test
```
