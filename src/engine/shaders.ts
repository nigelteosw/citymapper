/** The city's shaders, put together from their parts in shaders/. */
import { COMMON } from './shaders/common.ts';
import { LIGHT } from './shaders/light.ts';
import { DRAW, ENTRY } from './shaders/shapes.ts';
import { SURFACE } from './shaders/surface.ts';
import { WALLS } from './shaders/walls.ts';
import { ROOFS } from './shaders/roofs.ts';
import { GROUND } from './shaders/ground.ts';
import { TREES } from './shaders/trees.ts';
import { SKY } from './shaders/sky.ts';
export { CULL, HIDE } from './shaders/cull.ts';
export { COMMON, LIGHT };

/** The structs every shader shares, for layers drawn over the city. */
export const DRAWN = COMMON;

/** Shadow maps need positions only. */
export const SHADOW = DRAW + /* wgsl */`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return wall(vi, ii).pos; }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return triangle(vi, view.base[1] + ii, false).pos; }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base[3] + ii, 144u, 1u).pos; }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base4 + ii, 39u, 0u).pos; }
`;

export const PICK = DRAW + ENTRY + /* wgsl */`
@fragment fn fsPickWall(v: WallV) -> @location(0) u32 { return v.id; }
@fragment fn fsPick(v: FaceV) -> @location(0) u32 { return select(0xffffffffu, v.id, v.mat == 0u); }`;

export const LIT = DRAW + ENTRY + SURFACE + WALLS + ROOFS + GROUND + TREES + SKY;
