// Every model is a handful of coloured shapes merged into one mesh, shaded and inked as it is put together.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BUILDINGS, ZKINDS } from '../sim/data.ts';
import type { Kind, ZKind } from '../sim/data.ts';
import { CLASSES, MODELS, MODEL_KEYS, PEOPLE, WHO } from '../sim/crew.ts';
import type { Class, Model, Who } from '../sim/crew.ts';

/** caps: a pill. taper: narrower at the top. pyr and gable: roofs. ring: lies flat. dome: half a ball. leaf: a lumpy ball. smile: half a ring facing east. */
type Shape = 'box' | 'soft' | 'cyl' | 'cone' | 'ball' | 'caps' | 'taper' | 'pyr' | 'gable' | 'ring' | 'dome' | 'leaf' | 'smile';
/** shape, centre x, base y, centre z, width, height, depth, colour, optional turn about y, tilt about z and lean about x. */
type Part = [Shape, number, number, number, number, number, number, number, number?, number?, number?];

/** How far into the night it is, shared by everything that lights up in the dark. */
export const night = { value: 0 };
/** The paint everything is made of: a soft light edge all round, and lamps, windows and eyes that glow at night. */
export function paint() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = ink; return m;
}
function ink(s: THREE.WebGLProgramParametersWithUniforms) {
  s.uniforms.uNight = night;
  s.vertexShader = 'attribute float lit;varying float vLit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=lit;');
  s.fragmentShader = 'uniform float uNight;varying float vLit;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.)*step(0.,vLit);
    totalEmissiveRadiance+=diffuseColor.rgb*edge*mix(vec3(.5,.46,.38),vec3(.3,.42,.75),uNight)+diffuseColor.rgb*max(vLit,0.)*(.12+uNight*1.5);`);
}
export const material = paint();
/** The time, for everything that moves in the wind. */
export const sway = { value: 0 };
/** Trees have their own, so the seasons can tint them. */
export const foliage = paint();
foliage.onBeforeCompile = s => {
  ink(s); s.uniforms.uTime = sway;
  s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('vLit=lit;', `vLit=lit;
    #ifdef USE_INSTANCING
      float gust=sin(uTime*1.3+instanceMatrix[3].x*.45+instanceMatrix[3].z*.3)+.4*sin(uTime*3.1+instanceMatrix[3].x*1.7);
      transformed.xz+=gust*.035*max(position.y-.15,0.);
    #endif`);
};
/** The same paint, scorched: for buildings that are badly hurt, and those about to fall. */
export const scorched = [material, paint(), paint()];
scorched[1].color.setHex(0xc4b2a4); scorched[2].color.setHex(0x8f796b);

const unit = (shape: Shape, w: number, h: number, d: number): THREE.BufferGeometry => {
  const small = Math.min(w, h, d), big = Math.max(w, h, d), round = big > 0.5 ? 14 : big > 0.2 ? 9 : 6;
  switch (shape) {
    case 'box': return small < 0.075 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(0.06, small * 0.3));
    case 'soft': return new RoundedBoxGeometry(w, h, d, big > 0.42 ? 2 : 1, small * 0.42);
    case 'cyl': return new THREE.CylinderGeometry(0.5, 0.5, 1, round);
    case 'taper': return new THREE.CylinderGeometry(0.36, 0.5, 1, round);
    case 'cone': return new THREE.ConeGeometry(0.5, 1, w > 0.15 ? 10 : 5);
    case 'pyr': return new THREE.CylinderGeometry(0, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
    case 'ring': return new THREE.TorusGeometry(0.42, 0.08, 5, round).rotateX(Math.PI / 2).scale(1, 6.2, 1);
    case 'dome': return new THREE.SphereGeometry(0.5, round, 6, 0, 6.2832, 0, 1.5708).translate(0, -0.25, 0).scale(1, 2, 1);
    case 'smile': return new THREE.TorusGeometry(0.42, 0.1, 5, 9, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(0, 0.25, 0).scale(5, 2, 1);
    case 'caps': { const r = Math.min(w, d) / 2; return new THREE.CapsuleGeometry(r, Math.max(0.01, h - r * 2), 3, 8).scale(w / (r * 2), 1, d / (r * 2)); }
    case 'gable': {
      const g = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
      return g.rotateZ(b.max.y > -b.min.y ? 0 : Math.PI).translate(-c.x, b.max.y > -b.min.y ? -c.y : c.y, -c.z).scale(1 / s.x, 1 / s.y, 1 / s.z);
    }
    case 'leaf': {
      const g = new THREE.IcosahedronGeometry(0.5, big > 1 ? 2 : 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin(x * 13 + y * 7) * Math.cos(z * 12 - y * 9) + 0.05 * Math.sin(x * 23 - z * 19); p.setXYZ(i, x * k, y * k, z * k); }
      return g;
    }
    default: return new THREE.IcosahedronGeometry(0.5, big > 0.34 ? 2 : big > 0.09 ? 1 : 0);
  }
};
/** Colours that shine in the dark. */
const SHINES = new Set([0xffd45a, 0xfff0a0, 0x8fd8ff, 0x8ff0ff, 0x6af0c0, 0xff8a2a, 0xffe04a, 0xfff4b0, 0xfffbe0, 0xffb03a, 0xff4a3a, 0xffd24a, 0xffe24a, 0xfff0a1]);
const INK = new THREE.Color(0x1d1a2e), COOL = new THREE.Color(0x3a3a78), WARM = new THREE.Color(0xfff0c8);
const cuts = new Map<string, { g: THREE.BufferGeometry; shell?: THREE.BufferGeometry }>();
/** One shape at its size, and its ink line: the same shape a touch bigger and inside out, so only its far side shows round the edge. */
function cut(shape: Shape, w: number, h: number, d: number, line: number) {
  const key = `${shape},${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${line}`, had = cuts.get(key); if (had) return had;
  let g = unit(shape, w, h, d); if (shape !== 'box' && shape !== 'soft' && shape !== 'caps') g.scale(w, h, d); g.deleteAttribute('uv');
  let plain: THREE.BufferGeometry | null = null;
  const joined = () => { if (!plain) { const q = g.clone(); q.deleteAttribute('normal'); plain = mergeVertices(q, 1e-4); plain.computeVertexNormals(); } return plain; };
  // Balls and leaves are smooth all over. Everything else keeps the crisp edges it came with.
  const out: { g: THREE.BufferGeometry; shell?: THREE.BufferGeometry } = { g };
  if (shape === 'leaf' || shape === 'dome' || shape === 'ring' || shape === 'smile') out.g = joined().toNonIndexed();
  else { if (g.index) g = g.toNonIndexed(); if (shape === 'pyr' || shape === 'gable') g.computeVertexNormals(); out.g = g; }
  if (line) {
    // Boxes make do with plain ones here, pushed further out at the corners to match.
    const plainBox = shape === 'box' || shape === 'soft' && Math.max(w, h, d) <= 0.42 ? shape === 'box' ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.42) : null; if (plainBox) { plainBox.deleteAttribute('uv'); plainBox.deleteAttribute('normal'); }
    const shell = plainBox ? mergeVertices(plainBox, 1e-4) : joined().clone(); if (plainBox) shell.computeVertexNormals(); if (shape === 'box') line *= 1.6;
    const q = shell.attributes.position, m = shell.attributes.normal, ix = shell.index!;
    for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) + m.getX(i) * line, q.getY(i) + m.getY(i) * line, q.getZ(i) + m.getZ(i) * line);
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 2)); ix.setX(i + 2, a); }
    out.shell = shell.toNonIndexed();
  }
  cuts.set(key, out); return out;
}
export function build(parts: Part[], line = 0.02): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const [shape, x, y, z, w, h, d, color, turn = 0, tilt = 0, lean = 0] of parts) {
    const spin = (q: THREE.BufferGeometry) => { if (lean) q.rotateX(lean); if (tilt) q.rotateZ(tilt); if (turn) q.rotateY(turn); return q.translate(x, y + h / 2, z); };
    const inked = !!line && !(Math.min(w, h, d) < 0.045 && Math.max(w, h, d) < 0.5 || Math.max(w, h, d) < 0.11), made = cut(shape, w, h, d, inked ? line : 0), g = spin(made.g.clone());
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color), t = new THREE.Color(), glows = SHINES.has(color) ? 1 : 0;
    g.computeBoundingBox();
    const lo = g.boundingBox!.min.y, tall = Math.max(0.001, g.boundingBox!.max.y - lo), pos = g.attributes.position, nor = g.attributes.normal, deep = shape === 'leaf' ? 0.5 : 0.24;
    for (let i = 0; i < n; i++) {
      // Darker and cooler low down and underneath, lighter and warmer on top.
      const k = (pos.getY(i) - lo) / tall, up = nor.getY(i);
      t.copy(c);
      if (!glows) { t.lerp(COOL, (1 - k) * deep * 0.55 + Math.max(0, -up) * 0.2 + Math.max(0, 0.22 - pos.getY(i)) * 0.6 * (y >= 0 ? 1 : 0)); t.lerp(WARM, Math.max(0, up) * k * (shape === 'leaf' ? 0.2 : 0.12)); }
      t.toArray(col, i * 3);
    }
    const add = (q: THREE.BufferGeometry, colours: Float32Array, lit: number) => { q.setAttribute('color', new THREE.BufferAttribute(colours, 3)); q.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(colours.length / 3).fill(lit), 1)); list.push(q); };
    add(g, col, glows);
    if (!made.shell) continue;
    const o = spin(made.shell.clone()), black = new Float32Array(o.attributes.position.count * 3);
    t.copy(c).lerp(INK, 0.82); for (let i = 0; i < black.length; i += 3) t.toArray(black, i);
    add(o, black, -1);
  }
  return mergeGeometries(list)!;
}

const RUST = 0xd9603a, STEEL = 0xb8c8d8, DARK = 0x3d4862, WOOD = 0xcf9358, YELLOW = 0xffbe3a, CREAM = 0xfdf0d0, TEAL = 0x2fa89c, GLOW = 0xffd45a, PLANK = 0x99633a, SLAB = 0xc4bcae, STONE = 0xb4b0c2, RED = 0xdc4b3a, BLUE = 0x3b93dc, LEAF = 0x5fc046;

/** Things that go on the two sides you can see, east and south: a framed window, a door, boards along the wall, a sack. */
const win = (side: 'e' | 's', out: number, y: number, at: number, w = 0.2, h = 0.18, frame = CREAM): Part[] => {
  const f = (o: number, up: number, along: number, thick: number, ww: number, hh: number, c: number): Part => side === 'e' ? ['box', out + o, up, along, thick, hh, ww, c] : ['box', along, up, out + o, ww, hh, thick, c];
  return [f(0, y - 0.025, at, 0.04, w + 0.05, h + 0.05, frame), f(0.014, y, at, 0.03, w, h, GLOW), f(0.024, y, at, 0.022, 0.022, h, frame), f(0.024, y + h / 2 - 0.011, at, 0.022, w, 0.022, frame), f(0.03, y - 0.05, at, 0.07, w + 0.1, 0.03, frame)];
};
const door = (side: 'e' | 's', out: number, y: number, at: number, w: number, h: number, c: number): Part[] => {
  const f = (o: number, up: number, along: number, thick: number, ww: number, hh: number, k: number): Part => side === 'e' ? ['box', out + o, up, along, thick, hh, ww, k] : ['box', along, up, out + o, ww, hh, thick, k];
  return [f(0, y, at, 0.04, w + 0.06, h + 0.04, CREAM), f(0.014, y, at, 0.04, w, h, c), f(0.03, y + h * 0.55, at, 0.02, w * 0.6, h * 0.28, 0xffe9b0), f(0.045, y + h * 0.36, at + w * 0.32, 0.025, 0.035, 0.035, YELLOW)];
};
const boards = (w: number, d: number, from: number, to: number, c: number, gap = 0.1, x = 0, z = 0): Part[] => { const p: Part[] = []; for (let y = from; y < to; y += gap) p.push(['box', x, y, z, w, 0.018, d, c]); return p; };
const posts = (far: number, w: number, h: number, c: number, y = 0): Part[] => [-far, far].flatMap(x => [-far, far].map((z): Part => ['box', x, y, z, w, h, w, c]));
const sack = (x: number, y: number, z: number, turn = 0, s = 1): Part => ['soft', x, y, z, 0.25 * s, 0.13 * s, 0.16 * s, 0xdcc08a, turn];
const ringOf = (n: number, r: number, f: (x: number, z: number, i: number, turn: number) => Part): Part[] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return f(Math.cos(a) * r, Math.sin(a) * r, i, -a); });
/** A round concrete footing with bolts, for anything that swivels. */
const footing = (c: number, top = 0.24): Part[] => [['cyl', 0, 0, 0, 0.96, top * 0.5, 0.96, SLAB], ['taper', 0, top * 0.45, 0, 0.86, top * 0.6, 0.86, c], ...ringOf(8, 0.4, (x, z): Part => ['cyl', x, top * 0.45, z, 0.07, 0.06, 0.07, YELLOW])];
const crate = (x: number, y: number, z: number, s: number, c = WOOD, turn = 0): Part[] => [['box', x, y, z, s, s * 0.8, s, c, turn], ['box', x, y + s * 0.62, z, s * 1.06, s * 0.14, s * 1.06, PLANK, turn], ['box', x, y, z, s * 1.06, s * 0.14, s * 1.06, PLANK, turn]];

