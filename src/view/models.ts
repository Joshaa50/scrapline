// Every model is a handful of coloured blocks merged into one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ZKINDS } from '../sim/data.ts';
import type { Kind, ZKind } from '../sim/data.ts';
import { CLASSES, MODELS, PEOPLE, WHO } from '../sim/crew.ts';
import type { Class, Who } from '../sim/crew.ts';

type Shape = 'box' | 'soft' | 'cyl' | 'cone' | 'ball';
/** shape, centre x, base y, centre z, width, height, depth, colour, optional turn about y and tilt about z. */
type Part = [Shape, number, number, number, number, number, number, number, number?, number?];

export const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });

/** Trees have their own, so the seasons can tint them. */
export const foliage = material.clone();
/** The same paint, scorched: for buildings that are badly hurt, and those about to fall. */
export const scorched = [material, material.clone(), material.clone()];
scorched[1].color.setHex(0xc4b2a4); scorched[2].color.setHex(0x8f796b);

export function build(parts: Part[]): THREE.BufferGeometry {
  const list = parts.map(([shape, x, y, z, w, h, d, color, turn = 0, tilt = 0]) => {
    const raw = shape === 'soft' ? new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.44) : shape === 'box' ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.09, Math.min(w, h, d) * 0.3)) : shape === 'cyl' ? new THREE.CylinderGeometry(0.5, 0.5, 1, Math.max(w, d) > 0.3 ? 14 : 7)
      : shape === 'cone' ? new THREE.ConeGeometry(0.5, 1, w > 0.15 ? 9 : 4) : new THREE.IcosahedronGeometry(0.5, Math.max(w, h, d) > 0.5 ? 2 : Math.max(w, h, d) > 0.15 ? 1 : 0);
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (shape !== 'box' && shape !== 'soft') g.scale(w, h, d);
    if (tilt) g.rotateZ(tilt);
    if (turn) g.rotateY(turn);
    g.translate(x, y + h / 2, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(list)!;
}

const RUST = 0xe0683a, STEEL = 0xb4c4d2, DARK = 0x46526a, WOOD = 0xc4884a, YELLOW = 0xffc23a, CREAM = 0xf6ecd0, TEAL = 0x35a8a0, GLOW = 0xffd45a, PLANK = 0xa86c38;

