#!/usr/bin/env tsx
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TaskStore, EvidenceStore, AssetStore, GitAdapter, TestAdapter,
  buildWeeklyReport, renderNarrative, renderHtml, currentWeek, isoWeekOf, resolveHome,
  type Task, type Evidence,
} from '@outcomelog/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = await resolveHome();
const TASKS = path.join(ROOT, 'tasks.json');
const EVIDENCE = path.join(ROOT, 'evidence.json');
const ASSETS = path.join(ROOT, 'assets');

function parseArgs(argv: string[]): { positional: string[]; flags: Record<string, string | true> } {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function parseWeek(s: string | true | undefined): { isoYear: number; isoWeek: number } {
  if (!s || s === true || s === 'current') return currentWeek();
  const m = String(s).match(/^(\d{4})-W(\d{1,2})$/i);
  if (!m) throw new Error(`Invalid week "${s}" (expected YYYY-Www or "current")`);
  return { isoYear: parseInt(m[1], 10), isoWeek: parseInt(m[2], 10) };
}

async function cmdAdd(positional: string[], flags: Record<string, string | true>) {
  const title = positional.join(' ').trim();
  if (!title) throw new Error('Usage: add <title> [--due YYYY-MM-DD] [--branch name] [--status todo|in_progress|done|blocked]');
  const store = new TaskStore(TASKS);
  const id = (flags.id as string) ?? await store.nextId();
  const task: Task = {
    id, title,
    status: (flags.status as Task['status']) ?? 'todo',
    createdAt: new Date().toISOString().slice(0, 10),
    dueDate: flags.due as string | undefined,
    branch: flags.branch as string | undefined,
    notes: flags.notes as string | undefined,
  };
  await store.add(task);
  console.log(`Added ${task.id}: ${task.title}`);
}

async function cmdLink(positional: string[], flags: Record<string, string | true>) {
  const id = positional[0];
  if (!id) throw new Error('Usage: link <TASK-ID> [--repo path] [--since YYYY-MM-DD] [--until YYYY-MM-DD]');
  const store = new TaskStore(TASKS);
  const task = await store.get(id);
  if (!task) throw new Error(`Task ${id} not found`);
  // Resolve relative --repo against the caller's cwd (npm sets INIT_CWD), not the npm package root.
  const callerCwd = process.env.INIT_CWD ?? process.cwd();
  const repo = (flags.repo as string) ? path.resolve(callerCwd, flags.repo as string) : callerCwd;
  const git = new GitAdapter({ repoPath: repo });
  const evidence = await git.linkTasks([task], { since: flags.since as string, until: flags.until as string });
  const evStore = new EvidenceStore(EVIDENCE);
  const existing = await evStore.list(task.id);
  const existingShas = new Set(existing.filter(e => e.evidence.kind === 'commit').map(e => (e.evidence as any).sha));
  let added = 0;
  for (const te of evidence) {
    for (const ev of te.evidence) {
      if (ev.kind === 'commit' && !existingShas.has(ev.sha)) {
        await evStore.add(task.id, ev);
        added++;
      }
    }
  }
  console.log(`Linked ${added} new commit(s) to ${task.id}`);
}

async function cmdEvidence(positional: string[], flags: Record<string, string | true>) {
  const kind = positional[0];
  const id = positional[1];
  if (!kind || !id) throw new Error('Usage: evidence <test|screenshot|artifact> <TASK-ID> [-- <args>]');
  const store = new TaskStore(TASKS);
  const task = await store.get(id);
  if (!task) throw new Error(`Task ${id} not found`);
  const evStore = new EvidenceStore(EVIDENCE);
  const assetStore = new AssetStore(ASSETS);

  if (kind === 'test') {
    const cmd = (flags.cmd as string) ?? 'npm';
    const args = (flags.args as string) ? (flags.args as string).split(' ') : ['test'];
    const adapter = new TestAdapter({ cwd: process.env.INIT_CWD ?? process.cwd() });
    const ev = await adapter.run(cmd, args);
    await evStore.add(task.id, ev);
    console.log(`Test evidence for ${task.id}: ${ev.passed} passed, ${ev.failed} failed, ${ev.skipped} skipped (${ev.durationMs}ms)`);
  } else if (kind === 'screenshot') {
    const src = flags.path as string;
    if (!src) throw new Error('Usage: evidence screenshot <TASK-ID> --path <file> [--caption text]');
    const ev = await assetStore.addScreenshot(task.id, src, flags.caption as string | undefined);
    await evStore.add(task.id, ev);
    console.log(`Screenshot stored for ${task.id}: ${ev.path}`);
  } else if (kind === 'artifact') {
    const src = flags.path as string;
    if (!src) throw new Error('Usage: evidence artifact <TASK-ID> --path <file> --label <label>');
    const ev = await assetStore.addArtifact(task.id, src, (flags.label as string) ?? 'artifact');
    await evStore.add(task.id, ev);
    console.log(`Artifact stored for ${task.id}: ${ev.path}`);
  } else {
    throw new Error(`Unknown evidence kind: ${kind}`);
  }
}


async function buildReport(weekArg: string | true | undefined) {
  const { isoYear, isoWeek } = parseWeek(weekArg);
  const store = new TaskStore(TASKS);
  const evStore = new EvidenceStore(EVIDENCE);
  const tasks = await store.list();
  const entries = await evStore.list();
  const byTask = new Map<string, Evidence[]>();
  for (const e of entries) {
    if (!byTask.has(e.taskId)) byTask.set(e.taskId, []);
    byTask.get(e.taskId)!.push(e.evidence);
  }
  const assetEntries = await new AssetStore(ASSETS).list();
  for (const a of assetEntries) {
    const existing = byTask.get(a.taskId) ?? [];
    const dup = existing.some(e => e.kind === a.evidence.kind && (e as any).path === (a.evidence as any).path);
    if (!dup) {
      if (!byTask.has(a.taskId)) byTask.set(a.taskId, []);
      byTask.get(a.taskId)!.push(a.evidence);
    }
  }
  const evidence = [...byTask.entries()].map(([taskId, evs]) => ({ taskId, evidence: evs }));
  const report = buildWeeklyReport(tasks, evidence, isoYear, isoWeek);
  return { report, isoYear, isoWeek };
}

async function cmdExport(positional: string[], flags: Record<string, string | true>) {
  const weekArg = (flags.week as string) ?? positional[0] ?? 'current';
  const format = ((flags.format as string) ?? 'markdown').toLowerCase();
  if (format !== 'markdown' && format !== 'md' && format !== 'html') {
    throw new Error('Usage: export [week] --format markdown|html [--out file]');
  }
  const { report } = await buildReport(weekArg);
  if (report.summary.totalTasks === 0) {
    console.error('Hint: no tasks in this week. Run `npm run demo` to seed demo data, or `npm run cli -- add "<title>"` to add one.');
  }
  const isHtml = format === 'html';
  const content = isHtml ? renderHtml(report) : renderNarrative(report);
  const out = flags.out as string | undefined;
  const { promises: fs } = await import('node:fs');
  if (out) {
    await fs.writeFile(out, content);
    console.log(`Exported ${isHtml ? 'HTML' : 'Markdown'} report to ${out}`);
  } else {
    const weekLabel = `${report.isoYear}-W${String(report.isoWeek).padStart(2, '0')}`;
    const outPath = `weekly-outcome-${weekLabel}.${isHtml ? 'html' : 'md'}`;
    await fs.writeFile(outPath, content);
    console.log(`Exported ${isHtml ? 'HTML' : 'Markdown'} report to ${outPath}`);
  }
}

async function cmdReport(positional: string[], flags: Record<string, string | true>) {
  const weekArg = (flags.week as string) ?? positional[0] ?? 'current';
  const { report } = await buildReport(weekArg);
  if (report.summary.totalTasks === 0) {
    console.error('Hint: no tasks in this week. Run `npm run demo` to seed demo data, or `npm run cli -- add "<title>"` to add one.');
  }
  const md = renderNarrative(report);
  const out = flags.out as string | undefined;
  if (out) {
    const { promises: fs } = await import('node:fs');
    await fs.writeFile(out, md);
    console.log(`Report written to ${out}`);
  } else {
    console.log(md);
  }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest);
  switch (cmd) {
    case 'add': return await cmdAdd(positional, flags);
    case 'link': return await cmdLink(positional, flags);
    case 'evidence': return await cmdEvidence(positional, flags);
    case 'report': return await cmdReport(positional, flags);
    case 'export': return await cmdExport(positional, flags);
    case 'list': {
      const store = new TaskStore(TASKS);
      for (const t of await store.list()) console.log(`${t.id} [${t.status}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`);
      return;
    }
    default:
      console.error('Usage: outcomelog <add|link|evidence|report|export|list> ...');
      process.exit(cmd ? 1 : 0);
  }
}

main().catch((err) => { console.error(`Error: ${err.message}`); process.exit(1); });
