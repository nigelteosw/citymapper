import { decodeTile, fetchGz } from './format.ts';

self.onmessage = async (e: MessageEvent<{ id: string; url: string; n: number[] }>) => {
  const { id, url, n } = e.data;
  try {
    const t = await fetchGz(url, (raw) => {
      const head = new Uint32Array(raw.slice(4, 28).buffer);
      if (n.some((c, i) => c !== head[i])) throw new Error('the map data has changed since this page was opened');   // would not fit the GPU buffers
      return decodeTile(raw);
    });
    const transfer = [t.buildings, ...t.prims, t.clusters].map((a) => a.buffer as ArrayBuffer);
    self.postMessage({ id, tile: t }, { transfer });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
