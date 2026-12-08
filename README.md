# ReproKit Capture MCP

Standalone MCP server for the ReproKit Capture Chrome extension.

## Requirements

- Node.js 20+
- The ReproKit Capture extension loaded in Chrome

## Run locally

Install dependencies in this project folder:

```powershell
npm install
```

In VS Code, use the MCP configuration snippet from the ReproKit extension's settings to configure the `reprokit` server. Other MCP clients can launch `server.js` with Node.js. For local development, the server starts with:

```powershell
npm start
```

Open an HTTP or HTTPS page in Chrome and click the ReproKit extension icon to initialize the tab. Then use the `reprokit_*` MCP tools from VS Code.

MCP is off by default, so normal extension use makes no localhost connection attempt. Start this server, then open **Settings** with the gear in the ReproKit panel and enable **MCP bridge** before using these tools. Disable it there when you are finished. The settings popover also has a copyable VS Code config snippet.

## Available tools

- **Browser account access:** `reprokit_open_login` opens the configured Products sign-in page and `reprokit_create_account` opens account creation.
- **Command discovery:** `reprokit_list_commands` returns every ReproKit command registered by this MCP server.
- **Sessions and recording:** `reprokit_list_sessions`, `reprokit_get_session`, `reprokit_start_recording`, `reprokit_pause_recording`, `reprokit_resume_recording`, `reprokit_stop_recording`, `reprokit_start_new_recording`, and `reprokit_set_capture_modes` list or inspect initialized sessions, control recordings, and toggle text-event or element capture.
- **Notes and issues:** `reprokit_add_note` adds timeline notes; `reprokit_mark_issue` records an issue with expected and actual behavior.
- **Capture and evidence:** `reprokit_capture_screenshot` captures the active tab's viewport; `reprokit_select_element` starts interactive selection; `reprokit_capture_element` captures a supplied element description; `reprokit_import_evidence` uploads an image; `reprokit_update_evidence_note` updates its description; and `reprokit_delete_evidence` removes evidence.
- **Reports and exports:** `reprokit_get_report`, `reprokit_get_ai_prompt`, and `reprokit_get_image_links` return report content; `reprokit_download_report` and `reprokit_download_session_json` download data through Chrome; `reprokit_download_context_package` downloads a ZIP with the report, prompt, session data, evidence links, and available screenshots.
- **Configured agent:** `reprokit_send_to_agent` sends session data and evidence links to the agent configured in Products. It requires explicit confirmation.

Starting a new recording requires confirmation because it clears the stopped session and its evidence. Evidence uploads and deletions also require confirmation.

## Bridge security

The MCP server communicates with the extension over a WebSocket bound to `127.0.0.1:38471`. The Chrome extension is maintained in the separate ReproKit Capture extension project.

For defense in depth, set `REPROKIT_EXTENSION_ID` to the expected 32-character Chrome extension ID (shown in `chrome://extensions` with Developer mode enabled). Multiple IDs can be comma-separated. If it is not set, the bridge pins the first accepted extension identity for the lifetime of the server. An active connection cannot be replaced by another connection. Configure an explicit ID for stronger protection before the first connection.

Deployments that configure the extension to send a shared token in its `hello` message can also set `REPROKIT_BRIDGE_TOKEN`. When set, the bridge rejects connections that do not provide the same token. The token must be at least 32 bytes; keep it secret and generate it with a cryptographically secure random generator.

## Tests

```powershell
npm test
```