/** Buildings face east at rotation 0. */
const BASE: Partial<Record<Kind, Part[]>> = {
  turret: [['cyl', 0, 0, 0, 0.92, 0.24, 0.92, 0x7a8ca4], ['cyl', 0, 0.24, 0, 0.45, 0.3, 0.45, DARK]],
  arc: [['cyl', 0, 0, 0, 0.9, 0.22, 0.9, DARK], ['cyl', 0, 0.22, 0, 0.3, 1.1, 0.3, 0xd07a3a], ['cyl', 0, 0.42, 0, 0.56, 0.08, 0.56, 0xf09a4a], ['cyl', 0, 0.7, 0, 0.5, 0.08, 0.5, 0xf09a4a], ['cyl', 0, 0.98, 0, 0.44, 0.08, 0.44, 0xf09a4a], ['ball', 0, 1.25, 0, 0.44, 0.44, 0.44, 0x8fd8ff]],
  wall: [['box', -0.33, 0, 0, 0.3, 1.0, 0.5, WOOD], ['box', 0, 0, 0, 0.3, 1.12, 0.5, 0xd89a56], ['box', 0.33, 0, 0, 0.3, 0.95, 0.5, 0xb87a40], ['box', 0, 0.55, 0.28, 1, 0.14, 0.08, 0x8a5a30], ['box', 0, 0.55, -0.28, 1, 0.14, 0.08, 0x8a5a30], ['box', 0, 0, 0, 0.5, 0.4, 0.98, 0xb87a40]],
};
const more: Partial<Record<Kind, Part[]>> = {
  mortar: [['cyl', 0, 0, 0, 0.94, 0.3, 0.94, 0x9a8468], ['box', -0.3, 0.3, 0, 0.14, 0.3, 0.6, DARK]],
  farm: [['box', 0, 0, 0, 0.96, 0.24, 0.96, WOOD], ['box', 0, 0.2, 0, 0.82, 0.08, 0.82, 0x7a4a2a],
    ...[-0.26, 0, 0.26].flatMap((z): Part[] => [-0.26, 0, 0.26].map((x): Part => ['cone', x, 0.26, z, 0.24, 0.3, 0.24, (x + z) % 0.5 ? 0x5cc23a : 0x8fe04a]))],
  shelter: [['box', 0, 0, 0, 0.96, 0.08, 0.96, 0xb0a890], ['box', 0, 0.04, 0, 0.8, 0.48, 0.8, 0xf2d9a4], ['box', 0, 0.5, 0, 0.98, 0.1, 0.98, 0x3f9ad8], ['box', 0, 0.44, 0, 0.88, 0.08, 0.88, 0x2f78b0], ['box', 0.41, 0.06, 0.12, 0.04, 0.34, 0.2, PLANK], ['box', 0.41, 0.22, -0.18, 0.04, 0.16, 0.2, GLOW], ['box', 0.16, 0.2, 0.41, 0.2, 0.18, 0.04, GLOW], ['box', -0.18, 0.2, 0.41, 0.2, 0.18, 0.04, GLOW], ['box', -0.3, 0.56, -0.3, 0.16, 0.26, 0.16, RUST]],
  tower: [...[-0.36, 0.36].flatMap((x): Part[] => [-0.36, 0.36].map((z): Part => ['box', x, 0, z, 0.13, 1.1, 0.13, PLANK])), ['box', 0, 0.45, 0, 0.8, 0.08, 0.8, WOOD], ['box', 0, 1.06, 0, 0.98, 0.12, 0.98, WOOD], ['box', 0.46, 1.18, 0, 0.06, 0.13, 0.98, PLANK], ['box', -0.46, 1.18, 0, 0.06, 0.13, 0.98, PLANK], ['box', 0, 1.18, 0.46, 0.98, 0.13, 0.06, PLANK], ['box', 0, 1.18, -0.46, 0.98, 0.13, 0.06, PLANK], ['box', 0.44, 0, 0.1, 0.05, 1.1, 0.05, CREAM], ['box', 0.44, 0, -0.1, 0.05, 1.1, 0.05, CREAM], ...[0.2, 0.42, 0.64, 0.86].map((y): Part => ['box', 0.45, y, 0, 0.05, 0.05, 0.2, CREAM])],
};
const late: Partial<Record<Kind, Part[]>> = {
  store: [['box', 0, 0, 0, 0.98, 0.14, 0.98, 0xb0a890], ['box', 0, 0.14, 0, 0.8, 0.5, 0.8, TEAL], ['box', 0, 0.64, 0, 0.88, 0.08, 0.88, 0x237a78], ['box', 0, 0.2, 0.41, 0.4, 0.32, 0.04, DARK], ['box', 0, 0.2, -0.41, 0.4, 0.32, 0.04, DARK], ['box', 0.41, 0.2, 0, 0.04, 0.32, 0.4, DARK], ['box', -0.41, 0.2, 0, 0.04, 0.32, 0.4, DARK], ['box', 0, 0.72, 0, 0.3, 0.12, 0.3, YELLOW]],
  mender: [['cyl', 0, 0, 0, 0.9, 0.18, 0.9, DARK], ['cyl', 0, 0.18, 0, 0.22, 0.9, 0.22, STEEL], ['box', 0, 1.0, 0, 0.62, 0.18, 0.2, 0x8fe04a], ['box', 0, 1.0, 0, 0.2, 0.18, 0.62, 0x8fe04a], ['ball', 0, 1.2, 0, 0.24, 0.24, 0.24, 0xd8ff9a]],
  spikes: [['box', 0, 0, 0, 0.96, 0.05, 0.96, 0x8a5a30], ...[-0.3, 0, 0.3].flatMap((x): Part[] => [-0.3, 0, 0.3].map((z): Part => ['cone', x, 0.05, z, 0.14, 0.34, 0.14, STEEL]))],
  sniper: [['box', -0.32, 0, -0.32, 0.12, 1.3, 0.12, WOOD], ['box', 0.32, 0, -0.32, 0.12, 1.3, 0.12, WOOD], ['box', -0.32, 0, 0.32, 0.12, 1.3, 0.12, WOOD], ['box', 0.32, 0, 0.32, 0.12, 1.3, 0.12, WOOD], ['box', 0, 1.3, 0, 0.94, 0.1, 0.94, 0xd89a56], ['box', 0, 0.6, 0, 0.7, 0.08, 0.7, 0x8a5a30]],
  flamer: [['cyl', 0, 0, 0, 0.92, 0.24, 0.92, 0x8a5a50], ['cyl', -0.24, 0.24, -0.2, 0.26, 0.55, 0.26, 0xc93a2b], ['cyl', -0.24, 0.24, 0.2, 0.26, 0.55, 0.26, 0xc93a2b]],
  rocket: [['box', 0, 0, 0, 0.98, 0.3, 0.98, 0x5a6e8a], ['cyl', 0, 0.3, 0, 0.5, 0.25, 0.5, DARK]],
};
const extra: Partial<Record<Kind, Part[]>> = {
  bunk: [['box', 0, 0, 0, 0.98, 0.1, 0.98, 0xb0a890], ['box', 0, 0.06, 0, 0.72, 0.42, 0.9, 0xc4643c], ['box', 0, 0.46, 0, 0.92, 0.09, 0.98, 0x8a3a2a], ['box', 0, 0.55, 0, 0.66, 0.09, 0.98, 0x9a4632], ['box', 0, 0.64, 0, 0.36, 0.09, 0.98, 0xaa523a],
    ...[-0.3, 0, 0.3].flatMap((z): Part[] => [['box', 0.37, 0.2, z, 0.04, 0.17, 0.17, GLOW], ['box', -0.37, 0.2, z, 0.04, 0.17, 0.17, GLOW]]), ['box', 0, 0.06, 0.46, 0.2, 0.32, 0.04, PLANK], ['box', 0.24, 0.6, -0.3, 0.12, 0.26, 0.12, 0x9a948c], ['box', 0.44, 0.1, 0.3, 0.1, 0.1, 0.34, 0x4a90e0], ['box', 0.44, 0.2, 0.18, 0.1, 0.05, 0.1, CREAM]],
  bunker: [['cyl', 0, 0, 0, 1, 0.12, 1, 0x9a948c], ['cyl', 0, 0.1, 0, 0.9, 0.5, 0.9, 0xb4aea4], ['cyl', 0, 0.34, 0, 0.93, 0.12, 0.93, 0x3a4048], ['cyl', 0, 0.58, 0, 0.98, 0.1, 0.98, 0x8c867c], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => ['ball', Math.cos(i * 0.785) * 0.42, 0.64, Math.sin(i * 0.785) * 0.42, 0.24, 0.14, 0.24, 0xd8bc84])],
  press: [['box', 0, 0, 0, 0.96, 0.08, 0.96, 0xb0a890], ['box', 0, 0.08, 0, 0.8, 0.36, 0.5, WOOD], ['box', 0, 0.42, 0, 0.9, 0.08, 0.6, PLANK], ['cyl', -0.2, 0.5, 0, 0.2, 0.34, 0.2, STEEL], ['box', -0.2, 0.84, 0, 0.34, 0.08, 0.26, 0xe0503a], ...[0.05, 0.18, 0.31].map((x): Part => ['cyl', x, 0.5, 0.1, 0.09, 0.24, 0.09, YELLOW]), ['box', 0.2, 0.08, 0.36, 0.34, 0.22, 0.2, 0x5a8a4a], ['box', -0.24, 0.08, 0.36, 0.34, 0.22, 0.2, 0x5a8a4a]],
  radio: [['box', 0, 0, 0, 0.96, 0.1, 0.96, 0xb0a890], ['box', 0, 0.1, 0, 0.66, 0.36, 0.66, 0xd8704a], ['box', 0, 0.44, 0, 0.76, 0.08, 0.76, 0xa84a34], ['box', 0.34, 0.12, 0, 0.04, 0.26, 0.2, PLANK], ['cyl', 0, 0.5, 0, 0.08, 0.5, 0.08, STEEL], ['ball', 0.08, 0.82, 0, 0.3, 0.6, 0.6, 0xe8f0f6, 0, 0.5], ['ball', 0.22, 1.1, 0, 0.12, 0.12, 0.12, 0xf0523a], ['cyl', -0.24, 0.5, -0.24, 0.05, 0.9, 0.05, STEEL]],
  // A canal barge on blocks, with portholes, a tiller and pots of flowers on the roof.
  barge: [['box', -0.3, 0, 0, 0.1, 0.08, 0.5, PLANK], ['box', 0.3, 0, 0, 0.1, 0.08, 0.5, PLANK], ['box', 0, 0.06, 0, 0.94, 0.16, 0.42, 0x20343a], ['soft', 0.4, 0.06, 0, 0.2, 0.2, 0.38, 0x20343a], ['box', 0, 0.2, 0, 0.96, 0.03, 0.44, 0xc8402e], ['box', -0.04, 0.22, 0, 0.72, 0.17, 0.35, 0x2c7a5c], ['box', -0.04, 0.38, 0, 0.78, 0.03, 0.4, 0xb8402e],
    ...[-0.3, -0.1, 0.1, 0.26].flatMap((x): Part[] => [0.18, -0.18].flatMap((z): Part[] => [['ball', x, 0.26, z, 0.1, 0.1, 0.03, YELLOW], ['ball', x, 0.275, z * 1.05, 0.07, 0.07, 0.03, GLOW]])),
    ['cyl', 0.2, 0.4, 0.06, 0.05, 0.16, 0.05, DARK], ['cyl', -0.46, 0.2, 0, 0.02, 0.2, 0.02, YELLOW, 0, 0.5], ...[-0.3, -0.18].flatMap((x): Part[] => [['cyl', x, 0.41, -0.12, 0.07, 0.05, 0.07, 0xd8704a], ['ball', x, 0.45, -0.12, 0.1, 0.07, 0.1, x < -0.2 ? 0xff7ab0 : 0xffd23a]])],
  trench: [['box', 0, 0, 0, 1, 0.05, 1, 0x7a5232], ['box', 0, 0.02, 0, 0.8, 0.05, 0.8, 0x4a3020], ['ball', 0.4, 0, 0.36, 0.3, 0.16, 0.26, 0xa87a4a], ['ball', -0.38, 0, -0.3, 0.32, 0.16, 0.26, 0xa87a4a]],
  mine: [['cyl', 0, 0, 0, 0.6, 0.08, 0.6, 0x4a5a4a], ['cyl', 0, 0.08, 0, 0.34, 0.06, 0.34, 0x6a7a5a], ['ball', 0, 0.1, 0, 0.14, 0.14, 0.14, 0xff4a3a]],
  snare: [['cyl', 0, 0, 0, 0.8, 0.06, 0.8, 0x5a4630], ['cyl', 0, 0.05, 0, 0.3, 0.05, 0.3, 0xe04a3a], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => ['cone', Math.cos(i * 0.785) * 0.33, 0.04, Math.sin(i * 0.785) * 0.33, 0.12, 0.24, 0.12, STEEL])],
  // A fat little jukebox with a glowing arch and a row of buttons.
  juke: [['box', 0, 0, 0, 0.72, 0.1, 0.84, DARK], ['soft', 0, 0.08, 0, 0.6, 0.98, 0.74, 0xb8402e], ['ball', 0, 0.8, 0, 0.6, 0.6, 0.74, 0xffb62f], ['box', 0.29, 0.62, 0, 0.05, 0.34, 0.5, 0x8ff0ff], ['box', 0.3, 0.42, 0, 0.06, 0.08, 0.56, YELLOW], ['box', 0.3, 0.16, 0, 0.05, 0.2, 0.46, DARK], ['cyl', 0, 0.1, 0.36, 0.09, 0.9, 0.09, 0x6af0c0], ['cyl', 0, 0.1, -0.36, 0.09, 0.9, 0.09, 0x6af0c0]],
  flood: [['cyl', 0, 0, 0, 0.5, 0.1, 0.5, DARK], ['cyl', 0, 0.08, 0, 0.1, 0.92, 0.1, STEEL], ['box', 0, 0.92, 0, 0.16, 0.08, 0.8, DARK], ...[-0.24, 0.24].flatMap((z): Part[] => [['box', 0.04, 0.96, z, 0.24, 0.32, 0.38, DARK], ['box', 0.17, 1.0, z, 0.04, 0.24, 0.3, 0xfff4b0]])],
  keg: [['cyl', 0, 0, 0, 0.56, 0.62, 0.56, 0xa8562e], ['cyl', 0, 0.1, 0, 0.6, 0.07, 0.6, DARK], ['cyl', 0, 0.44, 0, 0.6, 0.07, 0.6, DARK], ['cyl', 0, 0.62, 0, 0.44, 0.03, 0.44, 0xd8a060], ['cyl', 0.04, 0.62, 0, 0.05, 0.22, 0.05, CREAM, 0, 0.4], ['ball', -0.04, 0.82, 0, 0.12, 0.12, 0.12, 0xffb03a]],
  flowers: [['box', 0, 0, 0, 0.8, 0.12, 0.8, WOOD], ['box', 0, 0.08, 0, 0.7, 0.08, 0.7, 0x5a3a24], ...[[-0.2, -0.2, 0xff5a8a], [0.2, -0.2, 0xffd23a], [-0.2, 0.2, 0xffffff], [0.2, 0.2, 0xb47af0], [0, 0, 0xff7a3a]].flatMap(([x, z, c]): Part[] => [['cyl', x, 0.12, z, 0.04, 0.24, 0.04, 0x4aa03a], ['ball', x, 0.32, z, 0.2, 0.16, 0.2, c]])],
  lamp: [['cyl', 0, 0, 0, 0.3, 0.12, 0.3, DARK], ['cyl', 0, 0.1, 0, 0.09, 1.5, 0.09, DARK], ['ball', 0, 1.55, 0, 0.34, 0.34, 0.34, 0xfff0a0], ['cone', 0, 1.8, 0, 0.44, 0.18, 0.44, DARK]],
  fire: [...[0, 1, 2, 3, 4, 5].map((i): Part => ['ball', Math.cos(i * 1.05) * 0.32, 0, Math.sin(i * 1.05) * 0.32, 0.2, 0.16, 0.2, 0x9a96a0]), ['cyl', 0, 0.05, 0, 0.1, 0.5, 0.1, PLANK, 0, 0.9], ['cyl', 0, 0.05, 0, 0.1, 0.5, 0.1, PLANK, 2, 0.9], ['cone', 0, 0.12, 0, 0.32, 0.55, 0.32, 0xff8a2a], ['cone', 0, 0.12, 0, 0.18, 0.36, 0.18, 0xffe04a]],
  statue: [['box', 0, 0, 0, 0.8, 0.14, 0.8, 0xb8b4c0], ['box', 0, 0.14, 0, 0.56, 0.34, 0.56, 0xd0ccd8], ['box', 0.29, 0.22, 0, 0.03, 0.16, 0.3, YELLOW], ['box', 0, 0.48, 0, 0.22, 0.36, 0.3, 0xe0b040], ['ball', 0, 0.8, 0, 0.28, 0.28, 0.28, 0xe0b040], ['box', 0.12, 0.72, 0.2, 0.08, 0.4, 0.08, 0xe0b040]],
};
/** What stands there while somebody is still building it. */
const SITE: Part[] = [['box', 0, 0, 0, 0.94, 0.05, 0.94, 0xc8a070], ...[-0.42, 0.42].flatMap((x): Part[] => [-0.42, 0.42].map((z): Part => ['box', x, 0, z, 0.08, 0.62, 0.08, WOOD])), ['box', 0, 0.52, 0.42, 0.9, 0.06, 0.05, PLANK], ['box', 0, 0.52, -0.42, 0.9, 0.06, 0.05, PLANK], ['box', 0.42, 0.52, 0, 0.05, 0.06, 0.9, PLANK], ['box', -0.42, 0.52, 0, 0.05, 0.06, 0.9, PLANK], ['box', -0.1, 0.05, 0.05, 0.42, 0.2, 0.3, 0xd8b484, 0.4], ['box', 0.2, 0.05, -0.2, 0.2, 0.14, 0.2, 0xb8b4c0]];
const BUILDING_PARTS = { ...BASE, ...more, ...late, ...extra } as Record<Kind, Part[]>;

