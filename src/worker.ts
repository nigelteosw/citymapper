import { decodeTile, fetchGz } from './format.ts';

self.onmessage = async (e: MessageEvent<{ id: string; url: string; v: string }>) => {
  const { id, url, v } = e.data;
  try {
    const t = await fetchGz(url, (raw) => {
      if (new Uint32Array(raw.slice(28, 32).buffer)[0] !== parseInt(v, 16)) throw new Error('the map data has changed since this page was opened');   // would not fit the GPU buffers
      return decodeTile(raw);
    });
    const transfer = [t.buildings, ...t.prims, t.clusters].map((a) => a.buffer as ArrayBuffer);
    self.postMessage({ id, tile: t }, { transfer });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
