import type { Camera } from './camera.ts';
import type { Walker } from './walk.ts';
import { Stick } from './stick.ts';

/** Drag to pan, right-drag or Ctrl-drag to orbit, wheel to zoom, WASD/arrows + QE + RF keys, click to pick.
 *  Touch: one finger pans and can be flicked; two pan, pinch and twist about the ground between them, or tilt when slid up or down together.
 *  At street level: drag to look, wheel or keys to move, Shift to run; on touch screens a stick for the left thumb and a Run button for the right. */
export function bindControls(el: HTMLElement, cam: Camera, walker: Walker, changed: () => void, click: (x: number, y: number) => void) {
  const held = new Set<string>(), pts = new Map<number, { x: number; y: number }>();
  let moved = 0, rotate = false, grab: [number, number] | null = null;
  /** A finger turns the view further than a mouse does, by the same amount whichever way the phone is held: a swipe across its narrow side is a little under a quarter of a turn. */
  const look = (dx: number, dy: number, finger = false) => { const k = finger ? 1.35 / Math.min(cam.w, cam.h) : .9 / cam.h; if (cam.mount) { const m = finger ? 1 : 2.5; cam.mount.look(-dx * k * m, -dy * k * m * .8); return; } cam.goal.yaw -= dx * k; cam.goal.pitch -= dy * k * (finger ? .7 : 1); };
  const stride = (f: number, r: number) => { if (cam.mount) return; const s = Math.sin(cam.goal.yaw), c = Math.cos(cam.goal.yaw); walker.move(s * f + c * r, c * f - s * r); };
  const orbit = (dx: number, dy: number) => { cam.goal.yaw += dx * .005; cam.goal.pitch += dy * .005; };
  /** Shift so the ground point grabbed at pointer-down stays under the pointer. */
  const pan = (dx: number, dy: number, x: number, y: number) => {
    const g = cam.goal, a = cam.hit(x - dx, y - dy), b = cam.hit(x, y);
    if (a && b && grab) { g.x += a[0] - b[0]; g.y += a[1] - b[1]; }
    else { const k = g.dist * .0012, s = Math.sin(g.yaw), c = Math.cos(g.yaw); g.x -= (dx * c - dy * s) * k; g.y -= (-dx * s - dy * c) * k; }
  };

  // --- touch
  type Pair = { x: number; y: number; d: number; a: number };
  const SLOP = 9, TWIST = .14, turnBy = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  let down = { x: 0, y: 0 }, from: { x: number; y: number }[] = [], pair: Pair | null = null, two: '' | 'tilt' | 'pinch' = '', twist = 0, trail: { t: number; x: number; y: number }[] = [];
  const measure = (): Pair => { const [p, q] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(10, Math.hypot(q.x - p.x, q.y - p.y)), a: Math.atan2(q.y - p.y, q.x - p.x) }; };
  const regrip = () => { trail = []; two = ''; twist = 0; from = [...pts.values()].map((p) => ({ ...p })); pair = pts.size === 2 ? measure() : null; };
  /** Two fingers sliding the same way up or down tilt; anything else pans, pinches and twists. */
  const decide = () => {
    const [a, b] = [...pts.values()].map((p, i) => ({ x: p.x - from[i]!.x, y: p.y - from[i]!.y })) as [{ x: number; y: number }, { x: number; y: number }];
    const m = Math.hypot(a.x, a.y), n = Math.hypot(b.x, b.y); if (Math.min(m, n) < 4 && Math.max(m, n) < 16) return;
    const steep = (v: { x: number; y: number }) => Math.abs(v.y) > Math.abs(v.x) * 1.7;
    two = Math.min(m, n) >= 4 && a.y * b.y > 0 && steep(a) && steep(b) && Math.abs(Math.sin(pair!.a)) < .6 ? 'tilt' : 'pinch';
    if (two === 'tilt') pair = measure();
  };
  const touchMove = (e: PointerEvent, p: { x: number; y: number }) => {
    const x0 = p.x, y0 = p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) {
      if (moved <= 4) { if (Math.hypot(p.x - down.x, p.y - down.y) < SLOP) return; moved = 99; }
      if (cam.walk) look(p.x - x0, p.y - y0, true);
      else { cam.drag(x0, y0, p.x, p.y); trail.push({ t: e.timeStamp, x: cam.goal.x, y: cam.goal.y }); while (e.timeStamp - trail[0]!.t > 100) trail.shift(); }
    } else if (pair && pts.size === 2) {
      if (cam.walk && (stick.held || cam.mount)) { if (e.pointerId === [...pts.keys()][0]) look(p.x - x0, p.y - y0, true); changed(); return; }
      if (cam.walk) { const n = measure(); stride((n.d - pair.d) * .08, 0); pair = n; changed(); return; }
      if (!two) decide(); if (!two) return;
      const n = measure();
      if (two === 'tilt') cam.goal.pitch += (n.y - pair.y) * .005;
      else {
        const da = turnBy(n.a - pair.a), was = Math.abs(twist) > TWIST; if (!was) twist += da;   // small wobbles while pinching do not turn the map
        cam.drag(pair.x, pair.y, n.x, n.y, pair.d / n.d, was ? -da : 0);
      }
      pair = n;
    }
    changed();
  };
  const touchEnd = (e: PointerEvent) => {
    if (pts.size) { regrip(); return; }
    const a = trail[0], b = trail.at(-1), s = a && b ? (b.t - a.t) / 1000 : 0;
    if (a && b && s > .015 && e.type === 'pointerup' && e.timeStamp - b.t < 60) cam.release((b.x - a.x) / s, (b.y - a.y) / s); else cam.release();
    if (moved > 4) changed();
  };

  // --- walking by thumb: a stick at the lower left that is always there, and a button that switches between walking and running
  const stick = new Stick(), pad = document.createElement('div'), run = document.createElement('button'); let running = false, thumb = -1, at = { x: 0, y: 0, t: 0 }, strayed = false;
  pad.className = 'stick'; pad.innerHTML = '<div><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M52 15l8-8 8 8M52 105l8 8 8-8M15 52l-8 8 8 8M105 52l8 8-8 8"/></svg><i></i></div>';
  run.className = 'run'; run.setAttribute('aria-pressed', 'false'); run.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="15.5" cy="4" r="1.7"/><path d="M14 8l-4 4.5 3.5 3L12 21M10 12.5L8.5 16H4M14 8l-4-.5L7 10M14 8l2.5 3.5 3.5-.5"/></svg><span>Run</span>';
  document.body.append(pad, run); const base = pad.firstElementChild as HTMLElement, nub = base.querySelector('i')!;
  const ask = () => {
    const on = (...k: string[]) => +k.some((x) => held.has(x)), street = cam.walk && !cam.mount;
    walker.wish = street ? [stick.y + on('w', 'arrowup') - on('s', 'arrowdown'), stick.x + on('d') - on('a')] : [0, 0]; walker.run = street && (held.has('shift') || running);
  };
  const show = () => {
    if (!stick.held) { base.style.transform = nub.style.transform = ''; return; }
    // the ring sits exactly where the thumb came down, even if that leaves part of it off the screen: moved aside, its middle would not be where a push starts from
    const r = pad.getBoundingClientRect(); base.style.transform = `translate(${(stick.ox - r.left - base.offsetLeft - base.offsetWidth / 2).toFixed(1)}px, ${(stick.oy - r.top - base.offsetTop - base.offsetHeight / 2).toFixed(1)}px)`; nub.style.transform = `translate(${stick.dx.toFixed(1)}px, ${stick.dy.toFixed(1)}px)`;
  };
  const gait = (on: boolean) => { running = on; run.setAttribute('aria-pressed', String(on)); ask(); };
  const letGo = () => { thumb = -1; stick.release(); pad.classList.remove('on'); show(); ask(); };
  pad.addEventListener('pointerdown', (e) => {
    if (stick.held && !e.isPrimary || !cam.walk || cam.mount) return; cam.interrupt();   // the first finger on the glass takes over from one whose lifting Safari never told of
    walker.stop(); thumb = e.pointerId; try { pad.setPointerCapture(thumb); } catch { /* already lifted */ }
    at = { x: e.clientX, y: e.clientY, t: e.timeStamp }; strayed = false; stick.press(e.clientX, e.clientY); pad.classList.add('on'); show(); el.focus({ preventScroll: true }); el.classList.add('mouse'); changed();
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId !== thumb) return; stick.slide(e.clientX, e.clientY); strayed ||= Math.hypot(e.clientX - at.x, e.clientY - at.y) > SLOP; show(); ask(); changed(); });
  pad.addEventListener('pointerup', (e) => { if (e.pointerId !== thumb) return; letGo(); if (!strayed && e.timeStamp - at.t < 300) click(e.clientX, e.clientY); changed(); });   // a tap there is a tap on the street behind it
  for (const n of ['pointercancel', 'lostpointercapture'] as const) pad.addEventListener(n, (e) => { if (e.pointerId === thumb) { letGo(); changed(); } });
  run.addEventListener('pointerdown', (e) => { e.preventDefault(); gait(!running); changed(); });
  run.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); gait(!running); } });
  // the browser's own gestures, such as Safari's swipe from the left edge to go back, would take the thumb away
  for (const x of [pad, run]) x.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  el.addEventListener('touchstart', (e) => { if (cam.walk) e.preventDefault(); }, { passive: false });
  const quit = () => { held.clear(); letGo(); }; addEventListener('blur', quit); document.addEventListener('visibilitychange', quit);

  el.addEventListener('pointerdown', (e) => {
    cam.interrupt(); walker.stop(); el.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.classList.add('mouse'); el.focus({ preventScroll: true });
    if (pts.size === 1) { moved = 0; rotate = e.button === 2 || e.ctrlKey || e.metaKey || e.shiftKey; grab = cam.hit(e.clientX, e.clientY); el.classList.add('drag'); } else moved = 99;
    if (e.pointerType === 'touch') { cam.grip(); down = { x: e.clientX, y: e.clientY }; regrip(); }
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'touch') { touchMove(e, p); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) { if (cam.walk) look(dx, dy); else if (rotate) orbit(dx, dy); else pan(dx, dy, e.clientX, e.clientY); }
    p.x = e.clientX; p.y = e.clientY; changed();
  });
  const end = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return; if (e.pointerType === 'touch') touchEnd(e); if (!pts.size) { el.classList.remove('drag'); if (e.type === 'pointerup' && moved <= 4 && e.button === 0 && !stick.held) click(e.clientX, e.clientY); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.interrupt(); walker.stop(); const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; if (cam.walk) stride(-Math.max(-120, Math.min(120, px)) * .02, 0); else cam.zoom(Math.exp(Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? .01 : .0022)), e.clientX, e.clientY); changed(); }, { passive: false });
  el.addEventListener('dblclick', (e) => { if (cam.walk) return; cam.zoom(.4, e.clientX, e.clientY); changed(); });

  let last = 0;
  const KEYS = 'w a s d q e r f shift arrowup arrowdown arrowleft arrowright + = -'.split(' ');
  const tick = (now: number) => {
    if (!held.size) return;
    const dt = Math.min(.05, (now - last) / 1000), g = cam.goal, on = (...k: string[]) => +k.some((x) => held.has(x)); last = now;
    if (cam.walk) {
      g.yaw += (on('e', 'arrowright') - on('q', 'arrowleft')) * dt * 1.5; g.pitch += (on('f') - on('r')) * dt; changed(); requestAnimationFrame(tick); return;
    }
    const f = (on('w', 'arrowup') - on('s', 'arrowdown')) * g.dist * dt * .9, r = (on('d', 'arrowright') - on('a', 'arrowleft')) * g.dist * dt * .9, s = Math.sin(g.yaw), c = Math.cos(g.yaw);
    g.x += s * f + c * r; g.y += c * f - s * r; g.yaw += (on('e') - on('q')) * dt * 1.4; g.pitch += (on('r') - on('f')) * dt; g.dist *= Math.exp((on('-') - on('+', '=')) * dt * 1.6);
    changed(); requestAnimationFrame(tick);
  };
  el.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (e.metaKey || e.ctrlKey || e.altKey || !KEYS.includes(k) || cam.mount) return; e.preventDefault(); cam.interrupt(); walker.stop(); const idle = !held.size; held.add(k); ask(); if (idle) { last = performance.now(); requestAnimationFrame(tick); } });
  el.addEventListener('keyup', (e) => { held.delete(e.key.toLowerCase()); ask(); }); el.addEventListener('blur', () => { held.clear(); ask(); el.classList.remove('mouse'); });
  /** To be called on stepping onto the street or off it: nothing held carries over, and you start at a walk. */
  return () => { gait(false); held.clear(); letGo(); };
}
