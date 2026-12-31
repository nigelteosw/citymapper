import type { Camera } from './camera.ts';
import type { Walker } from './walk.ts';

/** Drag to pan, right-drag or Ctrl-drag to orbit, wheel to zoom, WASD/arrows + QE + RF keys, click to pick.
 *  Touch: one finger pans and can be flicked; two pan, pinch and twist about the ground between them, or tilt when slid up or down together.
 *  At street level: drag to look, wheel or keys to move. */
export function bindControls(el: HTMLElement, cam: Camera, walker: Walker, changed: () => void, click: (x: number, y: number) => void) {
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0, rotate = false, grab: [number, number] | null = null;
  const look = (dx: number, dy: number) => { const k = .9 / cam.h; if (cam.mount) { cam.mount.look(-dx * k * 2.5, -dy * k * 2); return; } cam.goal.yaw -= dx * k; cam.goal.pitch -= dy * k; };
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
      if (cam.walk) look(p.x - x0, p.y - y0);
      else { cam.drag(x0, y0, p.x, p.y); trail.push({ t: e.timeStamp, x: cam.goal.x, y: cam.goal.y }); while (e.timeStamp - trail[0]!.t > 100) trail.shift(); }
    } else if (pair && pts.size === 2) {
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

  // --- floating left-thumb walk joystick on touch screens
  const stickEl = document.createElement('div');
  stickEl.className = 'walk-stick';
  stickEl.innerHTML = '<i></i>';
  document.body.append(stickEl);
  const nubEl = stickEl.firstElementChild as HTMLElement;
  const STICK_R = 46;
  let stickId = -1, stickOx = 0, stickOy = 0, stickX = 0, stickY = 0, stickRun = false, stickLast = 0;
  const stickTick = (now: number) => {
    if (stickId < 0 || !cam.walk || cam.mount) { stickId = -1; stickEl.removeAttribute('data-on'); return; }
    const dt = Math.min(.05, (now - stickLast) / 1000); stickLast = now;
    if (stickX || stickY) {
      const spd = (stickRun ? 20 : 8.5) * dt;
      stride(stickY * spd, stickX * spd);
      changed();
    }
    requestAnimationFrame(stickTick);
  };
  const updateStick = (x: number, y: number) => {
    const dx = x - stickOx, dy = y - stickOy, d = Math.hypot(dx, dy), k = d > STICK_R ? STICK_R / d : 1;
    nubEl.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px)`;
    const active = d >= 7 ? 1 : 0;
    stickX = (dx * k * active) / STICK_R;
    stickY = (-dy * k * active) / STICK_R;
    stickRun = d > STICK_R * 1.25;
    stickEl.toggleAttribute('data-run', stickRun);
  };

  el.addEventListener('pointerdown', (e) => {
    cam.interrupt(); walker.stop(); el.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && cam.walk && !cam.mount && stickId < 0 && e.clientX < innerWidth * 0.45) {
      stickId = e.pointerId; stickOx = Math.max(e.clientX, 70); stickOy = Math.min(e.clientY, innerHeight - 70);
      stickEl.style.left = `${stickOx}px`; stickEl.style.top = `${stickOy}px`;
      stickEl.dataset.on = '1'; updateStick(e.clientX, e.clientY);
      stickLast = performance.now(); requestAnimationFrame(stickTick);
      return;
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.classList.add('mouse'); el.focus({ preventScroll: true });
    if (pts.size === 1) { moved = 0; rotate = e.button === 2 || e.ctrlKey || e.metaKey || e.shiftKey; grab = cam.hit(e.clientX, e.clientY); el.classList.add('drag'); } else moved = 99;
    if (e.pointerType === 'touch') { cam.grip(); down = { x: e.clientX, y: e.clientY }; regrip(); }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) { updateStick(e.clientX, e.clientY); return; }
    const p = pts.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'touch') { touchMove(e, p); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) { if (cam.walk) look(dx, dy); else if (rotate) orbit(dx, dy); else pan(dx, dy, e.clientX, e.clientY); }
    p.x = e.clientX; p.y = e.clientY; changed();
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId === stickId) { stickId = -1; stickX = stickY = 0; stickRun = false; stickEl.removeAttribute('data-on'); stickEl.removeAttribute('data-run'); return; }
    if (!pts.delete(e.pointerId)) return; if (e.pointerType === 'touch') touchEnd(e); if (!pts.size) { el.classList.remove('drag'); if (e.type === 'pointerup' && moved <= 4 && e.button === 0) click(e.clientX, e.clientY); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.interrupt(); walker.stop(); const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; if (cam.walk) stride(-Math.max(-120, Math.min(120, px)) * .04, 0); else cam.zoom(Math.exp(Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? .01 : .0022)), e.clientX, e.clientY); changed(); }, { passive: false });
  el.addEventListener('dblclick', (e) => { if (cam.walk) return; cam.zoom(.4, e.clientX, e.clientY); changed(); });

  const held = new Set<string>(); let last = 0;
  const KEYS = 'w a s d q e r f shift arrowup arrowdown arrowleft arrowright + = -'.split(' ');
  const tick = (now: number) => {
    if (!held.size) return;
    const dt = Math.min(.05, (now - last) / 1000), g = cam.goal, on = (...k: string[]) => +k.some((x) => held.has(x)); last = now;
    if (cam.walk) {
      const v = (held.has('shift') ? 28 : 9) * dt;
      stride((on('w', 'arrowup') - on('s', 'arrowdown')) * v, (on('d') - on('a')) * v);
      g.yaw += (on('e', 'arrowright') - on('q', 'arrowleft')) * dt * 1.5; g.pitch += (on('f') - on('r')) * dt; changed(); requestAnimationFrame(tick); return;
    }
    const f = (on('w', 'arrowup') - on('s', 'arrowdown')) * g.dist * dt * .9, r = (on('d', 'arrowright') - on('a', 'arrowleft')) * g.dist * dt * .9, s = Math.sin(g.yaw), c = Math.cos(g.yaw);
    g.x += s * f + c * r; g.y += c * f - s * r; g.yaw += (on('e') - on('q')) * dt * 1.4; g.pitch += (on('r') - on('f')) * dt; g.dist *= Math.exp((on('-') - on('+', '=')) * dt * 1.6);
    changed(); requestAnimationFrame(tick);
  };
  el.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (e.metaKey || e.ctrlKey || e.altKey || !KEYS.includes(k) || cam.mount) return; e.preventDefault(); cam.interrupt(); walker.stop(); const idle = !held.size; held.add(k); if (idle) { last = performance.now(); requestAnimationFrame(tick); } });
  el.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); el.addEventListener('blur', () => { held.clear(); el.classList.remove('mouse'); });
}
