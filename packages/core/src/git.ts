import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CommitEvidence, Task, TaskEvidence } from './types';

const execFileAsync = promisify(execFile);

export interface RawCommit {
  sha: string;
  message: string;
  author: string;
  date: string; // ISO
}

const TASK_ID_RE = /\b(TASK-\d+)\b/i;

export function extractTaskId(message: string): string | null {
  const m = message.match(TASK_ID_RE);
  return m ? m[1].toUpperCase() : null;
}

export function parseGitLog(output: string): RawCommit[] {
  const commits: RawCommit[] = [];
  for (const line of output.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('\x00');
    if (parts.length < 4) continue;
    const [sha, author, date, ...msgParts] = parts;
    commits.push({ sha, author, date, message: msgParts.join('\x00') });
  }
  return commits;
}

export function linkCommitsToTasks(commits: RawCommit[], tasks: Task[]): TaskEvidence[] {
  const taskIds = new Set(tasks.map(t => t.id.toUpperCase()));
  const byTask = new Map<string, CommitEvidence[]>();
  for (const c of commits) {
    const id = extractTaskId(c.message);
    if (!id || !taskIds.has(id)) continue;
    const ev: CommitEvidence = { kind: 'commit', sha: c.sha, message: c.message, author: c.author, date: c.date };
    if (!byTask.has(id)) byTask.set(id, []);
    byTask.get(id)!.push(ev);
  }
  const result: TaskEvidence[] = [];
  for (const t of tasks) {
    const evs = byTask.get(t.id.toUpperCase());
    if (evs && evs.length) result.push({ taskId: t.id, evidence: evs });
  }
  return result;
}

export interface GitAdapterOptions {
  repoPath: string;
  exec?: (cmd: string, args: string[]) => Promise<string>;
}

export class GitAdapter {
  private repoPath: string;
  private exec: (cmd: string, args: string[]) => Promise<string>;

  constructor(opts: GitAdapterOptions) {
    this.repoPath = opts.repoPath;
    this.exec = opts.exec ?? (async (cmd, args) => {
      const { stdout } = await execFileAsync(cmd, args, { cwd: this.repoPath, maxBuffer: 16 * 1024 * 1024 });
      return stdout;
    });
  }

  async listCommits(opts: { since?: string; until?: string; max?: number } = {}): Promise<RawCommit[]> {
    const args = ['log', '--no-merges', '--pretty=format:%H%x00%an%x00%aI%x00%s'];
    if (opts.since) args.push(`--since=${opts.since}`);
    if (opts.until) args.push(`--until=${opts.until}`);
    if (opts.max) args.push(`-n`, String(opts.max));
    const out = await this.exec('git', args);
    return parseGitLog(out);
  }

  async linkTasks(tasks: Task[], opts: { since?: string; until?: string } = {}): Promise<TaskEvidence[]> {
    const commits = await this.listCommits(opts);
    return linkCommitsToTasks(commits, tasks);
  }
}
