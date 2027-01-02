import { Camera, FOV, type Pose } from './view/camera.ts';
import { fetchGz, fetchGzJson, retry, HEIGHT_SOURCES, KINDS, type Manifest } from './engine/format.ts';
import { bindControls } from './view/controls.ts';
import { type Entry, Labels } from './ui/labels.ts';
import { cityUrl, Loader } from './engine/loader.ts';
import { sunDirection } from './engine/math.ts';
import { NONE, Renderer } from './engine/renderer.ts';
import { Rain } from './engine/rain.ts';
import { WEATHER_KINDS, type WeatherKind } from './engine/weather.ts';
import { Surfaces } from './land/surfaces.ts';
import { Terrain } from './land/terrain.ts';
import { bindSearch, esc } from './ui/search.ts';
import { MasterPlan } from './land/masterplan.ts';
import { Pace } from './engine/pace.ts';
import { Minimap } from './ui/minimap.ts';
import { toSvy21 } from './land/svy21.ts';
import type { Drive } from './drive/drive.ts';
import type { Moored, Sailing } from './sea/fleet.ts';
import type { Sign } from './street/signs.ts';
import type { Signals } from './street/signals.ts';
import type { People } from './street/people.ts';
import type { Vehicles } from './street/vehicles.ts';
import type { Rail, RailData } from './rail/rail.ts';
import type { Book } from './rail/station/book.ts';
import type { Soundscape } from './audio/audio.ts';
import { Walker } from './view/walk.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const HOME: Pose = { x: 30150, y: 29550, dist: 2700, yaw: -.75, pitch: .5 };
const ISLAND: Pose = { x: 28500, y: 35500, dist: 47000, yaw: 0, pitch: 1.05 };
/** Offered before anything is typed: name, detail, and a view that shows it well. */
const TOUR: [string, string, Pose][] = [
  ['Marina Bay', 'Skyline and waterfront', HOME],
  ['Gardens by the Bay', 'Supertrees and conservatories', { x: 31420, y: 29390, dist: 520, yaw: -.5, pitch: .4 }],
  ['Chinatown', 'Shophouses', { x: 29150, y: 29700, dist: 800, yaw: .4, pitch: .6 }],
  ['Orchard Road', 'Shopping', { x: 27900, y: 31750, dist: 1300, yaw: 1.9, pitch: .5 }],
  ['Sentosa', 'Island resort', { x: 26300, y: 26200, dist: 3200, yaw: .5, pitch: .6 }],
  ['Changi Airport', 'Jewel and terminals', { x: 45400, y: 37900, dist: 2300, yaw: .6, pitch: .55 }],
  ['Punggol', 'Waterfront HDB town', { x: 36100, y: 43300, dist: 2400, yaw: .2, pitch: .55 }],
  ['Bukit Timah Hill', 'Highest point, 164 m', { x: 21700, y: 37100, dist: 2600, yaw: .7, pitch: .4 }],
  ['Pulau Ubin', 'Puaka Hill and the old quarries', { x: 41990, y: 43330, dist: 1100, yaw: 2.4, pitch: .25 }],
  ['Kallang', 'Indoor Stadium and Sports Hub', { x: 32560, y: 31480, dist: 480, yaw: .4, pitch: .42 }],
  ['Our Tampines Hub', 'Community hub round a football pitch', { x: 39918, y: 37250, dist: 420, yaw: .4, pitch: .6 }],
];
/** Small screens; the same test as in style.css. */
const PHONE = '(max-width: 700px), (max-height: 500px)';
const parse = (h: string) => { const v = h.slice(1).split(',').map(Number); return v.length >= 5 && v.every(Number.isFinite) ? v : null; };

function fail(title: string, text: string) { const f = $('fail'); f.hidden = false; f.innerHTML = `<h2>${title}</h2><p>${esc(text)}</p>`; }

