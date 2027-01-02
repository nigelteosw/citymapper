/** The colours of sun, sky and haze for a height of the sun and the weather's mood. */
import { clamp, lerp, norm, type Vec3 } from './math.ts';
import type { Mood } from './weather.ts';

export interface Light { /** where the light comes from: the sun, or the moon once it has set */ key: Vec3; night: number; sun: Vec3; top: Vec3; low: Vec3; ground: Vec3; /** haze toward the sun */ warm: Vec3; day: number }
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
/** Toward the grey of an overcast day. */
const slate = (c: Vec3, k: number): Vec3 => { const l = c[0] * .3 + c[1] * .55 + c[2] * .15; return mix(c, [l * .88, l * .93, l * 1.02], k); };

export function light(sun: Vec3, m: Mood): Light {
  const up = sun[2], day = clamp((up + .04) / .22, 0, 1), night = 1 - clamp((up + .1) / .2, 0, 1), dusk = Math.exp(-((up - .04) ** 2) / .02), lit = up > -.03;
  const low = times(slate(mix(mix([.052, .054, .088], [.72, .82, .92], day), [.95, .5, .28], dusk * .75 * (1 - m.dull * .7)), m.dull * .82), lerp(1, m.veilLight * .85, m.dull));
  return {
    key: lit ? sun : norm([.4, -.35, .85]), night, day, low,
    sun: lit ? times(mix([1.25, .5, .2], [1.62, 1.47, 1.24], clamp(up / .35, 0, 1)), clamp((up + .03) / .1, 0, 1) * m.sun) : [.06, .072, .11],
    top: times(slate(mix([.016, .026, .062], [.2, .4, .75], day), m.dull * .78), lerp(1, m.veilLight * .82, m.dull)),
    ground: times(slate(mix([.02, .022, .03], [.4, .37, .32], day), m.dull * .6), lerp(1, m.veilLight * .8, m.dull)),
    warm: mix(low, [1.05, .86, .64], day * (1 - m.dull) * .45 + dusk * (1 - m.dull * .7) * .65),
  };
}
