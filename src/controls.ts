import type { Camera } from './camera.ts';
import type { Walker } from './walk.ts';

/** Drag to pan, right-drag or Ctrl-drag to orbit, wheel or pinch to zoom, WASD/arrows + QE + RF keys, click to pick.
 *  At street level: drag to look, wheel or keys to move. */
export function bindControls(el: HTMLElement, cam: Camera, walker: Walker, changed: () => void, click: (x: number, y: number) => void) {
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0, rotate = false, grab: [number, number] | null = null;
  const look = (dx: number, dy: number) => { const k = .9 / cam.h; cam.goal.yaw -= dx * k; cam.goal.pitch -= dy * k; };
  const stride = (f: number, r: number) => { const s = Math.sin(cam.goal.yaw), c = Math.cos(cam.goal.yaw); walker.move(s * f + c * r, c * f - s * r); };
  const orbit = (dx: number, dy: number) => { cam.goal.yaw += dx * .005; cam.goal.pitch += dy * .005; };
  /** Shift so the ground point grabbed at pointer-down stays under the pointer. */
  const pan = (dx: number, dy: number, x: number, y: number) => {
    const g = cam.goal, a = cam.hit(x - dx, y - dy), b = cam.hit(x, y);
    if (a && b && grab) { g.x += a[0] - b[0]; g.y += a[1] - b[1]; }
    else { const k = g.dist * .0012, s = Math.sin(g.yaw), c = Math.cos(g.yaw); g.x -= (dx * c - dy * s) * k; g.y -= (-dx * s - dy * c) * k; }
  };
  el.addEventListener('pointerdown', (e) => {
    cam.interrupt(); walker.stop(); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.classList.add('mouse'); el.focus({ preventScroll: true });
    if (pts.size === 1) { moved = 0; rotate = e.button === 2 || e.ctrlKey || e.metaKey || e.shiftKey; grab = cam.hit(e.clientX, e.clientY); el.classList.add('drag'); } else moved = 99;
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) { if (cam.walk) look(dx, dy); else if (rotate) orbit(dx, dy); else pan(dx, dy, e.clientX, e.clientY); } }
    else {
      const o = [...pts].find(([id]) => id !== e.pointerId)![1], a0 = Math.atan2(p.y - o.y, p.x - o.x), a1 = Math.atan2(e.clientY - o.y, e.clientX - o.x);
      const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (cam.walk) stride((d1 - d0) * .08, 0);
      else if (d0 > 10 && d1 > 10) cam.zoom(d0 / d1, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
      if (!cam.walk) { cam.goal.yaw -= Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); cam.goal.pitch += dy * .0025; }
    }
    p.x = e.clientX; p.y = e.clientY; changed();
  });
  const end = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; if (!pts.size) { el.classList.remove('drag'); if (e.type === 'pointerup' && moved <= 4 && e.button === 0) click(e.clientX, e.clientY); } };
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
  el.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (e.metaKey || e.ctrlKey || e.altKey || !KEYS.includes(k)) return; e.preventDefault(); cam.interrupt(); walker.stop(); const idle = !held.size; held.add(k); if (idle) { last = performance.now(); requestAnimationFrame(tick); } });
  el.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); el.addEventListener('blur', () => { held.clear(); el.classList.remove('mouse'); });
}