const TRIM = [0, 0x3fc0b4, 0xffb62f, 0xf0503a, 0x5a9af0, 0x8fe04a, 0xb47af0, 0xfff4dc, 0x3fd0f0, 0xffd23a];
/** The headquarters: a house with a wide roof to stand on. It goes from wood to brick, stone, steel and gold. */
function corePartsAt(level: number): Part[] {
  const tier = Math.ceil(level / 2) - 1, wall = [WOOD, 0xd8704a, 0xb8b4c0, 0x7a94b4, 0x4a4a6a][tier], dark = [PLANK, 0xa84a34, 0x8a8898, 0x566c8c, 0x32324c][tier], trim = TRIM[level - 1] || 0xe8a24a;
  const up = 0.3 + level * 0.05, deck = 0.88, p: Part[] = [
    ['box', 0, 0, 0, 1.98, 0.14, 1.98, 0xb0a890], ['box', 0, 0.1, 0, 1.56, 0.8, 1.56, wall], ['box', 0, deck, 0, 1.86, 0.12, 1.86, dark],
    ['box', 0.8, 0.12, 0.3, 0.06, 0.58, 0.36, dark], ['box', 0.83, 0.38, 0.4, 0.05, 0.07, 0.07, YELLOW], ['box', 0.8, 0.4, -0.34, 0.06, 0.3, 0.42, CREAM], ['box', 0.82, 0.44, -0.34, 0.06, 0.22, 0.34, GLOW],
    ['box', 0.36, 0.4, 0.8, 0.42, 0.3, 0.06, CREAM], ['box', 0.36, 0.44, 0.82, 0.34, 0.22, 0.06, GLOW], ['box', -0.36, 0.4, 0.8, 0.42, 0.3, 0.06, CREAM], ['box', -0.36, 0.44, 0.82, 0.34, 0.22, 0.06, GLOW],
    ['box', 0, 0.76, 0, 1.64, 0.09, 1.64, trim],
    // The cabin in the middle of the roof, with the mast.
    ['box', 0, 1, 0, 0.62, up, 0.62, wall], ['cone', 0, 1 + up, 0, 1.02, 0.4, 1.02, trim, 0.785], ['box', 0.31, 1.06, 0, 0.05, up * 0.6, 0.24, GLOW], ['box', 0, 1.06, 0.31, 0.24, up * 0.6, 0.05, GLOW],
    ['cyl', 0, 1.3 + up, 0, 0.07, 0.75, 0.07, STEEL], ['box', 0.2, 1.8 + up, 0, 0.36, 0.24, 0.04, 0xf0523a],
  ];
  for (const [x, z, w, d] of [[0.9, 0, 0.07, 0.7], [-0.9, 0, 0.07, 0.7], [0, 0.9, 0.7, 0.07], [0, -0.9, 0.7, 0.07]]) p.push(['box', x, deck + 0.12, z, w, 0.16, d, trim]);
  for (const x of [-0.78, 0.78]) for (const z of [-0.78, 0.78]) p.push(['box', x, 0.05, z, 0.2, 0.82 + (level > 4 ? 0.02 : 0), 0.2, dark]);
  if (level > 5) for (const x of [-0.93, 0.93]) for (const z of [-0.93, 0.93]) p.push(['box', x, 0, z, 0.18, 0.5 + level * 0.02, 0.18, trim]);
  if (level > 8) for (const x of [-0.93, 0.93]) for (const z of [-0.93, 0.93]) p.push(['ball', x, 0.66, z, 0.24, 0.24, 0.24, YELLOW]);
  return p;
}
/** Every level adds a coloured footing, corner posts and, for some, a new body. */
export function buildingParts(kind: Kind, level: number): Part[] {
  if (level < 1) return SITE;
  if (kind === 'wall') {
    if (level === 1) return BUILDING_PARTS.wall;
    const body = [0, 0xc8c4cc, 0xe07a52, 0x9ab0c4, 0x5a90d0, 0x5aa86a, 0x8a68c8, 0xe4e0ea, 0x2f7a9a, 0x3a3a58][level - 1], cap = TRIM[level - 1], h = 0.85 + Math.min(level, 6) * 0.11;
    const spikes: Part[] = level > 2 ? [['cone', -0.25, h, 0, 0.2, 0.32, 0.2, STEEL], ['cone', 0.25, h, 0, 0.2, 0.32, 0.2, STEEL]] : [];
    return [['box', 0, 0, 0, 1, h, 0.66, body], ['box', 0, 0, 0, 0.66, h, 1, body], ['box', 0, h * 0.45, 0, 1.02, 0.12, 0.7, cap], ['box', 0, h * 0.45, 0, 0.7, 0.12, 1.02, cap], ...spikes];
  }
  if (kind === 'core') return corePartsAt(level);
  const parts = [...BUILDING_PARTS[kind]];
  if (level === 1) return parts;
  const c = TRIM[level - 1];
  if (kind === 'mine' || kind === 'snare' || kind === 'trench' || kind === 'bunker') { const o: Part = kind === 'mine' || kind === 'snare' ? ['cyl', 0, 0.02, 0, kind === 'mine' ? 0.68 : 0.9, 0.05, kind === 'mine' ? 0.68 : 0.9, c] : kind === 'bunker' ? ['cyl', 0, 0.2, 0, 0.93, 0.1, 0.93, c] : ['box', 0, 0, 0, 1, 0.055, 0.12, c]; return [...parts, o]; }
  if (kind === 'spikes' || kind === 'store') { for (const z of [-0.45, 0.45]) parts.push(['box', 0, 0, z, 0.98, 0.1, 0.08, c]); return parts; }
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) parts.push(['box', x, 0, z, 0.12, 0.2 + Math.min(level, 6) * 0.08, 0.12, c]);
  parts.push(['box', 0, 0, 0.47, 0.9, 0.12, 0.07, c], ['box', 0, 0, -0.47, 0.9, 0.12, 0.07, c]);
  return parts;
}
export function headParts(kind: Kind, rank: number): Part[] {
  // Past level 5 only the colour changes, so guns keep fitting their tile.
  const level = Math.min(rank, 5), paint = rank > 1 ? TRIM[rank - 1] : 0;
  if (kind === 'sniper') return [['box', 0, 1.42, 0, 0.42, 0.26, 0.3, paint || 0x6aa04a], ['box', 0.55, 1.53, 0, 1.0 + level * 0.06, 0.08, 0.08, DARK], ['box', 0.02, 1.7, 0, 0.3, 0.1, 0.1, 0x24343a]];
  if (kind === 'flamer') return [['box', 0, 0.42, 0, 0.42, 0.3, 0.36, paint || 0x7a4a38], ['cyl', 0.36, 0.42, 0, 0.16, 0.55, 0.16, DARK, 0, -1.4], ['ball', 0.66, 0.48, 0, 0.16, 0.16, 0.16, GLOW]];
  if (kind === 'rocket') return [['box', 0, 0.55, 0, 0.8, 0.46, 0.8, paint || 0x6aa04a, 0, 0.3], ...[-0.24, 0, 0.24].flatMap((z): Part[] => [['ball', 0.44, 0.62, z, 0.2, 0.2, 0.2, 0xc93a2b], ['ball', 0.38, 0.84, z, 0.2, 0.2, 0.2, 0xc93a2b]])];
  if (kind === 'mortar') return [['cyl', 0.12, 0.3, 0, 0.36 + level * 0.03, 0.75, 0.36 + level * 0.03, paint || 0x5a8a6a, 0, -0.55], ['cyl', 0.34, 0.72, 0, 0.42 + level * 0.03, 0.12, 0.42 + level * 0.03, DARK, 0, -0.55]];
  const w = 0.42 + level * 0.05, out: Part[] = [['box', -0.05, 0.5, 0, 0.5, 0.3 + level * 0.04, w, paint || 0xf0703a], ['box', -0.1, 0.84 + level * 0.03, 0, 0.2, 0.08, 0.2, CREAM]];
  const n = Math.min(level, 3);
  for (let i = 0; i <= n; i++) out.push(['box', 0.42, 0.62, (i - n / 2) * 0.17, 0.6 + level * 0.04, 0.09, 0.09, DARK]);
  return out;
}
/** What survivors carry home. */
export const CRATE: Part[] = [['box', 0.18, -0.12, 0.3, 0.34, 0.3, 0.34, WOOD], ['box', 0.18, 0.02, 0.3, 0.36, 0.05, 0.36, 0x8a5a30]];

