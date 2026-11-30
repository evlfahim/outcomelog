# OutcomeLog

> A local-first outcome log that proves what changed by linking tasks to commits, tests and screenshots, then exports a readable weekly narrative.

Task: OutcomeLog: local-first outcome log that links tasks to commits, tests and screenshots and exports a weekly narrative; better than time trackers by showing proof of what changed and later a VS Code plugin #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- time trackers that log hours but not proof
- issue trackers that store tasks without evidence
- screenshot tools that lack task and commit context
- raw git history that is not a weekly story

## Features
- task inbox with status and due dates
- automatic git commit linking by task id in branch/commit messages
- test evidence capture with pass/fail summary and duration
- screenshot and artifact attachments stored locally
- ISO-week grouping with proof-of-work timeline
- weekly narrative export to Markdown and HTML
- local-only storage with no paid services
- VS Code plugin path with core logic kept UI-independent

## Stack
TypeScript/Node monorepo: @outcomelog/core (pure logic), CLI, Vite/React local web UI, SQLite/JSON local storage, Vitest

## Becoming a plugin
VS Code extension shell in packages/vscode-extension imports @outcomelog/core and shells to the CLI; core has no VS Code imports, so the same core can power CLI, web UI and extension

## Steps
- [x] 1. npm init -y and add TypeScript, Vitest, tsx; npm test
- [x] 2. create packages/core with Task, Evidence, WeeklyReport types; npm test
- [x] 3. implement git adapter that reads commits and links by task id; npm test
- [x] 4. implement test adapter that runs tests and stores pass/fail summary; npm test
- [x] 5. implement local asset store for screenshots and manifest; npm test
- [x] 6. implement weekly narrative builder for ISO weeks; npm test
- [x] 7. add CLI commands add, link, evidence, report; npm test
- [x] 8. add local web UI that reads core and renders the week; npm run build
- [x] 9. add VS Code extension shell importing core; npm run compile
- [x] 10. add export command for weekly Markdown/HTML; npm run report -- --week current
- [x] 11. add demo fixtures and seed script; npm run demo
- [x] 12. write README with run commands and plugin-wrapping path
- [ ] 13. Fix root tsconfig jsx setting so npm run typecheck passes
- [ ] 14. Make web server return 404 for missing assets, 400 for invalid week, and a clean EADDRINUSE message
- [ ] 15. Align web/CLI default data source with demo (e.g. default to demo/.outcomelog or document OUTCOMELOG_HOME in README)
- [ ] 16. Resolve --repo relative path against the caller's cwd (or document npm --prefix cwd behavior) and print a hint when report shows 0 tasks
