# OutcomeLog

Local-first outcome log that proves what changed by linking tasks to commits, tests and screenshots, then exports a readable weekly narrative.

Unlike time trackers (hours, no proof) or issue trackers (tasks, no evidence), OutcomeLog ties each task to the actual evidence of work — git commits, test runs and screenshots — and renders an ISO-week narrative you can read or export.

## Stack

TypeScript/Node monorepo (npm workspaces):

- `packages/core` — `@outcomelog/core`: pure logic (types, ISO-week helpers, git/test/asset adapters, stores, narrative builder). No UI imports.
- `packages/cli` — `@outcomelog/cli`: CLI (`add`, `link`, `evidence`, `report`, `export`, `list`).
- `packages/web` — `@outcomelog/web`: Vite/React local web UI + tsx node server.
- `packages/vscode-extension` — VS Code extension shell importing `@outcomelog/core`.
- Storage: JSON files under the data directory (see below). No paid services, no network.

## Setup

```sh
npm install
```

## Run commands

| Command | What it does |
| --- | --- |
| `npm test` | Run the full Vitest suite |
| `npm run typecheck` | Typecheck all packages |
| `npm run demo` | Seed demo fixtures and print the current-week narrative |
| `npm run report -- --week current` | Print the weekly narrative (or `YYYY-Www`) |
| `npm run cli -- <cmd>` | Run the CLI directly (e.g. `npm run cli -- list`) |
| `npm run build` | Build the web UI (Vite) |
| `npm run web` | Start the local web server (default port 4173, `PORT` env to change) |
| `npm run dev` | Vite dev server for the web UI |
| `npm run compile` | Compile the VS Code extension |

## CLI usage

```sh
npm run cli -- add "Fix login bug" --due 2026-12-01 --branch fix/login
npm run cli -- link TASK-1 --repo .
npm run cli -- evidence test TASK-1 -- npm test
npm run cli -- evidence screenshot TASK-1 --path shot.png --caption "dashboard"
npm run cli -- evidence artifact TASK-1 --path notes.md --label release-notes
npm run cli -- list
npm run cli -- report --week current
npm run cli -- export 2026-W52 --format markdown --out weekly.md
npm run cli -- export current --format html --out weekly.html
```

Relative paths passed to `--repo` (and the test runner's cwd) are resolved against the directory you ran the command from (`INIT_CWD` under npm, otherwise `process.cwd()`), not the npm package root. When a report shows 0 tasks, the CLI prints a hint to seed the demo or add a task.

Storage lives in the data directory, resolved in this order:

1. `OUTCOMELOG_HOME` env var (if set)
2. `./.outcomelog` (if it exists)
3. `demo/.outcomelog` (if it exists — the seeded demo data)
4. `./.outcomelog` (created on first write)

So after `npm run demo`, `npm run web`, `npm run report` and `npm run cli -- ...` all read the demo data automatically. Set `OUTCOMELOG_HOME` to point at a different directory (e.g. a real project's `.outcomelog`).

## Web UI

```sh
npm run build
npm run web
```

Then open http://localhost:4173 — hero stats for the current ISO week plus per-task evidence cards with screenshots. `/api/week?week=YYYY-Www` returns the same data as JSON.

## VS Code extension

`packages/vscode-extension` is a thin shell: it imports `@outcomelog/core` (core has no VS Code imports) and registers three commands:

- `outcomelog.showWeeklyReport` — builds the current-week report and opens it as a Markdown doc
- `outcomelog.addTask` — prompts for a title and adds a task
- `outcomelog.linkCommits` — links commits for a task via the git adapter

Build with `npm run compile` (emits `out/extension.js`). To package/install: `npm run compile`, then use VS Code's "Install from VSIX" / `vsce package` flow.

## Plugin-wrapping path

Core logic is UI-independent by design:

1. Keep `@outcomelog/core` free of VS Code/DOM/Node-CLI imports (it already is — only Node stdlib).
2. The VS Code extension shells to core directly (as it does today) or to the CLI as a subprocess for a single source of truth.
3. The same core powers the CLI, the web UI and the extension — add a new UI by importing `@outcomelog/core` and wiring it to your shell.

## Demo

```sh
npm run demo
```

Seeds `demo/.outcomelog` with 3 tasks, synthetic commit/test evidence and fixture screenshots/artifacts, then prints the rendered weekly narrative.
