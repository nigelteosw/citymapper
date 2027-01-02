import type { Camera } from '../view/camera.ts';

/** Extent of overview.png in SVY21 metres; must match pipeline/index.py (guard: test/unit/coords.test.ts). */
export const OVERVIEW = { x: 2000, y: 20000, w: 52000, h: 31000 } as const;
const X = OVERVIEW.x, Y = OVERVIEW.y, W = OVERVIEW.w, H = OVERVIEW.h;

/** Overview of the island showing where you are looking. Click or drag to go there. */
export class Minimap {
  private c: HTMLCanvasElement; private g: CanvasRenderingContext2D; private img = new Image();
  constructor(c: HTMLCanvasElement, src: string, go: (x: number, y: number, drag: boolean) => void, ready: () => void) {
    this.c = c; this.g = c.getContext('2d')!; this.img.onload = ready; this.img.src = src;
    const at = (e: PointerEvent, drag: boolean) => { const r = c.getBoundingClientRect(); go(X + (e.clientX - r.left) / r.width * W, Y + H - (e.clientY - r.top) / r.height * H, drag); };
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); at(e, false); };
    c.onpointermove = (e) => { if (e.buttons && Math.hypot(e.movementX, e.movementY) > 0) at(e, true); };
  }
  draw(cam: Camera, dark: boolean) {
    const c = this.c, w = c.clientWidth, h = c.clientHeight, k = Math.min(devicePixelRatio, 2); if (!w) return;
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const g = this.g; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    if (this.img.complete && this.img.naturalWidth) { g.drawImage(this.img, 0, 0, w, h); if (dark) { g.fillStyle = '#0a1f1ab0'; g.fillRect(0, 0, w, h); } }
    const px = (x: number) => (x - X) / W * w, py = (y: number) => (Y + H - y) / H * h, x = px(cam.cur.x), y = py(cam.cur.y);
    const ex = px(cam.eye[0]), ey = py(cam.eye[1]), reach = Math.max(16, cam.cur.dist / W * w * 1.4), a = cam.cur.yaw - Math.PI / 2, half = .42;
    g.beginPath(); g.moveTo(ex, ey); g.arc(ex, ey, reach, a - half, a + half); g.closePath(); g.fillStyle = dark ? '#3fbf8f66' : '#00684a59'; g.fill();
    g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fillStyle = '#d42e12'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
  }
}