/** Buildings face east at rotation 0. */
const BUILDING_PARTS: Record<Exclude<Kind, 'core'>, Part[]> = {
  turret: [...footing(0x7c90ac), ['cyl', 0, 0.22, 0, 0.46, 0.2, 0.46, DARK], ['ring', 0, 0.36, 0, 0.54, 0.09, 0.54, YELLOW], ['box', -0.3, 0.2, 0.3, 0.2, 0.16, 0.14, 0x6a7f4c, 0.7], ['box', -0.3, 0.32, 0.3, 0.21, 0.04, 0.15, 0x4f6138, 0.7]],
  arc: [...footing(DARK, 0.22), ['taper', 0, 0.2, 0, 0.34, 1.05, 0.34, 0xc46a34], ...[0.34, 0.5, 0.66, 0.82, 0.98].map((y, i): Part => ['ring', 0, y, 0, 0.6 - i * 0.045, 0.12, 0.6 - i * 0.045, 0xf2a052]), ['cyl', 0, 1.16, 0, 0.26, 0.08, 0.26, STEEL], ['ball', 0, 1.2, 0, 0.42, 0.42, 0.42, 0x8fd8ff], ['ring', 0, 1.36, 0, 0.54, 0.1, 0.54, STEEL], ...ringOf(3, 0.36, (x, z): Part => ['cyl', x, 0.16, z, 0.06, 0.42, 0.06, STEEL])],
  wall: [...[-0.36, -0.12, 0.12, 0.36].flatMap((x, i): Part[] => [['box', x, 0, 0, 0.225, 0.94 + (i % 2) * 0.1, 0.36, [WOOD, 0xdba268, 0xc08148, 0xd3995e][i]], ['pyr', x, 0.94 + (i % 2) * 0.1, 0, 0.22, 0.2, 0.35, 0xe8b87c]]), ['box', 0, 0.62, 0.21, 1, 0.13, 0.08, PLANK], ['box', 0, 0.24, 0.21, 1, 0.13, 0.08, PLANK], ['box', 0, 0.62, -0.21, 1, 0.13, 0.08, PLANK], ['box', 0, 0, 0, 0.42, 0.34, 0.98, 0xb87a44], ...[-0.36, 0.12].map((x): Part => ['ball', x, 0.655, 0.25, 0.06, 0.06, 0.04, STEEL])],
  mortar: [['cyl', 0, 0, 0, 0.96, 0.14, 0.96, 0xa58a64], ...ringOf(9, 0.4, (x, z, _i, a): Part => sack(x, 0.1, z, a + 1.57)), ...ringOf(8, 0.4, (x, z, i, a): Part => sack(x, 0.21, z, a + 1.8 + i * 0.03, 0.95)), ['box', -0.24, 0.12, 0, 0.12, 0.34, 0.46, DARK]],
  farm: [['box', 0, 0, 0, 0.96, 0.2, 0.96, WOOD], ['box', 0, 0.2, 0, 0.98, 0.05, 0.98, 0xe0aa70], ['box', 0, 0.2, 0, 0.82, 0.08, 0.82, 0x6e4428], ...boards(0.975, 0.975, 0.09, 0.12, PLANK), ...[-0.27, 0, 0.27].map((z): Part => ['caps', 0, 0.22, z, 0.76, 0.12, 0.16, 0x7d4f30]),
    ...[-0.27, 0, 0.27].flatMap((z): Part[] => [-0.27, 0, 0.27].flatMap((x): Part[] => z === 0 ? [['ball', x, 0.3, z, 0.2, 0.15, 0.2, 0x8fdc50], ['ball', x, 0.36, z, 0.12, 0.1, 0.12, 0xc4f07a]] : [['cone', x, 0.26, z, 0.1, 0.16, 0.1, 0xff8a3a], ['cone', x - 0.03, 0.36, z, 0.08, 0.22, 0.08, 0x58b83e, 0, 0.3], ['cone', x + 0.03, 0.36, z, 0.08, 0.2, 0.08, 0x7ad04e, 0, -0.3]])), ['cyl', -0.42, 0.2, -0.42, 0.04, 0.5, 0.04, PLANK], ['box', -0.42, 0.56, -0.42, 0.04, 0.05, 0.26, PLANK, 0.6], ['ball', -0.42, 0.66, -0.42, 0.13, 0.13, 0.13, 0xf4d498], ['cone', -0.42, 0.76, -0.42, 0.22, 0.12, 0.22, 0xe8b84a]],
  shelter: [['box', 0, 0, 0, 0.98, 0.07, 0.98, SLAB], ['box', 0, 0.05, 0, 0.8, 0.46, 0.8, 0xf6e0b4], ...boards(0.815, 0.815, 0.12, 0.46, 0xdcbf8a, 0.075), ...posts(0.395, 0.07, 0.46, CREAM, 0.05), ['box', 0, 0.48, 0, 0.92, 0.05, 0.92, CREAM], ['box', 0, 0.52, 0, 0.98, 0.08, 0.98, BLUE], ['box', 0, 0.59, 0, 0.86, 0.015, 0.86, 0x5cb0ee], ...[-0.28, 0, 0.28].map((z): Part => ['box', 0, 0.6, z, 0.84, 0.012, 0.03, 0x3482c4]),
    ...door('e', 0.4, 0.06, 0.15, 0.2, 0.32, RED), ['box', 0.47, 0.04, 0.15, 0.14, 0.05, 0.28, SLAB], ['box', 0.48, 0.41, 0.15, 0.18, 0.03, 0.34, RED, 0, -0.25], ...win('e', 0.4, 0.2, -0.2), ...win('s', 0.4, 0.2, 0.19), ...win('s', 0.4, 0.2, -0.19), ['box', 0.19, 0.11, 0.45, 0.26, 0.05, 0.07, PLANK], ...[0.1, 0.19, 0.28].map((x, i): Part => ['ball', x, 0.14, 0.45, 0.08, 0.08, 0.08, [0xff7ab0, YELLOW, 0xff6a4a][i]]), ['box', -0.32, 0.58, -0.32, 0.17, 0.24, 0.17, 0xc4583e], ['box', -0.32, 0.8, -0.32, 0.21, 0.05, 0.21, SLAB]],
  tower: [...posts(0.42, 0.13, 0.05, SLAB), ...posts(0.37, 0.12, 1.1, PLANK), ['box', 0, 0.44, 0, 0.8, 0.07, 0.8, WOOD], ...[0.375, -0.375].flatMap((z): Part[] => [['box', 0, 0.5, z, 0.06, 0.72, 0.045, 0xb87a44, 0, 0.9], ['box', 0, 0.5, z, 0.06, 0.72, 0.045, 0xb87a44, 0, -0.9]]), ['box', 0, 1.04, 0, 1, 0.05, 1, PLANK], ...[-0.4, -0.2, 0, 0.2, 0.4].map((z, i): Part => ['box', 0, 1.08, z, 0.98, 0.1, 0.19, i % 2 ? 0xd9a066 : WOOD]),
    ...posts(0.45, 0.08, 0.24, PLANK, 1.16), ...[0.46, -0.46].flatMap((a): Part[] => [['box', a, 1.24, 0, 0.045, 0.07, 0.86, 0xe0aa70], ['box', 0, 1.24, a, 0.86, 0.07, 0.045, 0xe0aa70]]), ['box', 0.44, 0, 0.13, 0.05, 1.1, 0.05, CREAM], ['box', 0.44, 0, -0.13, 0.05, 1.1, 0.05, CREAM], ...[0.16, 0.34, 0.52, 0.7, 0.88].map((y): Part => ['cyl', 0.45, y, 0, 0.05, 0.05, 0.26, 0xe8b87c]), ...crate(-0.12, 0.51, 0.1, 0.24, WOOD, 0.4), sack(0.14, 0.51, -0.16, 0.5)],
  store: [['box', 0, 0, 0, 0.98, 0.1, 0.98, SLAB], ['box', 0, 0.1, 0, 0.82, 0.48, 0.82, 0x35b88c], ...[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].flatMap((a): Part[] => [['box', a, 0.1, 0.41, 0.03, 0.48, 0.03, 0x279470], ['box', 0.41, 0.1, a, 0.03, 0.48, 0.03, 0x279470]]), ...posts(0.4, 0.09, 0.5, 0x1f7a62, 0.1), ['box', 0, 0.58, 0, 0.94, 0.07, 0.94, 0x1f7a62], ['box', 0, 0.63, 0, 0.8, 0.04, 0.8, 0x5cd6a4], ['box', 0.42, 0.1, 0, 0.06, 0.4, 0.44, CREAM], ...[0.12, 0.2, 0.28, 0.36].map((y): Part => ['box', 0.44, y, 0, 0.05, 0.07, 0.38, 0x8fa3b8]), ...crate(0.06, 0.66, 0.06, 0.28, YELLOW, 0.3), ...crate(-0.22, 0.66, -0.16, 0.2, WOOD, -0.3), ...crate(0.22, 0.1, 0.47, 0.2, WOOD, 0.2), ['caps', -0.12, 0.1, 0.49, 0.18, 0.24, 0.16, 0xe0c48e]],
  mender: [...footing(0x4a9a6a, 0.2), ['taper', 0, 0.18, 0, 0.32, 0.6, 0.32, CREAM], ['cyl', 0, 0.5, 0, 0.36, 0.06, 0.36, RED], ['cyl', 0, 0.76, 0, 0.12, 0.24, 0.12, STEEL], ['soft', 0, 0.96, 0, 0.66, 0.22, 0.22, 0x7fe04a, 0.785], ['soft', 0, 0.96, 0, 0.22, 0.22, 0.66, 0x7fe04a, 0.785], ['ball', 0, 1.12, 0, 0.24, 0.24, 0.24, 0xfffbe0], ...ringOf(4, 0.32, (x, z): Part => ['cyl', x, 0.16, z, 0.08, 0.2, 0.08, 0x8fe06a])],
  spikes: [['box', 0, 0, 0, 0.96, 0.07, 0.96, PLANK], ...[-0.32, 0, 0.32].map((z): Part => ['box', 0, 0.05, z, 0.98, 0.05, 0.2, WOOD]), ...[-0.3, 0, 0.3].flatMap((x, i): Part[] => [-0.32, 0, 0.32].flatMap((z, j): Part[] => [['cone', x + (j % 2 ? 0.06 : 0), 0.08, z, 0.15, 0.4, 0.15, STEEL, 0, (i - 1) * -0.12], ['ring', x + (j % 2 ? 0.06 : 0), 0.08, z, 0.17, 0.05, 0.17, DARK]]))],
  sniper: [...posts(0.33, 0.11, 1.3, WOOD), ['box', 0, 0.58, 0, 0.72, 0.07, 0.72, PLANK], ...[0.34, -0.34].flatMap((z): Part[] => [['box', 0, 0.64, z, 0.05, 0.76, 0.04, 0xb87a44, 0, 0.75], ['box', 0, 0.02, z, 0.05, 0.7, 0.04, 0xb87a44, 0, -0.75]]), ...[-0.36, -0.12, 0.12, 0.36].map((z, i): Part => ['box', 0, 1.29, z, 0.96, 0.1, 0.23, i % 2 ? 0xd9a066 : 0xe8b87c]), ...ringOf(6, 0.38, (x, z, _i, a): Part => sack(x, 1.38, z, a + 1.57, 0.9)), ['box', 0.37, 0, 0, 0.05, 1.3, 0.05, CREAM, 0, 0.03]],
  flamer: [...footing(0x9a5444), ['caps', -0.26, 0.2, -0.2, 0.27, 0.6, 0.27, RED], ['caps', -0.26, 0.2, 0.2, 0.27, 0.6, 0.27, RED], ...[-0.2, 0.2].flatMap((z): Part[] => [['ring', -0.26, 0.42, z, 0.31, 0.08, 0.31, CREAM], ['cyl', -0.26, 0.76, z, 0.1, 0.1, 0.1, STEEL]]), ['cyl', 0, 0.22, 0, 0.32, 0.22, 0.32, DARK]],
  rocket: [['box', 0, 0, 0, 0.98, 0.2, 0.98, SLAB], ['box', 0, 0.18, 0, 0.84, 0.14, 0.84, 0x5d728f], ...posts(0.42, 0.13, 0.32, YELLOW), ['taper', 0, 0.3, 0, 0.5, 0.26, 0.5, DARK], ['ring', 0, 0.3, 0, 0.6, 0.08, 0.6, STEEL]],
  // A long low hut with a barrel roof, bunks behind the windows and a line of washing.
  bunk: [['box', 0, 0, 0, 0.98, 0.07, 0.98, SLAB], ['box', 0, 0.05, 0, 0.74, 0.4, 0.92, 0xcf7048], ...boards(0.755, 0.935, 0.12, 0.42, 0xb4583a, 0.08), ['gable', 0, 0.43, 0, 0.98, 0.4, 1, 0x7a3a50], ...[-0.36, -0.12, 0.12, 0.36].map((z): Part => ['gable', 0, 0.445, z, 0.995, 0.41, 0.06, 0x964a60]), ['box', 0, 0.8, 0, 0.09, 0.06, 1, CREAM],
    ...win('e', 0.375, 0.18, 0.3, 0.17, 0.16), ...win('e', 0.375, 0.18, -0.3, 0.17, 0.16), ...win('e', 0.375, 0.18, 0, 0.17, 0.16), ...door('s', 0.465, 0.05, 0, 0.2, 0.33, 0x3d6a8f), ['ball', 0, 0.52, 0.5, 0.14, 0.14, 0.05, GLOW], ['cyl', 0.22, 0.6, -0.3, 0.1, 0.34, 0.1, STEEL], ['cone', 0.22, 0.92, -0.3, 0.17, 0.08, 0.17, DARK], ['soft', 0.45, 0.07, 0.15, 0.1, 0.09, 0.4, BLUE], ['soft', 0.45, 0.13, 0.02, 0.1, 0.07, 0.12, 0xffffff]],
  // A white hut with a green cross on the roof, a striped awning and a bench to wait on.
  sickbay: [['box', 0, 0, 0, 0.98, 0.07, 0.98, SLAB], ['box', -0.04, 0.05, 0, 0.8, 0.46, 0.88, 0xf6f2e6], ['box', -0.04, 0.05, 0, 0.82, 0.12, 0.9, 0x4aa88a], ['box', -0.04, 0.5, 0, 0.9, 0.08, 0.98, 0x4aa88a], ['box', -0.04, 0.57, 0, 0.78, 0.05, 0.86, 0xe6e0d0], ['cyl', -0.04, 0.6, 0, 0.56, 0.05, 0.56, 0xffffff], ['box', -0.04, 0.64, 0, 0.44, 0.05, 0.13, 0x2fae6c, 0.785], ['box', -0.04, 0.64, 0, 0.44, 0.05, 0.13, 0x2fae6c, -0.785],
    ...win('s', 0.44, 0.24, -0.27, 0.18, 0.17), ...win('s', 0.44, 0.24, 0.2, 0.18, 0.17), ...door('e', 0.36, 0.05, 0.02, 0.22, 0.34, 0x4aa88a), ...[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((z, i): Part => ['box', 0.43, 0.43, z, 0.18, 0.04, 0.12, i % 2 ? 0xffffff : 0x3cb878, 0, 0, 0]), ['box', 0.42, 0.13, -0.34, 0.12, 0.04, 0.24, PLANK], ['box', 0.42, 0.06, -0.34, 0.08, 0.08, 0.18, DARK], ['cyl', 0.42, 0.06, 0.36, 0.13, 0.12, 0.13, 0xd07a4a], ['ball', 0.42, 0.15, 0.36, 0.2, 0.18, 0.2, 0x5fae4a]],
  bunker: [['cyl', 0, 0, 0, 1, 0.1, 1, SLAB], ['cyl', 0, 0.08, 0, 0.92, 0.5, 0.92, 0xb8b2a6], ['cyl', 0, 0.36, 0, 0.94, 0.1, 0.94, 0x2c3240], ...ringOf(8, 0.45, (x, z, _i, a): Part => ['box', x, 0.1, z, 0.07, 0.38, 0.1, 0xa09a90, a]), ['cyl', 0, 0.56, 0, 0.99, 0.09, 0.99, 0x9a948a], ['cyl', 0, 0.63, 0, 0.8, 0.03, 0.8, 0xc8c0b0], ...ringOf(11, 0.42, (x, z, _i, a): Part => sack(x, 0.62, z, a + 1.57, 0.95)), ...ringOf(6, 0.42, (x, z, _i, a): Part => sack(x, 0.72, z, a + 1.7, 0.8))],
  press: [['box', 0, 0, 0, 0.96, 0.07, 0.96, SLAB], ...[-0.34, 0.34].flatMap((x): Part[] => [-0.18, 0.18].map((z): Part => ['box', x, 0.06, z, 0.1, 0.34, 0.1, PLANK])), ['box', 0, 0.16, 0, 0.72, 0.05, 0.4, PLANK], ['box', 0, 0.38, 0, 0.92, 0.09, 0.6, WOOD], ['box', 0, 0.44, 0, 0.94, 0.03, 0.62, 0x9070c8], ['box', 0, 0.32, 0.315, 0.94, 0.14, 0.02, 0x7452ac], ['box', 0.475, 0.32, 0, 0.02, 0.14, 0.64, 0x7452ac],
    ['box', -0.24, 0.47, -0.02, 0.26, 0.08, 0.26, DARK], ['cyl', -0.24, 0.54, 0, 0.16, 0.36, 0.16, STEEL], ['soft', -0.24, 0.84, 0, 0.34, 0.16, 0.28, RED], ['cyl', -0.06, 0.86, 0.1, 0.05, 0.3, 0.05, STEEL, 0, -0.9], ['ball', 0.09, 0.98, 0.1, 0.11, 0.11, 0.11, YELLOW], ...[0.08, 0.2, 0.32].flatMap((x): Part[] => [['cyl', x, 0.47, 0.14, 0.09, 0.18, 0.09, YELLOW], ['cone', x, 0.65, 0.14, 0.09, 0.12, 0.09, 0xe07a3a]]), ['box', 0.2, 0.47, -0.14, 0.3, 0.13, 0.18, 0x6a8a4c], ['box', 0.2, 0.59, -0.14, 0.31, 0.03, 0.19, 0x4f6a38], ...crate(0.24, 0.07, 0.38, 0.24, 0x6a8a4c), ...crate(-0.2, 0.07, 0.38, 0.24, 0x6a8a4c, 0.2)],
  radio: [['box', 0, 0, 0, 0.96, 0.08, 0.96, SLAB], ['box', -0.06, 0.07, 0, 0.64, 0.38, 0.7, 0xde7a50], ...boards(0.655, 0.715, 0.14, 0.42, 0xc05f3c, 0.08, -0.06), ['box', -0.06, 0.44, 0, 0.76, 0.07, 0.82, 0x9a3f30], ['box', -0.06, 0.5, 0, 0.62, 0.02, 0.68, 0xb85240], ...door('e', 0.265, 0.07, 0.12, 0.18, 0.28, 0x4a7a5c), ...win('s', 0.355, 0.2, -0.06, 0.26, 0.15), ['cyl', 0.05, 0.5, 0, 0.09, 0.3, 0.09, STEEL], ['ball', 0.09, 0.62, 0, 0.18, 0.62, 0.62, 0xf4f8fc, 0, 0.45], ['ball', 0.16, 0.66, 0, 0.12, 0.5, 0.5, 0xc4d4e4, 0, 0.45], ['cyl', 0.25, 0.94, 0, 0.03, 0.26, 0.03, DARK, 0, -1.1], ['ball', 0.35, 0.99, 0, 0.09, 0.09, 0.09, 0xff4a3a],
    ['cyl', -0.28, 0.5, -0.26, 0.05, 0.95, 0.05, STEEL], ...[0.8, 1.0, 1.2].map((y, i): Part => ['box', -0.28, y, -0.26, 0.03, 0.03, 0.34 - i * 0.08, STEEL]), ['ball', -0.28, 1.42, -0.26, 0.1, 0.1, 0.1, 0xff4a3a], ['box', 0.38, 0.08, -0.26, 0.18, 0.26, 0.26, 0x6a8a4c], ['box', 0.475, 0.16, -0.26, 0.02, 0.1, 0.16, DARK]],
  // A canal barge on blocks, with portholes, a tiller and pots of flowers on the roof.
  barge: [['box', -0.3, 0, 0, 0.1, 0.08, 0.5, PLANK], ['box', 0.3, 0, 0, 0.1, 0.08, 0.5, PLANK], ['box', 0, 0.06, 0, 0.9, 0.16, 0.42, 0x24424c], ['soft', 0.42, 0.06, 0, 0.18, 0.2, 0.36, 0x24424c], ['box', 0, 0.2, 0, 0.96, 0.03, 0.45, RED], ['box', 0, 0.12, 0, 0.92, 0.015, 0.43, YELLOW], ['box', -0.04, 0.22, 0, 0.72, 0.16, 0.35, 0x2f8a66], ['box', -0.04, 0.37, 0, 0.8, 0.04, 0.42, 0xc4483a], ['box', -0.04, 0.4, 0, 0.7, 0.012, 0.32, 0xd8604c],
    ...[-0.3, -0.1, 0.1, 0.26].flatMap((x): Part[] => [0.18, -0.18].flatMap((z): Part[] => [['ball', x, 0.25, z, 0.115, 0.115, 0.03, YELLOW], ['ball', x, 0.268, z * 1.06, 0.08, 0.08, 0.03, GLOW]])),
    ['cyl', 0.2, 0.4, 0.06, 0.05, 0.16, 0.05, DARK], ['ring', 0.2, 0.52, 0.06, 0.07, 0.03, 0.07, YELLOW], ['cyl', -0.46, 0.2, 0, 0.02, 0.2, 0.02, YELLOW, 0, 0.5], ...[-0.3, -0.18].flatMap((x): Part[] => [['taper', x, 0.41, -0.12, 0.08, 0.05, 0.08, 0xd8704a, 0, 0], ['leaf', x, 0.45, -0.12, 0.11, 0.08, 0.11, x < -0.2 ? 0xff7ab0 : 0xffd23a]])],
  trench: [['box', 0, 0, 0, 1, 0.04, 1, 0x8a5c38], ['box', 0, 0.02, 0, 0.82, 0.04, 0.82, 0x3c2618], ...[-0.24, 0, 0.24].map((x): Part => ['box', x, 0.045, 0, 0.12, 0.03, 0.78, 0xa87448]), ['soft', 0.41, 0, 0.3, 0.26, 0.17, 0.36, 0xb8854f], ['soft', -0.4, 0, -0.26, 0.26, 0.17, 0.42, 0xb8854f], ['soft', 0.1, 0, -0.43, 0.4, 0.13, 0.2, 0xa87844], ['soft', -0.14, 0, 0.43, 0.42, 0.13, 0.2, 0xa87844]],
  mine: [['cyl', 0, 0, 0, 0.62, 0.07, 0.62, 0x56683f], ['taper', 0, 0.06, 0, 0.52, 0.07, 0.52, 0x74895a], ...ringOf(6, 0.2, (x, z): Part => ['cyl', x, 0.1, z, 0.07, 0.05, 0.07, DARK]), ['ball', 0, 0.09, 0, 0.16, 0.13, 0.16, 0xff4a3a]],
  snare: [['ring', 0, 0, 0, 0.86, 0.12, 0.86, DARK], ['cyl', 0, 0, 0, 0.7, 0.04, 0.7, 0x5a4630], ['cyl', 0, 0.04, 0, 0.3, 0.05, 0.3, RED], ['cyl', 0, 0.08, 0, 0.12, 0.03, 0.12, YELLOW], ...ringOf(10, 0.35, (x, z, _i, a): Part => ['cone', x, 0.06, z, 0.11, 0.24, 0.11, STEEL, a, 0.25]), ['box', 0.46, 0, 0, 0.16, 0.05, 0.12, STEEL]],
  // A fat little jukebox with a glowing arch and a row of buttons.
  juke: [['box', 0, 0, 0, 0.72, 0.1, 0.86, DARK], ['soft', 0, 0.08, 0, 0.56, 0.9, 0.76, 0xc4452f], ['dome', 0, 0.76, 0, 0.56, 0.38, 0.76, YELLOW], ['dome', 0.05, 0.74, 0, 0.5, 0.3, 0.62, 0xff8a2a], ['box', 0.27, 0.56, 0, 0.05, 0.28, 0.5, 0x8ff0ff], ['cyl', 0.24, 0.58, 0, 0.12, 0.24, 0.24, DARK, 0, 0], ['box', 0.29, 0.44, 0, 0.09, 0.07, 0.58, CREAM], ...[-0.2, -0.1, 0, 0.1, 0.2].map((z, i): Part => ['box', 0.335, 0.46, z, 0.03, 0.035, 0.06, [RED, YELLOW, TEAL, 0xff7ab0, BLUE][i]]), ['box', 0.275, 0.14, 0, 0.04, 0.26, 0.48, 0x5a2418], ...[0.18, 0.25, 0.32].map((y): Part => ['box', 0.3, y, 0, 0.03, 0.025, 0.46, YELLOW]), ['caps', 0.12, 0.1, 0.37, 0.1, 0.86, 0.1, 0x6af0c0], ['caps', 0.12, 0.1, -0.37, 0.1, 0.86, 0.1, 0x6af0c0]],
  flood: [['cyl', 0, 0, 0, 0.52, 0.09, 0.52, SLAB], ['taper', 0, 0.08, 0, 0.18, 0.2, 0.18, YELLOW], ['cyl', 0, 0.08, 0, 0.09, 0.92, 0.09, STEEL], ['box', 0, 0.92, 0, 0.12, 0.08, 0.84, DARK], ...[-0.24, 0.24].flatMap((z): Part[] => [['soft', 0.03, 0.96, z, 0.24, 0.34, 0.4, 0x54647e], ['box', 0.15, 1.0, z, 0.05, 0.26, 0.32, 0xfff4b0], ['box', 0.18, 1.0, z, 0.02, 0.26, 0.02, DARK], ['box', 0.18, 1.12, z, 0.02, 0.02, 0.32, DARK]])],
  keg: [['taper', 0, 0.3, 0, 0.6, 0.32, 0.6, 0xb4603a], ['taper', 0, 0, 0, 0.6, 0.32, 0.6, 0xb4603a, 0, Math.PI], ...ringOf(9, 0.285, (x, z, _i, a): Part => ['box', x, 0.12, z, 0.02, 0.36, 0.02, 0x8a4428, a]), ['ring', 0, 0.09, 0, 0.6, 0.12, 0.6, DARK], ['ring', 0, 0.4, 0, 0.62, 0.12, 0.62, DARK], ['cyl', 0, 0.6, 0, 0.42, 0.03, 0.42, 0xe0aa70], ['cyl', 0.04, 0.62, 0, 0.05, 0.2, 0.05, CREAM, 0, 0.4], ['ball', -0.04, 0.79, 0, 0.13, 0.13, 0.13, 0xffb03a], ['box', 0.29, 0.22, 0, 0.03, 0.16, 0.18, YELLOW]],
  flowers: [['box', 0, 0, 0, 0.84, 0.16, 0.84, WOOD], ['box', 0, 0.14, 0, 0.88, 0.04, 0.88, 0xe0aa70], ['box', 0, 0.15, 0, 0.72, 0.05, 0.72, 0x5a3a24], ...([[-0.22, -0.22, 0xff5a8a], [0.22, -0.22, 0xffd23a], [-0.22, 0.22, 0xffffff], [0.22, 0.22, 0xb47af0], [0, 0, 0xff7a3a], [0, 0.24, 0xff8ac0], [0.24, 0, 0x7ab8ff]] as const).flatMap(([x, z, c], i): Part[] => [['leaf', x, 0.16, z, 0.2, 0.14, 0.2, 0x58b83e], ['cyl', x, 0.18, z, 0.035, 0.18 + (i % 3) * 0.04, 0.035, 0x4aa03a], ['ball', x, 0.34 + (i % 3) * 0.04, z, 0.2, 0.09, 0.2, c], ['ball', x, 0.38 + (i % 3) * 0.04, z, 0.09, 0.08, 0.09, c === 0xffd23a ? 0xd8782a : 0xffd23a]])],
  lamp: [['cyl', 0, 0, 0, 0.34, 0.1, 0.34, SLAB], ['taper', 0, 0.08, 0, 0.2, 0.2, 0.2, DARK], ['cyl', 0, 0.1, 0, 0.08, 1.4, 0.08, DARK], ['ring', 0, 0.8, 0, 0.14, 0.07, 0.14, YELLOW], ['cyl', 0, 1.46, 0, 0.26, 0.05, 0.26, DARK], ['ball', 0, 1.5, 0, 0.33, 0.35, 0.33, 0xfff0a0], ['cone', 0, 1.78, 0, 0.46, 0.18, 0.46, DARK], ['ball', 0, 1.93, 0, 0.08, 0.08, 0.08, YELLOW], ['cyl', 0.13, 1.18, 0, 0.04, 0.28, 0.04, DARK, 0, 1.571], ['leaf', 0.24, 1.0, 0, 0.2, 0.18, 0.2, 0xff7ab0]],
  fire: [['cyl', 0, 0, 0, 0.6, 0.03, 0.6, 0x4a3a34], ...ringOf(8, 0.33, (x, z, i): Part => ['soft', x, 0, z, 0.2, 0.16, 0.2, i % 2 ? 0xa8a4b4 : 0x928e9e, i]), ...[0, 2.1, 4.2].map((a): Part => ['caps', Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1, 0.1, 0.46, 0.1, PLANK, -a, 0.7]), ['cone', 0, 0.12, 0, 0.32, 0.56, 0.32, 0xff8a2a], ['cone', 0.09, 0.12, 0.05, 0.18, 0.36, 0.18, 0xff8a2a, 0, -0.2], ['cone', 0, 0.12, 0, 0.18, 0.36, 0.18, 0xffe04a]],
  statue: [['box', 0, 0, 0, 0.86, 0.12, 0.86, 0xb8b4c0], ['box', 0, 0.11, 0, 0.7, 0.08, 0.7, 0xccc8d4], ['box', 0, 0.18, 0, 0.54, 0.3, 0.54, 0xdedae6], ['box', 0, 0.47, 0, 0.6, 0.05, 0.6, 0xccc8d4], ['box', 0.28, 0.24, 0, 0.03, 0.16, 0.32, YELLOW], ...[-0.08, 0.08].map((z): Part => ['caps', 0, 0.5, z, 0.12, 0.2, 0.12, 0xd8a43a]), ['soft', 0, 0.62, 0, 0.24, 0.3, 0.32, 0xf0bc48], ['soft', 0.01, 0.88, 0, 0.3, 0.28, 0.32, 0xf8cc5c], ['caps', 0.04, 0.8, 0.22, 0.09, 0.42, 0.09, 0xf0bc48, 0, -0.3], ['caps', 0, 0.62, -0.2, 0.09, 0.28, 0.09, 0xf0bc48], ['box', 0.1, 1.2, 0.22, 0.14, 0.1, 0.24, 0xd8a43a, 0, -0.3]],
};
/** What stands there while somebody is still building it. */
const SITE: Part[] = [['box', 0, 0, 0, 0.94, 0.05, 0.94, 0xc8a070], ...posts(0.42, 0.075, 0.66, WOOD), ...[0.42, -0.42].flatMap((a): Part[] => [['box', 0, 0.52, a, 0.9, 0.06, 0.05, 0xe0aa70], ['box', a, 0.52, 0, 0.05, 0.06, 0.9, 0xe0aa70], ['box', 0, 0.24, a, 0.05, 0.9, 0.035, PLANK, 0, 1.2]]), ['box', -0.12, 0.05, 0.08, 0.44, 0.06, 0.3, 0xe8b87c, 0.4], ['box', -0.12, 0.11, 0.08, 0.44, 0.06, 0.3, WOOD, 0.45], ['box', -0.12, 0.17, 0.08, 0.44, 0.06, 0.3, 0xe8b87c, 0.35], sack(0.22, 0.05, -0.2, 0.3), sack(0.2, 0.17, -0.2, 0.7, 0.9), ['cone', 0.26, 0.05, 0.26, 0.17, 0.26, 0.17, 0xff7a2a], ['cyl', 0.26, 0.14, 0.26, 0.12, 0.05, 0.12, CREAM]];

const TRIM = [0, 0x3fc8b8, 0xffbe3a, 0xf0573f, 0x5aa2f4, 0x8fe04a, 0xb884f4, 0xfff4dc, 0x3fd0f0, 0xffd23a];
/** The headquarters: a house with a wide roof to stand on. It goes from wood to brick, stone, steel and gold. */
function corePartsAt(level: number): Part[] {
  const tier = Math.ceil(level / 2) - 1, wall = [0xd69c60, 0xde7a54, 0xc8c2ce, 0x8aa6c6, 0x565680][tier], dark = [PLANK, 0xa84a38, 0x8d8a9c, 0x566f92, 0x36365c][tier], line = [0xb87c44, 0xc05f40, 0xa8a4b4, 0x6c88a8, 0x44446a][tier], trim = TRIM[level - 1] || 0xf0a848;
  const up = 0.3 + level * 0.05, deck = 0.88, p: Part[] = [
    ['box', 0, 0, 0, 1.98, 0.1, 1.98, SLAB], ['box', 0, 0.08, 0, 1.72, 0.09, 1.72, STONE], ['box', 0, 0.1, 0, 1.56, 0.8, 1.56, wall], ...boards(1.576, 1.576, 0.24, 0.74, line, 0.105),
    ['box', 0, 0.74, 0, 1.66, 0.12, 1.66, trim], ['box', 0, deck - 0.03, 0, 1.92, 0.07, 1.92, dark], ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((z, i): Part => ['box', 0, deck + 0.03, z, 1.86, 0.09, 0.29, i % 2 ? dark : line]),
    ...door('e', 0.785, 0.16, 0.32, 0.34, 0.5, RED), ['box', 0.95, 0.09, 0.32, 0.24, 0.07, 0.5, STONE], ['box', 0.93, 0.68, 0.32, 0.32, 0.05, 0.56, trim, 0, -0.2], ['ball', 0.85, 0.52, 0.02, 0.1, 0.13, 0.1, GLOW],
    ...win('e', 0.785, 0.36, -0.36, 0.36, 0.26), ...win('s', 0.785, 0.36, 0.38, 0.34, 0.26), ...win('s', 0.785, 0.36, -0.38, 0.34, 0.26), ...[0.38, -0.38].flatMap((x): Part[] => [-1, 1].map((q): Part => ['box', x + q * 0.235, 0.33, 0.8, 0.09, 0.32, 0.04, trim])),
    ['box', 0, 0.12, 0.88, 0.3, 0.16, 0.14, WOOD], ['leaf', -0.07, 0.22, 0.88, 0.2, 0.18, 0.17, LEAF], ['leaf', 0.08, 0.22, 0.88, 0.17, 0.16, 0.16, 0xff8ab8],
    // The cabin in the middle of the roof, with the mast.
    ['box', 0, 1, 0, 0.62, up, 0.62, wall], ...boards(0.632, 0.632, 1.08, 1 + up, line, 0.1), ['pyr', 0, 1 + up, 0, 0.9, 0.4, 0.9, trim], ['box', 0, 0.98 + up, 0, 0.86, 0.05, 0.86, dark], ...win('e', 0.31, 1.08, 0, 0.24, up * 0.5), ...win('s', 0.31, 1.08, 0, 0.24, up * 0.5),
    ['cyl', 0, 1.3 + up, 0, 0.06, 0.75, 0.06, STEEL], ['ball', 0, 2.03 + up, 0, 0.1, 0.1, 0.1, YELLOW], ['box', 0.2, 1.78 + up, 0, 0.36, 0.22, 0.035, 0xf0573f, 0.25], ['box', 0.42, 1.8 + up, -0.09, 0.14, 0.17, 0.03, 0xf0573f, -0.35],
  ];
  for (const [x, z, w, d] of [[0.9, 0, 0.07, 0.8], [-0.9, 0, 0.07, 0.8], [0, 0.9, 0.8, 0.07], [0, -0.9, 0.8, 0.07]]) p.push(['box', x, deck + 0.1, z, w, 0.17, d, trim], ['box', x, deck + 0.25, z, w + 0.03, 0.04, d + 0.04, CREAM]);
  for (const x of [-0.79, 0.79]) for (const z of [-0.79, 0.79]) p.push(['box', x, 0.05, z, 0.18, 0.82, 0.18, dark], ['box', x, 0.05, z, 0.23, 0.13, 0.23, STONE]);
  if (level > 5) for (const x of [-0.93, 0.93]) for (const z of [-0.93, 0.93]) p.push(['box', x, 0, z, 0.18, 0.5 + level * 0.02, 0.18, trim], ['pyr', x, 0.5 + level * 0.02, z, 0.22, 0.13, 0.22, CREAM]);
  if (level > 8) for (const x of [-0.93, 0.93]) for (const z of [-0.93, 0.93]) p.push(['ball', x, 0.78, z, 0.22, 0.22, 0.22, YELLOW]);
  return p;
}
/** Every level adds a coloured footing, corner posts and, for some, a new body. */
export function buildingParts(kind: Kind, level: number): Part[] {
  if (level < 1) return SITE;
  if (kind === 'wall') {
    if (level === 1) return BUILDING_PARTS.wall;
    const n = level - 1, body = [0, 0xc6c2cf, 0xe0805a, 0xa3b8cc, 0x679ad8, 0x68b478, 0x9a7ad4, 0xece8f0, 0x3f8cac, 0x4a4a70][n], cap = TRIM[n], h = 0.85 + Math.min(level, 6) * 0.11, seam = new THREE.Color(body).multiplyScalar(0.62).getHex();
    const spikes: Part[] = level > 2 ? [-0.27, 0.27].flatMap((x): Part[] => [['cone', x, h + 0.05, 0, 0.18, 0.32, 0.18, STEEL], ['cyl', x, h + 0.05, 0, 0.21, 0.05, 0.21, DARK]]) : [['box', -0.25, h, 0, 0.3, 0.14, 0.5, body], ['box', 0.27, h, 0, 0.3, 0.14, 0.5, body]];
    // Courses of blocks, with the joints staggered.
    const joints: Part[] = [0.2, 0.42, 0.64].flatMap((y, i): Part[] => [['box', 0, h * y, 0, 1.005, 0.024, 0.61, seam], ['box', 0, h * y, 0, 0.61, 0.024, 1.005, seam], ...(i % 2 ? [-0.18, 0.18] : [0, 0.4]).flatMap((x): Part[] => [['box', x, h * (y - 0.2), 0, 0.024, h * 0.2, 0.61, seam], ['box', 0, h * (y - 0.2), x * 0.6, 1.005, h * 0.2, 0.024, seam], ...(Math.abs(x) < 0.25 ? [['box', x, h * (y - 0.2), 0, 0.024, h * 0.2, 1.005, seam] as Part] : [])])]);
    return [['box', 0, 0, 0, 1, h, 0.6, body], ['box', 0, 0, 0, 0.6, h * 0.98, 1, body], ...joints, ['box', 0, 0, 0, 1.01, 0.12, 0.72, seam], ['box', 0, h - 0.08, 0, 1.02, 0.13, 0.7, cap], ['box', 0, h - 0.08, 0, 0.7, 0.13, 1.02, cap], ...spikes];
  }
  if (kind === 'core') return corePartsAt(level);
  const parts = [...BUILDING_PARTS[kind]];
  if (level === 1) return parts;
  const c = TRIM[level - 1];
  if (kind === 'mine' || kind === 'snare') return [...parts, ['ring', 0, 0, 0, kind === 'mine' ? 0.76 : 0.98, 0.12, kind === 'mine' ? 0.76 : 0.98, c]];
  if (kind === 'trench') return [...parts, ['box', 0, 0, 0, 1, 0.06, 0.1, c]];
  if (kind === 'bunker') return [...parts, ['cyl', 0, 0.2, 0, 0.94, 0.08, 0.94, c]];
  if (kind === 'spikes' || kind === 'store') { for (const z of [-0.45, 0.45]) parts.push(['box', 0, 0, z, 0.98, 0.1, 0.08, c]); return parts; }
  const h = 0.12 + Math.min(level, 6) * 0.015;
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) parts.push(['box', x, 0, z, 0.11, h, 0.11, c]);
  parts.push(['box', 0, 0, 0.47, 0.86, 0.1, 0.05, c], ['box', 0.47, 0, 0, 0.05, 0.1, 0.86, c]);
  return parts;
}
export function headParts(kind: Kind, rank: number): Part[] {
  // Past level 5 only the colour changes, so guns keep fitting their tile.
  const level = Math.min(rank, 5), paint = rank > 1 ? TRIM[rank - 1] : 0, long = 1 + level * 0.06;
  if (kind === 'sniper') return [['soft', 0, 1.44, 0, 0.44, 0.24, 0.26, paint || 0x6fa650], ['box', -0.28, 1.44, 0, 0.26, 0.16, 0.14, PLANK, 0, 0.15], ['cyl', 0.56, 1.53 - long / 2 + 0.04, 0, 0.09, long, 0.09, DARK, 0, 1.571], ['cyl', 0.56 + long / 2, 1.49, 0, 0.14, 0.16, 0.14, STEEL, 0, 1.571], ['cyl', 0.02, 1.62, 0, 0.13, 0.36, 0.13, 0x24343a, 0, 1.571], ['cyl', 0.2, 1.75, 0, 0.12, 0.04, 0.12, 0x8ff0ff, 0, 1.571], ['cyl', 0, 1.36, 0, 0.16, 0.14, 0.16, DARK]];
  if (kind === 'flamer') return [['soft', 0, 0.42, 0, 0.44, 0.3, 0.36, paint || 0x9a5a44], ['cyl', 0.36, 0.34, 0, 0.17, 0.5, 0.17, DARK, 0, 1.45], ['taper', 0.62, 0.5, 0, 0.26, 0.18, 0.26, STEEL, 0, 1.45], ['ball', 0.7, 0.55, 0, 0.17, 0.17, 0.17, 0xff8a2a], ['ring', 0.16, 0.56, 0, 0.1, 0.08, 0.1, YELLOW]];
  if (kind === 'rocket') return [['box', 0, 0.56, 0, 0.78, 0.44, 0.82, paint || 0x6fa650, 0, 0.3], ['box', 0.36, 0.72, 0, 0.06, 0.48, 0.88, DARK, 0, 0.3], ...[-0.26, 0, 0.26].flatMap((z): Part[] => [[0.42, 0.62], [0.36, 0.83]].flatMap(([x, y]): Part[] => [['cyl', x, y, z, 0.2, 0.09, 0.2, STEEL, 0, 1.87], ['cone', x + 0.05, y - 0.02, z, 0.15, 0.16, 0.15, RED, 0, -1.27]])), ['box', -0.2, 0.6, 0, 0.2, 0.1, 0.84, YELLOW, 0, 0.3]];
  if (kind === 'mortar') { const w = 0.34 + level * 0.03; return [['cyl', 0.12, 0.26, 0, w, 0.76, w, paint || 0x5f9474, 0, -0.55], ['ring', 0.09, 0.5, 0, w * 1.2, 0.1, w * 1.2, STEEL, 0, -0.55], ['ring', 0.3, 0.88, 0, w * 1.32, 0.16, w * 1.32, DARK, 0, -0.55], ['cyl', 0.31, 0.94, 0, w * 0.8, 0.02, w * 0.8, 0x14141e, 0, -0.55], ['ball', -0.08, 0.2, 0, w * 1.15, w, w * 1.15, DARK]]; }
  const w = 0.4 + level * 0.05, out: Part[] = [['soft', -0.05, 0.46, 0, 0.5, 0.32 + level * 0.03, w, paint || 0xf0703a], ['box', 0.16, 0.5, 0, 0.12, 0.24, w * 0.9, DARK], ['ball', -0.12, 0.76 + level * 0.03, 0, 0.18, 0.12, 0.18, CREAM], ['cyl', -0.1, 0.44, w / 2 + 0.05, 0.26, 0.14, 0.26, 0x6a8a4c, 0, 0, 1.571], ['box', -0.32, 0.54, 0, 0.1, 0.14, 0.2, DARK]];
  const n = Math.min(level, 3), reach = 0.58 + level * 0.04;
  for (let i = 0; i <= n; i++) { const z = (i - n / 2) * 0.16; out.push(['cyl', 0.42, 0.665 - reach / 2, z, 0.085, reach, 0.085, DARK, 0, 1.571], ['cyl', 0.42 + reach / 2, 0.61, z, 0.12, 0.11, 0.12, STEEL, 0, 1.571]); }
  return out;
}