export const PROP_PARTS: Record<string, Part[]> = {
  tree: [['cyl', 0, 0, 0, 0.24, 0.8, 0.24, 0x9a6238], ['ball', 0, 0.55, 0, 1.35, 1.15, 1.35, 0x4fae3a], ['ball', 0.35, 0.95, 0.25, 0.85, 0.8, 0.85, 0x66c648], ['ball', -0.3, 1.1, -0.1, 0.9, 0.85, 0.9, 0x5aba40]],
  bloom: [['cyl', 0, 0, 0, 0.22, 0.9, 0.22, 0x8a5a48], ['ball', 0, 0.65, 0, 1.2, 1.0, 1.2, 0xf07ac0], ['ball', 0.32, 1.0, 0.2, 0.75, 0.7, 0.75, 0xff9ad4], ['ball', -0.28, 1.1, -0.1, 0.8, 0.75, 0.8, 0xf88aca]],
  bush: [['ball', 0, -0.12, 0, 0.8, 0.6, 0.8, 0x5aba40], ['ball', 0.3, -0.1, 0.15, 0.5, 0.42, 0.5, 0x74d050]],
  pine: [['cyl', 0, 0, 0, 0.2, 0.5, 0.2, 0x8a5a38], ['cone', 0, 0.3, 0, 1.15, 0.9, 1.15, 0x2f8a5a], ['cone', 0, 0.75, 0, 0.9, 0.8, 0.9, 0x3a9c66], ['cone', 0, 1.2, 0, 0.62, 0.75, 0.62, 0x4cb078]],
  berry: [['ball', 0, -0.1, 0, 0.84, 0.66, 0.84, 0x4c9a4a], ['ball', 0.26, -0.06, 0.18, 0.5, 0.46, 0.5, 0x62b058], ...[[0.34, 0.3, 0.1], [0.12, 0.44, 0.26], [-0.14, 0.44, 0.2], [0.24, 0.24, 0.38], [0.3, 0.38, -0.14]].map(([x, y, z]): Part => ['ball', x, y, z, 0.12, 0.12, 0.12, 0xe0405a])],
  log: [['cyl', 0.75, 0.24, 0, 0.44, 1.5, 0.44, 0x96603a, 0.5, 1.571], ['ball', 0.1, 0.02, 0.42, 0.24, 0.2, 0.24, 0xe8a04a], ['ball', 0.32, 0.02, 0.5, 0.17, 0.15, 0.17, 0xf0b85a], ['ball', -0.3, 0.3, 0.1, 0.5, 0.2, 0.4, 0x74b84e]],
  stone: [['soft', -0.1, -0.08, 0.05, 0.56, 0.46, 0.5, 0xa9a6b4, 0.4], ['soft', 0.24, -0.06, -0.16, 0.34, 0.3, 0.34, 0xc2bfcb, 1], ['soft', 0.16, -0.05, 0.3, 0.24, 0.2, 0.26, 0x928fa0]],
  rock: [['soft', -0.1, -0.12, 0, 1.3, 1.0, 1.1, 0x9d9aab, 0.4], ['soft', 0.42, -0.1, 0.36, 0.7, 0.6, 0.64, 0xb7b4c2, 1], ['soft', -0.45, -0.1, 0.5, 0.5, 0.4, 0.5, 0x878496], ['ball', -0.2, 0.74, -0.05, 0.7, 0.2, 0.6, 0x74b84e]],
  tuft: [['cone', 0, 0, 0, 0.09, 0.26, 0.09, 0x7fce4a], ['cone', 0.09, 0, 0.05, 0.08, 0.2, 0.08, 0x9ade5a], ['cone', -0.08, 0, 0.06, 0.08, 0.18, 0.08, 0x6abc40]],
  daisy: [['cyl', 0, 0, 0, 0.03, 0.2, 0.03, 0x5aa83a], ['ball', 0, 0.18, 0, 0.17, 0.08, 0.17, 0xfffaf0], ['ball', 0, 0.21, 0, 0.08, 0.08, 0.08, 0xffc83a]],
  poppy: [['cyl', 0, 0, 0, 0.03, 0.22, 0.03, 0x5aa83a], ['ball', 0, 0.2, 0, 0.16, 0.12, 0.16, 0xf0603a]],
  dead: [['cyl', 0, 0, 0, 0.18, 1.6, 0.18, 0x6b5a48], ['box', 0.2, 1.0, 0, 0.6, 0.08, 0.08, 0x6b5a48, 0.4, 0.6], ['box', -0.18, 1.25, 0.05, 0.5, 0.07, 0.07, 0x6b5a48, 1.2, 0.7], ['cyl', 0, 0, 0, 0.34, 0.12, 0.34, 0x5b4c3c]],
  car: [['box', 0, 0.18, 0, 1.7, 0.36, 0.85, RUST], ['box', -0.1, 0.54, 0, 0.9, 0.32, 0.74, 0x4a5a5e], ['box', -0.1, 0.86, 0, 0.85, 0.06, 0.72, 0x9b4a26], ['cyl', 0.52, 0, 0.4, 0.34, 0.34, 0.14, DARK], ['cyl', -0.52, 0, 0.4, 0.34, 0.34, 0.14, DARK], ['cyl', 0.52, 0, -0.4, 0.34, 0.34, 0.14, DARK], ['cyl', -0.52, 0, -0.4, 0.34, 0.34, 0.14, DARK], ['box', 0.85, 0.3, 0.28, 0.04, 0.1, 0.16, CREAM], ['box', 0.85, 0.3, -0.28, 0.04, 0.1, 0.16, CREAM]],
  junk: [['ball', -0.15, -0.12, 0.1, 0.8, 0.6, 0.7, 0x7a6552], ['box', 0.2, 0.05, -0.2, 0.5, 0.2, 0.35, RUST, 0.6, 0.3], ['cyl', 0.15, 0.1, 0.25, 0.3, 0.3, 0.3, STEEL], ['box', -0.25, 0.3, -0.1, 0.5, 0.06, 0.3, 0x9a6a4a, 1, -0.3]],
  truck: [['box', 0.2, 0.3, 0, 2.6, 0.5, 1.2, 0x4f6b50], ['box', -0.75, 0.8, 0, 0.9, 0.65, 1.1, 0x5f7f60], ['box', -1.05, 0.9, 0, 0.32, 0.4, 0.95, 0x9fc0c4], ['box', 0.75, 0.8, 0, 1.4, 0.12, 1.2, WOOD], ['cyl', -0.75, 0, 0.6, 0.5, 0.5, 0.2, DARK], ['cyl', 0.9, 0, 0.6, 0.5, 0.5, 0.2, DARK], ['cyl', -0.75, 0, -0.6, 0.5, 0.5, 0.2, DARK], ['cyl', 0.9, 0, -0.6, 0.5, 0.5, 0.2, DARK]],
};

