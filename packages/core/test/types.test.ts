import { describe, it, expect } from 'vitest';
import { isoWeekOf, weekStartEnd, isTaskInWeek, type Task, type Evidence } from '../src/index';

describe('isoWeekOf', () => {
  it('computes ISO week for a known date', () => {
    // 2026-11-30 is a Monday; ISO week 49
    const { isoYear, isoWeek } = isoWeekOf(new Date(2026, 10, 30));
    expect(isoYear).toBe(2026);
    expect(isoWeek).toBe(49);
  });
  it('handles year boundary', () => {
    const { isoYear, isoWeek } = isoWeekOf(new Date(2026, 0, 1));
    expect(isoYear).toBe(2026);
    expect(isoWeek).toBe(1);
  });
});

describe('weekStartEnd', () => {
  it('returns Monday-Sunday range', () => {
    const { start, end } = weekStartEnd(2026, 49);
    expect(start).toBe('2026-11-30');
    expect(end).toBe('2026-12-06');
  });
});

describe('isTaskInWeek', () => {
  const task: Task = { id: 'TASK-1', title: 'x', status: 'todo', createdAt: '2026-11-25', dueDate: '2026-11-26' };
  it('matches by dueDate', () => {
    expect(isTaskInWeek(task, 2026, 48)).toBe(true);
    expect(isTaskInWeek(task, 2026, 49)).toBe(false);
  });
});

describe('types', () => {
  it('accepts evidence shapes', () => {
    const ev: Evidence[] = [
      { kind: 'commit', sha: 'abc', message: 'm', author: 'a', date: '2026-11-25' },
      { kind: 'test', command: 'npm test', passed: 3, failed: 1, skipped: 0, durationMs: 100, ranAt: '2026-11-25' },
      { kind: 'screenshot', path: 'shots/a.png', takenAt: '2026-11-25' },
      { kind: 'artifact', path: 'out/a.pdf', label: 'report', addedAt: '2026-11-25' },
    ];
    expect(ev).toHaveLength(4);
  });
});
