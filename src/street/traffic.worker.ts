import { fetchGz } from '../engine/format.ts';
import { decodeLife } from './life.ts';
import { type Call, decode, type Eye, TICK, Traffic, WORDS, type You } from './traffic.ts';

export interface Ask { url?: string; /** Where the bus stops are. */ life?: string; most?: number; eye?: Eye; close?: number; you?: You; spare?: ArrayBuffer }
export interface Step { buffer: ArrayBuffer; count: number; near: number; range: number; ms: number; time: number; calls: Call[]; error?: string }
const post = (m: Partial<Step>, move: Transferable[] = []) => (self as unknown as Worker).postMessage(m, move);
let ready: Promise<Traffic> | undefined;
self.onmessage = async (e: MessageEvent<Ask>) => {
  const q = e.data;
  try {
    if (q.url) ready = Promise.all([fetchGz(q.url, decode), q.life ? fetchGz(q.life, decodeLife).catch(() => undefined) : undefined]).then(([net, life]) => new Traffic(net, q.most!, 1, life?.stops));
    if (!q.eye) return;
    const t = await ready!, t0 = performance.now(); t.step(q.eye, TICK, q.you);
    const buffer = q.spare?.byteLength ? q.spare : new ArrayBuffer(q.most! * WORDS * 4), [count, near] = t.write(new Float32Array(buffer), q.eye, q.close!);
    post({ buffer, count, near, range: t.range, time: t.time, calls: t.calls(), ms: performance.now() - t0 }, [buffer]);
  } catch (err) { post({ error: String(err) }); }
};