export const PROP_PARTS: Record<string, Part[]> = {
  tree: [['taper', 0, 0, 0, 0.3, 0.8, 0.3, 0xa06a40], ['caps', 0.14, 0.42, 0.06, 0.1, 0.42, 0.1, 0xa06a40, 0, -0.6], ['leaf', 0, 0.52, 0, 1.3, 1.0, 1.3, 0x4cae3e], ['leaf', 0.36, 0.86, 0.26, 0.82, 0.76, 0.82, 0x66c84a], ['leaf', -0.32, 0.98, -0.08, 0.86, 0.8, 0.86, 0x58ba44], ['leaf', 0.06, 1.3, 0.02, 0.62, 0.52, 0.62, 0x86dc58]],
  bloom: [['taper', 0, 0, 0, 0.27, 0.9, 0.27, 0x8f5e4e], ['caps', -0.13, 0.5, 0.06, 0.09, 0.42, 0.09, 0x8f5e4e, 0, 0.6], ['leaf', 0, 0.62, 0, 1.16, 0.88, 1.16, 0xf07cb8], ['leaf', 0.34, 0.92, 0.2, 0.72, 0.66, 0.72, 0xff9ccc], ['leaf', -0.3, 1.02, -0.1, 0.76, 0.7, 0.76, 0xf890c4], ['leaf', 0.04, 1.3, 0.04, 0.54, 0.46, 0.54, 0xffbcdc]],
  bush: [['leaf', 0, -0.12, 0, 0.82, 0.62, 0.82, 0x55b440], ['leaf', 0.3, -0.1, 0.16, 0.54, 0.46, 0.54, 0x78d052], ['leaf', -0.22, -0.08, 0.24, 0.42, 0.36, 0.42, 0x68c44a]],
  pine: [['taper', 0, 0, 0, 0.24, 0.5, 0.24, 0x8f5e3c], ['cone', 0, 0.28, 0, 1.2, 0.8, 1.2, 0x2c8658], ['cone', 0, 0.66, 0, 0.98, 0.72, 0.98, 0x369a66], ['cone', 0, 1.02, 0, 0.74, 0.62, 0.74, 0x44ae76], ['cone', 0, 1.36, 0, 0.48, 0.56, 0.48, 0x5cc48c]],
  berry: [['leaf', 0, -0.1, 0, 0.86, 0.68, 0.86, 0x479a4a], ['leaf', 0.26, -0.06, 0.2, 0.54, 0.48, 0.54, 0x62b45c], ...[[0.42, 0.3, 0.1], [0.18, 0.46, 0.3], [-0.12, 0.44, 0.32], [0.36, 0.2, 0.36], [0.34, 0.36, -0.14], [0, 0.55, 0.05], [0.1, 0.2, 0.46]].map(([x, y, z]): Part => ['ball', x, y, z, 0.13, 0.13, 0.13, 0xe8405c])],
  log: [['cyl', 0.0, -0.5, 0, 0.44, 1.5, 0.44, 0x9c663e, 0.5, 1.571], ['cyl', 0.66, 0.0, -0.36, 0.36, 0.03, 0.36, 0xf0cc94, 0.5, 1.571], ['caps', -0.2, 0.3, 0.12, 0.12, 0.34, 0.12, 0x9c663e, 0.5, 0.5], ['ball', 0.1, 0.02, 0.42, 0.26, 0.18, 0.26, 0xf0803a], ['cyl', 0.1, 0, 0.42, 0.09, 0.12, 0.09, CREAM], ['ball', 0.32, 0.02, 0.4, 0.18, 0.13, 0.18, 0xffa04a], ['leaf', -0.3, 0.34, 0.1, 0.5, 0.16, 0.36, 0x74bc50]],
  stone: [['soft', -0.1, -0.08, 0.05, 0.56, 0.48, 0.5, 0xb0adbe, 0.4, 0.1], ['soft', 0.24, -0.06, -0.16, 0.36, 0.32, 0.36, 0xcac7d4, 1, -0.15], ['soft', 0.16, -0.05, 0.3, 0.26, 0.2, 0.28, 0x9a97aa]],
  rock: [['soft', -0.1, -0.12, 0, 1.3, 1.0, 1.1, 0xa6a3b6, 0.4, 0.06], ['soft', 0.02, 0.5, -0.12, 0.8, 0.5, 0.74, 0xbab7c8, 0.9, -0.08], ['soft', 0.46, -0.1, 0.38, 0.7, 0.62, 0.64, 0xc2bfce, 1], ['soft', -0.45, -0.1, 0.5, 0.52, 0.42, 0.5, 0x918ea2], ['leaf', -0.2, 0.84, -0.05, 0.66, 0.2, 0.56, 0x74bc50], ['leaf', 0.52, 0.42, 0.42, 0.36, 0.14, 0.32, 0x84cc5a]],
  tuft: [['cone', 0, 0, 0, 0.08, 0.27, 0.08, 0x86d254, 0, 0.1], ['cone', 0.08, 0, 0.05, 0.07, 0.22, 0.07, 0xa2e266, 0, -0.35], ['cone', -0.07, 0, 0.06, 0.07, 0.2, 0.07, 0x72c04a, 0, 0.4], ['cone', 0.02, 0, -0.07, 0.07, 0.18, 0.07, 0x92da5a, 1.4, 0.35]],
  daisy: [['cyl', 0, 0, 0, 0.03, 0.2, 0.03, 0x5aa83a], ['ball', 0, 0.18, 0, 0.2, 0.05, 0.2, 0xffffff], ['ball', 0, 0.2, 0, 0.09, 0.07, 0.09, 0xffc83a]],
  poppy: [['cyl', 0, 0, 0, 0.03, 0.22, 0.03, 0x5aa83a], ['ball', 0, 0.2, 0, 0.19, 0.11, 0.19, 0xf4583a], ['ball', 0, 0.27, 0, 0.07, 0.06, 0.07, 0x3a2030]],
  bell: [['cyl', 0, 0, 0, 0.03, 0.24, 0.03, 0x5aa83a], ['ball', 0.03, 0.2, 0, 0.12, 0.1, 0.12, 0x8a7af4], ['ball', -0.04, 0.14, 0.03, 0.1, 0.08, 0.1, 0xa89aff]],
  car: [['soft', 0, 0.16, 0, 1.75, 0.4, 0.88, 0xd8694a], ['soft', -0.1, 0.46, 0, 0.98, 0.42, 0.78, 0xe07a58], ['box', -0.1, 0.54, 0, 1.0, 0.22, 0.66, 0x3c5264], ['box', -0.1, 0.54, 0, 0.86, 0.22, 0.8, 0x3c5264], ...[0.52, -0.52].flatMap((x): Part[] => [0.4, -0.4].flatMap((z): Part[] => [['cyl', x, 0.08, z, 0.38, 0.16, 0.38, 0x2c3242, 0, 0, 1.571], ['cyl', x, 0.07, z * 1.08, 0.18, 0.12, 0.18, STEEL, 0, 0, 1.571]])), ['ball', 0.85, 0.32, 0.28, 0.08, 0.14, 0.16, CREAM], ['ball', 0.85, 0.32, -0.28, 0.08, 0.14, 0.16, CREAM], ['box', 0.88, 0.18, 0, 0.06, 0.1, 0.8, STEEL], ['leaf', 0.3, 0.5, 0.1, 0.5, 0.16, 0.44, 0x74bc50], ['box', -0.3, 0.55, 0.3, 0.5, 0.02, 0.3, 0x9b4a36]],
  junk: [['soft', -0.15, -0.1, 0.1, 0.8, 0.46, 0.7, 0x9a7a5c], ['box', 0.2, 0.05, -0.2, 0.5, 0.2, 0.35, RUST, 0.6, 0.3], ['ring', 0.2, 0.0, 0.26, 0.5, 0.26, 0.5, 0x3a4052], ['cyl', 0.15, 0.1, 0.25, 0.24, 0.3, 0.24, STEEL, 0, 0.3], ['box', -0.25, 0.3, -0.1, 0.56, 0.06, 0.16, WOOD, 1, -0.3], ['box', -0.1, 0.26, 0.2, 0.5, 0.06, 0.14, PLANK, 0.2, 0.4], ['box', -0.34, 0.2, 0.3, 0.2, 0.2, 0.2, TEAL, 0.5]],
  truck: [['box', 0.2, 0.3, 0, 2.6, 0.34, 1.2, 0x5c7f5c], ['soft', -0.8, 0.5, 0, 0.95, 0.95, 1.14, 0x74a06c], ['box', -1.24, 0.92, 0, 0.1, 0.36, 0.92, 0x9fd0dc], ['box', -0.8, 0.95, 0, 0.6, 0.32, 1.17, 0x9fd0dc], ['box', 0.75, 0.62, 0, 1.45, 0.08, 1.2, WOOD], ...[0.58, -0.58].map((z): Part => ['box', 0.75, 0.68, z, 1.45, 0.3, 0.07, PLANK]), ...[-0.75, 0.9].flatMap((x): Part[] => [0.6, -0.6].flatMap((z): Part[] => [['cyl', x, 0.14, z, 0.56, 0.22, 0.56, 0x2c3242, 0, 0, 1.571], ['cyl', x, 0.14, z * 1.08, 0.26, 0.16, 0.26, STEEL, 0, 0, 1.571]])), ...crate(0.6, 0.7, 0.1, 0.42), ...crate(1.1, 0.7, -0.2, 0.36, 0xd8a868, 0.4), ['leaf', -0.7, 1.4, 0.1, 0.8, 0.18, 0.7, 0x74bc50]],
};

