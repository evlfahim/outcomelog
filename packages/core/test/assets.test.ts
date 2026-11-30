import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AssetStore } from '../src/index';

let tmp: string;
let store: AssetStore;

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'outcomelog-assets-'));
  store = new AssetStore(path.join(tmp, 'store'));
});
afterEach(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

describe('AssetStore', () => {
  it('adds a screenshot and persists manifest', async () => {
    const src = path.join(tmp, 'shot.png');
    await fs.writeFile(src, 'fake-png-bytes');
    const ev = await store.addScreenshot('TASK-1', src, 'home screen');
    expect(ev.kind).toBe('screenshot');
    expect(ev.caption).toBe('home screen');
    const abs = await store.resolve(ev.path);
    expect(await fs.readFile(abs, 'utf8')).toBe('fake-png-bytes');
    const list = await store.list('TASK-1');
    expect(list).toHaveLength(1);
  });

  it('adds an artifact and lists across tasks', async () => {
    const src = path.join(tmp, 'report.pdf');
    await fs.writeFile(src, 'pdf');
    await store.addArtifact('TASK-1', src, 'report');
    await store.addArtifact('TASK-2', src, 'report');
    const all = await store.list();
    expect(all).toHaveLength(2);
    expect(all.map(a => a.taskId).sort()).toEqual(['TASK-1', 'TASK-2']);
  });

  it('returns empty manifest when missing', async () => {
    expect(await store.list()).toEqual([]);
  });

  it('rejects non-file sources', async () => {
    await expect(store.addScreenshot('TASK-1', tmp)).rejects.toThrow();
  });
});
