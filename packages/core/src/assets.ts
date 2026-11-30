import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Evidence, ScreenshotEvidence, ArtifactEvidence } from './types';

export interface AssetManifest {
  version: 1;
  assets: Array<{
    taskId: string;
    evidence: Evidence;
  }>;
}

export class AssetStore {
  constructor(private root: string) {}

  private manifestPath() { return path.join(this.root, 'manifest.json'); }

  async readManifest(): Promise<AssetManifest> {
    try {
      const raw = await fs.readFile(this.manifestPath(), 'utf8');
      const parsed = JSON.parse(raw) as AssetManifest;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.assets)) return parsed;
      return { version: 1, assets: [] };
    } catch {
      return { version: 1, assets: [] };
    }
  }

  private async writeManifest(m: AssetManifest) {
    await fs.mkdir(this.root, { recursive: true });
    await fs.writeFile(this.manifestPath(), JSON.stringify(m, null, 2));
  }

  private async copyInto(taskId: string, sourcePath: string, prefix: string): Promise<string> {
    const src = path.resolve(sourcePath);
    const stat = await fs.stat(src);
    if (!stat.isFile()) throw new Error(`Not a file: ${sourcePath}`);
    const dir = path.join(this.root, 'files', taskId);
    await fs.mkdir(dir, { recursive: true });
    const safe = path.basename(src).replace(/[^a-zA-Z0-9._-]/g, '_');
    const dest = path.join(dir, `${prefix}-${Date.now()}-${safe}`);
    await fs.copyFile(src, dest);
    return path.relative(this.root, dest);
  }

  async addScreenshot(taskId: string, sourcePath: string, caption?: string): Promise<ScreenshotEvidence> {
    const rel = await this.copyInto(taskId, sourcePath, 'shot');
    const ev: ScreenshotEvidence = { kind: 'screenshot', path: rel, caption, takenAt: new Date().toISOString() };
    const m = await this.readManifest();
    m.assets.push({ taskId, evidence: ev });
    await this.writeManifest(m);
    return ev;
  }

  async addArtifact(taskId: string, sourcePath: string, label: string): Promise<ArtifactEvidence> {
    const rel = await this.copyInto(taskId, sourcePath, 'art');
    const ev: ArtifactEvidence = { kind: 'artifact', path: rel, label, addedAt: new Date().toISOString() };
    const m = await this.readManifest();
    m.assets.push({ taskId, evidence: ev });
    await this.writeManifest(m);
    return ev;
  }

  async list(taskId?: string): Promise<Array<{ taskId: string; evidence: Evidence }>> {
    const m = await this.readManifest();
    return taskId ? m.assets.filter(a => a.taskId === taskId) : m.assets;
  }

  async resolve(relPath: string): Promise<string> {
    return path.join(this.root, relPath);
  }
}
