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

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderHtml(report: WeeklyReport): string {
  const s = report.summary;
  const weekLabel = `${report.isoYear}-W${String(report.isoWeek).padStart(2, '0')}`;
  const taskBlocks = report.tasks.map((task) => {
    const ev = report.evidence.find((e) => e.taskId === task.id);
    const items = !ev || ev.evidence.length === 0
      ? '<li class="muted">No evidence yet.</li>'
      : ev.evidence.map((e) => `<li>${esc(describeEvidence(e))}</li>`).join('');
    return `<section class="task"><h2>${esc(task.id)}: ${esc(task.title)} <span class="status status-${esc(task.status)}">${esc(task.status)}</span></h2><ul>${items}</ul></section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekly Outcome — ${esc(weekLabel)}</title>
<style>
body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fafafa}
h1{font-size:1.6rem}.muted{color:#888}.status{font-size:.7rem;padding:.15rem .5rem;border-radius:1rem;background:#eee;vertical-align:middle}
.stats{display:flex;gap:1rem;flex-wrap:wrap;margin:1rem 0}.stat{background:#fff;border:1px solid #e5e5e5;border-radius:.5rem;padding:.75rem 1rem;min-width:110px}
.stat b{display:block;font-size:1.4rem}.task{background:#fff;border:1px solid #e5e5e5;border-radius:.5rem;padding:1rem;margin:.75rem 0}
.task h2{font-size:1rem;margin:0 0 .5rem}ul{margin:0;padding-left:1.25rem}
</style>
</head>
<body>
<h1>Weekly Outcome — ${esc(weekLabel)}</h1>
<p class="muted">${esc(report.weekStart)} → ${esc(report.weekEnd)}</p>
<div class="stats">
<div class="stat"><b>${s.doneTasks}/${s.totalTasks}</b>tasks done</div>
<div class="stat"><b>${s.commits}</b>commits</div>
<div class="stat"><b>${s.testsPassed}</b>tests passed</div>
<div class="stat"><b>${s.testsFailed}</b>tests failed</div>
<div class="stat"><b>${s.screenshots}</b>screenshots</div>
</div>
${taskBlocks || '<p class="muted">No tasks this week.</p>'}
</body>
</html>
`;
}
