// Facts for each station. Every figure is wrapped as { v, source? , judged? }: either a link or judged: true.
import type { StationFact } from './types.ts';

export const CC: Record<string, StationFact> = {
  'bartley': {},
  'bayfront': {
    "name": {
      "v": "Bayfront",
      "source": "https://en.wikipedia.org/wiki/Bayfront_MRT_station"
    },
    "researched": true,
    "sources": [
      "https://landtransportguru.net/bayfront-station/",
      "https://en.wikipedia.org/wiki/Bayfront_MRT_station"
    ],
    "style": {
      "v": "bayfront",
      "judged": true
    },
    "structure": {
      "v": "underground",
      "source": "https://en.wikipedia.org/wiki/Bayfront_MRT_station"
    },
    "platform": {
      "v": "stacked",
      "source": "https://landtransportguru.net/bayfront-station/"
    },
    "levels": {
      "v": [
        "B1",
        "B2",
        "B3"
      ],
      "source": "https://en.wikipedia.org/wiki/Bayfront_MRT_station"
    },
    "linked": {
      "v": [
        "CC",
        "DT"
      ],
      "source": "https://en.wikipedia.org/wiki/Bayfront_MRT_station"
    },
    "art": {
      "v": {
        "title": "When the Ship Comes In",
        "artist": "Lee Wen",
        "where": "Concourse wall"
      },
      "source": "https://landtransportguru.net/bayfront-station/"
    }
  },
  'botanic-gardens': {},
  'bras-basah': {},
  'caldecott': {},
  'cantonment': {},
  'dakota': {},
  'esplanade': {},
  'farrer-road': {},
  'harbourfront': {},
  'haw-par-villa': {},
  'holland-village': {},
  'kent-ridge': {},
  'keppel': {},
  'labrador-park': {},
  'lorong-chuan': {},
  'macpherson': {},
  'marymount': {},
  'mountbatten': {},
  'nicoll-highway': {},
  'one-north': {},
  'pasir-panjang': {},
  'prince-edward-road': {},
  'promenade': {},
  'serangoon': {},
  'stadium': {},
  'tai-seng': {},
  'telok-blangah': {},
};
