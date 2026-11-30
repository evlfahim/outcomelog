import { useEffect, useState } from 'react';

interface WeekData {
  report: {
    isoYear: number; isoWeek: number; weekStart: string; weekEnd: string;
    tasks: any[]; evidence: any[];
    summary: { totalTasks: number; doneTasks: number; commits: number; testsPassed: number; testsFailed: number; screenshots: number };
  };
  current: { isoYear: number; isoWeek: number };
  allTasks: any[];
}

export default function App() {
  const [week, setWeek] = useState('current');
  const [data, setData] = useState<WeekData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/week?week=${encodeURIComponent(week)}`)
      .then(r => r.json())
      .then(setData)
      .catch(e => setError(String(e)));
  }, [week]);

  const r = data?.report;
  return (
    <div className="app">
      <header>
        <h1>OutcomeLog</h1>
        <div className="week-picker">
          <label>Week <input value={week} onChange={e => setWeek(e.target.value)} placeholder="current" /></label>
          <button onClick={() => setWeek('current')}>This week</button>
        </div>
      </header>
      {error && <div className="error">{error}</div>}
      {!data && !error && <div className="muted">Loading…</div>}
      {r && (
        <>
          <section className="hero">
            <h2>{r.isoYear}-W{String(r.isoWeek).padStart(2, '0')}</h2>
            <div className="range">{r.weekStart} → {r.weekEnd}</div>
            <div className="stats">
              <Stat label="Tasks done" value={`${r.summary.doneTasks}/${r.summary.totalTasks}`} />
              <Stat label="Commits" value={r.summary.commits} />
              <Stat label="Tests passed" value={r.summary.testsPassed} />
              <Stat label="Tests failed" value={r.summary.testsFailed} />
              <Stat label="Screenshots" value={r.summary.screenshots} />
            </div>
          </section>
          <section className="tasks">
            {r.tasks.length === 0 && <div className="muted">No tasks this week.</div>}
            {r.tasks.map(t => (
              <TaskCard key={t.id} task={t} evidence={r.evidence.find(e => e.taskId === t.id)?.evidence ?? []} />
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return <div className="stat"><div className="stat-value">{value}</div><div className="stat-label">{label}</div></div>;
}

function TaskCard({ task, evidence }: { task: any; evidence: any[] }) {
  return (
    <article className="task">
      <div className="task-head">
        <span className="task-id">{task.id}</span>
        <h3>{task.title}</h3>
        <span className={`badge status-${task.status}`}>{task.status}</span>
      </div>
      {task.dueDate && <div className="muted">Due {task.dueDate}</div>}
      {evidence.length === 0 && <div className="muted">No evidence yet.</div>}
      <ul className="evidence">
        {evidence.map((e, i) => <li key={i}>{renderEvidence(e)}</li>)}
      </ul>
    </article>
  );
}

function renderEvidence(e: any) {
  switch (e.kind) {
    case 'commit': return <><span className="tag">commit</span> <code>{e.sha.slice(0, 7)}</code> {e.message}</>;
    case 'test': return <><span className="tag">tests</span> {e.passed} passed · {e.failed} failed · {e.skipped} skipped · {e.durationMs}ms</>;
    case 'screenshot': return <><span className="tag">screenshot</span> <img className="shot" src={`/assets/${e.path}`} alt={e.caption ?? 'screenshot'} /> {e.caption}</>;
    case 'artifact': return <><span className="tag">artifact</span> {e.label} <code>{e.path}</code></>;
    default: return <>{JSON.stringify(e)}</>;
  }
}
