import * as vscode from 'vscode';
import * as path from 'node:path';
import {
  TaskStore,
  EvidenceStore,
  buildWeeklyReport,
  renderNarrative,
  currentWeek,
  GitAdapter,
  type Task,
} from '@outcomelog/core';

function outcomelogHome(): string {
  return process.env.OUTCOMELOG_HOME ?? path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd(), '.outcomelog');
}

async function showWeeklyReport(): Promise<void> {
  const home = outcomelogHome();
  const tasks = await new TaskStore(path.join(home, 'tasks.json')).list();
  const entries = await new EvidenceStore(path.join(home, 'evidence.json')).list();
  const byTask = new Map<string, import('@outcomelog/core').Evidence[]>();
  for (const e of entries) {
    if (!byTask.has(e.taskId)) byTask.set(e.taskId, []);
    byTask.get(e.taskId)!.push(e.evidence);
  }
  const evidence = [...byTask.entries()].map(([taskId, evs]) => ({ taskId, evidence: evs }));
  const { isoYear, isoWeek } = currentWeek();
  const report = buildWeeklyReport(tasks, evidence, isoYear, isoWeek);
  const markdown = renderNarrative(report);
  const doc = await vscode.workspace.openTextDocument({ content: markdown, language: 'markdown' });
  await vscode.window.showTextDocument(doc, { preview: true });
}

async function addTask(): Promise<void> {
  const title = await vscode.window.showInputBox({ prompt: 'Task title' });
  if (!title) return;
  const home = outcomelogHome();
  const store = new TaskStore(path.join(home, 'tasks.json'));
  const id = await store.nextId();
  const task: Task = { id, title, status: 'todo', createdAt: new Date().toISOString() };
  await store.add(task);
  vscode.window.showInformationMessage(`OutcomeLog: added ${id}`);
}

async function linkCommits(): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) { vscode.window.showErrorMessage('OutcomeLog: no workspace folder'); return; }
  const home = outcomelogHome();
  const store = new TaskStore(path.join(home, 'tasks.json'));
  const tasks = await store.list();
  const adapter = new GitAdapter({ repoPath: root });
  const linked = await adapter.linkTasks(tasks);
  const evStore = new EvidenceStore(path.join(home, 'evidence.json'));
  for (const te of linked) {
    for (const ev of te.evidence) await evStore.add(te.taskId, ev);
  }
  vscode.window.showInformationMessage(`OutcomeLog: linked ${linked.length} task(s) to commits`);
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('outcomelog.showWeeklyReport', showWeeklyReport),
    vscode.commands.registerCommand('outcomelog.addTask', addTask),
    vscode.commands.registerCommand('outcomelog.linkCommits', linkCommits),
  );
}

export function deactivate(): void {}
