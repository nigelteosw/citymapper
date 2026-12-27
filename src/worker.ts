import { decodeTile, fetchGz } from './format.ts';

self.onmessage = async (e: MessageEvent<{ job: number; url: string }>) => {
  const { job, url } = e.data;
  try {
    const t = decodeTile(await fetchGz(url));
    const transfer = [t.buildings, ...t.prims, t.clusters].map((a) => a.buffer as ArrayBuffer);
    self.postMessage({ job, tile: t }, { transfer });
  } catch (err) {
    self.postMessage({ job, error: String(err) });
  }
};
