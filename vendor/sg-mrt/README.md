# sg-mrt, as used by this map

The station code of <https://github.com/satviksinha/sg-mrt> at commit `535f047a`, MIT, © 2026 Satvik Sinha. The licence is in `LICENSE`; three.js, which it
builds geometry with, has its own in `lib/LICENSE`. Coordinates in `outlines.js`, `places.js`, `known.js`, `exit-kinds.js`, `malls.js` and `services.js` come
from OpenStreetMap (ODbL). `public/licences.txt` carries all the notices and is published with the map: keep it there.

Only the files the stations need were copied. The data and fonts they fetch are in `public/sg-mrt`.

Ours: `index.js`, `index.d.ts`, `base.js`, `base.d.ts`, `js/station/subway.js`, `js/station/mouths.js` and this file.

Changed in theirs:

- `js/station/plan.js`: the option `hold` keeps a buried hall at a given height over its platform, so that hand-fitted openings still fit at our heights.
- `js/station/plan.js`: a mapped underpass is one corridor, with stairs down its ends and up to the hall from its middle (`subway.js`).
- `js/station/plan.js`: stairs to the street go to the nearest ground clear of our roads and buildings (`mouths.js`), and a passage always starts inside the hall it leaves.
- `js/station/plan.js`: the option `streets` gives the street's height where each way in opens.
- `js/station/plan.js`: exits that climb straight from a deep hall (`deep: true`) get wider, taller linkways (8 m, 4 m; options `pass` and `passH` override), and `also` in a line's exit options is read.
- `js/station/ways-out.js`: a lift beside an underground exit (`also: { lift: { dist, side } }`), from its passage floor to the street.
- `js/parts/exits.js`, `js/parts/exit-info.js`: the Bayshore entrance style (raking dark roof, timber soffit, leaning fins).
- `js/station/ways-out.js`, `js/station/known.js`: the option `subSet` says which escalators and stairs lead from an underpass up to the hall (Tanah Merah: three escalators and stairs).
- `js/station/build.js`: `buildShell(..., 'far')` passes `dress: false` to entrances and shells so far-view tiles omit fine street furniture (bike racks, bollards, posts) that the full station draws up close.
- `js/parts/sign-core.js`, `js/parts/sign-maps.js`: fonts and data come from `base.js`, so that they are found wherever the map is published.
