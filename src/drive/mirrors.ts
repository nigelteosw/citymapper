// Round-robin live cockpit mirrors: updates one small rear-view target per frame (left -> centre -> right)
// with shadows/AO disabled, and composites all three framed mirrors horizontally flipped onto the driver's view.

import { cross, mul, norm, perspective, viewRotation, type Vec3 } from '../engine/math.ts';
import { DEPTH, type Renderer } from '../engine/renderer.ts';

interface MirrorSpec {
  readonly name: 'left' | 'centre' | 'right';
  readonly w: number;
  readonly h: number;
  readonly fov: number;
  readonly yawOff: number;
  readonly pitch: number;
}

const SPECS: readonly MirrorSpec[] = [
  { name: 'left',   w: 128, h: 176, fov: 0.72, yawOff:  0.18, pitch: -0.06 },
  { name: 'centre', w: 192, h: 68,  fov: 0.50, yawOff:  0.00, pitch: -0.05 },
  { name: 'right',  w: 128, h: 176, fov: 0.72, yawOff: -0.18, pitch: -0.06 },
];

const COMPOSITE_WGSL = /* wgsl */`
struct RectU { rect: vec4f, rad: vec4f } // rect: x0, y0, x1, y1 in NDC; rad: borderX, borderY, unused, unused
@group(0) @binding(0) var<uniform> u: RectU;
@group(0) @binding(1) var tex: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

struct O { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> O {
  let c = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1))[i];
  return O(vec4f(mix(u.rect.x, u.rect.z, c.x), mix(u.rect.y, u.rect.w, c.y), 0.0, 1.0), vec2f(c.x, 1.0 - c.y));
}

@fragment fn fs(v: O) -> @location(0) vec4f {
  // Rounded bezel mask
  let q = abs(v.uv - 0.5) * 2.0;
  let inner = max(q - vec2f(0.88, 0.84), vec2f(0.0));
  let corner = length(inner / vec2f(0.12, 0.16));
  if (corner > 1.0) { discard; }
  let edge = max(q.x, q.y);
  let bezel = smoothstep(0.91, 0.96, edge) + smoothstep(0.78, 0.94, corner);
  // Real mirrors flip horizontally
  let col = textureSampleLevel(tex, samp, vec2f(1.0 - v.uv.x, v.uv.y), 0.0).rgb;
  let glass = col * 0.94 + vec3f(0.02, 0.03, 0.04) * (1.0 - v.uv.y);
  return vec4f(mix(glass, vec3f(0.08, 0.09, 0.11), clamp(bezel, 0.0, 1.0)), 1.0);
}
`;

export interface MirrorPose {
  active: boolean;
  x: number; y: number; z: number;
  yaw: number; slope: number;
  halfW: number; tall: number; lead: number;
}

interface Slot {
  spec: MirrorSpec;
  color: GPUTexture;
  colorView: GPUTextureView;
  depth: GPUTexture;
  depthView: GPUTextureView;
  uBuf: GPUBuffer;
  bind: GPUBindGroup;
}

export class Mirrors {
  private r: Renderer;
  private pipe: GPURenderPipeline;
  private slots: Slot[];
  private turn = 0;
  private warmed = 0;
  pose: MirrorPose = { active: false, x: 0, y: 0, z: 0, yaw: 0, slope: 0, halfW: 0.9, tall: 1.5, lead: 0 };

  constructor(r: Renderer) {
    this.r = r;
    const d = r.device;
    const mod = d.createShaderModule({ code: COMPOSITE_WGSL });
    this.pipe = d.createRenderPipeline({
      layout: 'auto',
      vertex: { module: mod, entryPoint: 'vs' },
      fragment: { module: mod, entryPoint: 'fs', targets: [{ format: r.fmt }] },
    });
    const samp = d.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.slots = SPECS.map((spec) => {
      const color = d.createTexture({ size: [spec.w, spec.h], format: r.fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const depth = d.createTexture({ size: [spec.w, spec.h], format: DEPTH, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      const colorView = color.createView(), depthView = depth.createView();
      const uBuf = d.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const bind = d.createBindGroup({
        layout: this.pipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uBuf } },
          { binding: 1, resource: colorView },
          { binding: 2, resource: samp },
        ],
      });
      return { spec, color, colorView, depth, depthView, uBuf, bind };
    });
  }

  /** Update one mirror per frame round-robin while in driver's-seat view. */
  update(enc: GPUCommandEncoder) {
    const p = this.pose;
    if (!p.active) return;
    const slot = this.slots[this.turn % 3]!;
    this.turn++;
    this.warmed = Math.min(3, this.warmed + 1);

    const s = slot.spec;
    const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    // Left vector = (-cs, sn), forward = (sn, cs)
    const sideOff = s.name === 'left' ? p.halfW + 0.25 : s.name === 'right' ? -(p.halfW + 0.25) : 0;
    const fwdOff = s.name === 'centre' ? p.lead + 0.2 : p.lead + 0.55;
    const hOff = s.name === 'centre' ? p.tall * 0.86 : p.tall * 0.68;
    const eye: Vec3 = [
      p.x + sn * fwdOff - cs * sideOff,
      p.y + cs * fwdOff + sn * sideOff,
      p.z + hOff,
    ];
    const yaw = p.yaw + Math.PI + s.yawOff;
    const pitch = s.pitch - p.slope * 0.6;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fwd: Vec3 = [Math.sin(yaw) * cp, Math.cos(yaw) * cp, sp];
    const right = norm(cross(fwd, [0, 0, 1]));
    const up = cross(right, fwd);
    const vp = mul(perspective(s.fov, s.w / s.h, 0.35), viewRotation(right, up, fwd));
    this.r.renderMirror(enc, vp, eye, s.fov, slot.colorView, slot.depthView, s.h);
  }

  /** Draw the three framed cockpit mirrors onto the resolved frame. */
  draw(enc: GPUCommandEncoder, out: GPUTextureView, w: number, h: number) {
    if (!this.pose.active || this.warmed === 0) return;
    const compact = w < 900, portrait = h > w;
    // Place centre rear-view at top-middle (below the mobile top HUD bar on portrait), wing mirrors at mid-left & mid-right
    const cw = (compact ? 0.34 : 0.24), ch = cw * (68 / 192) * (w / h);
    const sw = (compact ? 0.13 : 0.10), sh = sw * (176 / 128) * (w / h);
    const topY = portrait ? 0.76 : 0.94;
    const rects: [number, number, number, number][] = [
      [-0.98, -0.18 - sh, -0.98 + sw * 2, -0.18 + sh],             // left wing
      [-cw, topY - ch * 2, cw, topY],                               // top centre
      [0.98 - sw * 2, -0.18 - sh, 0.98, -0.18 + sh],               // right wing
    ];
    for (let i = 0; i < 3; i++) {
      this.r.device.queue.writeBuffer(this.slots[i]!.uBuf, 0, new Float32Array([...rects[i]!, 0, 0, 0, 0]));
    }
    const rp = enc.beginRenderPass({ colorAttachments: [{ view: out, loadOp: 'load', storeOp: 'store' }] });
    rp.setPipeline(this.pipe);
    for (let i = 0; i < 3; i++) {
      rp.setBindGroup(0, this.slots[i]!.bind);
      rp.draw(6);
    }
    rp.end();
  }

  destroy() {
    for (const s of this.slots) {
      s.color.destroy();
      s.depth.destroy();
      s.uBuf.destroy();
    }
  }
}
