// Facts for each station. Every figure is wrapped as { v, source? , judged? }: either a link or judged: true.
import type { StationFact } from './types.ts';

export const LRT: Record<string, StationFact> = {
  'bakau': {},
  'bangkit': {},
  'beach': {},
  'bukit-panjang': {},
  'cheng-lim': {},
  'compassvale': {},
  'coral-edge': {},
  'cove': {},
  'damai': {},
  'fajar': {},
  'farmway': {},
  'fernvale': {},
  'imbiah': {},
  'jelapang': {},
  'kadaloor': {},
  'kangkar': {},
  'keat-hong': {
    "name": {
      "v": "Keat Hong",
      "source": "https://en.wikipedia.org/wiki/Keat_Hong_LRT_station"
    },
    "researched": true,
    "sources": [
      "https://en.wikipedia.org/wiki/Keat_Hong_LRT_station",
      "https://landtransportguru.net/keat-hong-lrt-station/"
    ],
    "style": {
      "v": "keat-hong",
      "judged": true
    },
    "structure": {
      "v": "elevated",
      "source": "https://en.wikipedia.org/wiki/Keat_Hong_LRT_station"
    },
    "platform": {
      "v": "side",
      "judged": true
    },
    "levels": {
      "v": [
        "L1",
        "L2"
      ],
      "judged": true
    },
    "linked": {
      "v": [
        "BP"
      ],
      "judged": true
    }
  },
  'kupang': {},
  'layar': {},
  'meridian': {},
  'nibong': {},
  'oasis': {},
  'pending': {},
  'petir': {},
  'phoenix': {},
  'punggol': {},
  'punggol-point': {},
  'ranggung': {},
  'renjong': {},
  'resorts-world': {},
  'riviera': {},
  'rumbia': {},
  'sam-kee': {},
  'samudera': {},
  'segar': {},
  'sengkang': {},
  'senja': {},
  'soo-teck': {},
  'south-view': {},
  'sumang': {},
  'teck-lee': {},
  'teck-whye': {},
  'thanggam': {},
  'tongkang': {},
  'vivocity': {},
};
