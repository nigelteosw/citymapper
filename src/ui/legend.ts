/** What the colours mean: the legend, the one-line strip that stands in for it on a phone, and the land uses of the Master Plan, which can be picked from either. */
import { HEIGHT_SOURCES } from '../engine/format.ts';
import type { Renderer } from '../engine/renderer.ts';
import type { MasterPlan } from '../land/masterplan.ts';
import type { Camera } from '../view/camera.ts';
import { esc } from './search.ts';

export interface Legend { /** is the Master Plan laid over the map? */ readonly planned: boolean; /** after the map's colours have changed */ show(): void; /** after the view has */ strip(): Promise<void>; /** lay the Master Plan over the map, or take it off */ toggle(): Promise<void> }

/** `phone` is the media query for small screens, `shut` closes the legend where it covers the map. */
export function bindLegend({ r, cam, plan, phone, say, invalidate, shut }: { r: Renderer; cam: Camera; plan: MasterPlan; phone: string; say: (text: string, ms?: number) => void; invalidate: () => void; shut: () => void }): Legend {
  const $ = (id: string) => document.getElementById(id)!; let planOn = false;
  const RAMP = 'linear-gradient(90deg,#2b3a67,#2f6f8f,#3fa38a,#a9c25a,#f0b44c,#e4572e)', legend = $('legend'), key = legend.lastElementChild as HTMLElement;
  const showLegend = () => {
    legend.hidden = r.mode === 0 && !planOn; key.innerHTML = ''; if (legend.hidden) shut();
    const bar = (a: string, b: string, note = '') => `<div class="bar" style="background:${RAMP}"></div><div class="ends"><span>${a}</span><span>${b}</span></div>${note}`;
    if (r.mode === 1) key.innerHTML = bar('Low', '280 m');
    if (r.mode === 2) key.innerHTML = bar('1960', '2026', '<div class="key" style="margin-top:6px"><i style="background:#aaa"></i>Not known (most private buildings)</div>');
    if (r.mode === 3) key.innerHTML = HEIGHT_SOURCES.map((s, i) => swatch(s, SOURCE_COLOURS[i]!)).join('');
    if (planOn) key.innerHTML += `<div class="zones"><div class="head"><b>Master Plan land use</b><button class="all">Show all</button></div><p>Choose land uses to highlight</p>${plan.info!.zones.map(([n, c]) => chip(n, c, [n])).join('')}</div>`;
    marks();
    void showStrip();
  };
  const SOURCE_COLOURS = ['#2f7f79', '#3b6fb6', '#7fb069', '#e0a83a', '#b8b2a9'], swatch = (s: string, c: string) => `<div class="key"><i style="background:${c}"></i>${esc(s)}</div>`;
  // Any land uses picked from the legend are highlighted and the rest of the map goes grey. With none picked, all are coloured.
  const picks = new Set<string>(); let shading = false, again = false;
  const chip = (s: string, c: string, zones: string[]) => `<button class="key" data-zones="${esc(zones.join('|'))}" aria-pressed="${zones.every((z) => picks.has(z))}"><i style="background:${c}"></i><span>${esc(s)}</span></button>`;
  const marks = () => { document.body.classList.toggle('picking', picks.size > 0); key.querySelectorAll<HTMLElement>('[data-zones]').forEach((b) => b.setAttribute('aria-pressed', String(picks.has(b.dataset['zones']!)))); };
  async function shade() {
    again = true; if (shading) return; shading = true;   // quick taps are drawn together
    try { while (again) { again = false; const only = plan.info!.zones.flatMap(([n], i) => picks.has(n) ? [i + 1] : []), levels = await plan.levels(only); if (planOn && !again) { r.shadePlan(plan.info!, levels, only); invalidate(); } } }
    catch (e) { console.error(e); say('The highlight could not be drawn. Try again.'); } finally { shading = false; }
  }
  const onPick = (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-zones], .all'), zones = b?.dataset['zones']?.split('|'); if (!b) return;
    if (!zones) picks.clear(); else { const had = zones.every((z) => picks.has(z)); for (const z of zones) if (had) picks.delete(z); else picks.add(z); }
    marks(); void showStrip(); void shade();
  };
  legend.addEventListener('click', onPick); $('strip').addEventListener('click', onPick);
  // On a phone the legend is one line, which for the Master Plan holds only the zones now on screen. The whole legend and the layer choices open over the map when asked for, and close when it is touched.
  const strip = $('strip'), line = strip.firstElementChild as HTMLElement; let stripTurn = 0, stripHtml = '';
  async function showStrip() {
    const turn = ++stripTurn; strip.hidden = legend.hidden; if (strip.hidden || !matchMedia(phone).matches) return;
    let html = '';
    if (planOn) {
      const at: [number, number][] = []; for (let i = 0; i < 12; i++) for (let k = 0; k < 24; k++) { const p = cam.hit((i + .5) / 12 * cam.w, (k + .5) / 24 * cam.h); if (p) at.push(p); }
      const zones = await plan.tally(at).catch(() => []); if (turn !== stripTurn) return;
      const seen = zones.filter(([n, c]) => c !== '#ffffff' && !picks.has(n));   // white is roads and rail lines
      html = (picks.size ? '<button class="all">Show all</button>' : '') + plan.info!.zones.filter(([n]) => picks.has(n)).map(([n, c]) => chip(n, c, [n])).join('') + groups(seen).map(([names, c, each]) => chip(names, c, each)).join('') || 'No zones here';
    } else if (r.mode === 3) html = HEIGHT_SOURCES.map((s, i) => swatch(s, SOURCE_COLOURS[i]!)).join('');
    else { const [a, b] = r.mode === 1 ? ['Low', '280 m'] : ['1960', '2026']; html = `<span>${a}</span><div class="bar" style="background:${RAMP}"></div><span>${b}</span>`; }
    if (html !== stripHtml) { line.innerHTML = stripHtml = html; line.scrollLeft = 0; }
  }
  /** URA gives some zones the same colour: list those together. */
  const groups = (z: [string, string][]) => { const by = new Map<string, string[]>(); for (const [n, c] of z) by.set(c, [...by.get(c) ?? [], n]); return [...by].map(([c, n]) => [n.map((s, i) => i ? s[0]!.toLowerCase() + s.slice(1) : s).join(', '), c, n] as const); };
  const toggle = async () => {
    try {
      if (planOn) { planOn = false; again = true; picks.clear(); await r.setPlan(null); }
      else { say('Loading the Master Plan…', 0); const grids = await plan.load(); await r.setPlan({ info: plan.info!, grids }); planOn = true; say('', 0); }
    } catch (e) { console.error(e); say('The Master Plan could not be loaded. Check your connection and try again.'); }
    showLegend(); invalidate();
  };
  return { get planned() { return planOn; }, show: showLegend, strip: showStrip, toggle };
}
