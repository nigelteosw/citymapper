/** The little of sg-mrt that the map touches, typed by hand. */
export type P2 = [number, number]; export type P3 = [number, number, number];
export interface NetPlatform { line: string; path: string; slab: string; x: number; z: number; y: number; ground: number; yaw: number; length: number; width: number; layout: string; tracks: number[] }
export interface NetStation { name: string; codes: string[]; lines: string[]; x: number; z: number; ground: number; yaw: number; platforms: NetPlatform[]; exits: { code: string; x: number; z: number; ground: number }[] }
export interface NetPath { id: string; loop: boolean; stations: string[]; tracks: P3[][]; stops: number[][] }
export interface Net { meta: unknown; lines: Record<string, { name: string; color: string; paths: NetPath[] }>; stations: Record<string, NetStation> }
export type Facts = Record<string, Record<string, unknown>>;
export interface PlanPlatform { id: string; line: string; s: number; t: number; y: number; yaw: number; length: number; width: number; up?: boolean; tracks: { side: number; line: string; path: string; index: number; stop: number; edge: P3[] }[] }
export interface PlanExit { id: string; code: string; style: string; lost?: boolean; same?: boolean; top: { s: number; y: number; t: number; yaw: number }; to?: string[] }
export interface StationPlan { slug: string; name: string; frame: { x: number; z: number; yaw: number }; ground: number; platforms: PlanPlatform[]; exits: PlanExit[]; cuts: { ring: P2[]; exit?: string }[]; bodies: { id: string; up?: boolean; street: boolean; yc: number; plats: string[] }[]; levels: { id: string; kind: string; y: number; h: number; zone: string }[] }
export interface Floor { ring: P2[]; y: number; from?: P3; to?: P3; carry?: number; rev?: boolean; off?: boolean; zone: string }
export interface Solid { x: number; z: number; w: number; d: number; y0: number; y1: number; yaw: number; off?: boolean }
export interface Object3D { type: string; name: string; isMesh?: boolean; isInstancedMesh?: boolean; count?: number; renderOrder: number; matrixWorld: { elements: number[] }; instanceMatrix?: { array: Float32Array }; children: Object3D[]; material?: Material; geometry?: Geometry; traverse(f: (o: Object3D) => void): void; updateMatrixWorld(force?: boolean): void }
export interface Geometry { index: { array: Uint16Array | Uint32Array; count: number }; attributes: Record<string, { array: Float32Array | Int8Array | Uint8Array | Uint16Array; count: number }>; boundingSphere: { center: { x: number; y: number; z: number }; radius: number } }
export interface Material { transparent: boolean; uniforms: Record<string, { value: any }> }
export interface Kit { floors: Floor[]; solids: Solid[]; text: { pages: { c: HTMLCanvasElement; tex: unknown }[] } }
export interface Built { root: Object3D; kit: Kit; plan: StationPlan; spots: Record<string, { x: number; y: number; z: number; yaw: number }>; dispose(): void }
export function planStation(slug: string, net: Net, facts: Facts, options?: { hold?: Record<string, number> }): StationPlan;
export function useLines(lines: unknown[]): void; export const LINES: unknown[];
export function useData(net: Net, facts: Facts): void;
export function buildStationSliced(plan: StationPlan, o: { network: Net; facts: Facts; shell?: boolean }): Promise<Built>;
export function buildStation(plan: StationPlan, o: { network: Net; facts: Facts; shell?: boolean }): Built;
export function buildShell(plan: StationPlan, detail?: 'near' | 'far'): Omit<Built, 'spots'>;
export function draw(kit: Kit, plan: StationPlan, o: { network: Net; facts: Facts; shell?: boolean }): Omit<Built, 'root' | 'kit' | 'dispose'>;
export function check(plan: StationPlan, kit: Kit): { bad: string[] }; export function reach(plan: StationPlan, kit: Kit): { bad: string[]; n: number };
export const Kit: new (o?: { text?: unknown }) => Kit; export const Text: new () => { pages: unknown[]; dispose(): void };
export function doorOffsets(line: string): number[]; export function trainLength(line: string): number;
export class Walker { x: number; y: number; z: number; load(kit: Pick<Kit, 'floors' | 'solids'>, frame: { x: number; z: number; yaw: number; y: number }): void;
  floorAt(s: number, t: number, y: number, up?: number): { y: number; f: Floor } | null; push(s: number, t: number, y: number): P2; low(s: number, t: number, y: number): boolean; fits(s: number, t: number, y: number): boolean }
