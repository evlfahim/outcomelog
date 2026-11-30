import http from 'node:http';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  TaskStore, EvidenceStore, AssetStore, buildWeeklyReport, currentWeek, isoWeekOf,
  type Task, type Evidence, type TaskEvidence,
} from '@outcomelog/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.OUTCOMELOG_HOME ?? path.resolve(process.cwd(), '.outcomelog');
const TASKS = path.join(ROOT, 'tasks.json');
const EVIDENCE = path.join(ROOT, 'evidence.json');
const ASSETS = path.join(ROOT, 'assets');
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT ?? 4173);

const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
};

async function loadWeek(weekArg: string | null) {
  let week = currentWeek();
  if (weekArg && weekArg !== 'current') {
    const m = weekArg.match(/^(\d{4})-W(\d{1,2})$/i);
    if (!m) throw new HttpError(400, `Invalid week "${weekArg}". Expected format YYYY-Www (e.g. 2026-W48).`);
    const isoYear = parseInt(m[1], 10);
    const isoWeek = parseInt(m[2], 10);
    if (isoWeek < 1 || isoWeek > 53) throw new HttpError(400, `Invalid week "${weekArg}": week must be 1-53.`);
    week = { isoYear, isoWeek };
  }
  const store = new TaskStore(TASKS);
  const evStore = new EvidenceStore(EVIDENCE);
  const tasks = await store.list();
  const entries = await evStore.list();
  const byTask = new Map<string, Evidence[]>();
  for (const e of entries) {
    if (!byTask.has(e.taskId)) byTask.set(e.taskId, []);
    byTask.get(e.taskId)!.push(e.evidence);
  }
  const evidence: TaskEvidence[] = [...byTask.entries()].map(([taskId, ev]) => ({ taskId, evidence: ev }));
  const report = buildWeeklyReport(tasks, evidence, week.isoYear, week.isoWeek);
  return { report, current: currentWeek(), allTasks: tasks };
}

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/api/week') {
      const data = await loadWeek(url.searchParams.get('week'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      const rel = decodeURIComponent(url.pathname.slice('/assets/'.length));
      const file = path.join(ASSETS, rel);
      if (!file.startsWith(ASSETS)) { res.writeHead(403); res.end(); return; }
      let data: Buffer;
      try { data = await fs.readFile(file); }
      catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
      res.end(data);
      return;
    }
    // static
    let file = path.join(DIST, url.pathname === '/' ? 'index.html' : url.pathname);
    try { await fs.access(file); } catch { file = path.join(DIST, 'index.html'); }
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch (err: any) {
    const status = err instanceof HttpError ? err.status : 500;
    res.writeHead(status, { 'Content-Type': 'text/plain' });
    res.end(String(err?.message ?? err));
  }
});

server.on('error', (err: any) => {
  if (err?.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set PORT to a different port (e.g. PORT=4174 npm run web).`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => console.log(`OutcomeLog web on http://localhost:${PORT}`));
