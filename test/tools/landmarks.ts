// Renders landmarks without UI for comparison against reference photos. node test/tools/landmarks.ts <outdir> [name...]
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
const [out, ...only] = process.argv.slice(2);
/** name: lon, lat, distance m, compass heading of view (deg), pitch (deg) */
const L: Record<string, [number, number, number, number, number]> = {
  ArtScience_Museum: [103.8593, 1.2863, 230, 225, 8], CapitaSpring: [103.8498, 1.2843, 700, 250, 14], Esplanade: [103.8555, 1.2898, 420, 330, 28], Gardens_by_the_Bay: [103.8638, 1.2820, 260, 30, 8],
  Guoco_Tower: [103.8457, 1.2770, 700, 320, 12], ION_Orchard: [103.8319, 1.3040, 600, 320, 14], Jewel_Changi: [103.9893, 1.3594, 420, 60, 10], Lau_Pa_Sat: [103.8504, 1.2806, 150, 60, 35],
  Marina_Bay_Sands: [103.8605, 1.2835, 900, 110, 10], Marina_One: [103.8528, 1.2775, 650, 340, 18], National_Gallery: [103.8515, 1.2903, 330, 300, 22], National_Stadium: [103.8744, 1.3045, 750, 30, 24],
  OCBC_Centre: [103.8495, 1.2852, 520, 200, 14], Oasia_Hotel: [103.8445, 1.2758, 520, 100, 12], One_Raffles_Place: [103.8511, 1.2846, 700, 230, 14], Parkroyal_Pickering: [103.84627, 1.28565, 300, 209, 18],
  Raffles_City: [103.8532, 1.2935, 650, 20, 14], Reflections: [103.8115, 1.2670, 520, 320, 10], Republic_Plaza: [103.8510, 1.2832, 700, 270, 14], Singapore_Flyer: [103.8632, 1.2893, 420, 310, 6],
  Fullerton: [103.8530, 1.2862, 330, 270, 20], The_Gateway: [103.8590, 1.2996, 420, 20, 12], Golden_Mile: [103.8656, 1.3027, 380, 330, 14], Interlace: [103.8030, 1.2826, 560, 330, 26],
  Victoria_Theatre: [103.8516, 1.2883, 190, 304, 6],
  Hill_Street_Police: [103.84817, 1.29071, 180, 200, 22], Old_City_Hall: [103.85168, 1.29061, 300, 299, 10], Old_Supreme_Court: [103.85124, 1.28977, 240, 299, 8],
  Fort_Canning_Centre: [103.84679, 1.29521, 180, 250, 22], Fort_Canning_Gate: [103.84585, 1.29497, 130, 14, 12], CHIJMES: [103.85187, 1.29527, 150, 60, 28],
  Bugis_Junction: [103.85593, 1.29985, 190, 300, 14], Chinese_Cultural_Centre: [103.84952, 1.27583, 190, 300, 12],
  Supreme_Court: [103.8507, 1.29041, 210, 320, 22], National_Library: [103.85425, 1.2976, 320, 140, 20], Old_Airport_Road_Food_Centre: [103.8858, 1.30826, 180, 320, 18],
  Henderson_Waves: [103.81546, 1.27623, 260, 20, 12], Henderson_Waves_North: [103.81546, 1.27623, 230, 215, 10], Alexandra_Arch: [103.8024, 1.2801, 150, 190, 10], Alexandra_Arch_South: [103.8024, 1.2801, 150, 20, 14],
  Forest_Walk: [103.8033, 1.2801, 230, 330, 35], Forest_Walk_Terraces: [103.8093, 1.2787, 220, 20, 35], Canopy_Walk: [103.79355, 1.2809, 220, 230, 25],
  SkyVille: [103.8099, 1.2956, 420, 328, 16], SkyVille_north: [103.8099, 1.2968, 420, 190, 12],
  Stephen_Riady_Centre: [103.77255, 1.30462, 190, 240, 17], Stephen_Riady_Centre_Entrance: [103.77190, 1.30420, 90, 45, 22], Stephen_Riady_Centre_Above: [103.77245, 1.30455, 290, 0, 60],
  Pinnacle: [103.8413, 1.2771, 420, 60, 32], UOB_Plaza: [103.8505, 1.2855, 750, 200, 12],
  National_Museum: [103.84842, 1.29656, 210, 50, 30], Raffles_Hotel: [103.85403, 1.29568, 190, 306, 20],
  Asian_Civilisations_Museum: [103.85141, 1.28741, 230, 35, 8], Arts_House: [103.85109, 1.28865, 145, 217, 10],
  Capitol_Building: [103.85154, 1.29362, 140, 280, 16], Capitol_Theatre: [103.85119, 1.29350, 110, 330, 12],
  Capitol_Singapore: [103.85106, 1.29302, 210, 270, 20], Suntec_Convention: [103.85724, 1.29350, 360, 50, 22],
  Peranakan_Museum: [103.84910, 1.29428, 95, 30, 22], Marina_Barrage: [103.87047, 1.28069, 480, 125, 28],
  East_Coast_Lagoon_Food_Village: [103.9348, 1.3068, 180, 235, 28],
  East_Coast_Lagoon_Close: [103.9350, 1.3068, 110, 210, 24],
  East_Coast_Lagoon: [103.9327, 1.3065, 290, 250, 26],
};
const svy = (lon: number, lat: number) => execFileSync('.venv/bin/python', ['-c', `from pyproj import Transformer as T;print(*T.from_crs(4326,3414,always_xy=True).transform(${lon},${lat}))`], { encoding: 'utf8' }).trim().split(' ').map(Number);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 720, height: 600, deviceScaleFactor: 1.5 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e)));
await p.goto(process.env['URL'] ?? 'http://localhost:5199/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.addStyleTag({ content: '.search,.tools,#stats,#labels{display:none!important}' });
for (const [n, [lon, lat, dist, head, pitch]] of Object.entries(L)) {
  if (only.length && !only.includes(n)) continue;
  const [x, y] = svy(lon, lat);
  await p.evaluate(async (a) => { const c = (window as any).__city; Object.assign(c.cam.goal, a); Object.assign(c.cam.cur, a); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50)); const h = document.getElementById('hour') as HTMLInputElement; h.value = '10.5'; h.oninput!(new Event('input') as InputEvent); }, { x: x!, y: y!, dist, yaw: head * Math.PI / 180, pitch: pitch * Math.PI / 180 });
  await new Promise((r) => setTimeout(r, 350)); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
}
await b.close();
