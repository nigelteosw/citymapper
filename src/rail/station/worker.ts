/** Plans and builds one station away from the page, so nothing stalls on the way in. */
import { build } from './build.ts';
import { plan } from './plan.ts';
import type { Station } from './site.ts';

self.onmessage = (e: MessageEvent<Station>) => {
  const p = plan(e.data), built = build(p);
  (self as unknown as Worker).postMessage({ plan: p, ...built }, [built.solid.buffer, built.glass.buffer]);
};
