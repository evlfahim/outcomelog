import { describe, it, expect } from 'vitest';
import { parseTestOutput, TestAdapter } from '../src/index';

describe('parseTestOutput', () => {
  it('parses vitest-style summary', () => {
    const out = ' Test Files  2 passed (2)\n      Tests  10 passed | 2 failed | 1 skipped (13)';
    expect(parseTestOutput(out)).toEqual({ passed: 10, failed: 2, skipped: 1 });
  });
  it('returns zeros on unparseable output', () => {
    expect(parseTestOutput('nothing here')).toEqual({ passed: 0, failed: 0, skipped: 0 });
  });
});

describe('TestAdapter', () => {
  it('builds TestEvidence from a fake runner', async () => {
    const adapter = new TestAdapter({
      exec: async () => ({ stdout: 'Tests  5 passed | 1 failed (6)', stderr: '', code: 1 }),
    });
    const ev = await adapter.run('npm', ['test']);
    expect(ev.kind).toBe('test');
    expect(ev.passed).toBe(5);
    expect(ev.failed).toBe(1);
    expect(ev.command).toBe('npm test');
    expect(ev.durationMs).toBeGreaterThanOrEqual(0);
    expect(ev.ranAt).toBeTruthy();
  });

  it('counts one failure when runner exits non-zero without counts', async () => {
    const adapter = new TestAdapter({
      exec: async () => ({ stdout: '', stderr: 'boom', code: 1 }),
    });
    const ev = await adapter.run('false', []);
    expect(ev.failed).toBe(1);
  });

  it('runs a real command', async () => {
    const adapter = new TestAdapter();
    const ev = await adapter.run('node', ['-e', 'console.log("Tests  3 passed | 1 failed (4)")']);
    expect(ev.passed).toBe(3);
    expect(ev.failed).toBe(1);
  });
});
