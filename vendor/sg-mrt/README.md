# sg-mrt, as used by this map

The station code of <https://github.com/satviksinha/sg-mrt> at commit `535f047a`, MIT, © 2026 Satvik Sinha. The licence is in `LICENSE`; three.js, which it
builds geometry with, has its own in `lib/LICENSE`. Coordinates in `outlines.js`, `places.js`, `known.js`, `exit-kinds.js`, `malls.js` and `services.js` come
from OpenStreetMap (ODbL). `public/licences.txt` carries all the notices and is published with the map: keep it there.

Only the files the stations need were copied. The data and fonts they fetch are in `public/sg-mrt`.

Ours: `index.js`, `index.d.ts`, `base.js`, `base.d.ts` and this file.

Changed in theirs:

- `js/station/plan.js`: the option `hold` keeps a buried hall at a given height over its platform, so that hand-fitted openings still fit at our heights.
- `js/parts/sign-core.js`, `js/parts/sign-maps.js`: fonts and data come from `base.js`, so that they are found wherever the map is published.
