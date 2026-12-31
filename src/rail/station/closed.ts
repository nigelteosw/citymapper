/** Stations whose generated layout failed its checks, and why. Committed so that a newly closed station fails the test.
 * Sentosa Express stops have no mapped exits and no sourced way in. */
export const CLOSED: Record<string, string> = {
  'VivoCity': 'no mapped exit',
  'Resorts World': 'no mapped exit',
  'Imbiah': 'no mapped exit',
  'Beach': 'no mapped exit',
  'Bedok Reservoir': 'no mapped exit',
  'Changi Airport': 'no mapped exit',
  'Geylang Bahru': 'no mapped exit',
  'Holland Village': 'no mapped exit',
  'Lorong Chuan': 'no mapped exit',
  'Novena': 'no mapped exit',
  'Prince Edward Road': 'no mapped exit',
  'Redhill': 'no mapped exit',
  'Sengkang': 'no mapped exit',
  'Tampines East': 'no mapped exit',
  'Tuas Link': 'no mapped exit',
  'Ubi': 'no mapped exit',
};
