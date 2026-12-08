# Release Notes for 1.x

## [Unreleased](https://github.com/diggingcode/reprokit-capture-mcp/compare/v1.0.1...release/1.0.3)

## [v1.0.3](https://github.com/diggingcode/reprokit-capture-mcp/releases/tag/v1.0.3)

- [1.x] Protects active bridge connections and pins the accepted Chrome extension identity.
- [1.x] Supports explicit extension allowlisting and optional shared-token authentication.
- [1.x] Limits concurrent bridge connections.
- [1.x] Validates evidence image signatures and safe integer session IDs.
- [1.x] Documents bridge configuration and adds security regression coverage.
- [1.x] Removes the bundled VS Code configuration in favor of the extension's copyable configuration snippet.

## [v1.0.1](https://github.com/diggingcode/reprokit-capture-mcp/releases/tag/v1.0.1)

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
