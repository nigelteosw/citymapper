import { clamp, lerp } from './math.ts';

export type WeatherKind = 'clear' | 'cloudy' | 'drizzle' | 'storm';

export interface Mood {
  cover: number; sheet: number; base: number; thick: number; density: number; // cumulus volume
  veil: number; veilLight: number; shelf: number;                             // overcast sheet & storm shelf
  sun: number; haze: number; hazeTall: number;                                // direct sun, sea-level haze (1/m), scale height (m)
  rain: number; wind: number; dull: number;                                   // rain amount, wind, sky slate desaturation
}

export const WEATHER_KINDS: WeatherKind[] = ['clear', 'cloudy', 'drizzle', 'storm'];

export const MOODS: Record<WeatherKind, Mood> = {
  clear:   { cover: 0.28, sheet: 0.00, base: 850, thick: 3400, density: 0.0085, veil: 0.00, veilLight: 1.00, shelf: 0.0, sun: 1.00, haze: 0.000045, hazeTall: 1200, rain: 0.00, wind: 0.30, dull: 0.00 },
  cloudy:  { cover: 0.65, sheet: 0.18, base: 740, thick: 2700, density: 0.0090, veil: 0.16, veilLight: 0.94, shelf: 0.0, sun: 0.44, haze: 0.000085, hazeTall: 1400, rain: 0.00, wind: 0.50, dull: 0.30 },
  drizzle: { cover: 0.90, sheet: 0.52, base: 600, thick: 2200, density: 0.0095, veil: 0.92, veilLight: 0.80, shelf: 0.0, sun: 0.10, haze: 0.000320, hazeTall: 2600, rain: 0.42, wind: 0.60, dull: 0.78 },
  storm:   { cover: 1.00, sheet: 0.68, base: 480, thick: 2600, density: 0.0110, veil: 1.00, veilLight: 0.42, shelf: 1.0, sun: 0.04, haze: 0.000850, hazeTall: 4000, rain: 1.00, wind: 1.15, dull: 1.00 },
};

const KEYS = Object.keys(MOODS.clear) as (keyof Mood)[];

export class Weather {
  kind: WeatherKind = 'clear';
  readonly mood: Mood = { ...MOODS.clear };
  /** Road wetness 0..1: rises quickly in rain, dries more slowly after. */
  wet = 0;
  /** Elapsed weather animation time in seconds. */
  time = 0;
  /** Incremented whenever cloud parameters change enough to warrant a re-bake. */
  cloudVersion = 0;
  private from: Mood = { ...MOODS.clear };
  private target: Mood = MOODS.clear;
  /** The weather as it will be once it has finished changing. */
  get aim(): Mood { return this.target; }
  /** True while one kind of weather gives way to another, when the whole picture changes with every frame. */
  get turning(): boolean { return this.blend < 1; }
  private blend = 1;

  set(kind: WeatherKind, instant = false) {
    if (kind === this.kind && (!instant || this.blend >= 1)) return;
    this.kind = kind;
    this.from = { ...this.mood };
    this.target = MOODS[kind];
    if (instant) {
      for (const k of KEYS) this.mood[k] = this.target[k];
      this.blend = 1;
      this.wet = this.mood.rain > 0 ? clamp(0.45 + this.mood.rain * 0.55, 0, 1) : 0;
    } else {
      this.blend = 0;
    }
    this.cloudVersion++;
  }

  /** True while rain is falling, weather is transitioning, or roads are still drying. */
  get active(): boolean {
    const wantWet = this.mood.rain > 0.01 ? clamp(0.45 + this.mood.rain * 0.55, 0, 1) : 0;
    return this.mood.rain > 0.004 || this.blend < 1 || Math.abs(this.wet - wantWet) > 0.005;
  }

  tick(dt: number): boolean {
    const step = Math.min(Math.max(dt, 0), 0.1);
    const wasActive = this.active;
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + step / 2.2);
      const t = this.blend * this.blend * (3 - 2 * this.blend);
      for (const k of KEYS) this.mood[k] = lerp(this.from[k], this.target[k], t);
    }
    const wantWet = this.mood.rain > 0.01 ? clamp(0.45 + this.mood.rain * 0.55, 0, 1) : 0;
    const rate = wantWet > this.wet ? 0.55 : 0.16;
    if (Math.abs(this.wet - wantWet) > 0.001) {
      this.wet += (wantWet - this.wet) * Math.min(1, step * rate * 3);
      if (Math.abs(this.wet - wantWet) <= 0.003) this.wet = wantWet;
    }
    if (this.mood.rain > 0.004 || this.wet > 0.004) this.time += step;
    return wasActive || this.active;
  }
}
