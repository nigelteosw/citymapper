// Concurrency & RAM gate for headless browser tests so parallel runs don't contend or OOM.
// Usage: import { slot, CHROME, CHROME_ARGS } from './slot.ts'; await slot();
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

/** Estimate available RAM in GB across macOS and Linux. */
export function availableRamGb(): number {
  if (process.platform === 'linux') {
    try {
      const m = /MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'));
      if (m) return +m[1]! / 1048576;
    } catch {}
  } else if (process.platform === 'darwin') {
    try {
      const out = execSync('vm_stat', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const page = /page size of (\d+) bytes/.exec(out);
      const pageSize = page ? +page[1]! : 16384;
      const grab = (k: string) => { const m = new RegExp(`${k}:\\s+(\\d+)`).exec(out); return m ? +m[1]! : 0; };
      const freePages = grab('Pages free') + grab('Pages inactive') + grab('Pages speculative');
      if (freePages > 0) return (freePages * pageSize) / 1073741824;
    } catch {}
  }
  return os.freemem() / 1073741824;
}

/** How many browser slots are safe to run concurrently given available RAM. */
export function allowedSlots(freeGb: number, max = 2): number {
  if (freeGb < 3.5) return 0;
  if (freeGb < 7.0) return Math.min(1, max);
  return max;
}

/** Acquire a browser slot lock; automatically released when the process exits. */
export async function slot(max = 2): Promise<() => void> {
  const dir = path.join(os.tmpdir(), 'singapore3d-slots');
  fs.mkdirSync(dir, { recursive: true });
  let mine: string | null = null;
  let told = false;
  while (!mine) {
    const gb = availableRamGb();
    const n = allowedSlots(gb, max);
    if (!n && !told) {
      told = true;
      console.error(`[slot] waiting: only ${gb.toFixed(1)} GB of RAM available`);
    }
    for (let i = 0; i < n && !mine; i++) {
      const f = path.join(dir, `s${i}`);
      try {
        fs.writeFileSync(f, String(process.pid), { flag: 'wx' });
        mine = f;
      } catch {
        try {
          const pid = +fs.readFileSync(f, 'utf8');
          if (pid > 0) process.kill(pid, 0);
        } catch {
          try { fs.unlinkSync(f); } catch {}
        }
      }
    }
    if (!mine) await new Promise((r) => setTimeout(r, 600 + Math.random() * 500));
  }
  const release = () => { if (mine) { try { fs.unlinkSync(mine); } catch {} mine = null; } };
  process.on('exit', release);
  for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { release(); process.exit(1); });
  return release;
}

export const CHROME = process.env['CHROME'] || (
  process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome'
);

export const CHROME_ARGS = process.platform === 'darwin'
  ? ['--enable-unsafe-webgpu', '--use-angle=metal', '--mute-audio']
  : ['--enable-unsafe-webgpu', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio'];
