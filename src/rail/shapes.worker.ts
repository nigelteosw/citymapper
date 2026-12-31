/** Builds the trains with their cabins off the main thread: over a million corners, which would hold up the picture. */
import { buildShapes } from './model.ts';
const t = buildShapes(); (self as unknown as Worker).postMessage(t, [t.shapes.buffer]);
