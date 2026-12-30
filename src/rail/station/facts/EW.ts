// Facts for each station. Every figure is wrapped as { v, source? , judged? }: either a link or judged: true.
import type { StationFact } from './types.ts';

export const EW: Record<string, StationFact> = {
  'aljunied': {},
  'bedok': {
    "style": {
      "v": "bedok",
      "judged": true
    }
  },
  'boon-lay': {},
  'bugis': {},
  'buona-vista': {
    "style": {
      "v": "buona-vista",
      "judged": true
    }
  },
  'changi-airport': {},
  'chinese-garden': {},
  'city-hall': {},
  'clementi': {
    "style": {
      "v": "clementi",
      "judged": true
    }
  },
  'commonwealth': {},
  'dover': {
    "style": {
      "v": "dover",
      "judged": true
    }
  },
  'eunos': {
    "name": {
      "v": "Eunos",
      "source": "https://en.wikipedia.org/wiki/Eunos_MRT_station"
    },
    "researched": true,
    "sources": [
      "https://en.wikipedia.org/wiki/Eunos_MRT_station",
      "https://landtransportguru.net/eunos-station/",
      "https://commons.wikimedia.org/wiki/Category:Eunos_MRT_Station",
      "https://commons.wikimedia.org/wiki/File:EW7_Eunos_MRT_Station_Exterior_202412.jpg",
      "https://commons.wikimedia.org/wiki/File:Eunos_Station_platform_03-12-2024(1).jpg"
    ],
    "style": {
      "v": "eunos",
      "judged": true
    },
    "structure": {
      "v": "elevated",
      "source": "https://en.wikipedia.org/wiki/Eunos_MRT_station"
    },
    "platform": {
      "v": "island",
      "source": "https://landtransportguru.net/eunos-station/"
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
        "EW"
      ],
      "judged": true
    }
  },
  'gul-circle': {},
  'joo-koon': {},
  'jurong-east': {},
  'kallang': {},
  'kembangan': {},
  'lakeside': {},
  'lavender': {},
  'outram-park': {},
  'pasir-ris': {
    "style": {
      "v": "pasir-ris",
      "judged": true
    }
  },
  'paya-lebar': {},
  'pioneer': {},
  'queenstown': {},
  'raffles-place': {},
  'redhill': {},
  'simei': {},
  'tampines': {
    "name": {
      "v": "Tampines",
      "source": "https://en.wikipedia.org/wiki/Tampines_MRT_station"
    },
    "researched": true,
    "sources": [
      "https://en.wikipedia.org/wiki/Tampines_MRT_station",
      "https://landtransportguru.net/tampines-station/",
      "https://commons.wikimedia.org/wiki/Category:Tampines_MRT_Station",
      "https://commons.wikimedia.org/wiki/File:Tampines_MRT_Station_202407_2.jpg"
    ],
    "style": {
      "v": "tampines",
      "judged": true
    },
    "structure": {
      "v": "elevated",
      "source": "https://landtransportguru.net/tampines-station/"
    },
    "platform": {
      "v": "island",
      "source": "https://landtransportguru.net/tampines-station/"
    },
    "levels": {
      "v": [
        "L1",
        "L2",
        "B3"
      ],
      "judged": true
    },
    "linked": {
      "v": [
        "EW"
      ],
      "source": "https://landtransportguru.net/tampines-station/"
    },
    "note": "EWL station is elevated (L1 concourse, L2 island platform); the separate DTL station is underground (B1-B3) and connected by an unpaid linkway outside the fare gates."
  },
  'tanah-merah': {},
  'tanjong-pagar': {},
  'tiong-bahru': {},
  'tuas-crescent': {},
  'tuas-link': {},
  'tuas-west-road': {},
};
