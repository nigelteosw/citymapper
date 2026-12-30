/** Enough of a page for sg-mrt's builder to run in Node: canvases that draw nothing. */
export function fakePage() {
  const g: any = new Proxy({} as any, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? (s: string) => ({ width: s.length * 20 }) : () => ({ addColorStop() {} }), set: (t, k, v) => (t[k] = v, true) });
  (globalThis as any).document ??= { createElement: () => ({ getContext: () => g, width: 0, height: 0 }), fonts: { add() {} } };
}