async function start() {
  if (!navigator.gpu) throw new Error('no-webgpu');
  if (matchMedia('(pointer: coarse)').matches) for (const k of ['gesturestart', 'gesturechange'] as const) addEventListener(k, (e) => e.preventDefault(), { passive: false });
  const m = await retry(async () => {
    const res = await fetch(cityUrl('manifest.json'), { cache: 'no-cache' });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) throw new Error('The map data could not be reached. Check your connection and reload. (Running it yourself? Build the data first: see the README.)');
    return res.json() as Promise<Manifest>;
  });
  const hgt = await retry(() => fetchGz(cityUrl('terrain.bin', m.v), (raw) => { if (raw.length !== m.gw * m.gh * 2) throw new Error('The terrain data is incomplete.'); return raw; }));
  const terrain = new Terrain(m, hgt), canvas = $<HTMLCanvasElement>('gl');
  const r = await Renderer.create(canvas, m, terrain.h);

  const qs = new URLSearchParams(location.search);
  const qAt = qs.get('at')?.split(',').map(Number).filter((v) => Number.isFinite(v));
  const saved = parse(location.hash);
  const initPose: Pose = qAt && qAt.length >= 2
    ? { x: qAt[0]!, y: qAt[1]!, dist: qAt[2] ?? HOME.dist, yaw: qAt[3] ?? HOME.yaw, pitch: qAt[4] ?? HOME.pitch }
    : saved ? { x: saved[0]!, y: saved[1]!, dist: saved[2]!, yaw: saved[3]!, pitch: saved[4]! } : HOME;
  const cam = new Camera(initPose, (x, y) => terrain.at(x, y));
  const labels = new Labels($<HTMLCanvasElement>('labels'));
  const qHour = qs.has('hour') ? Number(qs.get('hour')) : NaN;
  let hour = Math.min(24, Math.max(0, Number.isFinite(qHour) ? qHour : (saved?.[5] ?? 10))), dirty = true, running = false, last = 0, ticked = 0, resting = true, fading = false, idle = 0, frames = 0, fpsAt = 0, fps = 0;
  /** A phone starts without smooth edges while moving, to spare its battery, and gets them once it proves to have time to spare. */
  const pace = new Pace(!matchMedia('(pointer: coarse)').matches);
  const day = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 1)) / 864e5) + 1;

  /** Keep frames coming; and have the city itself drawn again. */
  const wake = () => { if (!running) { running = true; last = ticked = performance.now(); fpsAt = last; frames = 0; requestAnimationFrame(frame); } };
  const invalidate = () => { dirty = true; wake(); };
  const time = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor(h % 1 * 60 + .01)).padStart(2, '0')}`;
  const setSun = () => { r.sun = sunDirection(day, hour); $('clock').textContent = time(hour); document.documentElement.classList.toggle('night', r.sun[2] < -.02); invalidate(); };
  const [sunrise, sunset] = [[5, 1], [21, -1]].map(([h, step]) => { let t = h!; while (sunDirection(day, t)[2] < -.0145) t += step! / 120; return t; }) as [number, number];
  const resize = () => { cam.w = innerWidth; cam.h = innerHeight; document.documentElement.style.setProperty('--tools', `${Math.ceil($('tools').getBoundingClientRect().width)}px`); cover(); void showStrip(); invalidate(); };
  /** Tell the labels which parts of the screen are under panels. True if that has changed. */
  const cover = () => {
    const was = String(labels.covered);
    labels.covered = [...document.querySelectorAll('.search > :not(#results), .nav > *, .over, .time, .tools, #legend, #strip')].map((e) => e.getBoundingClientRect()).filter((b) => b.width).map((b) => [b.left, b.top, b.right, b.bottom]);
    return String(labels.covered) !== was;
  };

  /** When the map was last used. Trains stand still once it has been left alone for a while, so that an open map costs nothing. */
  let touched = performance.now();
  for (const k of ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const) addEventListener(k, () => { touched = performance.now(); if (rail || people) wake(); }, { passive: true, capture: true });

  const inUse = (now: number) => now - touched < (cam.walk ? 180_000 : 30_000);
  /** With no train in view no frames are asked for, but the trains out of view go on, twice a second and undrawn, until one arrives. */
  let expecting = false;
  function expect() {
    if (expecting || !rail) return; expecting = true;
    setTimeout(() => {
      expecting = false; if (running || !rail || document.hidden || !inUse(performance.now())) return;
      let seen = false; for (let i = 0; i < 5; i++) seen = rail.advance(.1, cam) || seen;
      if (seen) wake(); else expect();
    }, 500);
  }

  // Frames are drawn only while something changes. While moving, the picture is as good as the GPU can keep up with; at rest it is always full.
  function frame(now: number) { try { step(now); } catch (e) { running = false; throw e; } }   // one bad frame must not stop later ones
  function step(now: number) {
    pace.tick(now - ticked); ticked = now;
    if (r.inflight > 1) { requestAnimationFrame(frame); return; }   // the GPU is behind: queueing more would only add lag
    const gap = now - last, dt = Math.max(0, Math.min(.1, gap / 1000)); last = now;
    drive?.advance(dt); const more = loader.land(), walking = walker.tick(dt);
    const weatherMoving = r.weather.tick(dt), raining = r.weather.mood.rain > 0.004;
    if (raining !== rainOn) { rainOn = raining; movers(); dirty = true; }
    rain.sheltered = !!drive?.isInside || !!rail?.isRiding || r.inside;
    const railing = !!rail && (inUse(now) || rail.isRiding || soundOn) && rail.advance(dt, cam);
    const moving = cam.update(dt) || walking || !!rail?.carried, wetter = Math.abs(r.weather.wet - wetSeen) > .04, must = moving || dirty || r.weather.turning || wetter;      // roads dry over a quarter of a minute: a few pictures of that will do
    const nearTrain = soundOn && rail ? rail.nearestAudio(cam.eye, cam.right) : null;
    if (sound && soundOn) {
      const wx = cam.cur.x, wy = cam.cur.y;
      const walkStep = cam.walk && !cam.mount && !rail?.isRiding && Number.isFinite(walkPrevX) ? Math.hypot(wx - walkPrevX, wy - walkPrevY) : 0;
      walkPrevX = wx; walkPrevY = wy;
      const alt = Math.max(0, cam.eye[2] - terrain.at(cam.eye[0], cam.eye[1]));
      sound.update(dt, {
        ambience: { alt, rain: r.weather.mood.rain, wind: r.weather.mood.wind, storm: r.weather.mood.shelf, sheltered: rain.sheltered, walkStep },
        train: nearTrain,
        vehicle: drive ? drive.audio() : null,
        wet: r.weather.wet,
      });
    }
    const lively = now - touched < (cam.walk ? 180_000 : 120_000), strolling = !!people && lively && !r.inside && people.advance(now, eye(), { hour, rain: r.weather.mood.rain, calls: cars?.calls ?? [], clock: beat() });
    const driving = !!cars && (lively || chosen || !!drive) && cars.advance(now, eye(), drive?.you()), sailing = !!ships && ships.advance(Date.now() / 1000, cam), live = driving || strolling || sailing || railing || weatherMoving || (soundOn && (!!nearTrain || !!drive || r.weather.mood.rain > 0.004));   // something that moves is in sight, so frames go on while the view rests
    if (must || live && !r.smooth) {
      dirty = false; frames++; let again = more;
      if (cam.walk && !cam.mount) { const here = loader.ready(cam.goal.x, cam.goal.y); if (here && !clear) { walker.settle(); again = true; } clear = here; }
      if (now - looked > 200) { looked = now; loader.look(); void lamps(); void farms(); void settled(); void rails(); void folk(); }
      if (moving) { idle = 0; touched = now; if (resting) { resting = false; pace.begin(); } else pace.frame(gap, r.took); r.scale = pace.scale; r.smooth = pace.sharp; }
      wetSeen = r.weather.wet; r.render(cam); dirty = r.pending || again; fading = labels.draw(cam, r.sun[2] < 0, indoors()); document.body.classList.toggle('under', r.inside); mini.draw(cam, r.sun[2] < -.02); needle.style.transform = `rotate(${-cam.cur.yaw}rad) scaleY(${.55 + .45 * Math.sin(Math.max(.2, cam.cur.pitch))})`;
      const flat = cam.goal.pitch > 1.4, label = flat ? '3D' : '2D', title = flat ? 'Tilt the view' : 'Look straight down'; if (tiltText !== label) { tiltText = label; tilt.textContent = label; tilt.title = title; } place();
      if (moving && now - fpsAt > 400) { fps = frames * 1000 / (now - fpsAt); fpsAt = now; frames = 0; showStats(); }
    } else if ((driving || strolling || ships?.due || railing && rail!.due || raining) && live && now - shown > (driving || raining ? calmly : Math.max(calmly, 30))) { shown = now; r.animate(cam); }
    if (!must && fading) fading = labels.draw(cam, r.sun[2] < 0, indoors());
    if (must) idle = Math.min(idle, 10); else if (cam.held) idle = 0;   // a resting finger is about to move again: changing resolution now would stutter
    else if (++idle === 8) { resting = true; if (!r.smooth) { r.scale = 1; r.smooth = true; dirty = true; } }
    const on = moving || dirty || fading || idle < 10; if (on || live) requestAnimationFrame(frame); else { running = false; expect(); }
    if (!on && idle < 99) { idle = 99;   // just come to rest
      fps = 0; loader.look(); void lamps(); void farms(); void settled(); void rails(); void folk(); showStats(); save(); void showStrip(); if (cover()) invalidate(); }
  }
  /** Moving traffic, while it is switched on. At rest it is drawn at most 60 times a second, or 30 on a phone, to spare the battery. */
  let cars: Vehicles | undefined, ships: Sailing | undefined, moored: Moored | undefined, shown = 0; const calmly = matchMedia('(pointer: coarse)').matches ? 30 : 12;
  const eye = () => { const [x, y, z] = cam.eye, l = Math.hypot(cam.fwd[0], cam.fwd[1]) || 1; return { x, y, z: z - terrain.at(x, y), dx: cam.fwd[0] / l, dy: cam.fwd[1] / l, wide: Math.atan(Math.tan(cam.fov / 2) * cam.w / cam.h), px: cam.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(cam.fov / 2)) }; };
  /** In a station, below the street or in a hall on it: the city's names would show through its walls. */
  const indoors = () => r.inside || cam.walk && !!rail?.inside && !Number.isNaN(rail.inside.plan.floor(cam.goal.x, cam.goal.y, walker.feet));
  let barHtml = '', whereText = '', tiltText = '';
  /** Name what is in view, and draw a scale bar for the middle of the screen. */
  function place() {
    const { x, y, dist } = cam.cur, name = dist > 22000 ? 'Singapore' : labels.nearest(x, y, dist > 6000) ?? 'Singapore'; if (name !== whereText) where.textContent = whereText = name;
    const m1 = dist * 2 * Math.tan(FOV / 2) / cam.h, raw = m1 * 90, e = 10 ** Math.floor(Math.log10(raw)), len = (raw / e >= 5 ? 5 : raw / e >= 2 ? 2 : 1) * e;
    const html = cam.walk ? '' : `${len >= 1000 ? `${len / 1000} km` : `${len} m`}<i style="width:${Math.round(len / m1)}px"></i>`; if (html !== barHtml) bar.innerHTML = barHtml = html;
  }
  const link = () => { const g = cam.goal; return '#' + [Math.round(g.x), Math.round(g.y), Math.round(g.dist), g.yaw.toFixed(3), g.pitch.toFixed(3), hour].join(','); };
  const save = () => { if (!cam.walk) history.replaceState(null, '', link()); };
  /** When the loader last looked at the view; and whether every wall round a walker had arrived by the last frame. */
  let looked = 0, clear = false, wetSeen = 0;
  const view = () => { const c = cam.ahead(); return { eye: c.eye, planes: c.planes, x: c.cur.x, y: c.cur.y, dist: c.cur.dist, px: c.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(c.fov / 2)) }; };
  const surfaces = new Surfaces((x, y) => terrain.at(x, y)), loader = new Loader(m, r, surfaces, view, () => { idle = 0; invalidate(); showStats(); });
  const needle = document.querySelector<SVGElement>('#north svg')!, tilt = $('tilt'), where = $('where'), bar = $('bar'), walkBtn = $('walk'), hint = $('hint');
  const walker = new Walker(cam, () => loader.tiles, (x, y) => terrain.at(x, y), surfaces); cam.floor = (x, y) => walker.floor(x, y);
  /** The spot on a road, a bridge or the ground that a pixel shows. */
  const spot = (x: number, y: number) => {
    const ray = cam.ray(x, y);
    if (cam.walk && rail) {
      const tr = rail.trainSpace.hit(cam.eye, ray);
      if (tr) return { x: tr[0], y: tr[1], z: tr[2], deck: false };
    }
    const room = walker.space;
    if (cam.walk && room?.under(cam.goal.x, cam.goal.y, walker.feet)) { const q = rail?.inside?.plan.hit(cam.eye, ray); return q ? { x: q[0], y: q[1], z: q[2], deck: false } : null; }
    const p = surfaces.hit(cam.eye, ray, cam.walk ? 400 : cam.cur.dist * 12); return p && { x: p[0], y: p[1], z: p[2], deck: p[2] > terrain.at(p[0], p[1]) + .7 };
  };
  let hintTimer = 0;
  const say = (text: string, ms = 5000) => { clearTimeout(hintTimer); hint.textContent = text; hint.hidden = !text; if (ms) hintTimer = window.setTimeout(() => { hint.hidden = true; }, ms); };
  const touch = matchMedia('(pointer: coarse)').matches;

  // --- getting around. Each trip is a history entry, so the browser's Back button returns to the last view.
  function visit(p: Partial<Pose>, done?: () => void) {
    if (drive) park(); if (cam.walk) { surface(); street(false); Object.assign(cam.goal, { dist: 300, pitch: .5 }); Object.assign(cam.cur, cam.goal); }
    save(); const g = cam.goal; history.pushState(null, '', '#' + [p.x ?? g.x, p.y ?? g.y, p.dist ?? g.dist, p.yaw ?? g.yaw, p.pitch ?? g.pitch, hour].map((v) => +v.toFixed(3)).join(','));
    cam.travel(p, done); invalidate();
  }
  const visitEntry = (e: Entry) => visit({ x: e[2], y: e[3], dist: e[4] === 'area' ? 5000 : e[4] === 'subzone' ? 2200 : Math.max(420, (e[6] - terrain.at(e[2], e[3])) * 3.5), pitch: Math.min(.6, Math.max(.35, cam.goal.pitch)) });
  addEventListener('popstate', () => { const v = parse(location.hash); if (!v) return; if (drive) park(); if (cam.walk) { surface(); street(false); } if (v[5] !== undefined) { hour = Math.min(24, Math.max(0, v[5])); hourEl.value = String(hour); setSun(); } cam.travel({ x: v[0]!, y: v[1]!, dist: v[2]!, yaw: v[3]!, pitch: v[4]! }); invalidate(); });

  let placing = false, sheet: '' | 'layers' | 'key' = '';
  const arm = (on: boolean) => { placing = on; canvas.classList.toggle('place', on); walkBtn.setAttribute('aria-pressed', String(on || cam.walk)); };
  function street(on: boolean) {
    cam.walk = on; walker.stop(); arm(false); document.body.classList.toggle('street', on); walkBtn.querySelector('span')!.textContent = on ? 'Exit' : 'Walk'; if (!on) { say('', 0); cam.rise = 0; } stand();
  }
  function land({ x, y, z, deck }: NonNullable<ReturnType<typeof spot>>) {
    save(); walker.land(x, y, deck ? z : NaN); const [a, b] = loader.ready(x, y) && !deck ? walker.open(x, y) : [x, y]; cam.rise = deck ? z - terrain.at(x, y) : 0; clear = false; arm(false);   // if walls are still to come, step clear of them once they have
    say('', 0);
    cam.travel({ x: a, y: b, dist: 40, pitch: .12 }, () => {
      street(true); Object.assign(cam.goal, { x: a, y: b, dist: 120, pitch: .02 }); Object.assign(cam.cur, cam.goal);
      say(touch ? 'Slide the left stick to walk, and drag anywhere else to look. Run changes the pace.' : 'Click a spot to walk there, or use W A S D. Drag to look, hold Shift to run, Esc to leave.', 8000);
    }); invalidate();
  }
  const leave = () => { if (drive) { park(); cam.travel({ dist: 420, pitch: .5 }); invalidate(); } else if (placing) { arm(false); say('', 0); } else if (cam.walk) { surface(); street(false); cam.interrupt(); Object.assign(cam.goal, { dist: 40, pitch: .12 }); Object.assign(cam.cur, cam.goal); cam.travel({ dist: 700, pitch: .55 }); invalidate(); } };
  // --- driving. The code is fetched the first time; traffic comes on with it, and goes off again if it was off before.
  let drive: Drive | undefined, guest = false; const driveBtn = $<HTMLButtonElement>('drive'); driveBtn.hidden = !m.streets;
  const park = () => {
    if (!drive) return; const { x, y, yaw } = drive.car; drive.destroy(); drive = undefined; driveBtn.setAttribute('aria-pressed', 'false'); say('', 0); if (guest && cars) stopCars(); guest = false;
    Object.assign(cam.goal, { x, y, yaw, dist: 40, pitch: .2 }); Object.assign(cam.cur, cam.goal); cam.rise = cam.lift = 0; invalidate();
  };
  driveBtn.onclick = async () => {
    if (drive) return leave(); surface(); driveBtn.disabled = true; const on = cam.walk, from = { x: cam.goal.x, y: cam.goal.y, yaw: cam.goal.yaw, z: on ? walker.feet : undefined }; say('Getting the car ready…', 0); open(''); arm(false);
    try {
      const [{ Drive }, { decode }, raw] = await Promise.all([import('./drive/drive.ts'), import('./street/traffic.ts'), fetchGz(cityUrl('traffic.bin', m.streets!.traffic), (b) => b)]), net = decode(raw), { Roads } = await import('./land/roads.ts'), at = new Roads(net).lane(from.x, from.y, from.yaw, from.z); if (!at) throw new Error('no road');
      if (on) street(false); save(); await new Promise<void>((done) => { cam.travel({ x: at.x, y: at.y, yaw: cam.cur.yaw + Math.atan2(Math.sin(at.yaw - cam.cur.yaw), Math.cos(at.yaw - cam.cur.yaw)), dist: 40, pitch: .3 }, done); invalidate(); setTimeout(done, 6000); });
      for (let k = 0; k < 200 && !loader.ready(at.x, at.y); k++) { loader.look(); await new Promise((f) => setTimeout(f, 100)); }
      cam.interrupt(); drive = new Drive({ r, cam, surfaces, net, touch, tiles: () => loader.tiles, ground: (x, y) => terrain.at(x, y), arrived: (x, y) => loader.arrived(x, y), cars: () => cars, wake: () => { idle = 0; wake(); }, leave, say });
      drive.place(at); driveBtn.setAttribute('aria-pressed', 'true'); invalidate(); canvas.focus({ preventScroll: true });
      say(touch ? 'Hold the arrows to steer, and Go or Brake with the other thumb. Drag the view to look around.' : 'W A S D or arrows to drive, Space for the handbrake. C changes the view, V the vehicle, R puts you back on the road.', 9000);
      if (!cars) { guest = true; await startCars(); }
    } catch (e) { console.error(e); if (drive) park(); say('Car mode could not be loaded. Check your connection and try again.'); }
    driveBtn.disabled = false;
  };
  walkBtn.onclick = () => { if (placing || cam.walk) leave(); else { arm(true); if (cam.goal.dist > 2500) visit({ dist: 1500, pitch: .8 }); say(`${touch ? 'Tap' : 'Click'} a street to stand there`, 0); } };
  window.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement) && !info.open) { if (sheet) open(''); else leave(); } });
  const zoomBy = (f: number) => { cam.interrupt(); cam.zoom(f, cam.w / 2, cam.h / 2); invalidate(); };
  $('zin').onclick = () => zoomBy(.55); $('zout').onclick = () => zoomBy(1.8); $('home').onclick = () => visit(ISLAND);
  $('locate').onclick = () => {
    if (!navigator.geolocation) return say('Your browser does not share location');
    say('Finding you…', 0);
    navigator.geolocation.getCurrentPosition((p) => {
      const { latitude: la, longitude: lo } = p.coords; if (la < 1.15 || la > 1.48 || lo < 103.6 || lo > 104.1) return say('You are outside Singapore, so there is nothing to show at your location');
      const [x, y] = toSvy21(la, lo); say('', 0); visit({ x, y, dist: 500, pitch: .6 });
    }, (e) => say(e.code === 1 ? 'Allow location access in your browser to use this' : 'Your location could not be found. Try again.'), { enableHighAccuracy: true, timeout: 10000 });
  };
  const mini = new Minimap($<HTMLCanvasElement>('mini'), cityUrl('overview.png'), (x, y, drag) => {
    if (drag && !cam.walk) { cam.fly({ x, y }); invalidate(); } else if (!drag) visit({ x, y, dist: Math.min(cam.walk ? 700 : cam.goal.dist, 6000) });
  }, () => invalidate());
  if (!localStorage.getItem('seen')) {
    say(touch ? 'Drag to move. Pinch to zoom. Twist with two fingers to turn.' : 'Drag to move. Scroll to zoom. Right-drag to turn and tilt.', 0);
    const seen = () => { localStorage.setItem('seen', '1'); setTimeout(() => { if (!placing && !cam.walk) say('', 0); }, 2500); };
    canvas.addEventListener('pointerdown', seen, { once: true }); canvas.addEventListener('wheel', seen, { once: true, passive: true });
  }

  /** Say what is being downloaded, but only when something has to be. */
  const dataBox = $('data'), dataTitle = dataBox.children[0] as HTMLElement, dataText = dataBox.children[1] as HTMLElement, loadEl = $('load'), loadBar = loadEl.firstElementChild as HTMLElement, statsEl = $('stats');
  let dataShown = false, dataWas = '', statsWas = '', loadDone = -1;
  function showDownload(left: number) {
    const need = Math.ceil(loader.got + loader.left), stuck = loader.stuck > 0, show = !!left && (need > (loader.settled ? 5 : 1) || stuck);
    if (show !== dataShown) { dataShown = show; dataBox.hidden = !show; } if (!show) return;
    const title = stuck ? 'Some of the map is not loading' : `Downloading this area: ${Math.min(need, Math.floor(loader.got))} of ${need} MB`;
    const text = stuck ? 'Still trying. If this stays, check your connection or reload the page.' : 'Other areas load as you go to them. Each is saved in this browser, so it opens quicker next time.';
    const now = title + '\n' + text; if (now === dataWas) return; dataWas = now; if (dataTitle.textContent !== title) dataTitle.textContent = title; if (dataText.textContent !== text) dataText.textContent = text;
  }
  function showStats() {
    const left = loader.remaining, s = r.stats, parts: string[] = [];
    const done = Math.round((1 - left / loader.inView) * 100);
    if (loadEl.hidden !== !left) loadEl.hidden = !left;
    if (done !== loadDone) { loadDone = done; loadEl.setAttribute('aria-valuenow', String(done)); loadBar.style.width = done + '%'; }
    if (left) parts.push(`Loading ${done}%`);
    if (loader.stuck) parts.push(`${loader.stuck} map files are being retried`);
    showDownload(left);
    if (fps > 1) parts.push(`${Math.round(fps)} fps`);
    if (s.gpuMs) parts.push(`${s.gpuMs.toFixed(1)} ms GPU`);
    if (s.tris) parts.push(`${(s.tris / 1e6).toFixed(1)}M triangles`);
    const text = parts.join('  ·  '); if (text !== statsWas) statsEl.textContent = statsWas = text;
  }
  r.onStats = showStats;

  // --- selection
  const card = $('card'), plan = new MasterPlan(cityUrl('')); let planOn = false;
  /** Zone and plot ratio at a point, as a line for the card. */
  const zoning = async (x: number, y: number) => {
    const p = planOn ? await plan.at(x, y).catch(() => null) : null;
    return p && `<div class="zone"><i style="background:${p.colour}"></i><span><b>${esc(p.zone)}</b>${p.ratio ? `<br>Plot ratio ${esc(p.ratio)}` : ''}</span></div>`;
  };
  const closable = () => { card.hidden = false; card.querySelector('button')!.onclick = () => { asked++; card.hidden = true; select(NONE); }; };
  let asked = 0;
  const select = (from: number, to = from + 1) => { r.selected = from; r.selectedEnd = to; invalidate(); };
  async function choose(id: number, at: [number, number] | null = null) {
    const turn = ++asked, hit = id === NONE ? null : await loader.lookup(id).catch(() => null);
    if (turn !== asked) return;
    if (!hit) {
      card.hidden = true; select(NONE); const z = at && await zoning(...at); if (!z || turn !== asked) return;
      card.innerHTML = `<button class="x" aria-label="Close">✕</button><h2>Land use</h2>${z}<p class="src">URA Master Plan 2025, updated ${esc(plan.info!.updated)}. Indicative only.</p>`; closable(); return;
    }
    select(hit.from, hit.to);
    const [b0, b1, size, extra] = hit.rec as unknown as [number, number, number, number], [name, addr, postal, osm, lat, lng] = hit.meta, kind = KINDS[b0 >>> 24 & 15]!;
    const year = extra & 0xffff, src = b1 >>> 24 & 15, about = src >= 3 ? '<small>about</small> ' : '', bridge = KINDS[b0 >>> 24 & 15] === 'Structure';
    const rows: [string, string][] = [['Height', `${about}${((size & 0xffff) / 10).toFixed(src === 0 ? 1 : 0)} m`]];
    if (!bridge && size >>> 16 & 255) rows.push(['Storeys', `${about}${size >>> 16 & 255}`]);
    if (year) rows.push([bridge ? 'Opened' : 'Completed', String(year)]);
    const from = osm.startsWith('mrt:') ? 'Modelled from photos by the sg-mrt project.' : bridge ? 'Modelled from photos on its mapped line.' : `${HEIGHT_SOURCES[src] ?? 'Modelled from photos'}. Outline from ${osm.startsWith('auto:') ? `${osm.slice(5)}, machine-detected` : osm ? 'OpenStreetMap' : 'HDB'}.`;
    const title = name || addr || kind, sub = [name && addr, postal, title !== kind && kind].filter(Boolean).join(', ');
    card.innerHTML = `<button class="x" aria-label="Close">✕</button><h2>${esc(title)}</h2><p>${esc(sub)}</p><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div id="zoning"></div><p class="src">${esc(from)}</p><a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}" target="_blank" rel="noreferrer">Compare with street photos</a>`;
    closable(); const z = await zoning(...toSvy21(lat, lng)); if (z && turn === asked) $('zoning').innerHTML = z;
  }
  const stand = bindControls(canvas, cam, walker, invalidate, async (x, y) => {
    if (drive) return;
    if (placing) { const p = spot(x, y); if (p) land(p); else say('That is the sky. Pick a spot on the ground.', 0); return; }
    if (cam.walk) {
      const way = walker.space?.along(cam.goal.x, cam.goal.y, walker.feet, cam.eye, cam.ray(x, y)), p = way ? null : spot(x, y);
      if (way) walker.route(way); else if (p) walker.goTo(p.x, p.y);
      invalidate(); return;
    }
    const at = cam.hit(x, y);
    const l = labels.hit(x, y); if (l) return visitEntry(l);
    await choose(await r.pick(cam, x, y), at);
  });
  canvas.addEventListener('pointermove', (e) => { if (!e.buttons) canvas.classList.toggle('label', !placing && !cam.walk && !!labels.hit(e.clientX, e.clientY)); });

  // --- toolbar
  const hourEl = $<HTMLInputElement>('hour'); hourEl.value = String(hour);
  const along = (h: number) => `calc(12px + (100% - 24px) * ${(h / 24).toFixed(4)})`, stop = (c: string, h: number) => `${c} ${along(h)}`;
  hourEl.style.setProperty('--sky', `linear-gradient(90deg,${[stop('#16263f', sunrise - .9), stop('#e58a4e', sunrise), stop('#8cc4e6', sunrise + 1.4), stop('#8cc4e6', sunset - 1.4), stop('#e58a4e', sunset), stop('#16263f', sunset + .9)]})`);
  for (const [id, h] of [['rise', sunrise], ['set', sunset]] as const) { $(id).textContent = time(h); $(id).style.left = along(h); $(id).title = id === 'rise' ? 'Sunrise' : 'Sunset'; }
  hourEl.oninput = () => { hour = +hourEl.value; setSun(); };
  const RAMP = 'linear-gradient(90deg,#2b3a67,#2f6f8f,#3fa38a,#a9c25a,#f0b44c,#e4572e)', legend = $('legend'), key = legend.lastElementChild as HTMLElement, modeEl = $<HTMLSelectElement>('mode');
  const showLegend = () => {
    legend.hidden = r.mode === 0 && !planOn; key.innerHTML = ''; if (legend.hidden && sheet === 'key') open('');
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
    const turn = ++stripTurn; strip.hidden = legend.hidden; if (strip.hidden || !matchMedia(PHONE).matches) return;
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
  const layersBtn = $('layers');
  function open(name: '' | 'layers' | 'key') {
    sheet = name; for (const s of ['layers', 'key'] as const) document.body.classList.toggle('show-' + s, name === s);
    layersBtn.setAttribute('aria-expanded', String(name === 'layers')); $('more').setAttribute('aria-expanded', String(name === 'key')); invalidate();
  }
  layersBtn.onclick = () => open(sheet === 'layers' ? '' : 'layers'); $('more').onclick = () => open('key'); $('less').onclick = () => open('');
  canvas.addEventListener('pointerdown', () => { if (sheet) open(''); });
  /** URA gives some zones the same colour: list those together. */
  const groups = (z: [string, string][]) => { const by = new Map<string, string[]>(); for (const [n, c] of z) by.set(c, [...by.get(c) ?? [], n]); return [...by].map(([c, n]) => [n.map((s, i) => i ? s[0]!.toLowerCase() + s.slice(1) : s).join(', '), c, n] as const); };
  modeEl.onchange = () => { open(''); r.mode = +modeEl.value; invalidate(); showLegend(); };
  const qMode = qs.has('mode') ? Number(qs.get('mode')) : NaN;
  if (Number.isInteger(qMode) && qMode >= 0 && qMode <= 3) { r.mode = qMode; modeEl.value = String(qMode); showLegend(); }
  const rain = new Rain(r, r.weather, invalidate), weatherEl = $<HTMLSelectElement>('weather');
  let rainOn = false, sound: Soundscape | undefined, soundOn = false, walkPrevX = NaN, walkPrevY = NaN;
  const qWeather = qs.get('weather') as WeatherKind | null;
  if (qWeather && WEATHER_KINDS.includes(qWeather)) { r.weather.set(qWeather, true); weatherEl.value = qWeather; }
  weatherEl.onchange = () => { open(''); r.weather.set(weatherEl.value as WeatherKind); invalidate(); };
  const soundBtn = $<HTMLButtonElement>('sound');
  soundBtn.onclick = async () => {
    open('');
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) {
      if (!sound) { const { Soundscape } = await import('./audio/audio.ts'); sound = new Soundscape(); }
      await sound.unlock();
      sound.setMuted(false);
      walkPrevX = cam.cur.x; walkPrevY = cam.cur.y;
      wake();
    } else {
      sound?.setMuted(true);
    }
  };
  const planBtn = $<HTMLButtonElement>('plan');
  planBtn.onclick = async () => {
    planBtn.disabled = true; open('');
    try {
      if (planOn) { planOn = false; again = true; picks.clear(); await r.setPlan(null); }
      else { say('Loading the Master Plan…', 0); const grids = await plan.load(); await r.setPlan({ info: plan.info!, grids }); planOn = true; say('', 0); }
    } catch (e) { console.error(e); say('The Master Plan could not be loaded. Check your connection and try again.'); }
    planBtn.disabled = false; planBtn.setAttribute('aria-pressed', String(planOn)); showLegend(); invalidate();
  };
  // --- streets. Lamps come once the first view is complete: near the ground, or from any height after dark, when they light the whole island. Traffic, and the code for it, is fetched when switched on and all of it dropped when switched off.
  const carsBtn = $<HTMLButtonElement>('cars'), streets = m.streets; carsBtn.hidden = !streets;
  let lampsAsked = false, signals: Signals | undefined;
  const lamps = async () => {
    if (lampsAsked || !streets || !loader.settled || cam.cur.dist > 9000 && r.sun[2] > .1) return; lampsAsked = true;
    try {
      const get = (f: string, v: string) => fetchGz(cityUrl(f, v), (b) => b), [{ Lamps }, raw, lights, heads, signs] = await Promise.all([import('./street/lamps.ts'), get('lamps.bin', streets.lamps),
        streets.signals ? import('./street/signals.ts') : undefined, streets.signals ? get('signals.bin', streets.signals) : undefined, streets.signs?.length ? import('./street/signs.ts') : undefined]);
      r.scenery.push(new Lamps(r, raw, invalidate)); if (signs) { const out = streets.boards ? await get('boards.json', streets.boards).then((b) => JSON.parse(new TextDecoder().decode(b)) as Sign[]).catch((e) => { console.error(e); return []; }) : []; r.scenery.push(new signs.Signs(r, [...streets.signs!, ...out], invalidate)); }
      if (m.nightlights) get('nightlights.bin', m.nightlights).then((b) => { r.scenery.push(new Lamps(r, b, invalidate)); invalidate(); }).catch(console.error);
      if (m.parked) Promise.all([import('./street/parked.ts'), get('parked.bin', m.parked)]).then(([{ Parked }, b]) => { r.scenery.push(new Parked(r, b, touch || (navigator.hardwareConcurrency || 4) <= 4, invalidate)); invalidate(); }).catch(console.error);
      if (m.furniture) Promise.all([import('./decor/furniture.ts'), get('furniture.bin', m.furniture)]).then(([{ Furniture }, b]) => { r.scenery.push(new Furniture(r, b, touch || (navigator.hardwareConcurrency || 4) <= 4, invalidate)); invalidate(); }).catch(console.error);
      if (lights) { signals = new lights.Signals(r, heads!, beat, invalidate); r.scenery.push(signals); movers(); }
    } catch (e) { console.error(e); setTimeout(() => { lampsAsked = false; }, 30_000); }
  };
  /** Once the first view is complete: the pipelines that save a little by day, and after dark the bay's reflections, painted first so that lamps and boats go over them. */
  let mirrorAsked = false;
  const settled = async () => {
    if (!loader.settled) return; r.byDay(); if (mirrorAsked || r.sun[2] > .1) return; mirrorAsked = true;
    try { const { Reflections } = await import('./engine/reflections.ts'); r.scenery.unshift(new Reflections(r, invalidate)); invalidate(); } catch (e) { console.error(e); setTimeout(() => { mirrorAsked = false; }, 30_000); }
  };
  /** The time (s) that traffic lights go by: the traffic's own, while there is any. */
  const beat = () => cars?.count ? cars.clock : performance.now() / 1000;
  // People come by themselves the first time the view is near the streets, unless they have been switched off.
  const peopleBtn = $<HTMLButtonElement>('people'); peopleBtn.hidden = !m.life; let people: People | undefined, peopled = !!m.life && qs.get('people') !== '0', folkAsked = false; peopleBtn.setAttribute('aria-pressed', String(peopled));
  const folk = async () => {
    if (folkAsked || people || !peopled || !loader.settled || cam.eye[2] - terrain.at(cam.eye[0], cam.eye[1]) > 700) return; folkAsked = true;
    try {
      const [{ People: Layer }, { decodeLife }, raw] = await Promise.all([import('./street/people.ts'), import('./street/life.ts'), fetchGz(cityUrl('life.bin', m.life!), (b) => b)]);
      if (peopled) { people = new Layer(r, decodeLife(raw), (x, y) => surfaces.at(x, y, terrain.at(x, y) + 1, 1.2).z, touch ? 400 : 900, wake); movers(); invalidate(); if (!cars && !chosen && !touch && (navigator.hardwareConcurrency || 4) > 4) void startCars(); }
    } catch (e) { console.error(e); setTimeout(() => { folkAsked = false; }, 30_000); return; } folkAsked = false;
  };
  peopleBtn.onclick = () => {
    open(''); peopled = !peopled; peopleBtn.setAttribute('aria-pressed', String(peopled)); rail?.people(peopled); if (!peopled) { people?.destroy(); people = undefined; movers(); } else { void folk(); if (cam.cur.dist > 900) say('Zoom in to see people on the streets'); } invalidate();
  };
  /** What moves, in the order it is painted. The traffic lights' lamps come first, so that vehicles in front of them cover them; people before vehicles, which may pass behind them. */
  const movers = () => { if (signals) signals.apart = !!cars; r.setMoving(...[cars && signals?.lamps, ships, people, cars, rail, rainOn && rain].filter((l) => !!l)); };
  const stopCars = () => { cars?.destroy(); cars = undefined; movers(); carsBtn.setAttribute('aria-pressed', 'false'); invalidate(); };
  /** Whether the traffic was switched on or off by hand. Until then it comes with the people, on a machine that has the strength for it. */
  let chosen = qs.has('cars');
  carsBtn.onclick = () => { open(''); guest = false; chosen = true; if (cars) stopCars(); else void startCars(); };
  async function startCars() {
    carsBtn.disabled = true;
    const fail = (e: unknown) => { console.error(e); stopCars(); say('The traffic could not be loaded. Check your connection and try again.'); };
    try {
      const { Vehicles } = await import('./street/vehicles.ts'), weak = touch || (navigator.hardwareConcurrency || 4) <= 4;
      cars = new Vehicles(r, cityUrl('traffic.bin', streets!.traffic), m.life && cityUrl('life.bin', m.life), weak ? 2200 : 5000, weak, wake, fail); movers(); carsBtn.setAttribute('aria-pressed', 'true'); invalidate();
      if (cam.goal.dist > 6000) say('Zoom in to see vehicles on the roads');
    } catch (e) { fail(e); }
    carsBtn.disabled = false;
  }
  // --- at sea. Fish farms are part of the city and come with the lamps. Ships are fetched when switched on, and dropped when switched off.
  // --- rail. Above-ground trains run on the solved track, underground ones are seen only from their stations.
  /** Below the street in a station: back up to the nearest way out. */
  const surface = () => {
    const room = rail?.inside, g = cam.goal; if (!cam.walk || !room?.plan.under(g.x, g.y, walker.feet)) return;
    const [x, y] = room.plan.doorstep(g.x, g.y); walker.stop(); walker.land(x, y); Object.assign(g, { x, y }); Object.assign(cam.cur, g); cam.rise = cam.lift = 0; clear = false; invalidate();
  };
  /** Always on. Fetched once the first view is complete, so that it does not hold that up; tried again later if it fails. */
  let rail: Rail | undefined, railAsked = false;
  const rails = async () => {
    if (railAsked || !m.rail || !loader.settled) return; railAsked = true;
    try {
      const [{ Rail: Layer }, data] = await Promise.all([import('./rail/rail.ts'), fetchGzJson<RailData>(cityUrl('rail.bin', m.rail))]);
      rail = new Layer(r, data, invalidate, { walker, bare: (x, y) => terrain.at(x, y), street: (x, y, z) => surfaces.at(x, y, z, 1).z, marked: (mark, x, y) => loader.marked(mark, x, y),
        book: (file) => m.ways ? fetchGzJson<Book>(cityUrl(file, m.ways)).catch(() => null) : Promise.resolve(null), peopled: () => peopled, crowd: () => people?.crowd ?? null, mood: () => ({ hour, rain: r.weather.mood.rain }), touch }); r.scenery.push(rail.still); movers(); invalidate();
    } catch (e) { console.error(e); setTimeout(() => { railAsked = false; invalidate(); }, 30_000); }
  };
  const shipsBtn = $<HTMLButtonElement>('ships'); shipsBtn.hidden = !m.ships; let sea: ReturnType<typeof openSea> | undefined, farmsAsked = false;
  const openSea = async () => { const [{ Yard, Moored, Sailing }, { decode }, raw] = await Promise.all([import('./sea/fleet.ts'), import('./sea/ships.ts'), fetchGz(cityUrl('ships.bin', m.ships!), (b) => b)]); return { fleet: decode(raw), yard: new Yard(r, invalidate), Moored, Sailing }; };
  const atSea = () => sea ??= openSea().catch((e) => { sea = undefined; throw e; });
  const farms = async () => {
    if (farmsAsked || !m.ships || !loader.settled || cam.cur.dist > 16000) return; farmsAsked = true;
    try { const { fleet, yard, Moored } = await atSea(); r.scenery.push(Moored.farms(yard, fleet.farms)); invalidate(); } catch (e) { console.error(e); setTimeout(() => { farmsAsked = false; }, 30_000); }
  };
  const dock = () => { const at = moored ? r.scenery.indexOf(moored) : -1; if (at >= 0) r.scenery.splice(at, 1); moored?.destroy(); ships?.destroy(); moored = ships = undefined; movers(); shipsBtn.setAttribute('aria-pressed', 'false'); invalidate(); };
  shipsBtn.onclick = async () => {
    open(''); if (ships) return dock(); shipsBtn.disabled = true;
    try {
      const { fleet, yard, Moored, Sailing } = await atSea(); moored = Moored.ships(yard, fleet.still); r.scenery.push(moored); ships = new Sailing(yard, fleet.movers, wake); movers(); shipsBtn.setAttribute('aria-pressed', 'true'); invalidate();
      setTimeout(() => { if (ships && moored && ships.drawn + moored.drawn < 5) say('Ships are on. Zoom out, or move to the coast, to see them.', 8000); }, 600);   // most of the city has no water in sight
    } catch (e) { console.error(e); dock(); say('The ships could not be loaded. Check your connection and try again.'); }
    shipsBtn.disabled = false;
  };
  // compass: drag turns and tilts, a plain click faces north
  const north = $('north'); let turned = 0;
  north.onpointerdown = (e) => { turned = 0; north.setPointerCapture(e.pointerId); };
  north.onpointermove = (e) => { if (!e.buttons) return; turned += Math.abs(e.movementX) + Math.abs(e.movementY); if (turned < 4) return; cam.interrupt(); cam.goal.yaw -= e.movementX * .012; cam.goal.pitch += e.movementY * .008; invalidate(); };
  north.onclick = () => { if (turned < 4) { cam.fly({ yaw: Math.round(cam.goal.yaw / (2 * Math.PI)) * 2 * Math.PI }); invalidate(); } turned = 0; };
  tilt.onclick = () => { cam.fly({ pitch: cam.goal.pitch > 1.4 ? .55 : 1.57 }); invalidate(); };
  const info = $<HTMLDialogElement>('info'), tot = m.heightSources.reduce((a, b) => a + b, 0);
  info.firstElementChild!.innerHTML = `<h2>Where this map comes from</h2><p>${tot.toLocaleString()} building shapes in Singapore's own survey grid (SVY21). Click any building to see which source its height uses.</p>
    <h3>Building heights</h3><table>${m.heightSources.map((n, i) => `<tr><td>${HEIGHT_SOURCES[i]}</td><td>${(n / tot * 100).toFixed(0)}%</td></tr>`).join('')}</table>
    <h3>Data, by date last updated</h3><table>${m.sources.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p><small>The Master Plan layer is <a href="https://data.gov.sg/datasets/d_7a03324bed531cdff76a16239b0e84e1/view" target="_blank" rel="noreferrer">URA's Master Plan 2025 land use, with amendments</a>. It is indicative, drawn here on a 5 m grid. For decisions, check <a href="https://eservice.ura.gov.sg/maps/index.html?service=mp" target="_blank" rel="noreferrer">URA's own map</a>.</small></p>
    <h3>What is illustrative</h3><p>Vehicles are simulated, not live: they keep to mapped lanes, speed limits, traffic lights and pedestrian crossings. Street lamps and traffic lights stand where LTA records them, or at the nearest edge of the road drawn there; their height and style are typical, and the lights' timings are made up. People are made up too: where they walk follows the mapped roads, and how many there are is a guess from what stands near by and the hour. Buses stop at the mapped bus stops, but follow no real service. Where LTA has no lamps, as on Sentosa, in the ports and on private roads, their places are guessed too.</p><p>Ships and boats are illustrative too, and do not follow real vessels. Anchorages, ferry lines, marinas, fish farms and bases are where OpenStreetMap maps them; which vessels are there is made up, and the patrols and tours follow invented courses.</p><p>MRT and LRT routes, stations and station exits come from OpenStreetMap and LTA. Trains are simplified models of each stock, and their timings, stopping times and which stock runs a trip are illustrative, not a timetable. Underground trains are seen from their stations; how deep they run is a guess from the mapped layer, not surveyed.</p><p>Road edges and lane markings are LTA's survey where it has them. Bridge heights and tunnel depths are worked out from what crosses what, not surveyed. Windows and most trees are generated from the data. Roadside, park and estate trees are planted where such trees usually stand, with rain trees along the wide roads. Landmarks and the best-known bridges are modelled from photos. Satellite-measured heights are typically within about 2 m, and less certain above 80 m.</p>
    <p><small>Contains information from HDB, SLA, URA and LTA accessed from data.gov.sg under the Singapore Open Data Licence. © OpenStreetMap contributors (ODbL). Google Open Buildings 2.5D Temporal (CC BY 4.0). Copernicus DEM © DLR and Airbus, provided under COPERNICUS by the European Union and ESA. Typefaces: Hanken Grotesk and, on the town signs, Alegreya Sans (SIL Open Font License). Stations use code from <a href="https://github.com/satviksinha/sg-mrt" target="_blank" rel="noreferrer">sg-mrt</a>, © 2026 Satvik Sinha (MIT). <a href="${import.meta.env.BASE_URL}licences.txt" target="_blank">All licences</a>.</small></p>`;
  $('about').onclick = () => info.showModal();
  // Optional URL state hooks for rapid QA & screenshot iteration (?cars=1&ships=1&walk=1&drive=1&view=cockpit)
  if (qs.get('cars') === '1' && streets) void startCars();
  if (qs.get('ships') === '1' && m.ships) shipsBtn.click();
  if (qs.get('drive') === '1' && streets) {
    driveBtn.click();
    if (qs.get('view') === 'cockpit') {
      const waitDrive = setInterval(() => { if (drive) { clearInterval(waitDrive); if (!drive.isInside) drive.turnView(); } }, 100);
      setTimeout(() => clearInterval(waitDrive), 15000);
    }
  } else if (qs.get('walk') === '1') {
    walkBtn.click();
  }

  addEventListener('resize', resize); new ResizeObserver(() => { if (cover()) invalidate(); }).observe(card); resize(); setSun();
  // Drivers reset now and then. Reload into the same view, but not over and over.
  r.device.lost.then((l) => {
    if (l.reason === 'destroyed') return;
    save(); const at = +(sessionStorage.getItem('lost') ?? 0); sessionStorage.setItem('lost', String(Date.now()));
    if (Date.now() - at > 60_000) location.reload(); else fail('The graphics card stopped responding', 'Close other heavy tabs or apps, then reload the page.');
  });
  r.device.addEventListener('uncapturederror', (e) => console.error('GPU', (e as GPUUncapturedErrorEvent).error.message));
  const entries = await retry(() => fetchGzJson<Entry[]>(cityUrl('search.bin', m.v))).catch((e) => { console.error(e); return [] as Entry[]; });
  labels.set(entries); invalidate();
  void Promise.all(["600 13px 'Hanken Grotesk'", "650 13px 'Hanken Grotesk'", "700 13px 'Hanken Grotesk'", "700 18px 'Alegreya Sans'"].map((f) => document.fonts.load(f))).then(() => { labels.remeasure(); invalidate(); });
  const tour = new Map(TOUR.map(([n, d, p]): [Entry, Pose] => [[n, d, p.x, p.y, 'tour', 0, 0], p]));
  bindSearch($<HTMLInputElement>('q'), $('results'), entries, [...tour.keys()], (e) => { const p = tour.get(e); if (p) visit(p); else visitEntry(e); });
  Object.assign(window, { __city: { cam, r, loader, invalidate, choose, walker, surfaces, spot, land, ground: (x: number, y: number) => terrain.at(x, y), plan, get cars() { return cars; }, get people() { return people; }, get ships() { return ships; }, get moored() { return moored; }, get drive() { return drive; }, get rail() { return rail; } } });
}

start().catch((e: Error) => {
  console.error(e);
  if (e.message === 'no-webgpu') fail('This map needs WebGPU', 'Open it in a current version of Chrome, Edge, Safari or Firefox with hardware acceleration turned on.');
  else fail('The map could not start', e.message);
});
