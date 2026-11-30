import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extractTaskId, parseGitLog, linkCommitsToTasks, GitAdapter } from '../src/index';
import type { Task } from '../src/index';

describe('extractTaskId', () => {
  it('extracts task id from commit message', () => {
    expect(extractTaskId('feat: add login (TASK-123)')).toBe('TASK-123');
    expect(extractTaskId('TASK-7 fix bug')).toBe('TASK-7');
    expect(extractTaskId('no id here')).toBeNull();
  });
});

describe('parseGitLog', () => {
  it('parses NUL-delimited lines', () => {
    const out = 'abc123\x00Alice\x002026-11-30T10:00:00+00:00\x00feat: x\ndef456\x00Bob\x002026-11-29T10:00:00+00:00\x00fix: y';
    const commits = parseGitLog(out);
    expect(commits).toHaveLength(2);
    expect(commits[0]).toMatchObject({ sha: 'abc123', author: 'Alice', message: 'feat: x' });
  });
});

describe('linkCommitsToTasks', () => {
  it('links commits to matching tasks', () => {
    const tasks: Task[] = [
      { id: 'TASK-1', title: 'a', status: 'todo', createdAt: '2026-11-30' },
      { id: 'TASK-2', title: 'b', status: 'todo', createdAt: '2026-11-30' },
    ];
    const commits = [
      { sha: 's1', message: 'TASK-1 first', author: 'a', date: '2026-11-30' },
      { sha: 's2', message: 'TASK-1 second', author: 'a', date: '2026-11-30' },
      { sha: 's3', message: 'TASK-2 other', author: 'a', date: '2026-11-30' },
      { sha: 's4', message: 'unrelated', author: 'a', date: '2026-11-30' },
    ];
    const result = linkCommitsToTasks(commits, tasks);
    expect(result).toHaveLength(2);
    expect(result.find(r => r.taskId === 'TASK-1')!.evidence).toHaveLength(2);
    expect(result.find(r => r.taskId === 'TASK-2')!.evidence).toHaveLength(1);
  });
});

describe('GitAdapter (real repo)', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'outcomelog-git-'));
    const run = (args: string[]) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
    run(['init', '-q']);
    run(['config', 'user.email', 't@t']);
    run(['config', 'user.name', 'T']);
    run(['config', 'commit.gpgsign', 'false']);
    require('node:fs').writeFileSync(join(dir, 'a.txt'), 'a');
    run(['add', 'a.txt']);
    run(['commit', '-q', '-m', 'TASK-1 initial commit']);
    require('node:fs').writeFileSync(join(dir, 'b.txt'), 'b');
    run(['add', 'b.txt']);
    run(['commit', '-q', '-m', 'TASK-2 second commit']);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('lists commits and links tasks', async () => {
    const adapter = new GitAdapter({ repoPath: dir });
    const commits = await adapter.listCommits();
    expect(commits.length).toBe(2);
    const tasks: Task[] = [
      { id: 'TASK-1', title: 'a', status: 'todo', createdAt: '2026-11-30' },
      { id: 'TASK-2', title: 'b', status: 'todo', createdAt: '2026-11-30' },
    ];
    const linked = await adapter.linkTasks(tasks);
    expect(linked).toHaveLength(2);
    expect(linked[0].evidence[0]).toMatchObject({ kind: 'commit' });
  });
});
