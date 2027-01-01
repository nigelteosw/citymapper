/** How people get about in one station: worked out beforehand by pipeline/footways.ts and fetched on coming near. Everything is a line to walk along, in the station's own
 * frame: numbers in fours, centimetres: along, across, height, and how far to either side there is room. No drawing and no search here. */
export interface Book {
  /** Lines over the floors, by what they join: `x3>g2` from way in 3 to the front of port 2; `p2>t1d5a` from the far end of port 2 to where file a waits at door 5 of track 1; `t1d5o>p7` from that door to port 7. */
  ways: Record<string, number[]>;
  /** What joins the floors, each in one direction: escalators, stairs, and the lanes of the gates (the number of their row and lane, as the kit counts them). */
  ports: { k: 'e' | 's' | 'g'; line: number[]; gate?: [row: number, lane: number] }[];
  /** Ways in that lead to a pavement: the line from the door to it on the map, in decimetres from `origin`; the pavement and how far along it (m). Without `walk`, the way in lies indoors. */
  exits: { id: string; walk?: number[]; run?: number; s?: number }[];
  /** Platform edges where trains stop. For each door: the middle of the gap, the way in from the edge (unit, in hundredths), and the places of two files of people who wait. */
  tracks: { p: string; side: number; doors: { e: [number, number, number]; n: [number, number]; f: number[][] }[] }[];
  /** Ways through the station: from way in to track, from track to way in, and from track to track. Ports in turn; where several gates stand side by side, all that go the right way. */
  into: [exit: number, track: number, ports: (number | number[])[]][];
  out: [track: number, exit: number, ports: (number | number[])[]][];
  change: [from: number, to: number, ports: (number | number[])[]][];
  /** The middle of the station on the map. */
  origin: [number, number];
}
/** The name a station's file goes by. */
export const bookFile = (slug: string) => `ways/${slug}.bin`;