const cache = new Map<string, THREE.BufferGeometry>();
export function geo(key: string, parts: Part[]) {
  let g = cache.get(key);
  if (!g) cache.set(key, g = build(parts));
  return g;
}
export const buildingGeo = (k: Kind, level = 1) => geo(`b:${k}${level}`, buildingParts(k, level));
export const propGeo = (k: string) => geo('p:' + k, PROP_PARTS[k]);

// ---------------------------------------------------------------- people

export interface Actor { root: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; held: THREE.Mesh; mat: THREE.MeshStandardMaterial; step: number; x: number; y: number; /** A boss, which goes out with a bang. */ big?: boolean; /** Where a run between roofs began. */ from?: { x: number; y: number; h: number } }
type Style = 'short' | 'bald' | 'bun' | 'mohawk' | 'long' | 'postcap' | 'beanie' | 'hardhat' | 'chef' | 'curly' | 'veil' | 'paperhat';
interface Look { skin: number; top: number; legs: number; hair: number; scale: number; wide: number; style?: Style; pack?: number; apron?: number; beard?: number; glasses?: boolean; eyes?: number }

const LOOKS: Record<ZKind | Who, Look> = {
  dot: { skin: 0xf0bd98, top: 0x2f6fd0, legs: 0x243f7a, hair: 0xe4e4ea, scale: 0.95, wide: 1, style: 'postcap', glasses: true },
  marlow: { skin: 0x7a4a2c, top: 0xf2f0e6, legs: 0x3f66a8, hair: 0xffc02a, scale: 1.02, wide: 1.05, style: 'hardhat', apron: 0x3f66a8, beard: 0x2a1c16 },
  jun: { skin: 0xe8b084, top: 0xd83a3a, legs: 0x2a2a34, hair: 0x1c1a20, scale: 1.18, wide: 1.4, style: 'bun' },
  pippa: { skin: 0xf6cda8, top: 0xf5d13c, legs: 0x9a3fa0, hair: 0xf0662a, scale: 0.94, wide: 0.9, style: 'long' },
  otis: { skin: 0x9a6238, top: 0xffffff, legs: 0xf08ab8, hair: 0xf08ab8, scale: 1.05, wide: 1.2, style: 'paperhat', apron: 0x8fd8f0, beard: 0x3a2618 },
  nell: { skin: 0xf4c8a8, top: 0x2a2a34, legs: 0x4a4a58, hair: 0xff4fa0, scale: 0.98, wide: 0.92, style: 'mohawk' },
  abe: { skin: 0xf0be94, top: 0xffa62a, legs: 0x3a4a5a, hair: 0xf4f4f4, scale: 0.98, wide: 0.95, style: 'curly', glasses: true },
  rosa: { skin: 0xc8845a, top: 0xffffff, legs: 0x30303a, hair: 0xffffff, scale: 0.98, wide: 1, style: 'chef', apron: 0xd83a3a },
  fitz: { skin: 0xf6cda8, top: 0x7a48c0, legs: 0x3a2a5a, hair: 0x38b85a, scale: 1, wide: 0.95, style: 'beanie', beard: 0xe07a2a },
  viv: { skin: 0x8a5634, top: 0xf6e9b0, legs: 0x8a7a50, hair: 0xfff4c8, scale: 0.97, wide: 1, style: 'veil' },
  mina: { skin: 0xc8845a, top: 0x3a8a6a, legs: 0x4a3a5a, hair: 0x2a1c18, scale: 0.94, wide: 0.9, style: 'bun', glasses: true, pack: 0xb05a3a },
  gus: { skin: 0xf0be94, top: 0x3a5a9a, legs: 0x2a3450, hair: 0xb0b0b8, scale: 1.02, wide: 1.25, style: 'bald', beard: 0xb0b0b8 },
  walt: { skin: 0xe8b084, top: 0xe8903a, legs: 0x4a5a6a, hair: 0xe8503a, scale: 1.08, wide: 1.25, style: 'hardhat', beard: 0x8a5a3a },
  bea: { skin: 0x6a4028, top: 0x5ac0d8, legs: 0x5ac0d8, hair: 0x1c1618, scale: 0.96, wide: 0.95, style: 'curly', pack: 0xf4f4f4 },
  theo: { skin: 0xf2c094, top: 0xd8e83a, legs: 0x3a4a3a, hair: 0x3a7a4a, scale: 1, wide: 1.05, style: 'beanie', pack: 0x4a5a4a },
  ines: { skin: 0xd89a6a, top: 0x2a2a34, legs: 0xb8a888, hair: 0x5a2a1c, scale: 0.98, wide: 0.88, style: 'long', glasses: true },
  kofi: { skin: 0x5a3420, top: 0xff5a7a, legs: 0x2a2a34, hair: 0x181418, scale: 1, wide: 0.92, style: 'short', pack: 0x3ad0e0 },
  lars: { skin: 0xf6cda8, top: 0xe8b83a, legs: 0x2a3a5a, hair: 0xe8b83a, scale: 1.06, wide: 1.1, style: 'beanie', beard: 0xf0e0b0 },
  yuki: { skin: 0xf4d0a8, top: 0x8a3a5a, legs: 0x3a2a3a, hair: 0x1c1a20, scale: 0.92, wide: 0.88, style: 'bun', glasses: true, apron: 0xc8a868 },
  hattie: { skin: 0xf0bd98, top: 0x8a5a34, legs: 0xc8b890, hair: 0xf4f4f8, scale: 0.95, wide: 0.95, style: 'curly', glasses: true, pack: 0x6a4a2a },
  joan: { skin: 0xf6cda8, top: 0xf0e4d0, legs: 0x6a8ac0, hair: 0xb0563a, scale: 0.97, wide: 1.15, style: 'bun', apron: 0xf08ab8 },
  greta: { skin: 0xe8b084, top: 0x2a5a6a, legs: 0x2a3440, hair: 0xe8c83a, scale: 1.06, wide: 1.2, style: 'beanie', pack: 0xe8c83a },
  omar: { skin: 0xa8703e, top: 0x3a2050, legs: 0x1c1a24, hair: 0x1c1618, scale: 1.02, wide: 0.9, style: 'short', beard: 0x1c1618, apron: 0xc83a5a },
  priya: { skin: 0xa86a42, top: 0x2ab8a0, legs: 0x5a2a6a, hair: 0x1c1618, scale: 0.94, wide: 0.88, style: 'long', glasses: true },
  walker: { skin: 0x8fcf5a, top: 0x7a6fa8, legs: 0x4f4a6a, hair: 0x3a4a30, scale: 1, wide: 1, eyes: 0xffffff },
  runner: { skin: 0xb4d94a, top: 0xe0524a, legs: 0x3d4f7a, hair: 0xe0524a, scale: 0.92, wide: 0.82, eyes: 0xfff0a0 },
  brute: { skin: 0x5fae5a, top: 0x6a4a3a, legs: 0x3a3a4a, hair: 0x5fae5a, scale: 1.45, wide: 1.45, eyes: 0xffd24a },
  looter: { skin: 0x9ac470, top: 0x2f4a80, legs: 0x2a3040, hair: 0x1c2030, scale: 0.98, wide: 0.95, eyes: 0xffffff, pack: 0xf0a030 },
  leaper: { skin: 0x5ad0b0, top: 0x1f8a80, legs: 0x5ad0b0, hair: 0xe8ffe0, scale: 1, wide: 0.78, eyes: 0xffffff },
  spitter: { skin: 0xc2e83a, top: 0x5a7a34, legs: 0x4a5a33, hair: 0x7aa82c, scale: 1, wide: 0.92, eyes: 0xffffff },
  bloater: { skin: 0xf09ab0, top: 0xc05a80, legs: 0x6a3a5a, hair: 0xc05a80, scale: 1.1, wide: 1.6, eyes: 0xffffff },
  plated: { skin: 0x8fbf72, top: 0x8fa4b8, legs: 0x5a6a7a, hair: 0xb8c8d8, scale: 1.1, wide: 1.2, eyes: 0xffd24a },
  boss: { skin: 0xb0607a, top: 0x4a2a4a, legs: 0x2f2038, hair: 0xe0402f, scale: 2.4, wide: 1.4, eyes: 0xffe24a },
};

