# Release Notes for 1.x

## [Unreleased](https://github.com/diggingcode/reprokit-mcp/compare/v1.1.0...1.x)

## [v1.1.0](https://github.com/diggingcode/reprokit-mcp/releases/tag/v1.1.0)

- [1.x] Renames **ReproKit Capture MCP** to **ReproKit MCP**. Update your client configuration from `@diggingcode/reprokit-capture-mcp` to `@diggingcode/reprokit-mcp`. Existing `reprokit_*` tool names and the local bridge address stay the same.
- [1.x] Adds the optional `performance` capture mode and preserves existing settings when the client omits it.
- [1.x] Updates tool descriptions and setup instructions for ReproKit v1.1.0, including report exports and the optional performance summary.
- [1.x] Adds MCP controls for recording, viewing, reordering and removing local steps and showing numbered page markers.
- [1.x] Retrieves the latest matching Products reproducer and shares local or matched steps with confirmed recipients.
- [1.x] Supports confirmed draft access and edits, saved evidence thumbnails, local 5xx screenshot review and discard, and cancellation of active agent requests.
- [1.x] Updates `ws` to 8.23.4 and the locked `hono` dependency to 4.13.28 to resolve npm audit findings.

## [v1.0.5](https://github.com/diggingcode/reprokit-mcp/releases/tag/v1.0.5)

- [1.x] Adds confirmed session email delivery through the signed-in user's Products SMTP profile.
- [1.x] Documents buffered console-error capture when MCP recording starts and the Export panel's top position after MCP recording stops, with tool-metadata regression coverage.
- [1.x] Adds MCP control for the extension's persisted whole-second slow-request threshold from 1 to 300 seconds and validates millisecond values before forwarding them.
- [1.x] Documents that active agent requests can be canceled from the extension panel without leaving a cancellation response.
- [1.x] Documents structured JavaScript errors and privacy-safe network details, including stacks, source and build context, request methods, URLs, durations, statuses, and selected headers while excluding credentials, cookies, API keys, and bodies.
- [1.x] Finalizes performance metrics and chronological event-based replay automatically when MCP stops a recording, including navigation timings, Web Vitals, long tasks, resource totals, viewport, connection type, and active duration.
- [1.x] Aligns package and server metadata with ReproKit Capture extension v1.0.6 and documents the compatible extension requirement.
- [1.x] Documents stable `event_id` relationships between approved automatic 5xx screenshots and their matching server-error diagnostics.

## [v1.0.4](https://github.com/diggingcode/reprokit-mcp/releases/tag/v1.0.4)

- [1.x] Adds the server error detection capture mode and documents HTTP failure recording.
- [1.x] Adds MCP control for automatic main-page server-error detection and screenshot review.
- [1.x] Preserves existing capture modes when an MCP client omits them from an update.
- [1.x] Documents slow and failed HTTP request metadata exposed through the network capture mode.

## [v1.0.3](https://github.com/diggingcode/reprokit-mcp/releases/tag/v1.0.3)

- [1.x] Protects active bridge connections and pins the accepted Chrome extension identity.
- [1.x] Supports explicit extension allowlisting and optional shared-token authentication.
- [1.x] Limits concurrent bridge connections.
- [1.x] Validates evidence image signatures and safe integer session IDs.
- [1.x] Documents bridge configuration and adds security regression coverage.
- [1.x] Removes the bundled VS Code configuration in favor of the extension's copyable configuration snippet.
- [1.x] Synchronizes MCP capture modes with the extension, including styling, console errors, and slow network request metadata.
- [1.x] Requires a title, description, expected behavior, and actual behavior when marking an issue.
- [1.x] Clarifies recording-state requirements for resetting sessions, capturing evidence, and importing images.
- [1.x] Adds regression coverage for capture mode compatibility and issue validation.

## [v1.0.1](https://github.com/diggingcode/reprokit-mcp/releases/tag/v1.0.1)

- [1.x] Lists and inspects initialized ReproKit capture sessions.
- [1.x] Starts, pauses, resumes, stops, and resets browser recordings.
- [1.x] Configures timeline text events and element capture for each recording.
- [1.x] Adds timeline notes and marked issues with expected and actual behavior.
- [1.x] Captures the active viewport or a selected page element.
- [1.x] Imports, updates, and deletes evidence images while recordings remain active.
- [1.x] Returns Markdown reports, AI debugging prompts, and uploaded evidence image links.
- [1.x] Downloads Markdown reports, session JSON, and context packages containing reports, prompts, evidence, and screenshots.
- [1.x] Sends recording timelines and evidence links to the configured Products agent after explicit confirmation.
- [1.x] Requires confirmation before resetting recordings, deleting evidence, uploading evidence, or sending sessions to an agent.
- [1.x] Communicates with the Chrome extension through a local WebSocket bridge.
- [1.x] Opens the configured Products sign-in page from Chrome.
- [1.x] Opens the configured Products account creation page from Chrome.
- [1.x] Lists every ReproKit command registered by the MCP server.
- [1.x] Adds MCP test coverage for account access and command discovery.
