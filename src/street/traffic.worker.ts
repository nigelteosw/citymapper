import { fetchGz } from '../engine/format.ts';
import { decode, type Eye, TICK, Traffic, WORDS, type You } from './traffic.ts';

export interface Ask { url?: string; most?: number; eye?: Eye; close?: number; you?: You; spare?: ArrayBuffer }
export interface Step { buffer: ArrayBuffer; count: number; near: number; range: number; ms: number; time: number; error?: string }
const post = (m: Partial<Step>, move: Transferable[] = []) => (self as unknown as Worker).postMessage(m, move);
let ready: Promise<Traffic> | undefined;
self.onmessage = async (e: MessageEvent<Ask>) => {
  const q = e.data;
  try {
    if (q.url) ready = fetchGz(q.url, decode).then((net) => new Traffic(net, q.most!));
    if (!q.eye) return;
    const t = await ready!, t0 = performance.now(); t.step(q.eye, TICK, q.you);
    const buffer = q.spare?.byteLength ? q.spare : new ArrayBuffer(q.most! * WORDS * 4), [count, near] = t.write(new Float32Array(buffer), q.eye, q.close!);
    post({ buffer, count, near, range: t.range, time: t.time, ms: performance.now() - t0 }, [buffer]);
  } catch (err) { post({ error: String(err) }); }
};