/** Little models for the supplies and signs in the menus. */
const ICON_PARTS: Record<string, Part[]> = {
  wood: [[0, 0.02, 0.2], [0, 0.02, -0.24], [0, 0.38, -0.02]].flatMap(([x, y, z]): Part[] => [['cyl', x, y - 0.33, z, 0.42, 1.08, 0.42, 0xa8703f, 0, 1.571], ['cyl', x + 0.55, y + 0.02 + 0.17, z, 0.36, 0.04, 0.36, 0xf4d29a, 0, 1.571], ['ring', x + 0.56, y + 0.16, z, 0.2, 0.09, 0.2, 0xc88e54, 0, 1.571]]),
  stone: [['soft', -0.18, 0, 0, 0.72, 0.62, 0.66, 0x8f94ac, 0.4, 0.1], ['soft', 0.3, 0, 0.22, 0.52, 0.44, 0.5, 0xa4a9c0, 0.9, -0.1], ['soft', 0.12, 0.38, -0.12, 0.46, 0.38, 0.44, 0xb8bdd0, 1.3, 0.12]],
  metal: [[0, 0.24], [0, -0.24]].map(([x, z]): Part => ['soft', x, 0, z, 1.1, 0.28, 0.4, 0xa9c0d6]).concat([['soft', 0, 0.28, 0, 1.1, 0.28, 0.4, 0xcfe0f0]], [['box', 0, 0.54, 0, 0.7, 0.03, 0.2, 0xf4faff]] as Part[]),
  parts: [['cyl', 0, 0, 0, 0.92, 0.26, 0.92, 0xc4d2e0, 0, 0], ...ringOf(8, 0.5, (x, z, _i, a): Part => ['box', x, 0, z, 0.24, 0.26, 0.22, 0xc4d2e0, a]), ['cyl', 0, 0.16, 0, 0.62, 0.14, 0.62, 0x8ea2b8], ['cyl', 0, 0.2, 0, 0.32, 0.14, 0.32, 0x2f3a50]].map(p => [...p] as Part),
  food: [['cone', 0.14, -0.12, 0, 0.48, 1.0, 0.48, 0xff8c34, 0, -2.35], ['ball', -0.22, 0.54, 0, 0.47, 0.36, 0.47, 0xff9a44, 0, 0.8], ['cone', -0.56, 0.62, 0, 0.22, 0.6, 0.22, 0x5cc040, 0, 1.25], ['cone', -0.42, 0.76, 0.05, 0.22, 0.64, 0.22, 0x7cd84e, 0, 0.75], ['cone', -0.26, 0.82, -0.05, 0.2, 0.52, 0.2, 0x5cc040, 0, 0.2]],
  ammo: [-0.32, 0, 0.32].flatMap((z, i): Part[] => [['cyl', 0, 0, z, 0.28, 0.66 + (i % 2) * 0.12, 0.28, 0xffc23a], ['ring', 0, 0, z, 0.32, 0.12, 0.32, 0xd8902a], ['cone', 0, 0.66 + (i % 2) * 0.12, z, 0.27, 0.4, 0.27, 0xe07040]]),
  gold: [[0, 0, 0], [0.04, 0.17, 0.03], [-0.03, 0.34, 0], [0.02, 0.51, -0.02]].flatMap(([x, y, z]): Part[] => [['cyl', x, y, z, 0.86, 0.17, 0.86, 0xffc02e], ['ring', x, y + 0.04, z, 0.9, 0.1, 0.9, 0xe0921e]]).concat([['cyl', 0.02, 0.66, -0.02, 0.62, 0.04, 0.62, 0xffe07a]] as Part[]),
  grenade: [['ball', 0, 0, 0, 0.72, 0.8, 0.72, 0x5c9a4a], ['ring', 0, 0.36, 0, 0.8, 0.1, 0.8, 0x3f7434], ['cyl', 0, 0.76, 0, 0.3, 0.2, 0.3, STEEL], ['box', 0.12, 0.9, 0, 0.5, 0.09, 0.18, 0x8ea2b8, 0, -0.35], ['ring', -0.3, 0.78, 0, 0.3, 0.12, 0.3, YELLOW, 0, 1.2]],
  molotov: [['cyl', 0, 0, 0, 0.5, 0.62, 0.5, 0x3fb07c], ['dome', 0, 0.62, 0, 0.5, 0.2, 0.5, 0x3fb07c], ['cyl', 0, 0.7, 0, 0.2, 0.3, 0.2, 0x3fb07c], ['box', 0.24, 0.14, 0, 0.06, 0.32, 0.34, CREAM], ['cyl', 0, 0.98, 0, 0.16, 0.12, 0.16, CREAM], ['cone', 0, 1.04, 0, 0.3, 0.5, 0.3, 0xff8a2a], ['cone', 0.04, 1.04, 0.04, 0.17, 0.3, 0.17, 0xffe04a]],
  toolkit: [['box', 0, 0, 0, 0.62, 0.5, 1.12, RED], ['box', 0, 0.44, 0, 0.68, 0.16, 1.18, 0xf0705c], ['box', 0.33, 0.36, 0, 0.06, 0.16, 0.2, YELLOW], ['box', 0, 0.58, 0.26, 0.1, 0.2, 0.1, STEEL], ['box', 0, 0.58, -0.26, 0.1, 0.2, 0.1, STEEL], ['box', 0, 0.74, 0, 0.12, 0.1, 0.62, DARK], ['box', 0.32, 0.18, 0, 0.03, 0.1, 0.34, 0xffffff], ['box', 0.32, 0.06, 0, 0.03, 0.34, 0.1, 0xffffff]],
  bag: [['soft', 0, 0, 0, 0.66, 0.8, 0.96, 0x57b04c], ['soft', 0.06, 0.5, 0, 0.72, 0.36, 1.0, 0x7ad060], ['soft', 0.34, 0.06, 0, 0.18, 0.34, 0.56, 0x469a40], ['box', 0.42, 0.44, 0, 0.06, 0.18, 0.18, YELLOW], ['caps', 0, 0.84, 0, 0.5, 0.18, 0.7, 0xd8704a], ['box', 0.38, 0.1, 0.36, 0.06, 0.7, 0.09, PLANK], ['box', 0.38, 0.1, -0.36, 0.06, 0.7, 0.09, PLANK]],
  crate: [['box', 0, 0, 0, 0.7, 0.52, 1.0, BLUE], ['dome', 0, 0.5, 0, 0.72, 0.32, 1.02, 0x62b2f4], ...[-0.36, 0.36].flatMap((z): Part[] => [['box', 0, 0, z, 0.74, 0.52, 0.12, YELLOW], ['dome', 0, 0.5, z, 0.78, 0.36, 0.14, YELLOW]]), ['box', 0.36, 0.38, 0, 0.08, 0.24, 0.22, YELLOW], ['box', 0.41, 0.44, 0, 0.03, 0.09, 0.07, DARK]],
  hammer: [['cyl', 0.0, -0.1, 0, 0.17, 1.1, 0.17, 0xc8894e, 0, 0.6], ['box', -0.36, 0.76, 0, 0.72, 0.3, 0.32, 0xc4d2e0, 0, 0.6], ['box', -0.66, 0.6, 0, 0.14, 0.36, 0.38, 0x94a8be, 0, 0.6], ['cyl', 0.24, 0.0, 0, 0.21, 0.36, 0.21, RED, 0, 0.6]],
  axe: [['cyl', 0.0, -0.1, 0, 0.15, 1.2, 0.15, 0xc8894e, 0, 0.6], ['box', -0.48, 0.66, 0, 0.44, 0.44, 0.12, 0xd4e0ec, 0, 0.6], ['box', -0.68, 0.5, 0, 0.12, 0.62, 0.07, 0xf4faff, 0, 0.6], ['box', -0.24, 0.76, 0, 0.26, 0.26, 0.2, RED, 0, 0.6]],
  people: [['soft', 0, 0, 0, 0.5, 0.56, 0.86, BLUE], ['soft', 0.02, 0.5, 0, 0.6, 0.6, 0.64, 0xffd0a0], ['soft', -0.04, 0.86, 0, 0.66, 0.32, 0.7, 0x7a4a30], ['ball', 0.31, 0.72, 0.14, 0.08, 0.15, 0.11, 0x2a2030], ['ball', 0.31, 0.72, -0.14, 0.08, 0.15, 0.11, 0x2a2030]],
  list: [['box', 0, 0, 0, 0.1, 1.1, 0.86, 0xb87a44], ['box', 0.06, 0.06, 0, 0.05, 0.9, 0.7, 0xfffaf0], ['box', 0.08, 0.92, 0, 0.12, 0.2, 0.42, YELLOW], ...[0.66, 0.46, 0.26].flatMap((y, i): Part[] => [['box', 0.1, y, 0.06, 0.02, 0.07, 0.42 - i * 0.05, 0x7a94b4], ['box', 0.1, y - 0.02, -0.0 + 0.3, 0.03, 0.1, 0.0 + 0.1, i < 2 ? 0x5fc046 : RED]])],
  heart: [['caps', 0, 0, 0.17, 0.42, 0.98, 0.52, 0xff5548, 0, 0, 0.72], ['caps', 0, 0, -0.17, 0.42, 0.98, 0.52, 0xff5548, 0, 0, -0.72], ['ball', 0.17, 0.62, -0.36, 0.1, 0.16, 0.2, 0xffd8d0]],
  lock: [['box', 0, 0, 0, 0.4, 0.62, 0.8, YELLOW], ['ring', 0, 0.3, 0, 0.72, 0.18, 0.62, STEEL, 0, 1.571], ['cyl', 0.2, 0.22, 0, 0.16, 0.06, 0.16, DARK, 0, 1.571], ['box', 0.22, 0.12, 0, 0.04, 0.18, 0.07, DARK]],
};

