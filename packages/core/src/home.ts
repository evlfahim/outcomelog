import path from 'node:path';
import { promises as fs } from 'node:fs';

/**
 * Resolve the OutcomeLog data directory.
 * Priority: OUTCOMELOG_HOME env var > ./.outcomelog (if it exists) > demo/.outcomelog (if it exists) > ./.outcomelog
 */
export async function resolveHome(cwd: string = process.cwd()): Promise<string> {
  if (process.env.OUTCOMELOG_HOME) return path.resolve(process.env.OUTCOMELOG_HOME);
  const local = path.resolve(cwd, '.outcomelog');
  try { await fs.access(local); return local; } catch {}
  const demo = path.resolve(cwd, 'demo', '.outcomelog');
  try { await fs.access(demo); return demo; } catch {}
  return local;
}
