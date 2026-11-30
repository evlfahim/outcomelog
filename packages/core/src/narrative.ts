import type { Task, TaskEvidence, WeeklyReport, Evidence } from './types';
import { isoWeekOf, weekStartEnd, isTaskInWeek } from './isoWeek';

export function buildWeeklyReport(
  tasks: Task[],
  evidence: TaskEvidence[],
  isoYear: number,
  isoWeek: number,
): WeeklyReport {
  const { start, end } = weekStartEnd(isoYear, isoWeek);
  const weekTasks = tasks.filter((t) => isTaskInWeek(t, isoYear, isoWeek));
  const taskIds = new Set(weekTasks.map((t) => t.id));
  const weekEvidence = evidence.filter((e) => taskIds.has(e.taskId));

  let commits = 0, testsPassed = 0, testsFailed = 0, screenshots = 0;
  for (const te of weekEvidence) {
    for (const ev of te.evidence) {
      if (ev.kind === 'commit') commits++;
      else if (ev.kind === 'test') { testsPassed += ev.passed; testsFailed += ev.failed; }
      else if (ev.kind === 'screenshot') screenshots++;
    }
  }

  return {
    isoYear,
    isoWeek,
    weekStart: start,
    weekEnd: end,
    tasks: weekTasks,
    evidence: weekEvidence,
    summary: {
      totalTasks: weekTasks.length,
      doneTasks: weekTasks.filter((t) => t.status === 'done').length,
      commits,
      testsPassed,
      testsFailed,
      screenshots,
    },
  };
}

export function currentWeek(): { isoYear: number; isoWeek: number } {
  return isoWeekOf(new Date());
}

export function renderNarrative(report: WeeklyReport): string {
  const lines: string[] = [];
  lines.push(`# Weekly Outcome — ${report.isoYear}-W${String(report.isoWeek).padStart(2, '0')}`);
  lines.push('');
  lines.push(`${report.weekStart} → ${report.weekEnd}`);
  lines.push('');
  const s = report.summary;
  lines.push(`**${s.doneTasks}/${s.totalTasks} tasks done** · ${s.commits} commits · ${s.testsPassed} tests passed (${s.testsFailed} failed) · ${s.screenshots} screenshots`);
  lines.push('');
  for (const task of report.tasks) {
    lines.push(`## ${task.id}: ${task.title} (${task.status})`);
    const ev = report.evidence.find((e) => e.taskId === task.id);
    if (!ev || ev.evidence.length === 0) {
      lines.push('- No evidence yet.');
    } else {
      for (const e of ev.evidence) lines.push(`- ${describeEvidence(e)}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function describeEvidence(e: Evidence): string {
  switch (e.kind) {
    case 'commit': return `commit ${e.sha.slice(0, 7)} — ${e.message}`;
    case 'test': return `tests: ${e.passed} passed, ${e.failed} failed, ${e.skipped} skipped (${e.durationMs}ms)`;
    case 'screenshot': return `screenshot: ${e.path}${e.caption ? ` — ${e.caption}` : ''}`;
    case 'artifact': return `artifact: ${e.label} (${e.path})`;
  }
}
