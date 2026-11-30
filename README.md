# OutcomeLog

**A local-first outcome log that proves what changed — linking tasks to commits, tests and screenshots, then exporting a readable weekly narrative.**

![Dashboard screenshot](docs/screenshots/dashboard.png)

## Why it's better than the alternatives

| Tool | What it gives you | What it misses |
| --- | --- | --- |
| Time trackers | Hours logged | Proof of what changed |
| Issue trackers | Tasks with status | Evidence attached to the work |
| Screenshot tools | Visual artifacts | Task and commit context |
| Raw git history | Commits | A weekly story |

OutcomeLog ties each task to the actual evidence of work — git commits, test runs and screenshots — and renders an ISO-week narrative you can read or export.

## Features

- Task inbox with status and due dates
- Automatic git commit linking by task id in branch/commit messages
- Test evidence capture with pass/fail summary and duration
- Screenshot and artifact attachments stored locally
- ISO-week grouping with a proof-of-work timeline
- Weekly narrative export to Markdown and HTML
- Local-only storage — no paid services, no network
- VS Code extension path with UI-independent core

## Install

```sh
npm install
```

Requires Node.js (see `package.json`). No external services.

## Run

```sh
npm run demo                          # seed demo fixtures and print the narrative
npm run report -- --week current      # print the weekly narrative
npm run web                           # local web UI on http://localhost:4173
npm run cli -- list                   # CLI
```

CLI examples:

```sh
npm run cli -- add "Fix login bug" --due 2026-12-01 --branch fix/login
npm run cli -- link TASK-1 --repo .
npm run cli -- evidence test TASK-1 -- npm test
npm run cli -- evidence screenshot TASK-1 --path shot.png --caption "dashboard"
npm run cli -- evidence artifact TASK-1 --path notes.md --label release-notes
npm run cli -- export 2026-W52 --format markdown --out weekly.md
npm run cli -- export current --format html --out weekly.html
```

Relative `--repo` paths resolve against the directory you ran the command from (`INIT_CWD` under npm, otherwise `process.cwd()`). When a report shows 0 tasks, the CLI prints a hint to seed the demo or add a task.

Storage lives in the data directory, resolved in this order: `OUTCOMELOG_HOME` env var → `./.outcomelog` (if exists) → `demo/.outcomelog` (if exists) → `./.outcomelog` (created on first write).

## Tests

```sh
npm test            # full Vitest suite
npm run typecheck   # typecheck all packages
```

## Becoming a plugin

Core logic is UI-independent by design: `@outcomelog/core` has no VS Code/DOM/CLI imports (Node stdlib only). The VS Code extension in `packages/vscode-extension` imports core directly and registers `outcomelog.showWeeklyReport`, `outcomelog.addTask` and `outcomelog.linkCommits`. The same core powers the CLI, the web UI and the extension — add a new UI by importing `@outcomelog/core` and wiring it to your shell. Build with `npm run compile`.

## Stack

TypeScript/Node monorepo (npm workspaces): `packages/core` (pure logic), `packages/cli`, `packages/web` (Vite/React + tsx server), `packages/vscode-extension`. Storage: JSON files under the data directory.
