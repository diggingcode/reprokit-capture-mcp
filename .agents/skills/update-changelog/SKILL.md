---
name: update-changelog
description: Creates or updates ReproKit Capture release notes in CHANGELOG.md using the repository's branch labels, GitHub links, and verb-led bullets. Use when asked to document changes or prepare release notes.
---

# Update the changelog

Read the root `CHANGELOG.md` before editing. Treat its current structure, title, branch labels, formatting, and GitHub link conventions as the source of truth.

For a new file, use the following structure:

```md
# Release Notes for 1.x

## [Unreleased](https://github.com/diggingcode/reprokit-capture-mcp/compare/v1.0.0...1.x)

## [v1.0.0](https://github.com/diggingcode/reprokit-capture-mcp/releases/tag/v1.0.0)
```

## Formatting and links

- Keep `# Release Notes for 1.x` as the main title.
- Place the standalone `[Unreleased](...)` link directly below its `##` heading.
- Link `Unreleased` to the GitHub comparison between the latest published tag and the active release branch (e.g., `v1.0.8...1.x`).
- Use the active release branch name (`1.x`) as the Unreleased heading.
- Link published version headings directly to their GitHub release pages.
- Keep the Unreleased section first, followed by published versions in newest-first order.
- Use one flat list under each heading. Do not introduce `Added`, `Changed`, or `Fixed` subheadings.
- Start every bullet with the release-series label `[1.x]`, followed by a third-person present-tense verb.
- Keep the release-series label on published version entries too.

Example:

```md
## [Unreleased](https://github.com/diggingcode/reprokit-capture-mcp/compare/v1.0.6...1.x)

## [v1.0.8](https://github.com/diggingcode/reprokit-capture-mcp/releases/tag/v1.0.6)

- [1.x] Adds MCP control for the extension's persisted whole-second slow-request threshold from 1 to 300 seconds and validates millisecond values before forwarding them.
```

## Reviewing changes

- Inspect the Git diff between the latest published tag and the target ref, including any in-scope local changes.
- Use commit messages for context, but always verify every changelog entry against the final diff.
- Exclude reverted, superseded, or otherwise absent changes.
- Describe user-visible behavior rather than implementation details.
- Merge overlapping changes into concise, meaningful bullets.
- Start each bullet with a clear third-person present-tense verb, such as `Adds`, `Updates`, `Preserves`, `Limits`, `Prevents`, or `Improves`.
- Keep bullets concise while preserving important behavior and relevant technical details.

## Updating existing entries

- Update only the relevant section unless explicitly asked to modify published release notes.
- Preserve existing published entries and their order.
- When preparing a new release, move the relevant changes from Unreleased into the new version section and update the Unreleased comparison link to start from the newly published tag.
- Use actual Git tags, branch names, and repository URLs when constructing links. Never guess version numbers, tags, or branch names.
