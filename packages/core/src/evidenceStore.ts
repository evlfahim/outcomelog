import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Evidence } from './types';

export interface EvidenceStoreData { version: 1; entries: Array<{ taskId: string; evidence: Evidence }>; }

export class EvidenceStore {
  constructor(private file: string) {}

  async read(): Promise<EvidenceStoreData> {
    try {
      const raw = await fs.readFile(this.file, 'utf8');
      const parsed = JSON.parse(raw) as EvidenceStoreData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.entries)) return parsed;
      return { version: 1, entries: [] };
    } catch { return { version: 1, entries: [] }; }
  }

  private async write(d: EvidenceStoreData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }

  async add(taskId: string, evidence: Evidence): Promise<void> {
    const d = await this.read();
    d.entries.push({ taskId, evidence });
    await this.write(d);
  }

  async list(taskId?: string): Promise<Array<{ taskId: string; evidence: Evidence }>> {
    const d = await this.read();
    return taskId ? d.entries.filter(e => e.taskId === taskId) : d.entries;
  }
}
