// One-liner screenshot & page-eval helper for fast visual iteration.
// Usage: node test/tools/ev.ts <url-or-path> <out.png> [js1] [js2 ...]
// Env: BASE=http://localhost:5173 W=1440 H=900 MOBILE=1 WAIT=1000 GAP=800
import puppeteer from 'puppeteer-core';
import { CHROME, CHROME_ARGS, slot } from './slot.ts';

const [rawUrl, out, ...exprs] = process.argv.slice(2);
if (!rawUrl || !out) {
  console.error('Usage: node test/tools/ev.ts <url-or-path> <out.png> [js1] [js2 ...]');
  process.exit(1);
}

const release = await slot();
const mobile = !!process.env['MOBILE'];
const W = +(process.env['W'] || (mobile ? 390 : 1440));
const H = +(process.env['H'] || (mobile ? 844 : 900));
const WAIT = +(process.env['WAIT'] || 1000);
const GAP = +(process.env['GAP'] || 800);
const base = process.env['BASE'] || 'http://localhost:5173';
const url = /^https?:\/\//.test(rawUrl) ? rawUrl : base.replace(/\/$/, '') + (rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: [...CHROME_ARGS, `--window-size=${W},${H}`],
  defaultViewport: { width: W, height: H, deviceScaleFactor: mobile ? 3 : 2, isMobile: mobile, hasTouch: mobile },
});

try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(String(e)); console.error('[pageerror]', String(e).slice(0, 300)); });
  page.on('console', (m) => {
    if (m.type() === 'error') { errors.push(m.text()); console.error('[console.error]', m.text().slice(0, 400)); }
  });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__city && window.__city.loader.remaining === 0', { timeout: 60000 }).catch(() => {
    console.warn('[ev] tiles did not finish within 60 s, capturing anyway');
  });
  await new Promise((r) => setTimeout(r, WAIT));

  if (exprs.length === 0) {
    await page.screenshot({ path: out as `${string}.png` });
  } else {
    for (let i = 0; i < exprs.length; i++) {
      const code = exprs[i]!;
      const body = /\breturn\b|;/.test(code) ? code : `return (${code})`;
      const res = await page.evaluate(`(async () => { ${body} })()`).catch((e) => `ERR: ${e}`);
      console.log(`[ev ${i}]`, typeof res === 'string' ? res.slice(0, 2000) : JSON.stringify(res)?.slice(0, 2000));
      await new Promise((r) => setTimeout(r, GAP));
      const shot = exprs.length > 1 ? out.replace(/\.png$/, `_${i}.png`) : out;
      await page.screenshot({ path: shot as `${string}.png` });
    }
  }

  const stats = await page.evaluate(() => {
    const c = (window as any).__city;
    return c ? { tris: Math.round(c.r.stats.tris), gpuMs: +c.r.stats.gpuMs.toFixed(2), weather: c.r.weather.kind, pose: c.cam.cur } : null;
  });
  console.log('[stats]', JSON.stringify(stats));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  release();
}
