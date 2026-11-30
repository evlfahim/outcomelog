export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'blocked';

export interface Task {
  id: string;            // e.g. "TASK-123"
  title: string;
  status: TaskStatus;
  createdAt: string;     // ISO date
  dueDate?: string;      // ISO date
  branch?: string;
  notes?: string;
}

export type EvidenceKind = 'commit' | 'test' | 'screenshot' | 'artifact';

export interface CommitEvidence {
  kind: 'commit';
  sha: string;
  message: string;
  author: string;
  date: string; // ISO
}

export interface TestEvidence {
  kind: 'test';
  command: string;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  ranAt: string; // ISO
}

export interface ScreenshotEvidence {
  kind: 'screenshot';
  path: string;   // relative to asset store
  caption?: string;
  takenAt: string; // ISO
}

export interface ArtifactEvidence {
  kind: 'artifact';
  path: string;
  label: string;
  addedAt: string; // ISO
}

export type Evidence = CommitEvidence | TestEvidence | ScreenshotEvidence | ArtifactEvidence;

export interface TaskEvidence {
  taskId: string;
  evidence: Evidence[];
}

export interface WeeklyReport {
  isoYear: number;
  isoWeek: number;
  weekStart: string; // ISO date (Monday)
  weekEnd: string;   // ISO date (Sunday)
  tasks: Task[];
  evidence: TaskEvidence[];
  summary: {
    totalTasks: number;
    doneTasks: number;
    commits: number;
    testsPassed: number;
    testsFailed: number;
    screenshots: number;
  };
}