const cache = new Map<string, THREE.BufferGeometry>();
export function geo(key: string, parts: Part[], line = 0.02) {
  let g = cache.get(key);
  if (!g) cache.set(key, g = build(parts, line));
  return g;
}
/** Big buildings fill a bit less than their tiles, so there is always a path between two that touch: how wide, and how tall. */
export const fit = (k: Kind) => BUILDINGS[k].size === 1 ? [1, 1] : k === 'core' ? [0.92, 1] : [0.8, 0.94];
/** A heavier outline than anything else has, so each one reads as its own shape. */
export const buildingGeo = (k: Kind, level = 1) => geo(`b:${k}${level}`, buildingParts(k, level), BUILDINGS[k].size > 1 ? 0.03 : 0.02);
/** Little plants go without ink, which would swallow them. */
export const propGeo = (k: string) => geo('p:' + k, PROP_PARTS[k], ['tuft', 'daisy', 'poppy', 'bell'].includes(k) ? 0 : 0.02);

// ---------------------------------------------------------------- people

export interface Actor { root: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; held: THREE.Mesh; mat: THREE.MeshStandardMaterial; step: number; x: number; y: number; /** A boss, which goes out with a bang. */ big?: boolean; /** The kick from the last shot, dying away. */ kick?: number; /** Where a run between roofs began. */ from?: { x: number; y: number; h: number }; /** Its size at rest, and how hard it was just hit. */ size?: number; hit?: number; /** A walk round the base by day, and a hop from one place to another. */ walk?: { x: number; y: number; tx: number; ty: number; wait: number; dir: number }; mode?: string; hop?: { x: number; y: number; h: number; k: number }; turn?: number }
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
  runner: { skin: 0xb4d94a, top: 0xe0524a, legs: 0x3d4f7a, hair: 0xe0524a, scale: 0.92, wide: 0.82, eyes: 0xfff0a1 },
  brute: { skin: 0x5fae5a, top: 0x6a4a3a, legs: 0x3a3a4a, hair: 0x5fae5a, scale: 1.45, wide: 1.45, eyes: 0xffd24a },
  looter: { skin: 0x9ac470, top: 0x2f4a80, legs: 0x2a3040, hair: 0x1c2030, scale: 0.98, wide: 0.95, eyes: 0xffffff, pack: 0xf0a030 },
  leaper: { skin: 0x5ad0b0, top: 0x1f8a80, legs: 0x5ad0b0, hair: 0xe8ffe0, scale: 1, wide: 0.78, eyes: 0xffffff },
  spitter: { skin: 0xc2e83a, top: 0x5a7a34, legs: 0x4a5a33, hair: 0x7aa82c, scale: 1, wide: 0.92, eyes: 0xffffff },
  bloater: { skin: 0xf09ab0, top: 0xc05a80, legs: 0x6a3a5a, hair: 0xc05a80, scale: 1.1, wide: 1.6, eyes: 0xffffff },
  plated: { skin: 0x8fbf72, top: 0x8fa4b8, legs: 0x5a6a7a, hair: 0xb8c8d8, scale: 1.1, wide: 1.2, eyes: 0xffd24a },
  loner: { skin: 0xa8c86a, top: 0x3a3a48, legs: 0x5a4a8a, hair: 0x2a2434, scale: 0.98, wide: 0.9, eyes: 0xffffff },
  sweeper: { skin: 0x9cc47a, top: 0xff8a2a, legs: 0x4a5a6a, hair: 0x6a5a4a, scale: 1.04, wide: 1.12, eyes: 0xffffff },
  climber: { skin: 0x7ac8a0, top: 0xd8404a, legs: 0x3a5a4a, hair: 0xd8404a, scale: 0.94, wide: 0.82, eyes: 0xfff0a1, pack: 0xc8a060 },
  digger: { skin: 0xa8b86a, top: 0x8a6238, legs: 0x5a4432, hair: 0x6a4a2a, scale: 1.08, wide: 1.2, eyes: 0xfff0a1 },
  jammer: { skin: 0x9ab0d0, top: 0x5a3aa0, legs: 0x2a2a44, hair: 0x3a2a5a, scale: 1.05, wide: 1.05, eyes: 0xffe24a, pack: 0x4a5668 },
  boss: { skin: 0xb0607a, top: 0x4a2a4a, legs: 0x2f2038, hair: 0xe0402f, scale: 2.4, wide: 1.4, eyes: 0xffe24a },
};

