# Helping out

The aim is a fast, accurate 3D map of Singapore that is right about the things people see every day. There are two ways to help.

## 1. Tell us what is wrong

[Open an issue](../../issues/new/choose) and say which building or road, where you were looking from, and what is different. "The east face of this tower has a lot of fins, not plain glass" is a good report. So is "I checked this and it matches".

Photos help, but **only post photos you took yourself**. Please keep faces out of them.

If you are unsure whether something is a guess, [docs/known-gaps.md](docs/known-gaps.md) lists what the model already knows it made up.

## 2. Fix it

Read the [README](README.md) to run the app and rebuild the data you need. Make the change, run the checks, and open a pull request.

### Where to change what

| What is wrong | Where to look |
|---|---|
| Shape, colour, roof or parts of a hand-modelled building | `buildings/<landmarks\|malls\|towers\|worship\|bridges>/`, following [buildings/README.md](buildings/README.md) and `.claude/skills/make-buildings/SKILL.md` |
| Windows and facade pattern, glass tint, night glow | `src/engine/shaders.ts`, `src/engine/facades.ts`, `buildings/kit/tower.py` (keep the tint table and `TINT` in step) |
| Building height, footprint, source or facade choice | `pipeline/footprints.py`, `pipeline/heights.py`, `pipeline/skins.py`, `pipeline/bake.py` |
| Road shape, kerbs, junctions, bridges, decks and ramps | `pipeline/roads/`, `src/land/roads.ts` |
| Tunnels, lane counts, exit signs and vertical curves | `pipeline/roads/bores.py`, `pipeline/roads/network.py`, `pipeline/roads/decks.py`, `pipeline/roads/signs.py` |
| Lane paint, street lamps, traffic lights | `pipeline/roads/markings.py`, `pipeline/roads/posts.py`, `pipeline/traffic.py`, `src/street/` |
| Traffic, vehicles, car mode and handling | `src/street/`, `src/drive/` |
| Ships and fish farms | `pipeline/ships.py`, `src/sea/` |
| Night lighting and window colours | `pipeline/lights.py`, `pipeline/nightlights.py`, `src/engine/shaders.ts` |
| Master Plan overlay and land use | `pipeline/masterplan.py`, `src/land/masterplan.ts` |
| Labels, search and the overview map | `src/ui/` |
| Data downloads, tile export and licensing | `pipeline/download.ts`, `pipeline/export.py`, `README.md` |

Generated files such as `buildings/outlines.json`, `public/city/` and `data/` are rebuilt by scripts; do not edit them by hand.

### Check your change

```bash
npm test                 # tile integrity, maths, search, car handling, tunnels, ships, posts, every building model
npx tsc --noEmit         # type check
```

`npm test` runs the building test when `.venv` is present. It builds every hand-modelled building without the map, so it catches a broken model even before the city data is rebuilt.

If you changed the pipeline, run the relevant scripts from the [README](README.md#refreshing-the-data) and then at least:

```bash
(cd pipeline && ../.venv/bin/python validate.py)
```

Put the commands you ran in the pull request.

### What to put in the pull request

- What was wrong, and **how you know**: "I walk past it every day" is fine, and so is a link or an official figure.
- A picture before and after, if it can be seen.
- One building, road or subject per pull request.

## House rules

- **Do not guess silently.** If a height, shape, colour or position is an estimate, say so in the data, a comment or `docs/design.md`.
- **Do not add other people's material**: no photos, models, textures, fonts or official datasets without checking the licence and keeping the credit. Looking at them to learn a fact is fine.
- **Labels and artwork are our own.** No copied logos, posters or lettering.
- **Traffic, ships and light timings are simulated**, not live; do not present them as real positions.
- Everything is drawn by code. No model or texture files.
- Keep models lean: budgets are in `.claude/skills/make-buildings/SKILL.md`, and the tile and frame measurements in `test/tools/` show the cost.
