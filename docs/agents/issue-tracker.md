# Issue Tracker: Local Markdown

Track feature backlogs, in-progress work, and verified completion notes under `.scratch/` (kept local and git-ignored via `.gitignore`).

## Folder Lifecycle
- `.scratch/backlog/`: Queued feature ideas or technical debt waiting to start.
- `.scratch/active/`: Work currently in progress; move the note to `done/` when finished.
- `.scratch/done/`: Completed tasks with exact tests run, pass counts, and rebuilt artifacts.

## Required Completion Note Format
Include: **Status** (pass counts of `npm test` and `cargo test`), **Changes** (file paths), and **Artifacts** rebuilt.