/** Hair and hats. The head is a rounded block from 0.68 to 1.26. */
function onHead(l: Look): Part[] {
  const c = l.hair, dark = new THREE.Color(c).multiplyScalar(0.78).getHex();
  const top: Part[] = [['soft', -0.05, 1.04, 0, 0.64, 0.28, 0.7, c], ['soft', 0.2, 1.08, 0.12, 0.26, 0.19, 0.38, c, 0.3], ['soft', 0.21, 1.1, -0.17, 0.22, 0.16, 0.3, c, -0.3]], back: Part = ['soft', -0.2, 0.74, 0, 0.3, 0.5, 0.68, c], sides: Part[] = [0.32, -0.32].map(z => ['soft', -0.02, 0.88, z, 0.24, 0.26, 0.1, c]);
  switch (l.style) {
    case 'bald': return [...[0.31, -0.31].map((z): Part => ['soft', -0.1, 0.84, z, 0.24, 0.2, 0.1, c]), ['ball', 0.14, 1.18, 0.12, 0.12, 0.05, 0.14, 0xffffff]];
    case 'bun': return [...top, back, ...sides, ['ball', -0.12, 1.26, 0, 0.3, 0.28, 0.3, c], ['ring', -0.1, 1.24, 0, 0.26, 0.09, 0.26, RED]];
    case 'mohawk': return [...[[0.2, 1.16, 0.24], [0.04, 1.2, 0.3], [-0.13, 1.18, 0.3], [-0.27, 1.02, 0.28]].map(([x, y, h]): Part => ['soft', x, y, 0, 0.21, h, 0.15, c, 0, x * -1.1]), ...[0.31, -0.31].map((z): Part => ['soft', -0.06, 0.92, z, 0.34, 0.2, 0.06, 0x3a2f3a]), ['ball', 0.02, 0.84, 0.36, 0.06, 0.06, 0.05, YELLOW]];
    case 'long': return [...top, back, ...sides, ['soft', -0.25, 0.4, 0, 0.2, 0.62, 0.52, c], ['soft', -0.08, 0.56, 0.33, 0.15, 0.5, 0.12, c], ['soft', -0.08, 0.56, -0.33, 0.15, 0.5, 0.12, c]];
    case 'curly': return [[0.14, 1.12, 0.18, 0.34], [0.16, 1.14, -0.12, 0.34], [-0.06, 1.16, 0.24, 0.36], [-0.06, 1.2, -0.02, 0.38], [-0.06, 1.12, -0.26, 0.36], [-0.24, 1.02, 0.14, 0.38], [-0.24, 1.0, -0.16, 0.38], [-0.24, 0.78, 0.2, 0.32], [-0.26, 0.76, -0.1, 0.34], [-0.06, 0.86, 0.32, 0.24], [-0.06, 0.86, -0.32, 0.24]].map(([x, y, z, s]): Part => ['ball', x, y, z, s, s * 0.9, s, c]);
    case 'postcap': return [back, ...sides, ['soft', -0.02, 1.1, 0, 0.66, 0.2, 0.68, 0x2f6fd0], ['taper', -0.02, 1.2, 0, 0.82, 0.12, 0.82, 0x3f82e4, 0, Math.PI], ['soft', 0.32, 1.1, 0, 0.3, 0.06, 0.52, 0x1c3a78], ['ball', 0.33, 1.18, 0, 0.06, 0.15, 0.17, 0xffc82a]];
    case 'beanie': return [back, ...sides, ['dome', -0.02, 1.12, 0, 0.68, 0.36, 0.72, c], ['soft', -0.02, 1.04, 0, 0.72, 0.15, 0.76, dark], ['ball', -0.02, 1.42, 0, 0.25, 0.23, 0.25, CREAM]].map(p => p === back || sides.includes(p as Part) ? (p as Part).map((v, i) => i === 7 ? (l.beard ?? 0x5a3a2a) : v) as Part : p as Part);
    case 'hardhat': return [['dome', 0, 1.08, 0, 0.74, 0.34, 0.76, c], ['cyl', 0.06, 1.05, 0, 0.88, 0.05, 0.8, c], ['soft', 0, 1.18, 0, 0.7, 0.27, 0.13, 0xfff0b0], ['ball', 0.36, 1.16, 0, 0.09, 0.13, 0.13, GLOW]];
    case 'chef': return [['cyl', 0, 1.12, 0, 0.62, 0.17, 0.64, c], ...[[0, 0.18], [0.14, -0.06], [-0.14, -0.06], [0, -0.2]].map(([x, z]): Part => ['ball', x, 1.24, z, 0.42, 0.34, 0.42, c]), ['soft', -0.22, 0.74, 0, 0.22, 0.42, 0.64, 0x2a1c18], ['soft', -0.04, 0.84, 0.32, 0.2, 0.26, 0.08, 0x2a1c18], ['soft', -0.04, 0.84, -0.32, 0.2, 0.26, 0.08, 0x2a1c18]];
    case 'veil': return [['cyl', 0, 1.13, 0, 1.06, 0.05, 1.06, c], ['dome', 0, 1.16, 0, 0.62, 0.26, 0.62, c], ['cyl', 0, 1.16, 0, 0.64, 0.08, 0.64, 0xf0a030], ['soft', -0.2, 0.74, 0, 0.26, 0.42, 0.66, 0x2a1c18], ...[0.12, -0.02].map((z): Part => ['ball', 0.28, 1.24, z, 0.1, 0.09, 0.1, z > 0 ? YELLOW : 0xffffff])];
    case 'paperhat': return [['gable', -0.02, 1.2, 0, 0.46, 0.2, 0.62, 0xffffff, 1.571], ['box', -0.02, 1.13, 0, 0.62, 0.1, 0.44, c], ['soft', -0.22, 0.78, 0, 0.24, 0.4, 0.66, 0x3a2618], ['soft', -0.04, 0.86, 0.32, 0.2, 0.24, 0.08, 0x3a2618], ['soft', -0.04, 0.86, -0.32, 0.2, 0.24, 0.08, 0x3a2618]];
    default: return [...top, back, ...sides];
  }
}
/** Weapons point along the arm, which hangs down until it is raised to aim. The far end is the muzzle, and +x is the top. */
const WALNUT = 0x9a5a34, BLUED = 0x3a4658;
const GUN_PARTS: Record<Class, (c: number) => Part[]> = {
  // Short, all slide and grip.
  pistol: c => [['soft', 0.06, -0.86, 0, 0.17, 0.46, 0.17, STEEL], ['cyl', 0.06, -0.92, 0, 0.09, 0.1, 0.09, DARK], ['soft', -0.03, -0.74, 0, 0.1, 0.32, 0.15, c], ['soft', -0.17, -0.52, 0, 0.36, 0.17, 0.15, c, 0, 0.18], ['box', -0.18, -0.5, 0, 0.24, 0.1, 0.165, WALNUT, 0, 0.18], ['ring', -0.1, -0.68, 0, 0.13, 0.05, 0.13, DARK, 0, 0, 1.571], ['box', 0.16, -0.46, 0, 0.05, 0.05, 0.09, DARK], ['box', 0.16, -0.82, 0, 0.05, 0.04, 0.04, YELLOW], ...[-0.5, -0.55, -0.6].map((y): Part => ['box', 0.06, y, 0, 0.12, 0.018, 0.18, DARK])],
  // A curved magazine, a carrying handle and a stock.
  assault: c => [['cyl', 0.03, -1.34, 0, 0.07, 0.4, 0.07, DARK], ['cyl', 0.03, -1.38, 0, 0.12, 0.12, 0.12, STEEL], ['soft', 0.02, -1.04, 0, 0.19, 0.38, 0.17, c], ...[-0.98, -0.88, -0.78].map((y): Part => ['box', 0.02, y, 0, 0.13, 0.035, 0.18, DARK]), ['soft', 0.02, -0.72, 0, 0.23, 0.38, 0.16, BLUED],
    ['soft', -0.17, -0.8, 0, 0.24, 0.17, 0.11, DARK, 0, -0.12], ['soft', -0.33, -0.86, 0, 0.2, 0.17, 0.11, DARK, 0, -0.42], ['soft', -0.16, -0.48, 0, 0.24, 0.12, 0.12, DARK, 0, 0.2], ['soft', -0.03, -0.38, 0, 0.2, 0.42, 0.12, c, 0, 0.08], ['box', 0.2, -0.66, 0, 0.05, 0.28, 0.05, DARK], ['box', 0.15, -0.66, 0, 0.1, 0.05, 0.05, DARK], ['box', 0.15, -0.43, 0, 0.1, 0.05, 0.05, DARK], ['box', 0.14, -1.2, 0, 0.14, 0.045, 0.045, DARK]],
  // Two fat barrels side by side and a wooden stock.
  shotgun: c => [['cyl', 0.03, -1.26, 0.065, 0.13, 0.86, 0.13, 0x6a7890], ['cyl', 0.03, -1.26, -0.065, 0.13, 0.86, 0.13, 0x6a7890], ['cyl', 0.03, -1.268, 0.065, 0.095, 0.02, 0.095, 0x14141e], ['cyl', 0.03, -1.268, -0.065, 0.095, 0.02, 0.095, 0x14141e], ['box', 0.03, -1.2, 0, 0.15, 0.06, 0.29, STEEL], ['soft', -0.06, -0.98, 0, 0.17, 0.32, 0.25, WALNUT], ['soft', 0.02, -0.56, 0, 0.22, 0.2, 0.25, c], ['ring', -0.12, -0.54, 0, 0.15, 0.05, 0.15, DARK, 0, 0, 1.571], ['soft', -0.07, -0.34, 0, 0.23, 0.4, 0.16, WALNUT, 0, 0.2], ['box', -0.1, 0.02, 0, 0.22, 0.05, 0.17, DARK, 0, 0.2]],
  // Very long and thin, with a big scope and two legs.
  sniper: c => [['cyl', 0.02, -1.66, 0, 0.07, 1.1, 0.07, DARK], ['cyl', 0.02, -1.72, 0, 0.14, 0.18, 0.14, STEEL], ['soft', -0.01, -0.94, 0, 0.17, 0.62, 0.14, c], ['soft', -0.05, -0.38, 0, 0.21, 0.42, 0.12, c, 0, 0.12], ['box', 0.06, -0.24, 0, 0.09, 0.22, 0.1, DARK, 0, 0.12], ['soft', -0.17, -0.5, 0, 0.24, 0.11, 0.11, DARK, 0, 0.2], ['cyl', 0.22, -0.92, 0, 0.13, 0.5, 0.13, BLUED], ['taper', 0.22, -1.06, 0, 0.21, 0.18, 0.21, BLUED, 0, 3.1416], ['cyl', 0.22, -1.072, 0, 0.17, 0.02, 0.17, 0x8ff0ff], ['cyl', 0.22, -0.48, 0, 0.17, 0.09, 0.17, DARK], ['box', 0.12, -0.86, 0, 0.12, 0.05, 0.05, STEEL], ['box', 0.12, -0.6, 0, 0.12, 0.05, 0.05, STEEL], ['cyl', 0.06, -0.56, 0.13, 0.05, 0.05, 0.16, STEEL], ...[0.12, -0.12].map((z): Part => ['cyl', -0.18, -1.32, z, 0.04, 0.4, 0.04, STEEL, 0, -1.1])],
  // Twin tanks, a hose and a nozzle with the pilot light lit.
  flame: c => [['caps', -0.12, -0.78, 0.11, 0.24, 0.56, 0.22, c], ['caps', -0.12, -0.78, -0.11, 0.24, 0.56, 0.22, c], ['ring', -0.12, -0.52, 0.11, 0.27, 0.07, 0.25, CREAM], ['ring', -0.12, -0.52, -0.11, 0.27, 0.07, 0.25, CREAM], ['cyl', 0.1, -1.16, 0, 0.1, 0.76, 0.1, STEEL], ['soft', 0.08, -0.5, 0, 0.16, 0.26, 0.16, DARK], ['cyl', 0.1, -1.24, 0, 0.18, 0.2, 0.18, DARK], ['taper', 0.1, -1.36, 0, 0.27, 0.16, 0.27, BLUED, 0, 3.1416], ['ball', 0.1, -1.44, 0, 0.17, 0.17, 0.17, 0xff8a2a], ['ball', 0.1, -1.46, 0, 0.09, 0.12, 0.09, 0xffe04a], ['ball', 0.02, -1.36, 0, 0.09, 0.12, 0.09, 0x6ac8ff], ['cyl', 0.0, -0.94, 0.1, 0.05, 0.34, 0.05, 0xe07040, 0, 0.35], ['cyl', 0.21, -0.44, 0, 0.12, 0.05, 0.12, YELLOW]],
  // A fat tube carried on the shoulder, with the rocket poking out of the front.
  rocket: c => [['cyl', 0.17, -1.12, -0.08, 0.32, 1.38, 0.32, c], ['ring', 0.17, -1.14, -0.08, 0.39, 0.12, 0.39, DARK], ['ring', 0.17, -0.62, -0.08, 0.37, 0.08, 0.37, YELLOW], ['taper', 0.17, 0.2, -0.08, 0.48, 0.2, 0.48, DARK, 0, 3.1416], ['cone', 0.17, -1.5, -0.08, 0.28, 0.36, 0.28, RED, 0, 3.1416], ['cyl', 0.17, -1.2, -0.08, 0.25, 0.1, 0.25, CREAM], ['soft', -0.08, -0.52, -0.02, 0.28, 0.12, 0.12, DARK, 0, 0.15], ['soft', -0.06, -0.86, -0.02, 0.24, 0.11, 0.12, DARK], ['box', 0.41, -0.8, -0.08, 0.16, 0.05, 0.05, DARK], ['ring', 0.47, -0.82, -0.08, 0.16, 0.05, 0.16, STEEL]],
};
/** Every weapon has its own paint. Finer ones get gold bands, and the finest a jewel that glows. */
const PAINT: Record<Model, number> = {
  postal: 0xc05038, orchard: 0x6cac48, parade: 0x3f62c8, nailer: 0xf0b02a, stapler: 0xd8485a, sewing: 0x8a5ad0, farmgate: 0x8a98a8, doorbell: 0xd8a848, thunder: 0x4a6ab8, fairground: 0xe86a9a, lighthouse: 0xd84a3a, quietone: 0x3a4458,
  fizzer: 0xf088b8, cola: 0x4aa86a, geyser: 0x3a98c8, jumpstart: 0xe0483a, toaster: 0x9fb2c4, pylon: 0x6a6ad8, brulee: 0xe8a04a, barbecue: 0xc8442e, dragon: 0x2f9a6a, flare: 0xe8742a, bonfire: 0x8a4ab0, newyear: 0x2f3f88,
};
const BANDS: Record<Class, [number, number, number, number]> = { pistol: [0.06, -0.8, 0, 0.21], assault: [0.03, -1.1, 0, 0.23], shotgun: [0.03, -0.72, 0, 0.33], sniper: [0.02, -1.02, 0, 0.2], flame: [0.1, -1.02, 0, 0.17], rocket: [0.17, -0.3, -0.08, 0.39] };
export const gunGeo = (m: Model) => {
  const { cls, rarity } = MODELS[m], [x, y, z, w] = BANDS[cls], parts = GUN_PARTS[cls](PAINT[m]);
  if (rarity > 1) parts.push(['ring', x, y, z, w, 0.07, w, 0xffc82a], ['ring', x, y + 0.1, z, w, 0.05, w, 0xffc82a]);
  if (rarity > 2) parts.push(['ball', x + w / 2, y + 0.04, z, 0.11, 0.11, 0.11, GLOW]);
  return geo('gun' + m, parts);
};
/** The plain one of each type, for its picture. */
const PLAIN_GUN: Record<Class, Model> = { pistol: 'fizzer', assault: 'postal', shotgun: 'farmgate', sniper: 'fairground', flame: 'brulee', rocket: 'flare' };
export const SHELL_PARTS: Record<'rocket' | 'mortar', Part[]> = {
  // Both point along x.
  rocket: [['cyl', 0, -0.3, 0, 0.2, 0.6, 0.2, CREAM, 0, 1.571], ['cone', 0.4, -0.13, 0, 0.21, 0.26, 0.21, RED, 0, -1.571], ['ring', 0.12, 0, 0, 0.23, 0.07, 0.23, RED, 0, 1.571], ['box', -0.27, -0.2, 0, 0.18, 0.4, 0.04, RED], ['box', -0.27, -0.02, 0, 0.18, 0.04, 0.4, RED]],
  mortar: [['ball', 0, -0.17, 0, 0.36, 0.34, 0.34, DARK], ['ring', 0, -0.05, 0, 0.38, 0.1, 0.38, YELLOW]],
};
export function makeActor(kind: keyof typeof LOOKS): Actor {
  const l = LOOKS[kind], w = l.wide, zombie = l.eyes !== undefined, shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex(), hem = shade(l.top, 0.72), brow = l.hair === 0xffffff || l.style === 'chef' || l.style === 'hardhat' ? 0x3a2618 : shade(l.hair, 0.7);
  const body: Part[] = [
    ['soft', 0, 0.27, 0, 0.36, 0.48, 0.48 * w, l.top], ['soft', 0, 0.24, 0, 0.35, 0.18, 0.47 * w, l.legs], ['soft', 0.02, 0.68, 0, 0.62, 0.58, 0.68, l.skin],
    // Ears, then eyes with a spark in them.
    ...[0.35, -0.35].map((z): Part => ['ball', -0.01, 0.85, z, 0.12, 0.17, 0.09, l.skin]),
  ];
  if (zombie) {
    const eye = l.eyes === 0xffffff ? 0xfffbe0 : l.eyes!, sick = shade(l.skin, 0.7);
    body.push(['ball', 0.3, 0.9, 0.15, 0.1, 0.23, 0.21, eye], ['ball', 0.3, 0.92, -0.15, 0.1, 0.17, 0.16, eye], ['ball', 0.345, 0.97, 0.14, 0.05, 0.08, 0.075, 0x2a1428], ['ball', 0.345, 0.97, -0.14, 0.05, 0.07, 0.065, 0x2a1428],
      ['soft', 0.31, 1.1, 0.15, 0.09, 0.06, 0.24, sick, 0, 0, 0.25], ['soft', 0.31, 1.07, -0.15, 0.09, 0.06, 0.2, sick, 0, 0, -0.25],
      ['soft', 0.3, 0.73, 0, 0.08, 0.13, 0.32, 0x4a1c30], ...[0.09, -0.02, -0.1].map((z, i): Part => ['box', 0.335, i === 1 ? 0.735 : 0.81, z, 0.04, 0.055, 0.06, 0xfff6d8]),
      ['ball', 0.12, 1.16, -0.22, 0.2, 0.09, 0.16, sick], ['box', 0.19, 0.42, 0.1 * w, 0.02, 0.13, 0.035, l.skin, 0, 0, 0.4], ['box', 0.19, 0.38, -0.08 * w, 0.02, 0.16, 0.035, l.skin, 0, 0, -0.3]);
    if (kind !== 'boss' && kind !== 'plated' && kind !== 'brute') body.push(['soft', -0.08, 1.12, 0.02, 0.54, 0.18, 0.62, l.hair], ['cone', 0.12, 1.22, 0.1, 0.13, 0.17, 0.13, l.hair, 0, -0.6], ['cone', -0.02, 1.24, -0.12, 0.14, 0.18, 0.14, l.hair, 0, 0.3], ['cone', -0.18, 1.2, 0.12, 0.14, 0.17, 0.14, l.hair, 0, 0.7]);
  } else {
    for (const z of [0.15, -0.15]) body.push(['ball', 0.305, 0.86, z, 0.09, 0.21, 0.17, 0xffffff], ['ball', 0.342, 0.89, z * 0.94, 0.05, 0.145, 0.115, 0x2c2030], ['ball', 0.362, 0.965, z * 0.94 + 0.025, 0.02, 0.05, 0.045, 0xffffff], ...(l.style === 'hardhat' ? [] : [['soft', 0.325, 1.075, z, 0.06, 0.045, 0.19, brow, 0, 0, z > 0 ? -0.12 : 0.12] as Part]), ['ball', 0.31, 0.79, z * 1.55, 0.05, 0.075, 0.1, new THREE.Color(l.skin).lerp(new THREE.Color(0xff6a5a), 0.35).getHex()]);
    body.push(['ball', 0.34, 0.83, 0, 0.12, 0.1, 0.11, new THREE.Color(l.skin).lerp(new THREE.Color(0xff8a6a), 0.18).getHex()], ...onHead(l));
    if (l.beard) body.push(['soft', 0.17, 0.62, 0, 0.36, 0.22, 0.62, l.beard], ['soft', 0.02, 0.72, 0.32, 0.22, 0.22, 0.09, l.beard], ['soft', 0.02, 0.72, -0.32, 0.22, 0.22, 0.09, l.beard], ['soft', 0.35, 0.785, 0.07, 0.08, 0.065, 0.16, l.beard, 0, 0, 0.2], ['soft', 0.35, 0.785, -0.07, 0.08, 0.065, 0.16, l.beard, 0, 0, -0.2]); else body.push(['smile', 0.325, 0.735, 0, 0.035, 0.09, 0.17, 0x7a2f2a]);
    // Clothes: a collar, a belt with a buckle, and an apron or buttons down the front.
    body.push(['ring', 0.02, 0.62, 0, 0.36, 0.12, 0.42, hem], ['box', 0, 0.35, 0, 0.375, 0.055, 0.485 * w, 0x4a3226], ['box', 0.19, 0.345, 0, 0.03, 0.07, 0.085, YELLOW]);
    if (l.apron) body.push(['soft', 0.165, 0.27, 0, 0.07, 0.3, 0.36 * w, l.apron], ['soft', 0.17, 0.48, 0, 0.06, 0.16, 0.24 * w, l.apron], ['box', 0.2, 0.36, 0, 0.02, 0.09, 0.17, shade(l.apron, 0.78)]); else body.push(['box', 0.185, 0.42, 0, 0.012, 0.22, 0.025, hem], ...[0.45, 0.55].map((y): Part => ['ball', 0.19, y, 0, 0.03, 0.04, 0.04, CREAM]), ['box', 0.175, 0.47, 0.13 * w, 0.02, 0.09, 0.11, hem]);
    if (l.glasses) for (const z of [0.15, -0.15]) body.push(['ring', 0.385, 0.945, z, 0.28, 0.04, 0.27, 0x2a2438, 0, 1.571]);
    if (l.glasses) body.push(['box', 0.38, 0.95, 0, 0.02, 0.025, 0.07, 0x2a2438]);
  }
  if (l.pack) body.push(['soft', -0.27, 0.26, 0, 0.26, 0.46, 0.44, l.pack], ['soft', -0.29, 0.56, 0, 0.26, 0.16, 0.46, shade(l.pack, 0.8)], ['soft', -0.39, 0.3, 0, 0.1, 0.2, 0.28, shade(l.pack, 0.88)], ['caps', -0.25, 0.7, 0, 0.15, 0.13, 0.5, CREAM], ...[0.15, -0.15].map((z): Part => ['box', 0.17, 0.4, z * w, 0.03, 0.28, 0.05, shade(l.pack!, 0.7)]));
  if (kind === 'walker') body.push(['box', 0.19, 0.6, 0, 0.03, 0.06, 0.08, RED], ['pyr', 0.19, 0.34, 0, 0.03, 0.26, 0.12, RED, 0, 0.1]);
  if (kind === 'runner') body.push(['ring', 0.02, 1.06, 0, 0.72, 0.14, 0.78, 0xffffff], ['box', 0.19, 0.42, 0, 0.02, 0.15, 0.16, 0xffffff]);
  if (kind === 'brute') body.push(['ball', 0, 0.44, 0.32, 0.4, 0.36, 0.34, l.skin], ['ball', 0, 0.44, -0.32, 0.4, 0.36, 0.34, l.skin], ['ring', 0.02, 1.02, 0, 0.7, 0.12, 0.76, 0x4a3a34], ['box', 0.17, 0.32, 0, 0.06, 0.1, 0.5, YELLOW], ...[0.12, -0.12].map((z): Part => ['cone', 0.34, 0.76, z, 0.08, 0.15, 0.08, 0xfff6d8]));
  if (kind === 'looter') body.push(['soft', 0.02, 0.88, 0, 0.66, 0.2, 0.72, 0x20284a], ['ball', 0.32, 0.9, 0.15, 0.1, 0.17, 0.18, 0xfffbe0], ['ball', 0.32, 0.9, -0.15, 0.1, 0.15, 0.16, 0xfffbe0], ['ball', 0.365, 0.94, 0.14, 0.04, 0.08, 0.07, 0x2a1428], ['ball', 0.365, 0.94, -0.14, 0.04, 0.08, 0.07, 0x2a1428]);
  if (kind === 'leaper') body.push(...[[0.1, 1.2, 0.3], [-0.1, 1.2, 0.36], [-0.28, 1.04, 0.32], [-0.26, 0.5, 0.26]].map(([x, y, h]): Part => ['cone', x, y, 0, 0.16, h, 0.12, 0xe8ffe0, 0, x < -0.2 ? 0.9 : 0.25]));
  if (kind === 'plated') body.push(['soft', 0.05, 0.32, 0, 0.38, 0.38, 0.64, 0xc4d4e4], ['cyl', 0, 1.02, 0, 0.76, 0.28, 0.78, 0xb0c2d2], ['cyl', 0, 1.02, 0, 0.84, 0.05, 0.86, 0x8ea2b8], ['ring', 0, 1.2, 0, 0.82, 0.1, 0.84, 0x8ea2b8], ...[[0.23, 0.6, 0.22], [0.23, 0.6, -0.22], [0.23, 0.38, 0.22], [0.23, 0.38, -0.22]].map(([x, y, z]): Part => ['ball', x, y, z, 0.05, 0.06, 0.06, DARK]), ['box', 0.24, 0.42, 0, 0.03, 0.18, 0.05, 0x8ea2b8]);
  if (kind === 'bloater') body.push(['ball', 0.06, 0.1, 0, 0.86, 0.8, 1.02, 0xf8b8c8], ...[[0.4, 0.5, 0.2, 0.17], [0.42, 0.34, -0.16, 0.2], [0.26, 0.64, -0.24, 0.14], [0.34, 0.22, 0.24, 0.13]].map(([x, y, z, s]): Part => ['ball', x, y, z, s * 0.6, s, s, 0xc8f05a]));
  if (kind === 'spitter') body.push(['ball', 0.2, 0.5, 0, 0.42, 0.34, 0.5, 0xe4ff5a], ['caps', 0.37, 0.58, 0.06, 0.07, 0.18, 0.07, 0xb8f04a], ['ball', 0.38, 0.52, -0.07, 0.07, 0.1, 0.07, 0xb8f04a]);
  if (kind === 'loner') body.push(['ring', -0.02, 1.2, 0, 0.3, 0.12, 0.8, 0xff5a8a, 0, 0], ...[0.37, -0.37].flatMap((z): Part[] => [['ball', -0.01, 0.78, z, 0.3, 0.34, 0.16, 0xff5a8a], ['ball', -0.01, 0.84, z * 1.17, 0.18, 0.2, 0.06, 0xffffff]]), ['box', -0.02, 1.06, 0.36, 0.1, 0.24, 0.05, 0xff5a8a], ['box', -0.02, 1.06, -0.36, 0.1, 0.24, 0.05, 0xff5a8a], ['box', 0.19, 0.36, 0.1, 0.05, 0.14, 0.1, 0xffffff]);
  if (kind === 'sweeper') body.push(['box', 0.185, 0.46, 0, 0.02, 0.06, 0.5, 0xfff27a], ['box', 0.185, 0.34, 0, 0.02, 0.05, 0.52, 0xfff27a], ['soft', 0, 1.14, 0, 0.7, 0.14, 0.74, 0xff8a2a], ['soft', 0.32, 1.13, 0, 0.26, 0.06, 0.56, 0xd86a1a], ['cyl', 0.42, 0.12, 0.05, 0.06, 0.8, 0.06, WOOD, 0, 0.35], ['soft', 0.62, -0.02, 0.05, 0.16, 0.2, 0.62, 0xf0c850]);
  if (kind === 'climber') body.push(['ring', 0.02, 1.04, 0, 0.7, 0.13, 0.76, 0xffd23a], ['ring', 0, 0.34, 0.26, 0.34, 0.12, 0.3, 0xf0d8a0, 0, 0.4], ['cyl', -0.42, 0.5, 0, 0.05, 0.62, 0.05, WOOD, 0, 0, 0.6], ['pyr', -0.42, 1.02, -0.18, 0.08, 0.1, 0.36, STEEL, 0, 0, 0.6]);
  if (kind === 'digger') body.push(['dome', 0, 1.1, 0, 0.76, 0.32, 0.78, 0xf0b02a], ['cyl', 0.04, 1.08, 0, 0.88, 0.05, 0.82, 0xd8941a], ['cyl', 0.36, 1.2, 0, 0.18, 0.1, 0.18, GLOW, 0, 1.571], ['cyl', -0.3, 0.2, 0, 0.07, 0.9, 0.07, WOOD, 0, 0, -0.5], ['soft', -0.32, 0.92, 0.42, 0.08, 0.34, 0.28, STEEL, 0, 0, -0.5], ['soft', 0.2, 0.3, 0.1, 0.06, 0.2, 0.2, 0x5a3a20]);
  if (kind === 'jammer') body.push(['cyl', -0.3, 0.76, 0.14, 0.04, 0.8, 0.04, STEEL], ['cyl', -0.3, 0.76, -0.14, 0.04, 0.62, 0.04, STEEL], ['ball', -0.3, 1.54, 0.14, 0.15, 0.15, 0.15, 0xff4a8a], ['ball', -0.3, 1.36, -0.14, 0.12, 0.12, 0.12, 0x6af0ff], ['cyl', 0.2, 0.36, 0, 0.26, 0.08, 0.26, 0x2a2438, 0, 1.571], ['ball', 0.23, 0.42, 0, 0.06, 0.12, 0.12, 0x6af0ff], ['ring', 0.02, 1.06, 0, 0.7, 0.1, 0.76, 0xc8b8ff]);
  if (kind === 'boss') body.push(...[0.24, -0.24].flatMap((z): Part[] => [['cone', 0, 1.16, z, 0.19, 0.42, 0.19, CREAM, 0, 0, z > 0 ? 0.35 : -0.35], ['ring', 0, 1.14, z, 0.24, 0.08, 0.24, YELLOW]]), ['soft', 0, 0.52, 0, 0.56, 0.2, 0.98, 0xe0402f], ...[0.4, -0.4].flatMap((z): Part[] => [['ball', 0, 0.54, z, 0.34, 0.28, 0.32, 0x5a4a68], ['cone', 0, 0.76, z, 0.12, 0.2, 0.12, STEEL]]), ['cyl', 0.24, 0.3, 0, 0.16, 0.06, 0.2, YELLOW, 0, 1.571], ...[0.12, -0.12].map((z): Part => ['cone', 0.34, 0.75, z, 0.08, 0.17, 0.08, 0xfff6d8]));
  // Limbs hang from their own origin so they can swing.
  const boot = zombie ? l.skin : 0x4a342c, leg: Part[] = [['caps', 0, -0.26, 0, 0.21, 0.32, 0.2 * w, l.legs], ['soft', 0.05, -0.34, 0, 0.32, 0.16, 0.22 * w, boot], ...(zombie ? [] : [['box', 0.05, -0.345, 0, 0.33, 0.045, 0.23 * w, 0x2a2026] as Part])];
  const big = kind === 'brute' || kind === 'boss' ? 1.35 : 1, arm: Part[] = [['caps', 0, -0.24, 0, 0.2 * big, 0.32, 0.2 * big, l.top], ['ring', 0, -0.28, 0, 0.2 * big, 0.1, 0.2 * big, hem], ['ball', 0, -0.42, 0, 0.23 * big, 0.24, 0.22 * big, l.skin], ['ball', 0.1 * big, -0.34, 0, 0.1, 0.1, 0.1, l.skin]];
  const mat = paint();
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
  if (kind in PEOPLE) { held.geometry = gunGeo(PEOPLE[kind as Who].gun); held.visible = true; }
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
for (const k in ROOF) { const o = ROOF[k as Kind]!, [w, t] = fit(k as Kind); o.h *= t; o.at = o.at.map(([x, y]) => [x * w, y * w]); }

export interface Pictures { faces: Record<Who, string>; whole: Record<Who, string>; guns: Record<Class | Model, string>; foes: Record<ZKind, string>; icons: Record<string, string>; building: (k: Kind, level: number) => string }
/** Little pictures for the menus, each drawn once: everyone's face, everyone from head to toe, the weapons, the supplies and the buildings. */
export async function pictures(show: (p: Pictures) => void = () => {}): Promise<Pictures> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60);
  r.toneMapping = THREE.NeutralToneMapping;
  // A warm key light, a cool one behind for the edge, and a soft fill.
  const sun = new THREE.DirectionalLight(0xfff0d8, 3), rim = new THREE.DirectionalLight(0x9fd0ff, 2.6); sun.position.set(3.4, 5, 4.4); rim.position.set(-4, 3, -3); scene.add(sun, rim, new THREE.HemisphereLight(0xffffff, 0xa08ac0, 1.9));
  const box = new THREE.Box3(), mid = new THREE.Vector3(), ball = new THREE.Sphere(), dir = new THREE.Vector3(), corner = new THREE.Vector3();
  const shoot = (o: THREE.Object3D, size: number) => { if (r.domElement.width !== size) r.setSize(size, size, false); scene.add(o); r.render(scene, cam); scene.remove(o); return r.domElement.toDataURL(); };
  const snap = (o: THREE.Object3D, size: number, from: [number, number, number], at: number) => { cam.position.set(...from); cam.lookAt(0, at, 0); return shoot(o, size); };
  /** Fills the picture with it, whatever its size. */
  const fit = (o: THREE.Object3D, size: number, from: [number, number, number], fill = 0.94) => {
    o.updateMatrixWorld(true); box.setFromObject(o, true); box.getCenter(mid); box.getBoundingSphere(ball); dir.set(...from).normalize();
    let far = ball.radius / Math.sin(0.1745);
    for (let k = 0; k < 3; k++) {
      cam.position.copy(mid).addScaledVector(dir, far); cam.lookAt(mid); cam.updateMatrixWorld(true);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      o.traverse(q => { const m = q as THREE.Mesh; if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) { corner.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y); } });
      const wide = Math.max(x1 - x0, y1 - y0) / 2; corner.set((x0 + x1) / 2, (y0 + y1) / 2, 0.5); corner.z = mid.clone().project(cam).z; mid.copy(corner.unproject(cam)); far *= wide / fill;
    }
    cam.position.copy(mid).addScaledVector(dir, far); cam.lookAt(mid); return shoot(o, size);
  };
  const faces = {} as Record<Who, string>, whole = {} as Record<Who, string>, guns = {} as Record<Class | Model, string>, icons: Record<string, string> = {}, builds: Record<string, string> = {};
  const cache = (k: Kind, level: number) => { const key = k + level; if (!builds[key]) { const g = new THREE.Group(); g.add(new THREE.Mesh(buildingGeo(k, level), material)); if (['turret', 'mortar', 'sniper', 'flamer', 'rocket'].includes(k) && level) g.add(new THREE.Mesh(geo(`head${k}${level}`, headParts(k, level)), material)); g.rotation.y = 0.1; builds[key] = fit(g, 260, [2.6, 2.1, 2.6], 0.95); } return builds[key]; };
  const foes = {} as Record<ZKind, string>, all: Pictures = { faces, whole, guns, foes, icons, building: cache }, rest = () => new Promise(done => setTimeout(done, 0)); show(all);
  for (const k in ICON_PARTS) { const m = new THREE.Mesh(build(ICON_PARTS[k], 0.045), material); if (k === 'parts') m.rotation.set(0.5, 0, -0.75); if (k === 'gun') m.rotation.y = 0; icons[k] = fit(m, 96, k === 'hammer' || k === 'axe' || k === 'food' ? [0.5, 0.4, 2] : [2.4, 1.5, 1.7], 0.96); m.geometry.dispose(); }
  for (const id of WHO) {
    await rest(); const a = makeActor(id), h = a.root.scale.x; a.root.scale.setScalar(1);
    a.armL.rotation.z = a.armR.rotation.z = 0.15; a.held.visible = false; a.root.rotation.y = -0.05;
    faces[id] = snap(a.root, 160, [3.9, 1.35, 1.75], 0.88);
    a.root.scale.setScalar(h); a.held.visible = true; a.armR.rotation.z = 1.05; a.armL.rotation.z = -0.25; a.legL.rotation.z = 0.18; a.legR.rotation.z = -0.14;
    whole[id] = fit(a.root, 440, [4.9, 1.1, 2.6], 0.97);
    a.mat.dispose();
  }
  for (const k of MODEL_KEYS) { const m = new THREE.Mesh(gunGeo(k), material), g = new THREE.Group(); m.rotation.z = 2.05; g.add(m); g.rotation.y = 0.3; guns[k] = fit(g, 220, [0.25, 0.5, 2], 0.94); }
  for (const c of Object.keys(CLASSES) as Class[]) guns[c] = guns[PLAIN_GUN[c]];
  icons.gun = guns.assault;
  for (const k of ZKINDS) { await rest(); const a = makeActor(k); a.armL.rotation.z = a.armR.rotation.z = 0.9; foes[k] = fit(a.root, 220, [4.2, 1.2, 2.2], 0.96); a.mat.dispose(); }
  return all;
}
