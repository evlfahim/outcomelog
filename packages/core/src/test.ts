import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { TestEvidence } from './types';

const execFileAsync = promisify(execFile);

export interface TestRunResult {
  passed: number;
  failed: number;
  skipped: number;
}

/** Parse a test runner's human-readable summary (e.g. vitest) into counts. */
export function parseTestOutput(output: string): TestRunResult {
  // Prefer the "Tests" summary line; fall back to whole output.
  const lines = output.split('\n');
  const testsLine = lines.find(l => /\bTests\b/i.test(l)) ?? output;
  const passed = matchCount(testsLine, /(\d+)\s+passed/i);
  const failed = matchCount(testsLine, /(\d+)\s+failed/i);
  const skipped = matchCount(testsLine, /(\d+)\s+skipped/i);
  return { passed, failed, skipped };
}

function matchCount(output: string, re: RegExp): number {
  const m = output.match(re);
  return m ? parseInt(m[1], 10) : 0;
}

export interface TestAdapterOptions {
  cwd?: string;
  exec?: (cmd: string, args: string[]) => Promise<{ stdout: string; stderr: string; code: number }>;
}

export class TestAdapter {
  private cwd: string;
  private exec: (cmd: string, args: string[]) => Promise<{ stdout: string; stderr: string; code: number }>;

  constructor(opts: TestAdapterOptions = {}) {
    this.cwd = opts.cwd ?? process.cwd();
    this.exec = opts.exec ?? (async (cmd, args) => {
      try {
        const { stdout, stderr } = await execFileAsync(cmd, args, { cwd: this.cwd, maxBuffer: 16 * 1024 * 1024 });
        return { stdout, stderr, code: 0 };
      } catch (err: any) {
        return { stdout: err.stdout ?? '', stderr: err.stderr ?? '', code: err.code ?? 1 };
      }
    });
  }

  /** Run a test command and return a TestEvidence summary. */
  async run(command: string, args: string[] = []): Promise<TestEvidence> {
    const started = Date.now();
    const { stdout, stderr, code } = await this.exec(command, args);
    const durationMs = Date.now() - started;
    const output = `${stdout}\n${stderr}`;
    const parsed = parseTestOutput(output);
    // If the runner printed no counts but exited non-zero, count one failure.
    if (parsed.passed === 0 && parsed.failed === 0 && parsed.skipped === 0 && code !== 0) {
      parsed.failed = 1;
    }
    return {
      kind: 'test',
      command: [command, ...args].join(' '),
      passed: parsed.passed,
      failed: parsed.failed,
      skipped: parsed.skipped,
      durationMs,
      ranAt: new Date().toISOString(),
    };
  }
}
