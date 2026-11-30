import { describe, it, expect } from 'vitest';
import { buildWeeklyReport, renderNarrative, currentWeek } from '../src/narrative';
import type { Task, TaskEvidence } from '../src/types';

const task = (id: string, createdAt: string, status: Task['status'] = 'todo'): Task => ({
  id, title: `Task ${id}`, status, createdAt,
});

describe('buildWeeklyReport', () => {
  it('filters tasks and evidence to the ISO week and summarizes', () => {
    const tasks = [
      task('TASK-1', '2026-11-30', 'done'),
      task('TASK-2', '2026-11-30', 'todo'),
      task('TASK-3', '2026-12-20', 'done'),
    ];
    const evidence: TaskEvidence[] = [
      { taskId: 'TASK-1', evidence: [
        { kind: 'commit', sha: 'abcdef123456', message: 'fix', author: 'a', date: '2026-11-30' },
        { kind: 'test', command: 'npm test', passed: 5, failed: 1, skipped: 0, durationMs: 100, ranAt: '2026-11-30' },
        { kind: 'screenshot', path: 'files/TASK-1/a.png', takenAt: '2026-11-30' },
      ]},
      { taskId: 'TASK-2', evidence: [
        { kind: 'test', command: 'npm test', passed: 2, failed: 0, skipped: 1, durationMs: 50, ranAt: '2026-11-30' },
      ]},
      { taskId: 'TASK-3', evidence: [
        { kind: 'commit', sha: '999', message: 'x', author: 'a', date: '2026-12-20' },
      ]},
    ];
    const { isoYear, isoWeek } = currentWeek();
    // Use a fixed week instead: 2026-W49 contains 2026-11-30
    const report = buildWeeklyReport(tasks, evidence, 2026, 49);
    expect(report.weekStart).toBe('2026-11-30');
    expect(report.weekEnd).toBe('2026-12-06');
    expect(report.summary.totalTasks).toBe(2);
    expect(report.summary.doneTasks).toBe(1);
    expect(report.summary.commits).toBe(1);
    expect(report.summary.testsPassed).toBe(7);
    expect(report.summary.testsFailed).toBe(1);
    expect(report.summary.screenshots).toBe(1);
    expect(report.evidence.map((e) => e.taskId).sort()).toEqual(['TASK-1', 'TASK-2']);
  });

  it('renders a markdown narrative', () => {
    const tasks = [task('TASK-1', '2026-11-30', 'done')];
    const evidence: TaskEvidence[] = [{ taskId: 'TASK-1', evidence: [
      { kind: 'commit', sha: 'abcdef123456', message: 'fix bug', author: 'a', date: '2026-11-30' },
    ]}];
    const report = buildWeeklyReport(tasks, evidence, 2026, 49);
    const md = renderNarrative(report);
    expect(md).toContain('# Weekly Outcome — 2026-W49');
    expect(md).toContain('TASK-1');
    expect(md).toContain('commit abcdef1');
  });
});
