// Facts for each station. Every figure is wrapped as { v, source? , judged? }: either a link or judged: true.
import type { StationFact } from './types.ts';

export const TE: Record<string, StationFact> = {
  'bayshore': {},
  'bright-hill': {},
  'gardens-by-the-bay': {},
  'great-world': {},
  'havelock': {},
  'katong-park': {},
  'lentor': {},
  'marine-parade': {
    "name": {
      "v": "Marine Parade",
      "source": "https://en.wikipedia.org/wiki/Marine_Parade_MRT_station"
    },
    "researched": true,
    "sources": [
      "https://en.wikipedia.org/wiki/Marine_Parade_MRT_station",
      "https://landtransportguru.net/marine-parade-station/"
    ],
    "style": {
      "v": "marine-parade",
      "judged": true
    },
    "structure": {
      "v": "underground",
      "source": "https://en.wikipedia.org/wiki/Marine_Parade_MRT_station"
    },
    "platform": {
      "v": "island",
      "source": "https://en.wikipedia.org/wiki/Marine_Parade_MRT_station"
    },
    "levels": {
      "v": [
        "B1",
        "B2"
      ],
      "judged": true
    },
    "depth": {
      "v": 22,
      "source": "https://en.wikipedia.org/wiki/Marine_Parade_MRT_station"
    },
    "linked": {
      "v": [
        "TE"
      ],
      "judged": true
    }
  },
  'marine-terrace': {},
  'maxwell': {},
  'mayflower': {},
  'napier': {},
  'orchard-boulevard': {},
  'shenton-way': {},
  'siglap': {},
  'springleaf': {},
  'tanjong-katong': {},
  'tanjong-rhu': {},
  'upper-thomson': {},
  'woodlands-north': {},
  'woodlands-south': {},
};
