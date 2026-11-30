import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const CLI = path.resolve(__dirname, '../src/cli.ts');

let home: string;
let cwd: string;

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'outcomelog-home-'));
  cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'outcomelog-cwd-'));
});

afterEach(async () => {
  await fs.rm(home, { recursive: true, force: true });
  await fs.rm(cwd, { recursive: true, force: true });
});

async function run(args: string[]) {
  return execFileAsync('npx', ['tsx', CLI, ...args], {
    cwd,
    env: { ...process.env, OUTCOMELOG_HOME: home },
  });
}

describe('CLI', () => {
  it('add creates a task and list shows it', async () => {
    const { stdout } = await run(['add', 'Write docs', '--due', '2026-12-01']);
    expect(stdout).toContain('Added TASK-1');
    const list = await run(['list']);
    expect(list.stdout).toContain('TASK-1');
    expect(list.stdout).toContain('Write docs');
  });

  it('evidence test stores test evidence', async () => {
    await run(['add', 'Test task']);
    const { stdout } = await run(['evidence', 'test', 'TASK-1', '--cmd', 'node', '--args', '-e "console.log(\'Tests 1 passed\')"']);
    expect(stdout).toContain('Test evidence for TASK-1');
  });

  it('report renders markdown for current week', async () => {
    await run(['add', 'Weekly task']);
    const { stdout } = await run(['report']);
    expect(stdout).toContain('# Weekly Outcome');
    expect(stdout).toContain('Weekly task');
  });
});

describe('export', () => {
  it('exports markdown and html', async () => {
    await run(['add', 'Export task']);
    const md = await run(['export', '--format', 'markdown', '--out', path.join(home, 'r.md')]);
    expect(md.stdout).toContain('Exported Markdown');
    const mdContent = await fs.readFile(path.join(home, 'r.md'), 'utf8');
    expect(mdContent).toContain('# Weekly Outcome');
    const html = await run(['export', '--format', 'html', '--out', path.join(home, 'r.html')]);
    expect(html.stdout).toContain('Exported HTML');
    const htmlContent = await fs.readFile(path.join(home, 'r.html'), 'utf8');
    expect(htmlContent).toContain('<!doctype html>');
    expect(htmlContent).toContain('Export task');
  });
});
