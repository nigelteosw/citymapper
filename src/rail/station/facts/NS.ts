// Facts for each station. Every figure is wrapped as { v, source? , judged? }: either a link or judged: true.
import type { StationFact } from './types.ts';

export const NS: Record<string, StationFact> = {
  'admiralty': {},
  'ang-mo-kio': {},
  'bishan': {},
  'braddell': {},
  'bukit-batok': {},
  'bukit-gombak': {},
  'canberra': {},
  'choa-chu-kang': {},
  'dhoby-ghaut': {
    "name": {
      "v": "Dhoby Ghaut",
      "source": "https://en.wikipedia.org/wiki/Dhoby_Ghaut_MRT_station"
    },
    "researched": true,
    "sources": [
      "https://en.wikipedia.org/wiki/Dhoby_Ghaut_MRT_station",
      "https://landtransportguru.net/dhoby-ghaut-station/"
    ],
    "style": {
      "v": "dhoby-ghaut",
      "judged": true
    },
    "structure": {
      "v": "underground",
      "source": "https://en.wikipedia.org/wiki/Dhoby_Ghaut_MRT_station"
    },
    "platform": {
      "v": "island",
      "judged": true
    },
    "levels": {
      "v": [
        "B1",
        "B2",
        "B3",
        "B4"
      ],
      "judged": true
    },
    "linked": {
      "v": [
        "NS",
        "NE",
        "CC"
      ],
      "judged": true
    }
  },
  'khatib': {},
  'kranji': {},
  'marina-bay': {},
  'marina-south-pier': {},
  'marsiling': {},
  'newton': {},
  'novena': {},
  'orchard': {},
  'sembawang': {},
  'somerset': {},
  'toa-payoh': {},
  'woodlands': {},
  'yew-tee': {},
  'yio-chu-kang': {},
  'yishun': {},
};
