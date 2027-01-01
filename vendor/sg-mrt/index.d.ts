/** The little of sg-mrt that the map touches, typed by hand. */
export type P2 = [number, number]; export type P3 = [number, number, number];
export interface NetPlatform { line: string; path: string; slab: string; x: number; z: number; y: number; ground: number; yaw: number; length: number; width: number; layout: string; tracks: number[] }
export interface NetStation { name: string; codes: string[]; lines: string[]; x: number; z: number; ground: number; yaw: number; platforms: NetPlatform[]; exits: { code: string; x: number; z: number; ground: number }[]; /** worked out by pipeline/surroundings.py and waysin.ts */ blocked?: number[][]; fixed?: string[]; keep?: 'level' | 'middle' | 'exits' | 'all' }
export interface NetPath { id: string; loop: boolean; stations: string[]; tracks: P3[][]; stops: number[][] }
export interface Net { meta: unknown; lines: Record<string, { name: string; color: string; paths: NetPath[] }>; stations: Record<string, NetStation> }
export type Facts = Record<string, Record<string, unknown>>;
export interface PlanTrack { side: number; line: string; path: string; index: number; stop: number; edge: P3[]; dir?: number; end?: string | null; next?: string | null; list?: number; idle?: boolean }
export interface PlanPlatform { id: string; line: string; s: number; t: number; y: number; yaw: number; length: number; width: number; up?: boolean; letter?: string; letters?: Record<string, string>; tracks: PlanTrack[]; also?: PlanTrack[]; /** height of its room, and how far its edge stands from the middle of the rails */ h: number; edge: number; /** height of the rails, over `ground` */ rail: number; spare?: PlanTrack & { middle: boolean } }
export interface PlanExit { width: number; move?: string | null; id: string; code: string; style: string; lost?: boolean; same?: boolean; top: { s: number; y: number; t: number; yaw: number }; to?: string[] }
export interface StationPlan { moves: { kind: string; dir: string | null; lvl0: string; lvl1: string; paid: boolean }[]; slug: string; name: string; frame: { x: number; z: number; yaw: number }; ground: number; note: string[]; platforms: PlanPlatform[]; exits: PlanExit[]; wells: { id: string; w: number; hF: number; hC: number }[]; cuts: { ring: P2[]; exit?: string }[]; bodies: { id: string; up?: boolean; street: boolean; yc: number; plats: string[] }[]; levels: { id: string; kind: string; y: number; h: number; zone: string }[] }
export interface Floor { ring: P2[]; y: number; from?: P3; to?: P3; carry?: number; rev?: boolean; off?: boolean; zone: string }
export interface Solid { x: number; z: number; w: number; d: number; y0: number; y1: number; yaw: number; off?: boolean }
export class Vector3 { constructor(x: number, y: number, z: number); x: number; y: number; z: number }
export interface Object3D { visible: boolean; parent: Object3D | null; matrix: { elements: number[] }; type: string; name: string; isMesh?: boolean; isInstancedMesh?: boolean; count?: number; renderOrder: number; matrixWorld: { elements: number[] }; instanceMatrix?: { array: Float32Array }; children: Object3D[]; material?: Material; geometry?: Geometry; traverse(f: (o: Object3D) => void): void; updateMatrixWorld(force?: boolean): void }
export interface Geometry { index: { array: Uint16Array | Uint32Array; count: number }; attributes: Record<string, { array: Float32Array | Int8Array | Uint8Array | Uint16Array; count: number }>; boundingSphere: { center: { x: number; y: number; z: number }; radius: number } }
export interface Material { transparent: boolean; uniforms: Record<string, { value: any }> }
export interface Kit { /** rows of fare gates, in the plan's order */ gateLines?: { open(lane: number, o: { from: 'free' | 'paid'; hold?: number }): void }[]; /** what moves by itself: called every frame with seconds passed, seconds in all, and the eye in the station's frame */ ticks: ((dt: number, time: number, ctx: { eye: Vector3 | null }) => void)[]; dyn: { g: Object3D }[]; floors: Floor[]; solids: Solid[]; text: { pages: { c: HTMLCanvasElement; tex: unknown }[] } }
export interface Built { root: Object3D; kit: Kit; plan: StationPlan; spots: Record<string, { x: number; y: number; z: number; yaw: number }>; /** open the platform doors on one side of a platform, 0 to 1 */ doors(platform: string, side: number, open: number): void; dispose(): void }
export function planStation(slug: string, net: Net, facts: Facts, options?: { hold?: Record<string, number>; /** the street's height where each way in opens, by its id */ streets?: Record<string, number> }): StationPlan;
export function useLines(lines: unknown[]): void; export const LINES: unknown[];
export function useData(net: Net, facts: Facts): void;
export function setArrivals(fn: ((q: { slug: string; line: string; path?: string; toward?: string; letter?: string }) => number[] | null) | null): void;
export function buildStationSliced(plan: StationPlan, o: { network: Net; facts: Facts }): Promise<Built>;
export function buildStation(plan: StationPlan, o: { network: Net; facts: Facts }): Built;
export function buildShell(plan: StationPlan, detail?: 'near' | 'far'): Omit<Built, 'spots'>;
export function draw(kit: Kit, plan: StationPlan, o: { network: Net; facts: Facts }): Omit<Built, 'root' | 'kit' | 'dispose'>;
export function check(plan: StationPlan, kit: Kit): { bad: string[] }; export function reach(plan: StationPlan, kit: Kit): { bad: string[]; n: number };
export const Kit: new (o?: { text?: unknown }) => Kit; export const Text: new () => { pages: unknown[]; dispose(): void };
export function doorOffsets(line: string): number[]; export function trainLength(line: string): number;
export class Walker { x: number; y: number; z: number; load(kit: Pick<Kit, 'floors' | 'solids'>, frame: { x: number; z: number; yaw: number; y: number }): void;
  floorAt(s: number, t: number, y: number, up?: number): { y: number; f: Floor } | null; push(s: number, t: number, y: number): P2; low(s: number, t: number, y: number): boolean; fits(s: number, t: number, y: number): boolean }