/** Hair and hats. The head is a rounded cube from 0.7 to 1.24. */
function onHead(l: Look): Part[] {
  const c = l.hair, top: Part = ['soft', -0.05, 1.03, 0, 0.62, 0.3, 0.66, c], back: Part = ['soft', -0.21, 0.76, 0, 0.26, 0.5, 0.64, c];
  switch (l.style) {
    case 'bald': return [];
    case 'bun': return [top, ['ball', -0.14, 1.26, 0, 0.26, 0.24, 0.26, c]];
    case 'mohawk': return [['box', -0.02, 1.16, 0, 0.56, 0.32, 0.15, c], ['box', -0.26, 0.86, 0, 0.12, 0.4, 0.13, c]];
    case 'long': return [top, back, ['box', -0.27, 0.42, 0, 0.16, 0.5, 0.42, c]];
    case 'curly': return [['ball', 0.02, 1.08, 0.16, 0.38, 0.36, 0.38, c], ['ball', 0.02, 1.08, -0.16, 0.38, 0.36, 0.38, c], ['ball', -0.2, 1.0, 0, 0.36, 0.42, 0.62, c]];
    case 'postcap': return [back, ['box', -0.02, 1.16, 0, 0.62, 0.18, 0.62, 0x2f6fd0], ['box', 0.32, 1.14, 0, 0.24, 0.06, 0.5, 0x1c3a78], ['box', 0.29, 1.2, 0, 0.05, 0.1, 0.14, 0xffc82a]];
    case 'beanie': return [['box', -0.02, 1.08, 0, 0.61, 0.13, 0.62, 0xf4e04a], ['ball', -0.02, 1.08, 0, 0.6, 0.42, 0.6, c], ['ball', -0.02, 1.44, 0, 0.17, 0.17, 0.17, 0xf4e04a]];
    case 'hardhat': return [['ball', 0, 1.02, 0, 0.66, 0.5, 0.66, c], ['cyl', 0.05, 1.14, 0, 0.74, 0.05, 0.72, c], ['box', 0, 1.3, 0, 0.6, 0.24, 0.12, 0xffe07a]];
    case 'chef': return [['cyl', 0, 1.18, 0, 0.52, 0.16, 0.52, c], ['ball', 0, 1.26, 0.1, 0.44, 0.34, 0.44, c], ['ball', 0, 1.26, -0.12, 0.44, 0.34, 0.44, c], ['box', -0.24, 0.74, 0, 0.14, 0.44, 0.5, 0x2a1c18]];
    case 'veil': return [['cyl', 0, 1.18, 0, 0.98, 0.05, 0.98, c], ['ball', 0, 1.1, 0, 0.56, 0.36, 0.56, c], ['cyl', 0, 1.16, 0, 0.6, 0.07, 0.6, 0xf0a030]];
    case 'paperhat': return [['box', -0.02, 1.2, 0, 0.5, 0.24, 0.34, 0xffffff], ['box', -0.02, 1.22, 0, 0.52, 0.07, 0.36, c], ['box', -0.24, 0.86, 0, 0.14, 0.34, 0.56, 0x3a2618]];
    default: return [top, back];
  }
}
/** Weapons point along the arm, which hangs down until it is raised to aim. */
const GUN_PARTS: Record<Class, Part[]> = {
  rifle: [['box', 0, -0.95, 0, 0.09, 0.6, 0.09, 0x3a4450], ['box', 0.03, -0.55, 0, 0.18, 0.4, 0.13, 0xa8683a]],
  nails: [['box', 0, -0.78, 0, 0.18, 0.42, 0.18, 0xffc02a], ['box', 0.1, -0.5, 0, 0.26, 0.14, 0.13, 0x3a4450]],
  shotgun: [['box', 0, -0.92, 0.05, 0.1, 0.55, 0.09, 0x4a5564], ['box', 0, -0.92, -0.05, 0.1, 0.55, 0.09, 0x4a5564], ['box', 0.03, -0.52, 0, 0.2, 0.36, 0.2, 0xb0503a]],
  scope: [['box', 0, -1.25, 0, 0.07, 0.9, 0.07, 0x3a4450], ['box', 0.02, -0.6, 0, 0.16, 0.42, 0.12, 0xe8b040], ['cyl', -0.14, -0.72, 0, 0.11, 0.3, 0.11, 0x2a3440]],
  soda: [['cyl', 0, -0.95, 0, 0.13, 0.5, 0.13, 0x5ad0f0], ['cyl', 0.02, -0.6, 0, 0.27, 0.36, 0.27, 0xf08ab8]],
  coil: [['cyl', 0, -0.9, 0, 0.09, 0.5, 0.09, 0xf09a4a], ['ball', 0, -1.02, 0, 0.23, 0.23, 0.23, 0x8fe8ff], ['box', 0.02, -0.55, 0, 0.2, 0.26, 0.2, 0xffa62a]],
  torch: [['cyl', 0, -0.86, 0, 0.1, 0.35, 0.1, 0xc8d0d8], ['cyl', 0.02, -0.58, 0, 0.23, 0.38, 0.23, 0xe04a3a], ['ball', 0, -0.98, 0, 0.17, 0.2, 0.17, 0xffb02a]],
  flares: [['cyl', 0, -0.96, 0, 0.24, 0.62, 0.24, 0xe04a7a], ['cyl', 0, -1.0, 0, 0.29, 0.1, 0.29, 0xffe04a], ['box', 0.12, -0.55, 0, 0.18, 0.16, 0.1, 0x3a4450]],
};

