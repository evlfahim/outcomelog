#!/usr/bin/env tsx
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promises as fs } from 'node:fs';
import {
  TaskStore, EvidenceStore, AssetStore, buildWeeklyReport, renderNarrative, currentWeek, weekStartEnd,
} from '@outcomelog/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HOME = process.env.OUTCOMELOG_HOME ?? path.join(ROOT, 'demo', '.outcomelog');
const FIXTURES = path.join(ROOT, 'demo', 'fixtures');

const { isoYear, isoWeek } = currentWeek();
const { start } = weekStartEnd(isoYear, isoWeek);
const today = new Date().toISOString().slice(0, 10);

const tasks = new TaskStore(path.join(HOME, 'tasks.json'));
const evidence = new EvidenceStore(path.join(HOME, 'evidence.json'));
const assets = new AssetStore(path.join(HOME, 'assets'));

// reset demo data
await fs.rm(HOME, { recursive: true, force: true });

const t1 = await tasks.add({ id: 'TASK-1', title: 'Ship weekly narrative export', status: 'done', createdAt: start, dueDate: today, branch: 'feat/weekly-export', notes: 'Demo task' });
const t2 = await tasks.add({ id: 'TASK-2', title: 'Link commits to tasks', status: 'done', createdAt: start, dueDate: today, branch: 'feat/commit-linking' });
const t3 = await tasks.add({ id: 'TASK-3', title: 'Polish web UI week view', status: 'in_progress', createdAt: today, dueDate: today, branch: 'feat/web-week-view' });

// commit evidence (synthetic, as if linked from git)
const now = new Date().toISOString();
await evidence.add(t1.id, { kind: 'commit', sha: 'a1b2c3d4e5f6', message: 'TASK-1 add export command for weekly Markdown/HTML', author: 'demo', date: now });
await evidence.add(t2.id, { kind: 'commit', sha: 'b2c3d4e5f6a1', message: 'TASK-2 link commits by task id', author: 'demo', date: now });
await evidence.add(t2.id, { kind: 'commit', sha: 'c3d4e5f6a1b2', message: 'TASK-2 add git adapter tests', author: 'demo', date: now });

// test evidence
await evidence.add(t1.id, { kind: 'test', command: 'npm test', passed: 25, failed: 0, skipped: 0, durationMs: 1830, ranAt: now });
await evidence.add(t2.id, { kind: 'test', command: 'npm test', passed: 12, failed: 1, skipped: 0, durationMs: 940, ranAt: now });

// screenshot + artifact evidence from fixtures
const shot = await assets.addScreenshot(t1.id, path.join(FIXTURES, 'screenshot-dashboard.png'), 'Dashboard after export');
await evidence.add(t1.id, shot);
const art = await assets.addArtifact(t2.id, path.join(FIXTURES, 'release-notes.md'), 'Release notes');
await evidence.add(t2.id, art);

// report
const allTasks = await tasks.list();
const entries = await evidence.list();
const assetEntries = await assets.list();
const byTask = new Map<string, any[]>();
for (const e of entries) { if (!byTask.has(e.taskId)) byTask.set(e.taskId, []); byTask.get(e.taskId)!.push(e.evidence); }
for (const a of assetEntries) {
  const existing = byTask.get(a.taskId) ?? [];
  if (!existing.some(e => e.kind === a.evidence.kind && (e as any).path === (a.evidence as any).path)) {
    if (!byTask.has(a.taskId)) byTask.set(a.taskId, []);
    byTask.get(a.taskId)!.push(a.evidence);
  }
}
const report = buildWeeklyReport(allTasks, [...byTask.entries()].map(([taskId, evs]) => ({ taskId, evidence: evs })), isoYear, isoWeek);
console.log(renderNarrative(report));
console.log(`\nDemo seeded at ${HOME}`);
