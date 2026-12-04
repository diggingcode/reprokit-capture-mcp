---
name: update-changelog
description: Creates or updates ReproKit Capture release notes in CHANGELOG.md using the repository's branch labels, GitHub links, and verb-led bullets. Use when asked to document changes or prepare release notes.
---

# Update the changelog

Read the root `CHANGELOG.md` before editing. Use its current title, branch label, and link style as the source of truth. For a new file, start with `# Release Notes for 1.x` and put a standalone `[Unreleased]` link immediately below it.

- Link **Unreleased** to the GitHub comparison between the latest published tag and the active release branch. Link the active branch heading to the same comparison and published version headings to their GitHub release pages. Keep the active branch first and published versions in newest-first order.
- Use one flat list per heading. Start every bullet with the release-series label and a third-person present-tense verb, for example `- [1.x] Preserves the recording's actual stop time in exports.` Keep the series label on published entries too. Omit Added, Changed, and Fixed subheadings.
- Inspect the Git diff from the latest published tag to the target ref and any in-scope local changes. Use commit messages for context and verify entries against the final diff so reverted or superseded work stays out. Describe user-visible behavior and merge overlapping bullets.
- Update the relevant section and preserve published entries unless the request calls for editing them. Use actual tags and branch names when constructing links.