export const gunGeo = (c: Class) => geo('gun' + c, GUN_PARTS[c]);
export function makeActor(kind: keyof typeof LOOKS): Actor {
  const l = LOOKS[kind], w = l.wide, zombie = l.eyes !== undefined;
  const body: Part[] = [
    ['soft', 0, 0.26, 0, 0.36, 0.5, 0.48 * w, l.top], ['soft', 0.02, 0.68, 0, 0.6, 0.58, 0.62, l.skin], ['box', 0, 0.28, 0, 0.34, 0.1, 0.47 * w, l.legs],
    ['ball', 0.29, 0.93, 0.13, 0.1, zombie ? 0.2 : 0.17, 0.15, 0xffffff], ['ball', 0.29, zombie ? 0.92 : 0.93, -0.13, 0.1, zombie ? 0.14 : 0.17, zombie ? 0.12 : 0.15, 0xffffff],
    ['ball', 0.335, 0.97, 0.12, 0.05, 0.09, 0.08, 0x1c1a24], ['ball', 0.335, 0.96, -0.12, 0.05, 0.08, 0.07, 0x1c1a24],
  ];
  if (zombie) body.push(['box', 0.28, 0.77, 0, 0.05, 0.09, 0.26, 0x4a2030], ['box', 0.3, 0.8, 0.06, 0.05, 0.05, 0.06, 0xfff6d8], ['box', -0.02, 1.16, 0.04, 0.5, 0.13, 0.5, l.hair], ['box', 0.28, 1.1, 0, 0.06, 0.05, 0.42, l.hair]);
  else {
    body.push(['ball', 0.31, 0.87, 0, 0.12, 0.11, 0.12, l.skin], ...onHead(l));
    if (l.beard) body.push(['box', 0.14, 0.68, 0, 0.36, 0.2, 0.55, l.beard], ['box', 0.31, 0.83, 0, 0.06, 0.06, 0.26, l.beard]); else body.push(['box', 0.29, 0.79, 0, 0.03, 0.04, 0.15, 0x7a2f2a]);
    if (l.apron) body.push(['box', 0.15, 0.28, 0, 0.06, 0.36, 0.34 * w, l.apron]);
    if (l.glasses) for (const z of [0.14, -0.14]) body.push(['box', 0.34, 0.92, z, 0.03, 0.05, 0.22, 0x2a2a34], ['box', 0.34, 1.08, z, 0.03, 0.04, 0.22, 0x2a2a34]);
  }
  if (l.pack) body.push(['box', -0.27, 0.32, 0, 0.24, 0.42, 0.42, l.pack], ['box', -0.27, 0.66, 0, 0.18, 0.13, 0.46, CREAM]);
  if (kind === 'plated') body.push(['box', 0.05, 0.36, 0, 0.32, 0.36, 0.62, 0xc4d4e4], ['box', 0, 1.04, 0, 0.62, 0.26, 0.64, 0xa8bccc], ['box', 0.3, 0.96, 0, 0.06, 0.24, 0.1, 0xa8bccc]);
  if (kind === 'bloater') body.push(['ball', 0.06, 0.12, 0, 0.82, 0.78, 1.0, 0xf4b0c0]);
  if (kind === 'spitter') body.push(['ball', 0.2, 0.62, 0, 0.36, 0.28, 0.42, 0xe4ff5a]);
  if (kind === 'boss') body.push(['cone', 0, 1.18, 0.2, 0.15, 0.36, 0.15, CREAM], ['cone', 0, 1.18, -0.2, 0.15, 0.36, 0.15, CREAM], ['box', 0, 0.62, 0, 0.46, 0.15, 0.86, 0xe0402f]);
  // Limbs hang from their own origin so they can swing.
  const leg: Part[] = [['box', 0, -0.34, 0, 0.2, 0.36, 0.18 * w, l.legs], ['box', 0.05, -0.34, 0, 0.3, 0.13, 0.2 * w, zombie ? l.skin : 0x3a2f2a]];
  const arm: Part[] = [['soft', 0, -0.22, 0, 0.19, 0.28, 0.19, l.top], ['ball', 0, -0.4, 0, 0.21, 0.24, 0.21, l.skin]];
  const mat = material.clone();
  const mesh = (key: string, p: Part[], x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo(kind + key, p), mat);
    m.position.set(x, y, z); m.castShadow = true;
    return m;
  };
  const root = new THREE.Group();
  const legL = mesh('leg', leg, 0, 0.34, 0.12 * w), legR = mesh('leg', leg, 0, 0.34, -0.12 * w);
  const armL = mesh('arm', arm, 0, 0.66, 0.31 * w), armR = mesh('arm', arm, 0, 0.66, -0.31 * w);
  const held = new THREE.Mesh(undefined, material);
  held.visible = false; held.castShadow = true;
  if (kind in PEOPLE) { held.geometry = gunGeo(MODELS[PEOPLE[kind as Who].gun].cls); held.visible = true; }
  armR.add(held);
  root.add(mesh('body', body, 0, 0, 0), legL, legR, armL, armR);
  root.scale.setScalar(l.scale);
  if (zombie) { armL.rotation.z = armR.rotation.z = 1.2; }
  return { root, legL, legR, armL, armR, held, mat, step: Math.random() * 6, x: 0, y: 0 };
}

