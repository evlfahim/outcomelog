import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Task } from './types';

export interface TaskStoreData { version: 1; tasks: Task[]; }

export class TaskStore {
  constructor(private file: string) {}

  async read(): Promise<TaskStoreData> {
    try {
      const raw = await fs.readFile(this.file, 'utf8');
      const parsed = JSON.parse(raw) as TaskStoreData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.tasks)) return parsed;
      return { version: 1, tasks: [] };
    } catch {
      return { version: 1, tasks: [] };
    }
  }

  private async write(d: TaskStoreData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }

  async list(): Promise<Task[]> { return (await this.read()).tasks; }

  async add(task: Task): Promise<Task> {
    const d = await this.read();
    if (d.tasks.some(t => t.id.toUpperCase() === task.id.toUpperCase())) {
      throw new Error(`Task ${task.id} already exists`);
    }
    d.tasks.push(task);
    await this.write(d);
    return task;
  }

  async update(id: string, patch: Partial<Task>): Promise<Task> {
    const d = await this.read();
    const idx = d.tasks.findIndex(t => t.id.toUpperCase() === id.toUpperCase());
    if (idx === -1) throw new Error(`Task ${id} not found`);
    d.tasks[idx] = { ...d.tasks[idx], ...patch, id: d.tasks[idx].id };
    await this.write(d);
    return d.tasks[idx];
  }

  async get(id: string): Promise<Task | null> {
    const d = await this.read();
    return d.tasks.find(t => t.id.toUpperCase() === id.toUpperCase()) ?? null;
  }

  async nextId(): Promise<string> {
    const d = await this.read();
    let max = 0;
    for (const t of d.tasks) {
      const m = t.id.match(/^TASK-(\d+)$/i);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `TASK-${max + 1}`;
  }
}