/** Where people stand on each kind of roof, from its middle, and how high it is. */
export const ROOF: Partial<Record<Kind, { h: number; at: [number, number][] }>> = {
  core: { h: 1.5, at: [[0.92, 0.92], [0.92, -0.92], [-0.92, 0.92], [-0.92, -0.92]] },
  tower: { h: 2.36, at: [[0, 0]] }, shelter: { h: 1.2, at: [[0.5, 0.45], [-0.45, 0.5]] }, bunker: { h: 1.36, at: [[0.5, 0.4], [0.1, -0.6], [-0.6, 0.3]] }, barge: { h: 1.23, at: [[0.35, 0.25], [-0.3, 0.3], [-0.95, 0.25], [0.95, -0.2]] },
};

/** Little pictures for the menus, each drawn once: everyone's face, everyone from head to toe, the weapons and the buildings. */
export function pictures() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  r.toneMapping = THREE.NeutralToneMapping;
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.position.set(3, 4, 3); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x90a0c0, 2));
  const snap = (o: THREE.Object3D, size: number, from: [number, number, number], at: number) => { if (r.domElement.width !== size) r.setSize(size, size, false); scene.add(o); cam.position.set(...from); cam.lookAt(0, at, 0); r.render(scene, cam); scene.remove(o); return r.domElement.toDataURL(); };
  const faces = {} as Record<Who, string>, whole = {} as Record<Who, string>, guns = {} as Record<Class, string>, builds: Record<string, string> = {};
  for (const id of WHO) {
    const a = makeActor(id), h = a.root.scale.x;
    a.armL.rotation.z = a.armR.rotation.z = 0.15; a.held.visible = false;
    faces[id] = snap(a.root, 144, [2.9, 1.35, 1.3], 0.93 * h);
    a.held.visible = true; a.armR.rotation.z = 0.9;
    whole[id] = snap(a.root, 420, [4.2, 1.5, 2.2], 0.68 * h);
    a.mat.dispose();
  }
  for (const c of Object.keys(CLASSES) as Class[]) { const m = new THREE.Mesh(gunGeo(c), material); m.rotation.z = 1.3; m.position.set(-0.75, 0.2, 0); const g = new THREE.Group(); g.add(m); g.rotation.y = 0.35; guns[c] = snap(g, 200, [0, 0.3, 1.95], 0); }
  const cache = (k: Kind, level: number) => { const key = k + level; if (!builds[key]) { const g = new THREE.Group(); g.add(new THREE.Mesh(buildingGeo(k, level), material)); if (['turret', 'mortar', 'sniper', 'flamer', 'rocket'].includes(k) && level) g.add(new THREE.Mesh(geo(`head${k}${level}`, headParts(k, level)), material)); g.scale.setScalar(k === 'core' ? 0.62 : 1); g.rotation.y = 0.1; builds[key] = snap(g, 240, [2.6, 2.4, 2.6], 0.5); } return builds[key]; };
  const foes = {} as Record<ZKind, string>;
  for (const k of ZKINDS) { const a = makeActor(k), h = a.root.scale.x; a.armL.rotation.z = a.armR.rotation.z = 0.9; const far = Math.max(1, h * 0.95) * 1.05; foes[k] = snap(a.root, 200, [4.2 * far, 1.5 * far, 2.2 * far], 0.66 * h); a.mat.dispose(); }
  return { faces, whole, guns, foes, building: cache };
}
