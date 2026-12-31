import * as THREE from 'three';
import { BUILDINGS, FLOOD, GUNS, JUKE, MEND, PLOT, SIZE, TOSSES, WAVES, chapterOf, isGun, isLine, isFlat, maxHp, WILD } from '../sim/data.ts';
import type { Kind, Toss, WildKind } from '../sim/data.ts';
import { DX, DY, Rng } from '../sim/grid.ts';
import type { Building, Game, GameEvent, Wild } from '../sim/game.ts';
import { PEOPLE, ROOFS } from '../sim/crew.ts';
import type { Class, Survivor, Who } from '../sim/crew.ts';
import { ROOF, buildingGeo, fit, foliage, geo, SHELL_PARTS, gunGeo, headParts, makeActor, material, night, propGeo, scorched, sway } from './models.ts';
import type { Actor } from './models.ts';

/** What is about to be placed: one new building, or everything that is being moved. */
export interface BuildCursor { spots: { kind: Kind; level: number; x: number; y: number }[]; moving: Building[]; ok: boolean }
interface Built { mesh: THREE.Group; b: Building; head?: THREE.Mesh; scale: number; look: string; /** Counts down through a bounce. */ pop: number; /** How hard it is shaking from a blow. */ jolt: number; /** How far it still has to fall into place, from 1 to 0. */ drop?: number }
const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), COL = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
/** The camera looks along the diagonal, so the grid shows as diamonds. */
const CAMERA = new THREE.Vector3(10, 18, 10), MID = SIZE / 2;
const MAX_BITS = 400, MAX_BARS = 600, MAX_HAZE = 260;
/** One look per season: ground tint, a glow that whitens it, and the trees. */
const SEASONS = [
  { ground: 0xffffff, glow: 0x000000, tree: 0xffffff }, { ground: 0xfff2a8, glow: 0x0a0a00, tree: 0xf0ff98 }, { ground: 0xffc890, glow: 0x2a1604, tree: 0xffb850 },
  { ground: 0xb4cdf0, glow: 0x6c7c90, tree: 0xd4ecff }, { ground: 0xd8ffb8, glow: 0x0c1c06, tree: 0xffe0ff },
];

const TEX = 2048;
/** Painted grass: broad soft washes first, then thousands of little blades, each a shade lighter at its tip. */
function groundTexture(seed: number, size: number) {
  const c = document.createElement('canvas'); c.width = c.height = TEX;
  const g = c.getContext('2d')!, r = new Rng(seed), px = TEX / size;
  g.fillStyle = '#7cc258'; g.fillRect(0, 0, TEX, TEX);
  const wash = (x: number, y: number, s: number, c: string, a: number) => { const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(0.55, `rgba(${c},${a * 0.55})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - s, y - s, s * 2, s * 2); };
  for (let i = 0; i < 210; i++) wash(r.range(0, TEX), r.range(0, TEX), r.range(60, 260), r.pick(['92,172,84', '150,212,96', '72,154,92', '176,222,104', '104,186,92', '132,204,84']), r.range(0.25, 0.6));
  // Bare earth worn into the middle, with a track out to each side.
  const mid = TEX / 2, way = (x: number, y: number, s: number, a: number) => wash(x, y, s, '214,178,122', a);
  way(mid, mid, 13 * px, 0.42);
  for (let k = 0; k < 4; k++) for (let d = 8; d < size / 2; d += 0.7) { const bend = Math.sin(d * 0.33 + k * 2) * 1.1; way(mid + (DX[k] * d + DY[k] * bend) * px, mid + (DY[k] * d + DX[k] * bend) * px, r.range(1, 1.6) * px, 0.2); }
  for (let i = 0; i < 700; i++) { const a = r.range(0, 6.28), d = Math.sqrt(r.range(0, 1)) * 11 * px; g.fillStyle = r.pick(['#d9b98488', '#b8925c77', '#ead2a088']); g.beginPath(); g.ellipse(mid + Math.cos(a) * d, mid + Math.sin(a) * d, r.range(1, 4), r.range(1, 3), a, 0, 7); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    // Blades lean up the screen, which is along the diagonal of the map.
    const x = r.range(0, TEX), y = r.range(0, TEX), l = r.range(4, 11), t = r.range(-0.5, 0.5) - 2.356;
    g.strokeStyle = r.pick(['#5fae4a66', '#4e9c4a55', '#a4dc6a77', '#c0ea7a66', '#8fd05c66']); g.lineWidth = r.range(1, 2.4);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke();
  }
  return c;
}
/** A white patch with a ragged soft edge, tinted for the ground under buildings. */
function patchTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = new Rng(3);
  g.filter = 'blur(3px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(13, 13, 102, 102, 26); g.fill();
  for (let i = 0; i < 60; i++) { const a = r.range(0, 6.28), k = 46 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * 0.96; g.beginPath(); g.arc(64 + Math.cos(a) * Math.min(k, 56), 64 + Math.sin(a) * Math.min(k, 56), r.range(3, 7), 0, 7); g.fill(); }
  g.filter = 'none'; g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 160; i++) { g.fillStyle = r.pick(['#0000000c', '#ffffff40', '#00000014']); g.beginPath(); g.ellipse(r.range(0, 128), r.range(0, 128), r.range(1, 6), r.range(1, 4), r.range(0, 3), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** A round glow, brightest in the middle. */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, '#fff'); f.addColorStop(0.25, '#ffffffc0'); f.addColorStop(0.6, '#ffffff38'); f.addColorStop(1, '#fff0'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** A round lump of smoke, solid in the middle and soft at the edge. */
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = new Rng(8);
  const lump = (x: number, y: number, s: number, a: string) => { const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, `#ffffff${a}`); f.addColorStop(0.55, `#ffffff${a}`); f.addColorStop(1, '#fff0'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); };
  lump(32, 32, 20, 'b0'); for (let i = 0; i < 9; i++) { const a = i * 0.7 + r.range(0, 0.4); lump(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, r.range(9, 15), '70'); }
  return new THREE.CanvasTexture(c);
}
/** Lamplight on the ground: even in the middle, and gone by the edge. */
function poolTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, v] of [[0, 255], [0.35, 205], [0.65, 110], [0.85, 36], [1, 0]]) f.addColorStop(at, `rgb(${v},${v},${v})`);
  g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
function asGround(c: HTMLCanvasElement, size: number) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(size / 2, 0, size / 2); m.receiveShadow = true;
  return m;
}

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 1, 130);
  private sun = new THREE.DirectionalLight(0xfff0d2, 3);
  private sky = new THREE.HemisphereLight(0xdfe8ea, 0x6b5b42, 1.6);
  private torch = new THREE.SpotLight(0xffe2b0, 0, 15, 0.55, 0.6, 1);
  private fire = new THREE.PointLight(0xff9a3c, 0, 13, 1.4);
  private flash = new THREE.PointLight(0xffd27a, 0, 7, 1.5);
  private campRoot = new THREE.Group();
  private ground!: THREE.MeshStandardMaterial;
  private lawn!: THREE.MeshStandardMaterial;
  private built = new Map<number, Built>();
  private wild = new Map<number, { w: Wild; at: number }>();
  private wildMesh = new Map<WildKind, THREE.InstancedMesh>();
  private seen = -1;
  private arrows: THREE.Mesh[] = [];
  private game: Game | null = null;
  private bits: THREE.InstancedMesh;
  private bars: THREE.InstancedMesh;
  private bit = Array.from({ length: MAX_BITS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, c: 0, g: 11 }));
  private bitN = 0;
  /** Glowing streaks for shots, and soft lights: flashes, sparks, fireflies. */
  private tracers: THREE.InstancedMesh;
  private sparks: THREE.InstancedMesh;
  private flares: { life: number; x: number; h: number; y: number; s: number; c: number }[] = [];
  private shots: { life: number; max: number; w: number; p: number[]; c: number }[] = [];
  private rounds: { x: number; h: number; y: number; x1: number; h1: number; y1: number; t: number; time: number; long: number; w: number; c: number }[] = [];
  private puffs: { x: number; h: number; y: number; vx: number; vh: number; vy: number; life: number; max: number; from: number; to: number; c: number; c1: number }[] = [];
  private shells = new Map<number, THREE.Mesh>();
  /** Flamethrowers that are firing, which pour out fire every frame. */
  private jets = new Map<string, { x: number; h: number; y: number; aim: number; far: number; big: number; left: number }>();
  /** Bullets, pellets and globs in the air, each drawn as a thing of its own. */
  private slugs: Slug[] = [];
  private bullets: THREE.InstancedMesh;
  private balls: THREE.InstancedMesh;
  /** Smoke and dust: soft puffs that swell and thin out, each with a fade of its own. */
  private haze: THREE.InstancedMesh;
  private fade = new THREE.InstancedBufferAttribute(new Float32Array(MAX_HAZE), 1);
  private wisps: { x: number; h: number; y: number; vx: number; vh: number; vy: number; life: number; max: number; s: number; grow: number; a: number; c: number }[] = [];
  private shades: THREE.Mesh[] = [];
  /** A dark edge, so they show up on pale ground. */
  private bulletRims: THREE.InstancedMesh;
  private ballRims: THREE.InstancedMesh;
  private scars: { m: THREE.Mesh; t: number }[] = [];
  private crew = new Map<Who, Actor>();
  private pads: THREE.Mesh[] = [];
  /** A soft pool of light round everyone who is on watch, and a circle for every place to stand. */
  private pools: THREE.Mesh[] = [];
  private spots!: THREE.InstancedMesh;
  private soft!: THREE.Texture;
  private pool = poolTexture();
  private kerb: THREE.Mesh[] = [];
  private grass!: THREE.InstancedMesh;
  private show = 0;
  private fall!: THREE.InstancedMesh;
  private zombies = new Map<number, Actor>();
  private dying: { a: Actor; t: number; vx: number; vy: number; up: number; h: number; turn: number; down: boolean }[] = [];
  private ghosts: THREE.Mesh[] = [];
  private ghostLook = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, vertexColors: true });
  private ring: THREE.Mesh;
  private grid: THREE.GridHelper;
  private hint: THREE.Mesh;
  /** Four thin strips around whatever is selected. */
  private frame: THREE.Mesh[] = [];
  /** Light under each floodlight, and a circle round every spot somebody was told to watch. */
  private beams: THREE.Mesh[] = [];
  private marks: THREE.Mesh[] = [];
  /** The lantern one zombie in a wave carries, and the light it throws on the ground. */
  private lamps: { bulb: THREE.Mesh; pool: THREE.Mesh }[] = [];
  private booms: { m: THREE.Mesh; t: number; r: number }[] = [];
  /** The whole base is being rearranged, so the grid stays on. */
  planning = false;
  /** Where the camera looks, and how far out it is. */
  focus = { x: MID, y: MID, zoom: 1.5 };
  private look = new THREE.Vector3(MID, 0, MID);
  private zoom = 1.5;
  private shake = 0;
  private dim = 0;
  private red = 0;
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene.fog = new THREE.Fog(0x000000, 20, 42);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 3;
    Object.assign(this.sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.sky, this.torch, this.torch.target, this.fire, this.flash, this.campRoot);

    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow = false) => {
      const i = new THREE.InstancedMesh(g, m, n); i.count = 0; i.frustumCulled = false; i.castShadow = shadow;
      i.setColorAt(0, COL); this.scene.add(i); return i;
    };
    this.bits = inst(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.06 }), MAX_BITS);
    const glow = this.soft = glowTexture(), shine = (n: number) => { const i = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), n); i.renderOrder = 6; return i; };
    // A bullet has a flat back and a pointed nose, and lies along x.
    const solid = () => new THREE.MeshBasicMaterial({ fog: false }), rim = (m: THREE.InstancedMesh) => inst(m.geometry, new THREE.MeshBasicMaterial({ color: 0x1c1428, side: THREE.BackSide, fog: false }), 300);
    this.bullets = inst(new THREE.LatheGeometry([[0, -0.5], [0.42, -0.5], [0.5, -0.42], [0.5, 0.05], [0.36, 0.32], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 8).rotateZ(-Math.PI / 2), solid(), 300);
    this.balls = inst(new THREE.SphereGeometry(0.5, 8, 6), solid(), 300);
    this.bulletRims = rim(this.bullets); this.ballRims = rim(this.balls);
    this.sparks = shine(720); this.tracers = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 700);
    const mist = new THREE.MeshBasicMaterial({ map: puffTexture(), transparent: true, depthWrite: false, fog: false });
    mist.onBeforeCompile = s => {
      s.vertexShader = 'attribute float fade;varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade=fade;');
      s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=vFade;');
    };
    this.haze = inst(new THREE.PlaneGeometry(1, 1), mist, MAX_HAZE); this.haze.renderOrder = 5; this.haze.geometry.setAttribute('fade', this.fade.setUsage(THREE.DynamicDrawUsage));
    // Shadows of clouds, which slide over the ground by day.
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mist.map, color: 0x1c3a4a, transparent: true, depthWrite: false, fog: false })); this.scene.add(m); this.shades.push(m); }
    this.bars = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, fog: false }), MAX_BARS);
    this.bars.renderOrder = 9;
    const disc = new THREE.RingGeometry(0.27, 0.38, 28);
    this.spots = inst(disc, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, fog: false }), 120); this.spots.renderOrder = 7;
    this.grass = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1, map: patchTexture(), transparent: true, depthWrite: false }), 240); this.grass.receiveShadow = true;
    this.fall = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, fog: false }), 260);

    const flat = (g: THREE.BufferGeometry, color: number, opacity: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.visible = false; this.scene.add(m); return m;
    };
    const tri = new THREE.Shape(); for (const [x, y] of [[-1.8, 0], [0, 1.4], [0, 0.55], [2.2, 0.55], [2.2, -0.55], [0, -0.55], [0, -1.4]]) if (x < -1) tri.moveTo(x, y); else tri.lineTo(x, y);
    // One arrow for each side a horde can come from, pointing in.
    for (let i = 0; i < 4; i++) {
      const a = flat(new THREE.ShapeGeometry(tri).rotateX(-Math.PI / 2), 0xff4a2e, 0.8);
      a.position.set(MID + DX[i] * 18.2, 0.06, MID + DY[i] * 18.2); a.rotation.y = -i * Math.PI / 2; this.arrows.push(a);
    }
    this.ring = flat(new THREE.RingGeometry(0.985, 1, 64).rotateX(-Math.PI / 2), 0xffffff, 0.7);
    this.hint = flat(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xffb03a, 0.6);
    for (let i = 0; i < 4; i++) this.frame.push(flat(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xffffff, 0.95));
    this.grid = new THREE.GridHelper(PLOT.to - PLOT.from, PLOT.to - PLOT.from, 0xffffff, 0xffffff);
    this.grid.position.set(MID, 0.03, MID);
    Object.assign(this.grid.material as THREE.Material, { transparent: true, opacity: 0.13, depthWrite: false });
    this.scene.add(this.grid);
    this.makeCamp();
    this.resize();
  }

  /** Jumps straight to a chapter's look, for loading a game. */
  settle(night: number) { const s = SEASONS[chapterOf(night) - 1]; for (const m of [this.ground, this.lawn]) { m.color.setHex(s.ground); m.emissive.setHex(s.glow); } foliage.color.setHex(s.tree); }

  /** Starts sharp, and steps down when the device can't keep up. A step that doesn't help is taken back, since the slowness has some other cause. */
  private quality = { scale: 1, slow: 0, n: 0, ms: 0, before: 0, fixed: false };
  private pace(now = performance.now()) {
    const q = this.quality, ms = now - q.slow; q.slow = now; if (q.fixed || ms > 200) return;
    q.ms += ms; if (++q.n < 120) return;
    const mean = q.ms / q.n; q.ms = q.n = 0;
    if (q.before && mean > q.before * 0.92) { q.scale = Math.min(1, q.scale / 0.8); q.fixed = true; this.resize(); return; }
    q.before = 0; if (mean < 21) return;
    if (q.scale < 0.7) { q.fixed = true; return; }
    q.before = mean; q.scale *= 0.8; this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, Math.min(w, h) < 500 ? 2 : 1.6) * this.quality.scale);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 50 : 36;
    this.camera.updateProjectionMatrix();
  }

  /** Where the mouse points on the ground. */
  pick(mx: number, my: number) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(mx / innerWidth * 2 - 1, 1 - my / innerHeight * 2), this.camera);
    ray.ray.intersectPlane(new THREE.Plane(UP, 0), V);
    return { x: V.x, y: V.z };
  }
  project(x: number, h: number, y: number) {
    V.set(x, h, y).project(this.camera);
    return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight };
  }

  // ---------------------------------------------------------------- scenery

  private prop(kind: string, x: number, y: number, turn = 0, scale = 1, root = this.campRoot) {
    const m = new THREE.Mesh(propGeo(kind), material);
    m.position.set(x, 0, y); m.rotation.y = turn; m.scale.setScalar(scale);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }

  private makeCamp() {
    const n = SIZE, pad = 16, size = n + pad * 2, r = new Rng(77);
    const c = groundTexture(5, size);
    const ground = asGround(c, size);
    ground.position.set(n / 2, 0, n / 2);
    this.ground = ground.material as THREE.MeshStandardMaterial;
    this.campRoot.add(ground);
    const woods = new Map<string, THREE.Matrix4[]>(), plant = (kind: string, x: number, y: number, turn: number, s: number) => { if (!woods.has(kind)) woods.set(kind, []); woods.get(kind)!.push(new THREE.Matrix4().compose(V.set(x, 0, y), Q.setFromAxisAngle(UP, turn), S.set(s, s, s))); };
    for (let i = 0; i < 260; i++) {
      const side = r.int(0, 3), a = r.range(-pad, n + pad), b = r.range(1, pad);
      const [x, y] = side === 0 ? [n + b, a] : side === 1 ? [a, n + b] : side === 2 ? [-b, a] : [a, -b];
      plant(r.chance(0.55) ? 'tree' : r.chance(0.6) ? 'bloom' : 'bush', x, y, r.range(0, 6), r.range(0.9, 1.7));
    }
    // The plot: a chequered lawn with a kerb, so it is plain where you can build.
    const w = PLOT.to - PLOT.from, k = document.createElement('canvas'); k.width = k.height = w;
    const q = k.getContext('2d')!;
    for (let i = 0; i < w * w; i++) { q.fillStyle = (i % w + Math.floor(i / w)) % 2 ? '#86cc52' : '#93d85e'; q.fillRect(i % w, Math.floor(i / w), 1, 1); }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.anisotropy = 4;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), this.lawn = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    this.lawn.transparent = true; lawn.position.set(MID, 0.015, MID); lawn.receiveShadow = true; this.campRoot.add(lawn);
    for (let i = 0; i < 4; i++) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(DX[i] ? 0.22 : w + 0.44, 0.14, DX[i] ? w + 0.44 : 0.22), new THREE.MeshStandardMaterial({ color: 0xe0c088, roughness: 1 }));
      e.position.set(MID + DX[i] * (w / 2 + 0.11), 0.07, MID + DY[i] * (w / 2 + 0.11)); e.receiveShadow = true; this.campRoot.add(e); this.kerb.push(e);
    }
    // Grass and wild flowers all over, drawn together because there are so many.
    for (const [kind, many] of [['tuft', 620], ['daisy', 170], ['poppy', 100], ['bell', 90]] as const) {
      const i = new THREE.InstancedMesh(propGeo(kind), foliage, many); i.receiveShadow = true;
      for (let k = 0; k < many; k++) { const s = r.range(0.8, 1.6); i.setMatrixAt(k, M.compose(V.set(r.range(0, n), 0, r.range(0, n)), Q.setFromAxisAngle(UP, r.range(0, 6)), S.set(s, s, s))); }
      this.campRoot.add(i);
    }
    // A few trees between the plot and the edge, off the ways the zombies come.
    for (let i = 0; i < 46; i++) { const side = r.int(0, 3), a = r.chance(0.5) ? r.range(0.5, 10) : r.range(n - 10, n - 0.5), b = r.range(0.6, 5.6), [x, y] = side === 0 ? [n - b, a] : side === 1 ? [a, n - b] : side === 2 ? [b, a] : [a, b]; plant(r.chance(0.45) ? 'bloom' : r.chance(0.6) ? 'tree' : 'bush', x, y, r.range(0, 6), r.range(0.8, 1.3)); }
    for (const [kind, list] of woods) { const i = new THREE.InstancedMesh(propGeo(kind), foliage, list.length); list.forEach((q, k) => i.setMatrixAt(k, q)); i.castShadow = i.receiveShadow = true; this.campRoot.add(i); }
    // Wrecks in the corners, where nothing walks.
    this.prop('truck', 4, n - 4, 0.6); this.prop('car', n - 4, 4.5, 2.2); this.prop('car', 5, 4, 0.9); this.prop('car', n - 5, n - 4, 2.6);
    for (const [x, y] of [[2.5, 7], [8, 2.6], [n - 3, 9], [n - 8, 2.5], [2.7, n - 9], [n - 3, n - 8], [n - 9, n - 3]]) this.prop('junk', x, y, x);
  }

  /** Trees and rocks inside the plot, one batch for each kind. */
  private syncWild(game: Game) {
    this.wild.clear(); const n = new Map<WildKind, number>();
    for (const w of game.wild) {
      let i = this.wildMesh.get(w.kind);
      if (!i) { i = new THREE.InstancedMesh(propGeo(w.kind === 'bush' ? 'berry' : w.kind), w.kind === 'stone' || w.kind === 'rock' || w.kind === 'log' ? material : foliage, 400); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; this.wildMesh.set(w.kind, i); this.campRoot.add(i); }
      const at = n.get(w.kind) ?? 0; if (at >= 400) continue;
      n.set(w.kind, at + 1); this.wild.set(w.id, { w, at }); this.plantWild(w, at, 0);
    }
    for (const [kind, i] of this.wildMesh) i.count = n.get(kind) ?? 0;
  }
  private plantWild(w: Wild, at: number, lean: number) {
    const s = WILD[w.kind].size, r = new Rng(w.id * 7 + 1), turn = r.range(0, 6), k = s > 1 ? 1.15 : w.kind === 'stone' ? 1 : r.range(0.85, 1.1), i = this.wildMesh.get(w.kind)!;
    i.setMatrixAt(at, M.compose(V.set(w.x + s / 2, 0, w.y + s / 2), Q.setFromEuler(new THREE.Euler(0, turn, lean)), S.set(k, k, k))); i.instanceMatrix.needsUpdate = true;
  }
  /** The tree or rock under the pointer, counting how tall it looks from this angle. */
  wildNear(x: number, y: number, far = 26): Wild | null {
    let best: Wild | null = null;
    for (const { w } of this.wild.values()) { const s = WILD[w.kind].size / 2, tall = w.kind === 'tree' || w.kind === 'bloom' || w.kind === 'pine', p = this.project(w.x + s, tall ? 0.9 : 0.3, w.y + s), d = Math.hypot(p.x - x, p.y - y); if (d < far) { far = d; best = w; } }
    return best;
  }

  /** Should this wall face the other way, because its neighbours are only above and below? */
  private along(game: Game, b: Building) {
    const same = (x: number, y: number) => game.at(b.x + x, b.y + y)?.kind === 'wall';
    return b.kind === 'wall' && (same(0, 1) || same(0, -1)) && !same(1, 0) && !same(-1, 0);
  }

  private syncBuildings(game: Game) {
    if (this.seen === game.version && this.game === game) return;
    this.syncWild(game);
    const fresh = this.game !== game;
    let n = 0;
    if (fresh) { for (const o of this.built.values()) this.campRoot.remove(o.mesh); this.built.clear(); }
    this.game = game; this.seen = game.version;
    const live = new Set(game.buildings.map(b => b.id));
    for (const [id, o] of this.built) if (!live.has(id)) { this.campRoot.remove(o.mesh); this.built.delete(id); }
    for (const b of game.buildings) {
      const down = b.hp <= 0, turn = this.along(game, b), look = `${b.x},${b.y},${b.level},${down},${turn}`, had = this.built.get(b.id);
      if (had?.look === look && had.b === b) continue;
      if (had) this.campRoot.remove(had.mesh);
      const size = BUILDINGS[b.kind].size, scale = b.kind === 'core' ? 1.5 : size, mesh = new THREE.Group(), body = new THREE.Mesh(down && b.kind !== 'mine' ? propGeo('junk') : buildingGeo(b.kind, b.level), material), p = game.center(b);
      body.castShadow = body.receiveShadow = true;
      if (turn) body.rotation.y = Math.PI / 2;
      const [wide, tall] = fit(b.kind); body.scale.set(wide, tall, wide);
      mesh.add(body); mesh.position.set(p.x, 0, p.y); mesh.scale.setScalar(scale);
      const o: Built = { mesh, b, look, scale, pop: 0, jolt: had?.jolt ?? 0 };
      // Anything new, moved, upgraded or rebuilt gives a bounce, one after another when there are many.
      if (!fresh && !down && had?.look.replace(/,[^,]*$/, '') !== look.replace(/,[^,]*$/, '')) o.pop = 1 + Math.min(n++ * 0.06, 1.5);
      if (isGun(b.kind) && b.kind !== 'arc' && !down && b.level > 0) { o.head = new THREE.Mesh(geo(`head${b.kind}${b.level}`, headParts(b.kind, b.level)), material); o.head.castShadow = true; o.head.scale.set(wide, tall, wide); mesh.add(o.head); }
      const was = had?.look.split(','), solid = !fresh && !down;
      if (solid && (!was || +was[0] !== b.x || +was[1] !== b.y)) o.drop = 1;
      if (solid && was && +was[2] < b.level) this.finish(p.x, p.y, size, isLine(b.kind));
      this.campRoot.add(mesh);
      this.built.set(b.id, o);
    }
  }

  /** The moment something is built: a flash, a cloud of dust and a shower of bits. */
  private finish(x: number, y: number, size: number, small: boolean) {
    this.dust(x, y, size * 0.6, small ? 3 : 14); if (small) return;
    this.flares.push({ life: 0.3, x, h: 1.3 + size * 0.75, y, s: size * 1.7, c: 0x9a7434 }); this.shake = Math.max(this.shake, 0.08);
    for (const c of [0xffd23a, 0x4ad0a0, 0xff6a5a, 0xffffff]) this.burst(x, 1.6, y, 8, c, 4.2);
  }

  // ---------------------------------------------------------------- actors

  /** Survivors stand on the roofs, hop from one to the next, and hammer away at whatever they are building. */
  private watch(game: Game, dt: number, hidden: Building[], who: Survivor | null) {
    const used = new Map<number, number>();
    for (const c of game.crew) {
      if (game.away(c) && !c.go) { const a = this.crew.get(c.id); if (a) a.root.visible = false; continue; }
      const b = game.under(c), busy = !game.dark && c.job, roof = busy ? { h: 0, at: [[0, 0]] as [number, number][] } : ROOF[b.kind] ?? { h: 0, at: [[0, 0]] as [number, number][] };
      const n = busy ? 0 : used.get(b.id) ?? 0, [ox, oy] = roof.at[n % roof.at.length], m = game.place(c);
      if (!busy) used.set(b.id, n + 1);
      let a = this.crew.get(c.id);
      if (!a) { a = makeActor(c.id); this.crew.set(c.id, a); this.scene.add(a.root); a.x = m.x + ox; a.y = m.y + oy; a.root.position.y = roof.h; }
      a.held.geometry = gunGeo(game.gun(c).model); a.kick = Math.max(0, (a.kick ?? 0) - dt * (game.classOf(c) === 'sniper' ? 2.2 : 5));
      let x = m.x + ox, y = m.y + oy, h = roof.h, strolling = false;
      // With nothing to do by day they wander about the base. They go back to their post at dusk, or when picked.
      if (!game.dark && !busy && !c.go && c !== who && !this.planning) { const w = this.stroll(game, a, b, c, dt); if (w) { x = w.x; y = w.y; h = 0; strolling = true; } } else a.walk = undefined;
      // Up to a roof, down from it, or off to a job, all with a hop.
      const mode = c.go ? 'go' : strolling ? 'stroll' : busy ? 'busy' + c.job!.id : 'post' + b.id;
      if (a.mode !== mode) { if (a.mode && a.mode !== 'go' && mode !== 'go') a.hop = { x: a.x, y: a.y, h: a.root.position.y, k: 0 }; a.mode = mode; }
      if (a.hop) { const f = a.hop, k = f.k = Math.min(1, f.k + dt / 0.55); x = f.x + (x - f.x) * k; y = f.y + (y - f.y) * k; h = f.h + (h - f.h) * k + Math.sin(k * Math.PI) * 0.8; if (k === 1) a.hop = undefined; }
      if (c.go) {
        const f = a.from ??= { x: a.x, y: a.y, h: a.root.position.y }, k = c.go.k;
        x = f.x + (x - f.x) * k; y = f.y + (y - f.y) * k; h = f.h + (h - f.h) * k + Math.abs(Math.sin(k * Math.PI * Math.max(1, Math.round(c.go.time * 2)))) * 0.6;
      } else a.from = undefined;
      const working = busy && c.job!.how !== 'mission' && !c.go;
      const step = Math.hypot(x - a.x, y - a.y); const face = strolling || a.hop ? step > 0.002 ? a.turn = this.swing(a.turn ?? 0, Math.atan2(y - a.y, x - a.x), dt * 9) : a.turn ?? 0.8 : c.go ? Math.atan2(y - a.y, x - a.x) : working ? Math.PI : game.dark ? c.aim : 0.8 + Math.sin(this.time * 0.35 + n * 2 + b.id) * 0.7;
      this.pose(a, x, y, c.go && x === a.x ? c.aim : face, dt, { aim: game.dark && (!c.go || game.classOf(c) === 'pistol' && c.idle < 0.3), hold: game.classOf(c), work: !!working && game.running });
      a.root.position.y = h + (c.go || game.dark ? 0 : strolling ? Math.abs(Math.sin(a.step)) * 0.05 : Math.abs(Math.sin(this.time * 2 + n + b.id)) * 0.03);
      a.root.visible = !hidden.includes(b) && !(busy && c.job!.how === 'mission' && !c.go);
    }
    for (const [id, a] of this.crew) if (!game.crew.some(c => c.id === id)) { this.scene.remove(a.root); this.crew.delete(id); }
  }
  /** The next place for somebody with time on their hands: along open ground, a cell at a time, with a rest now and then. */
  private stroll(game: Game, a: Actor, home: Building, c: Survivor, dt: number) {
    const open = (x: number, y: number) => x >= PLOT.from && y >= PLOT.from && x < PLOT.to && y < PLOT.to && !game.at(x, y) && !game.wildAt(x, y), core = game.center(game.core);
    if (!a.walk || !open(Math.floor(a.walk.tx), Math.floor(a.walk.ty))) {
      const s = BUILDINGS[home.kind].size, round: [number, number][] = [];
      for (let far = 1; far < 5 && !round.length; far++) for (let x = home.x - far; x < home.x + s + far; x++) for (let y = home.y - far; y < home.y + s + far; y++) if (open(x, y)) round.push([x, y]);
      if (!round.length) return null;
      const [x, y] = round[Math.floor(Math.random() * round.length)]; a.walk = { x: x + 0.5, y: y + 0.5, tx: x + 0.5, ty: y + 0.5, wait: 1 + Math.random() * 3, dir: Math.floor(Math.random() * 4) };
    }
    const w = a.walk, dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy), go = dt * 0.95;
    if (d > go) { w.x += dx / d * go; w.y += dy / d * go; return w; }
    w.x = w.tx; w.y = w.ty; if ((w.wait -= dt) > 0) return w;
    // Mostly straight on, turning at corners, and never far from the middle.
    const x = Math.floor(w.x), y = Math.floor(w.y), ways = [w.dir, w.dir, w.dir, (w.dir + 1) % 4, (w.dir + 3) % 4].filter(k => open(x + DX[k], y + DY[k]) && (Math.hypot(x + DX[k] - core.x, y + DY[k] - core.y) < 8 || Math.hypot(x + DX[k] - core.x, y + DY[k] - core.y) < Math.hypot(x - core.x, y - core.y)));
    w.dir = ways.length ? ways[Math.floor(Math.random() * ways.length)] : (w.dir + 2) % 4;
    if (open(x + DX[w.dir], y + DY[w.dir])) { const side = c.id.length % 3 * 0.22 - 0.22; w.tx = x + DX[w.dir] + 0.5 + side; w.ty = y + DY[w.dir] + 0.5 - side; }
    w.wait = Math.random() < 0.22 ? 1.5 + Math.random() * 3.5 : 0; return w;
  }
  /** Turns an angle towards another, the short way round. */
  private swing(a: number, b: number, k: number) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); }
  /** Where someone's head is, to draw over it or click on it. */
  headOf(c: Survivor) { const a = this.crew.get(c.id); return a ? this.project(a.x, a.root.position.y + 0.95, a.y) : { x: -99, y: -99 }; }

  private pose(a: Actor, x: number, y: number, face: number, dt: number, o: { zombie?: boolean; wind?: number; hurt?: number; aim?: boolean; hold?: Class; work?: boolean } = {}) {
    const moved = Math.hypot(x - a.x, y - a.y), speed = dt > 0 ? Math.min(6, moved / dt) : 0;
    a.x = x; a.y = y;
    a.root.position.set(x, 0, y);
    a.root.rotation.set(0, -face, 0);
    a.step += Math.min(moved, 0.3) * 4.6;
    const swing = Math.sin(a.step) * Math.min(0.8, speed * 0.3);
    a.legL.rotation.z = swing; a.legR.rotation.z = -swing;
    if (o.zombie) {
      const lunge = o.wind ? 0.7 : 0;
      a.armL.rotation.z = 1.25 + lunge + Math.sin(this.time * 2 + a.step) * 0.1;
      a.armR.rotation.z = 1.05 + lunge + Math.cos(this.time * 2.3 + a.step) * 0.1;
      // A hit knocks it back on its heels and squashes it for a moment.
      a.hit = o.hurt ? 1 : Math.max(0, (a.hit ?? 0) - dt * 7); const k = a.hit, s = a.size ??= a.root.scale.x;
      a.root.rotation.z = (lunge ? -0.15 : -0.08) + k * 0.24; a.root.scale.set(s * (1 + k * 0.12), s * (1 - k * 0.13), s * (1 + k * 0.12));
    } else {
      a.armL.rotation.z = o.aim ? 1.35 : -swing; a.armL.rotation.y = o.aim ? 0.5 : 0;
      // A pistol is held out in one hand, and everything else in two. The kick throws the barrel up and the body back.
      const k = a.kick ?? 0; if (o.aim && o.hold === 'pistol') { a.armL.rotation.z = -swing + 0.1; a.armL.rotation.y = 0; }
      if (o.aim && k) { a.root.position.x -= Math.cos(face) * k * 0.16; a.root.position.z -= Math.sin(face) * k * 0.16; a.root.rotation.z = k * 0.12; }
      a.armR.rotation.z = o.aim ? 1.5 + k * 0.5 : o.work ? 1.1 + Math.sin(this.time * 11 + a.step) * 0.7 : swing;
    }
    a.mat.emissive.setHex(o.hurt ? 0xffffff : 0); a.mat.emissiveIntensity = o.hurt ? 0.55 : 0;
  }

  private burst(x: number, h: number, y: number, n: number, c: number, power = 2.5) {
    for (let i = 0; i < n; i++) {
      const b = this.bit[this.bitN = (this.bitN + 1) % MAX_BITS], a = Math.random() * 6.3, s = Math.random() * power;
      Object.assign(b, { life: 0.4 + Math.random() * 0.5, x, y: h, z: y, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1 + Math.random() * 3, s: 0.05 + Math.random() * 0.08, c, g: 11 });
    }
  }
  /** Smoke and dust. Anything the colour of fire glows instead. */
  private smoke(x: number, h: number, y: number, c: number, s: number) {
    if (c === 0xff8a3a || c === 0xffa040 || c === 0xff8a2a || c === 0xffd23a) { this.puff(x, h, y, 0.2, 1.5, -0.2, 0.45 + Math.random() * 0.25, s * 5, s * 1.5, 0xffb040, 0xc03408); return; }
    this.wisp(x, h, y, 0.3 + Math.random() * 0.3, 0.8 + Math.random() * 0.5, -0.3 + Math.random() * 0.2, 0.8 + Math.random() * 0.8, s * 3.2, s * 6, 0.5, c);
  }
  private wisp(x: number, h: number, y: number, vx: number, vh: number, vy: number, life: number, s: number, grow: number, a: number, c: number) {
    if (this.wisps.length < MAX_HAZE) this.wisps.push({ x, h, y, vx, vh, vy, life, max: life, s, grow, a, c });
  }
  /** A ring of dust kicked out from under something. */
  private dust(x: number, y: number, r: number, n: number, c = 0xd8c49a) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.5, v = 0.9 + Math.random() * 0.9; this.wisp(x + Math.cos(a) * r, 0.2, y + Math.sin(a) * r, Math.cos(a) * v, 0.3 + Math.random() * 0.3, Math.sin(a) * v, 0.45 + Math.random() * 0.35, 0.4 + r * 0.15, 0.9, 0.6, c); }
  }
  /** A coloured note that floats up and away. */
  private note(x: number, h: number, y: number, c: number) {
    const b = this.bit[this.bitN = (this.bitN + 1) % MAX_BITS];
    Object.assign(b, { life: 0.8 + Math.random() * 0.7, x, y: h, z: y, vx: 0.3 + Math.random() * 0.3, vz: -0.3 + Math.random() * 0.2, vy: 0.9 + Math.random() * 0.5, s: 0.13, c, g: -0.5 });
  }
  private drawHaze(dt: number) {
    let n = 0; this.wisps = this.wisps.filter(w => (w.life -= dt) > 0);
    for (const w of this.wisps) {
      const k = 1 - w.life / w.max, drag = Math.exp(-dt * 1.6); w.vx *= drag; w.vy *= drag; w.x += w.vx * dt; w.y += w.vy * dt; w.h += w.vh * dt;
      const s = w.s + w.grow * Math.sqrt(k); this.fade.setX(n, w.a * Math.min(1, k * 8) * (1 - k));
      this.put(this.haze, n, w.x, w.h, w.y, s, s, 1, w.c, this.camera.quaternion); this.haze.setColorAt(n++, COL.setHex(w.c).lerp(COL2.setHex(0x2c3866), this.dim * 0.5));
    }
    this.fade.needsUpdate = true; this.done(this.haze, n);
    this.shades.forEach((m, i) => {
      const wide = 13 + i * 2.5, span = SIZE + 40, at = (this.time * 0.55 + i * span / 5 + i * i * 3) % span - 20; m.visible = this.dim < 0.95;
      m.position.set(at, 0.05 + i * 0.001, (i * 11.3 + 4) % SIZE); m.scale.set(wide, 1, wide * 0.7); (m.material as THREE.MeshBasicMaterial).opacity = 0.2 * (1 - this.dim);
    });
  }

  /** A bullet: a short bright streak that crosses the gap in a moment. */
  private bullet(x: number, h: number, y: number, x1: number, h1: number, y1: number, speed: number, long: number, w: number, c: number, wait = 0) {
    this.rounds.push({ x, h, y, x1, h1, y1, t: -wait, time: Math.max(0.03, Math.hypot(x1 - x, y1 - y) / speed), long, w, c });
  }
  /** A bullet you can follow with your eye. The hit shows when it gets there. */
  private slug(x: number, h: number, y: number, x1: number, h1: number, y1: number, look: keyof typeof SLUGS) {
    const k = SLUGS[look], speed = k.speed * (0.92 + Math.random() * 0.16);
    if (this.slugs.length < 280) this.slugs.push({ x, h, y, x1, h1, y1, t: 0, time: Math.max(0.05, Math.hypot(x1 - x, y1 - y) / speed), k });
  }
  /** A soft glowing puff that drifts and swells: fire, exhaust and muzzle blast. */
  private puff(x: number, h: number, y: number, vx: number, vh: number, vy: number, life: number, from: number, to: number, c: number, c1 = c) {
    if (this.puffs.length < 420) this.puffs.push({ x, h, y, vx, vh, vy, life, max: life, from, to, c, c1 });
  }
  /** Something small thrown clear: an empty case, or a spent cartridge. */
  private eject(x: number, h: number, y: number, aim: number, c: number, s: number) {
    const b = this.bit[this.bitN = (this.bitN + 1) % MAX_BITS], a = aim + 1.571 + (Math.random() - 0.5) * 0.5;
    Object.assign(b, { life: 0.8, x, y: h, z: y, vx: Math.cos(a) * 1.7, vz: Math.sin(a) * 1.7, vy: 2.2 + Math.random(), s, c, g: 11 });
  }
  /** Every type of weapon has a flash, a shot and a kick of its own. */
  private shot(e: Extract<GameEvent, { t: 'shot' }>) {
    const who = e.who && this.crew.get(e.who), look = e.look, aim = Math.atan2(e.y1 - e.y0, e.x1 - e.x0), cx = Math.cos(aim), cy = Math.sin(aim);
    if (look === 'arc' || look === 'spit' || look === 'fire' || look === 'heavy') {
      const p: number[] = [], from = who ? who.root.position.y + 0.65 : 0, c = look === 'arc' ? 0x8fd8ff : look === 'fire' ? 0xff7a2a : look === 'spit' ? 0xb8f04a : 0xffffff;
      if (look === 'arc') {
        let px = e.x0, py = e.y0;
        for (let i = 1; i <= 5; i++) { const k = i / 5, j = i < 5 ? 0.25 : 0; const x = e.x0 + (e.x1 - e.x0) * k + (Math.random() - 0.5) * j, y = e.y0 + (e.y1 - e.y0) * k + (Math.random() - 0.5) * j; p.push(px, (from || 2.6) - (i - 1) * 0.35, py, x, (from || 2.6) - i * 0.35, y); px = x; py = y; }
      } else p.push(who ? who.x : e.x0, from || (look === 'heavy' ? 2.6 : 0.9), who ? who.y : e.y0, e.x1, 0.7, e.y1);
      if (look === 'fire') { const k = Math.random(); this.burst(e.x0 + (e.x1 - e.x0) * k, 0.7, e.y0 + (e.y1 - e.y0) * k, 4, Math.random() < 0.5 ? 0xff7a2a : 0xffc23a, 1.6); }
      if (look === 'spit') { this.slug(p[0], p[1], p[2], e.x1, 0.7, e.y1, 'spit'); return; }
      if (look === 'heavy') this.slug(p[0], p[1], p[2], e.x1, 0.7, e.y1, 'heavy');
      if (look === 'arc') this.shots.push({ life: 0.16, max: 0.16, w: 0.075, p, c });
      if (look === 'fire') for (let i = 0; i < 5; i++) { const life = 0.25 + i * 0.03; this.puff(p[0], p[1], p[2], (e.x1 - p[0]) / life, (0.7 - p[1]) / life, (e.y1 - p[2]) / life, life, 0.3, 0.9, 0xffa028, 0xb02a08); }
      this.flares.push({ life: 0.09, x: p[0] + (e.x1 - p[0]) * 0.05, h: p[1], y: p[2] + (e.y1 - p[2]) * 0.05, s: look === 'heavy' ? 2.4 : 1.3, c: look === 'arc' ? 0x8fd8ff : 0xffc860 }, { life: 0.07, x: e.x1, h: 0.75, y: e.y1, s: 0.8, c: look === 'arc' ? 0x8fd8ff : 0xffe0a0 });
      this.light(e.x0, e.y0, look === 'arc' ? 0x8fd8ff : 0xffd27a, 14); return;
    }
    // The end of the barrel: out in front of a person's right hand, or of a building.
    const reach = who ? MUZZLE[look] * who.root.scale.x : look === 'sniper' ? 2 : 1.1, side = who ? 0.31 : 0;
    const x = (who ? who.x : e.x0) + cx * reach + cy * side, y = (who ? who.y : e.y0) + cy * reach - cx * side, h = who ? who.root.position.y + 0.72 : look === 'sniper' ? 3 : look === 'rocket' ? 1.6 : look === 'mortar' ? 1.9 : look === 'flame' ? 1 : 1.3;
    if (who) who.kick = KICK[look];
    const flash = (s: number, c: number, life = 0.07) => this.flares.push({ life, x, h, y, s, c }), hit = (x: number, y: number, s: number, c: number) => this.flares.push({ life: 0.08, x, h: 0.75, y, s, c });
    if (look === 'pistol') {
      flash(1.1, 0xffe08a, 0.06); this.slug(x, h, y, e.x1, 0.7, e.y1, 'pistol'); this.eject(x - cx * 0.5, h, y - cy * 0.5, aim, 0xe8b83a, 0.05); this.light(x, y, 0xffd27a, 8);
    } else if (look === 'assault' || look === 'turret') {
      const s = (Math.random() - 0.5) * 0.35; flash(1 + Math.random() * 0.9, 0xffb040, 0.05); this.puff(x, h, y, cx * 2, 0.4, cy * 2, 0.12, 0.35, 0.7, 0xff9a30, 0x803010);
      this.slug(x, h, y, e.x1 - cy * s, 0.7, e.y1 + cx * s, look); if (who) this.eject(x - cx * 0.7, h, y - cy * 0.7, aim, 0xe8b83a, 0.055); this.light(x, y, 0xffb050, 11);
    } else if (look === 'shotgun') {
      flash(3, 0xffd070, 0.09); this.light(x, y, 0xffc060, 26);
      for (let i = 0; i < 9; i++) { const a = aim + (Math.random() - 0.5) * 0.9, v = 3 + Math.random() * 5; this.puff(x, h, y, Math.cos(a) * v, 0.3, Math.sin(a) * v, 0.16 + Math.random() * 0.1, 0.4, 1, 0xffc060, 0x702808); }
      for (const [ex, ey] of e.ends ?? []) this.slug(x, h, y, ex, 0.55, ey, 'shotgun');
      for (let i = 0; i < 3; i++) this.smoke(x + cx * i * 0.15, h, y + cy * i * 0.15, 0xe8e0dc, 0.06 + Math.random() * 0.08);
      for (const d of [0, 0.12]) this.eject(x - cx * (0.8 + d), h, y - cy * (0.8 + d), aim, 0xd83a2e, 0.085);
    } else if (look === 'sniper') {
      flash(2.6, 0xdff4ff, 0.12); this.light(x, y, 0xcfeaff, 30); this.shake = Math.max(this.shake, 0.05);
      const far = Math.hypot(e.x1 - x, e.y1 - y) + 1.6, tx = x + cx * far, ty = y + cy * far;
      this.shots.push({ life: 0.5, max: 0.5, w: 0.1, p: [x, h, y, tx, 0.6, ty], c: 0x9fdcff }); this.bullet(x, h, y, tx, 0.6, ty, 90, 3, 0.12, 0xffffff);
      for (const [ex, ey] of e.ends ?? []) { hit(ex, ey, 1.7, 0xeaf8ff); this.burst(ex + cx * 0.3, 0.8, ey + cy * 0.3, 7, 0xdfeaff, 4); }
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) this.puff(x, h, y, -cy * s * (2 + i), 0.2, cx * s * (2 + i), 0.16, 0.3, 0.7, 0xcfeaff, 0x304860);
      this.eject(x - cx * 1.2, h, y - cy * 1.2, aim, 0xe8b83a, 0.09);
    } else if (look === 'flame') {
      const far = Math.min(6, Math.hypot(e.x1 - x, e.y1 - y) + 1.2), big = who ? 1 : 1.35; this.light(x + cx * 1.5, y + cy * 1.5, 0xff8a30, 16);
      this.jets.set(who ? e.who! : `${e.x0},${e.y0}`, { x, h, y, aim, far, big, left: 0.2 });
      if (Math.random() < 0.5) this.smoke(e.x1, 1, e.y1, 0x6a5c5c, 0.12);
    } else if (look === 'rocket') {
      flash(2, 0xffc060, 0.12); this.light(x, y, 0xffb050, 20);
      // The back of the tube blows out as well.
      const bx = x - cx * reach * 1.4, by = y - cy * reach * 1.4;
      for (let i = 0; i < 8; i++) { const a = aim + Math.PI + (Math.random() - 0.5) * 0.7, v = 2 + Math.random() * 4; this.puff(bx, h, by, Math.cos(a) * v, 0.3, Math.sin(a) * v, 0.2, 0.4, 1, 0xffb050, 0x702808); this.smoke(bx + Math.cos(a) * 0.5, h, by + Math.sin(a) * 0.5, 0xc8c0c4, 0.13); }
    } else { flash(2.2, 0xffc060, 0.1); this.light(x, y, 0xffb050, 16); for (let i = 0; i < 7; i++) this.smoke(x + (Math.random() - 0.5) * 0.4, h + 0.2, y + (Math.random() - 0.5) * 0.4, 0xb8b0b4, 0.16); }
  }
  private drawJets(dt: number) {
    for (const [id, j] of this.jets) {
      if ((j.left -= dt) <= 0) { this.jets.delete(id); continue; }
      for (let n = dt * 85 + Math.random(); n > 1; n--) {
        const a = j.aim + (Math.random() - 0.5) * 0.5, life = 0.3 + Math.random() * 0.2, v = j.far / life * (0.8 + Math.random() * 0.25), late = Math.random() * dt, sink = (0.55 - j.h) / life * 0.9;
        this.puff(j.x + Math.cos(a) * v * late, j.h + sink * late, j.y + Math.sin(a) * v * late, Math.cos(a) * v, sink + Math.random() * 0.8, Math.sin(a) * v, life, 0.28 * j.big, 1.25 * j.big, Math.random() < 0.65 ? 0xffa028 : 0xffe070, 0xb02a08);
      }
      this.flares.push({ life: 0.02, x: j.x, h: j.h, y: j.y, s: 0.8 + Math.random() * 0.4, c: 0xffc850 });
    }
  }
  private light(x: number, y: number, c: number, n: number) { if (n < this.flash.intensity) return; this.flash.position.set(x, 2, y); this.flash.color.setHex(c); this.flash.intensity = n; }
  /** Rockets and mortar shells in the air, with a trail behind them. */
  private drawShells(game: Game, dt: number) {
    const seen = new Set<number>();
    for (const s of game.shells) {
      seen.add(s.id); let m = this.shells.get(s.id);
      if (!m) { m = Object.assign(new THREE.Mesh(geo(`shell${s.kind}`, SHELL_PARTS[s.kind]), material), { castShadow: true }); this.scene.add(m); this.shells.set(s.id, m); const a = s.by in PEOPLE ? this.crew.get(s.by as Who) : null; m.userData.h = a ? a.root.position.y + 0.85 : 1.6; }
      const at = (k: number) => { const h = m!.userData.h as number; return V.set(s.x0 + (s.x1 - s.x0) * k, h + (0.5 - h) * k + Math.sin(k * Math.PI) * (s.kind === 'mortar' ? 5.5 : 0.5), s.y0 + (s.y1 - s.y0) * k); }, k = s.kind === 'mortar' ? s.k : Math.min(1, 0.08 + s.k * 0.92);
      const b = at(Math.min(1, k + 0.02)).clone(), p = at(k); m.position.copy(p); m.quaternion.setFromUnitVectors(RIGHT, b.sub(p).normalize());
      const back = RIGHT.clone().applyQuaternion(m.quaternion).multiplyScalar(-0.4).add(m.position);
      if (s.kind === 'rocket') { this.puff(back.x, back.y, back.z, 0, 0, 0, 0.12, 0.9, 0.3, 0xffd070, 0xff5a10); if (Math.random() < dt * 60) this.smoke(back.x, back.y, back.z, 0xd8d2d4, 0.13); } else if (Math.random() < dt * 30) this.smoke(back.x, back.y, back.z, 0x9a9298, 0.09);
    }
    for (const [id, m] of this.shells) if (!seen.has(id)) { this.scene.remove(m); this.shells.delete(id); }
  }

  /** Sends a dead zombie flying: back the way it came, or away from the blast that did it. */
  private fling(a: Actor, x: number, y: number, blast?: { x: number; y: number }) {
    const back = -a.root.rotation.y + Math.PI, aim = blast ? Math.atan2(y - blast.y, x - blast.x) : back + (Math.random() - 0.5) * 0.7, power = (blast ? 4.2 : 1.9) * (a.big ? 0.3 : 1) * (0.8 + Math.random() * 0.4);
    return { a, t: 0, vx: Math.cos(aim) * power, vy: Math.sin(aim) * power, up: a.big ? 1.5 : blast ? 6 : 3.4, h: 0, turn: (Math.random() - 0.5) * (blast ? 9 : 3), down: false };
  }

  handle(events: GameEvent[]) {
    const blasts = events.filter(e => e.t === 'boom');
    for (const e of events) {
      if (e.t === 'shot') this.shot(e);
      if (e.t === 'boom') {
        const m = new THREE.Mesh(BOOM, new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, depthWrite: false }));
        m.position.set(e.x, 0.3, e.y); this.scene.add(m); this.booms.push({ m, t: 0, r: e.r });
        this.burst(e.x, 0.4, e.y, 14, 0x8a6a48, 5); this.flares.push({ life: 0.22, x: e.x, h: 0.9, y: e.y, s: e.r * 3.2, c: 0xffa040 }); for (let i = 0; i < 9; i++) this.smoke(e.x + (Math.random() - 0.5) * e.r, 0.4, e.y + (Math.random() - 0.5) * e.r, i % 3 ? 0xa8a0ac : 0xffa040, 0.16 + Math.random() * 0.16); this.shake = Math.max(this.shake, 0.1);
        // Bits of fire thrown out, and a burnt patch that fades.
        for (let i = 0; i < 10; i++) { const a = Math.random() * 6.3, v = e.r * (1.5 + Math.random() * 2.5); this.puff(e.x, 0.6, e.y, Math.cos(a) * v, 1 + Math.random() * 2.5, Math.sin(a) * v, 0.3 + Math.random() * 0.2, 0.9, 0.2, 0xffc050, 0xc03008); }
        const scar = new THREE.Mesh(SCAR, new THREE.MeshBasicMaterial({ color: 0x1c120c, map: this.soft, transparent: true, depthWrite: false, fog: false })); scar.position.set(e.x, 0.04 + Math.random() * 0.005, e.y); scar.scale.setScalar(e.r * 0.7); this.scene.add(scar); this.scars.push({ m: scar, t: 5 }); if (this.scars.length > 16) this.scars[0].t = 0;
      }
      if (e.t === 'power') { const a = this.crew.get(e.who); this.burst(e.x, (a?.root.position.y ?? 1) + 1, e.y, 26, 0xffe45a, 4); }
      if (e.t === 'boss') { this.shake = 0.5; this.burst(e.x, 0.4, e.y, 40, 0x6b5a45, 6); }
      if (e.t === 'leap') this.burst(e.x, 0.2, e.y, 8, 0xa08a60, 2);
      if (e.t === 'hit') this.burst(e.x, 0.8, e.y, 2, 0x8ed04a, 2.4);
      if (e.t === 'die') {
        const a = this.zombies.get(e.id);
        if (a) { this.zombies.delete(e.id); a.mat.emissiveIntensity = 0; this.dying.push(this.fling(a, e.x, e.y, blasts.find(b => Math.hypot(b.x - e.x, b.y - e.y) < b.r + 0.6))); }
        if (a?.big) { this.burst(e.x, 1.5, e.y, 60, 0xffd25a, 7); this.shake = 0.6; }
        this.burst(e.x, 0.7, e.y, 7, 0x8ed04a, 3.4); this.burst(e.x, 0.6, e.y, 5, 0x5a7a3a, 2.6); this.flares.push({ life: 0.1, x: e.x, h: 0.8, y: e.y, s: 2, c: 0xfff0c0 });
      }
      if (e.t === 'smash') { const o = this.built.get(e.id); if (o) o.jolt = 1; this.burst(e.x, 0.6, e.y, e.dead ? 26 : 4, 0x9a744a, e.dead ? 4 : 2); if (e.dead) this.shake = 0.25; }
      if (e.t === 'levelup') this.flares.push({ life: 0.4, x: e.x, h: 1.2, y: e.y, s: 5, c: 0xffd25a });
      if (e.t === 'levelup') this.burst(e.x, 1, e.y, 34, 0xffd25a, 4);
    }
  }

  // ---------------------------------------------------------------- frame

  render(game: Game, dt: number, cursor: BuildCursor | null, hint: Building | null, picked: Building[], who: Survivor | null = null, aim: { what: Toss; x: number; y: number } | null = null) {
    this.time += dt; sway.value = this.time; this.pace();
    this.syncBuildings(game);

    const season = SEASONS[chapterOf(game.day) - 1], turn = 1 - Math.exp(-dt * 0.8);
    this.show += ((cursor || this.planning ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 9)); this.lawn.opacity = this.show; for (const e of this.kerb) e.visible = this.show > 0.3;
    // Grass goes blue in the dark, whatever the season.
    for (const m of [this.ground, this.lawn]) { m.color.lerp(COL.setHex(season.ground).lerp(COL2.setHex(0x86a6d8), this.dim * 0.75), 1 - Math.exp(-dt * 2)); m.emissive.lerp(COL.setHex(season.glow), turn); }
    foliage.color.lerp(COL.setHex(season.tree), turn);

    // Warm by day, blue by night, easing between the two.
    this.dim += ((game.dark ? 1 : 0) - this.dim) * (1 - Math.exp(-dt * 1.1));
    const dusk = this.dim, glow = (1 - Math.abs(dusk * 2 - 1)) ** 1.5; this.red += ((game.dark && game.omen === 'moon' ? 1 : 0) - this.red) * (1 - Math.exp(-dt * 1.6));
    const mix = (a: number, b: number) => COL.setHex(a).lerp(new THREE.Color(b), dusk);
    this.sun.color.copy(mix(0xffeccc, 0xa4bcff)); this.sun.intensity = 3.1 - dusk * 1.5; night.value = dusk;
    this.sky.color.copy(mix(0xdcecff, 0x8098f0)); this.sky.groundColor.copy(mix(0xb0a8a0, 0x3a4a8a)); this.sky.intensity = 1.75 + dusk * 0.6;
    (this.scene.fog as THREE.Fog).color.copy(mix(0xa8d49a, 0x16294a)); this.scene.background = (this.scene.fog as THREE.Fog).color;
    // The sun goes down orange and comes up pink.
    if (glow > 0.01) { this.sun.color.lerp(COL.setHex(game.dark ? 0xff8a3c : 0xff9a7a), glow * 0.85); this.sky.color.lerp(COL.setHex(0xffb0a0), glow * 0.45); (this.scene.fog as THREE.Fog).color.lerp(COL.setHex(0xe89a6a), glow * 0.5); }
    // A red moon colours everything.
    if (this.red > 0.01) { const r = this.red * 0.6; this.sun.color.lerp(COL.setHex(0xff5a9a), r); this.sky.color.lerp(COL.setHex(0xc050c8), r); this.sky.groundColor.lerp(COL.setHex(0x5a2a6a), r); (this.scene.fog as THREE.Fog).color.lerp(COL.setHex(0x4a1626), r); }
    this.torch.intensity = dusk * 24; this.fire.intensity = 6 + dusk * 14 + Math.sin(this.time * 9) * 1.5;
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 160);

    // The mast carries a searchlight that follows the closest zombie.
    const mast = game.center(game.core);
    const near = game.zombies.reduce<{ x: number; y: number; d: number } | null>((a, z) => { const d = Math.hypot(z.x - mast.x, z.y - mast.y); return !a || d < a.d ? { x: z.x, y: z.y, d } : a; }, null);
    V.set(near ? near.x : mast.x + Math.cos(this.time * 0.4) * 12, 0, near ? near.y : mast.y + Math.sin(this.time * 0.4) * 12);
    this.fire.position.set(mast.x, 3, mast.y); this.torch.position.set(mast.x + 0.7, 5, mast.y - 0.7); this.torch.target.position.lerp(V, 1 - Math.exp(-dt * 2.5));

    this.watch(game, dt, cursor?.moving ?? [], who);
    const seen = new Set<number>();
    for (const z of game.zombies) {
      seen.add(z.id);
      let a = this.zombies.get(z.id);
      if (!a) { a = makeActor(z.kind); a.big = z.kind === 'boss'; a.x = z.x; a.y = z.y; this.scene.add(a.root); this.zombies.set(z.id, a); }
      this.pose(a, z.x, z.y, z.face, dt, { zombie: true, wind: z.wind > 0 ? 1 : 0, hurt: z.hurt });
      const many = game.zombies.length > 24; for (const m of [a.legL, a.legR, a.armL, a.armR]) m.castShadow = !many;
      if (z.cold && !z.hurt) { a.mat.emissive.setHex(0x4ab8ff); a.mat.emissiveIntensity = 0.6; }
      if (z.burn) { if (!z.hurt) { a.mat.emissive.setHex(0xff6a10); a.mat.emissiveIntensity = 0.45 + Math.sin(this.time * 18 + z.id) * 0.2; } const big = z.kind === 'boss' ? 2.4 : z.kind === 'brute' ? 1.5 : 1; if (Math.random() < dt * 16) this.puff(z.x + (Math.random() - 0.5) * 0.4 * big, 0.3 + Math.random() * 0.8 * big, z.y + (Math.random() - 0.5) * 0.4 * big, 0, 1.6, 0, 0.35, 0.65 * big, 0.2, 0xffb030, 0xd03808); }
      if (z.kind === 'jammer' && Math.random() < dt * 2.2) this.flares.push({ life: 0.5, x: z.x, h: 1.5, y: z.y, s: 2.6, c: 0xb06aff });
      if (z.leap?.dig) { const k = z.leap.k; a.root.position.y = -Math.min(1, Math.min(k, 1 - k) * 7) * 1.25; if (Math.random() < dt * 26) this.burst(z.x, 0.15, z.y, 3, 0x8a5c34, 1.6); }
      else if (z.leap) { a.root.position.y = Math.sin(z.leap.k * Math.PI) * 2.1; a.root.rotation.z = -0.5 + z.leap.k * 0.7; }
    }
    for (const [id, a] of this.zombies) if (!seen.has(id)) { this.scene.remove(a.root); this.zombies.delete(id); }
    this.dying = this.dying.filter(d => {
      d.t += dt; const m = d.a.root;
      if (!d.down) {
        d.up -= dt * 15; d.h += d.up * dt; m.rotation.y += d.turn * dt;
        // It bounces once, then stays put.
        if (d.h < 0) { d.h = 0; if (d.up < -2.6) { d.up *= -0.35; d.vx *= 0.45; d.vy *= 0.45; } else { d.up = d.vx = d.vy = 0; d.down = true; } this.dust(m.position.x, m.position.z, 0.25, d.a.big ? 9 : 4, 0xb8a888); }
        m.position.x += d.vx * dt; m.position.z += d.vy * dt;
      }
      m.rotation.z = Math.min(Math.PI / 2, d.t * 5.5); m.position.y = 0.14 + d.h - Math.max(0, d.t - 1.5) * 0.5;
      const flop = Math.sin(d.t * 16) * Math.max(0, 0.7 - d.t); d.a.armL.rotation.z = 2.4 + flop; d.a.armR.rotation.z = 2 - flop; d.a.legL.rotation.z = flop; d.a.legR.rotation.z = -flop;
      if (d.t > 2.4) { this.dust(m.position.x, m.position.z, 0.2, 3, 0xa8b898); this.scene.remove(m); return false; }
      return true;
    });
    this.scars = this.scars.filter(s => { s.t -= dt; (s.m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.8, s.t * 0.25); if (s.t > 0) return true; this.scene.remove(s.m); (s.m.material as THREE.Material).dispose(); return false; });
    this.booms = this.booms.filter(b => {
      b.t += dt * 3.5; b.m.scale.setScalar(b.r * Math.sqrt(Math.min(1, b.t)));
      (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - b.t * 0.75);
      if (b.t < 1) return true;
      this.scene.remove(b.m); (b.m.material as THREE.Material).dispose(); return false;
    });

    this.drawLamps(game); this.drawBeams(game, dt); this.drawShells(game, dt); this.drawJets(dt); this.drawBits(dt); this.drawHaze(dt); this.drawShots(dt); this.drawBars(game);
    for (const o of this.built.values()) {
      const b = o.b, s = BUILDINGS[b.kind].size;
      if (o.head) o.head.rotation.y = -b.aim;
      o.pop = Math.max(0, o.pop - dt * 2.6); o.jolt = Math.max(0, o.jolt - dt * 4);
      const p = Math.min(1, o.pop), hop = p < 1 ? Math.sin((1 - p) * 11) * p * 0.3 : 0, c = game.center(b);
      o.mesh.scale.set(o.scale * (1 - hop * 0.45), o.scale * (1 + hop) * (b.doing && game.running ? 0.97 + Math.sin(this.time * 7 + b.id) * 0.03 : 1), o.scale * (1 - hop * 0.45));
      if (o.drop) { o.drop = Math.max(0, o.drop - dt * 6); o.mesh.position.y = o.drop ** 2 * 1.1; if (!o.drop) this.dust(c.x, c.y, s * 0.5, isLine(b.kind) ? 2 : 8); }
      o.mesh.position.x = c.x + Math.sin(this.time * 70) * o.jolt * 0.06;
      if (b.hp > 0) {
        const left = b.hp / maxHp(b.kind, b.level), look = scorched[left < 0.33 ? 2 : left < 0.66 ? 1 : 0];
        for (const m of o.mesh.children) (m as THREE.Mesh).material = look;
        if (left < 0.5 && !isLine(b.kind) && Math.random() < dt * 9) this.smoke(b.x + s * (0.3 + Math.random() * 0.4), 1.3, b.y + s * (0.3 + Math.random() * 0.4), left < 0.25 && Math.random() < 0.4 ? 0xff8a3a : 0x8d8780, 0.12 + Math.random() * 0.1);
      }
      if (b.doing && game.running && Math.random() < dt * 9) this.burst(b.x + Math.random() * s, 1, b.y + Math.random() * s, 1, 0xffd25a, 1.5);
    }
    for (const { w, at } of this.wild.values()) if (w.total && game.running) this.plantWild(w, at, Math.sin(this.time * 16) * 0.05);
    // The stove is always on.
    if (Math.random() < dt * 2.2) this.wisp(mast.x - 0.5, 2.7, mast.y - 0.5, 0.25, 0.75, -0.2, 2.6, 0.3, 1, 0.34, 0xf4efe6);
    if (game.dark) for (const b of game.buildings) if (b.kind === 'keg' && b.hp > 0 && Math.random() < dt * 7) this.burst(b.x + 0.46, 0.95, b.y + 0.5, 1, 0xffd25a, 1);
    const coming = game.dark ? game.wave < WAVES.length ? game.sides[game.wave] : [] : game.sides[0];
    this.arrows.forEach((a, i) => { a.visible = coming.includes(i); (a.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(this.time * 3) * 0.25; });
    this.drawCursor(game, cursor, hint, picked);
    this.drawPads(game, who); this.drawWatch(game, !!who); this.drawGrass(game, cursor); this.drawWeather(game, dt);
    for (const f of game.fires) if (Math.random() < dt * 40) { const a = Math.random() * 6.3, d = Math.sqrt(Math.random()) * f.r; this.smoke(f.x + Math.cos(a) * d, 0.2, f.y + Math.sin(a) * d, Math.random() < 0.6 ? 0xff8a2a : 0xffd23a, 0.22 + Math.random() * 0.14); }
    if (aim) { this.ring.visible = true; this.ring.position.set(aim.x, 0.08, aim.y); this.ring.scale.setScalar(TOSSES[aim.what].r || 1.2); }

    this.focus.x = Math.max(8, Math.min(SIZE - 8, this.focus.x)); this.focus.y = Math.max(8, Math.min(SIZE - 8, this.focus.y));
    this.focus.zoom = Math.max(0.55, Math.min(2.4, this.focus.zoom));
    const ease = dt ? 1 - Math.exp(-dt * 12) : 1;
    this.look.lerp(V.set(this.focus.x, 0, this.focus.y), ease); this.zoom += (this.focus.zoom - this.zoom) * ease;
    this.shake = Math.max(0, this.shake - dt);
    this.camera.position.copy(CAMERA).multiplyScalar(this.zoom).add(this.look).add(V.set((Math.random() - 0.5) * this.shake, 0, (Math.random() - 0.5) * this.shake));
    this.camera.lookAt(this.look.x, 0, this.look.z);
    const fog = this.scene.fog as THREE.Fog; { const thick = game.weather === 'fog' ? 0.62 : 1; fog.near = 26 * this.zoom * thick; fog.far = 62 * this.zoom * thick; }
    const sx = Math.round(this.look.x), sz = Math.round(this.look.z);
    this.sun.position.set(sx - 14, 30, sz + 9); this.sun.target.position.set(sx, 0, sz);
    this.renderer.render(this.scene, this.camera);
  }

  private put(m: THREE.InstancedMesh, i: number, x: number, h: number, y: number, sx: number, sy: number, sz: number, color: number, q = Q.identity()) {
    m.setMatrixAt(i, M.compose(V.set(x, h, y), q, S.set(sx, sy, sz)));
    m.setColorAt(i, COL.setHex(color));
  }
  private done(m: THREE.InstancedMesh, n: number) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  private drawBits(dt: number) {
    let n = 0;
    for (const b of this.bit) {
      if (b.life <= 0) continue;
      b.life -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
      if (b.g < 0) b.s += dt * 0.12;
      const s = b.s * Math.min(1, b.life * 3.2);
      if (b.y < 0.04) { b.y = 0.04; b.vx = b.vz = b.vy = 0; }
      this.put(this.bits, n++, b.x, b.y, b.z, s, s, s, b.c);
    }
    this.done(this.bits, n);
  }
  private drawShots(dt: number) {
    let n = 0, f = 0;
    this.shots = this.shots.filter(s => (s.life -= dt) > 0);
    for (const s of this.shots) for (let i = 0; i + 5 < s.p.length && n < 700; i += 6) {
      const dx = s.p[i + 3] - s.p[i], dy = s.p[i + 4] - s.p[i + 1], dz = s.p[i + 5] - s.p[i + 2], long = Math.hypot(dx, dy, dz) || 0.01, w = s.w * Math.min(1, s.life / s.max * 1.4);
      Q.setFromUnitVectors(V.set(1, 0, 0), S.set(dx / long, dy / long, dz / long));
      this.tracers.setMatrixAt(n, M.compose(V.set(s.p[i] + dx / 2, s.p[i + 1] + dy / 2, s.p[i + 2] + dz / 2), Q, S.set(long, w, w))); this.tracers.setColorAt(n++, COL.setHex(s.c));
    }
    this.rounds = this.rounds.filter(s => (s.t += dt) < s.time);
    for (const s of this.rounds) {
      if (n >= 700) break;
      const far = Math.hypot(s.x1 - s.x, s.h1 - s.h, s.y1 - s.y) || 0.01, k = Math.max(0, s.t / s.time), k0 = Math.max(0, k - s.long / far), long = Math.max(0.12, (k - k0) * far), m = (k + k0) / 2;
      Q.setFromUnitVectors(V.set(1, 0, 0), S.set((s.x1 - s.x) / far, (s.h1 - s.h) / far, (s.y1 - s.y) / far));
      this.tracers.setMatrixAt(n, M.compose(V.set(s.x + (s.x1 - s.x) * m, s.h + (s.h1 - s.h) * m, s.y + (s.y1 - s.y) * m), Q, S.set(long, s.w, s.w))); this.tracers.setColorAt(n++, COL.setHex(s.c));
    }
    let b = 0, r = 0;
    this.slugs = this.slugs.filter(s => {
      if ((s.t += dt) < s.time) return true;
      this.flares.push({ life: 0.08, x: s.x1, h: s.h1, y: s.y1, s: s.k.hit, c: s.k.glow }); if (s.k.lob) this.burst(s.x1, 0.8, s.y1, 6, s.k.c, 2); return false;
    });
    for (const s of this.slugs) {
      const k = s.t / s.time, dx = s.x1 - s.x, dy = s.y1 - s.y, dh = s.h1 - s.h, x = s.x + dx * k, y = s.y + dy * k, h = s.h + dh * k + Math.sin(k * Math.PI) * s.k.lob, far = Math.hypot(dx, dh, dy) || 0.01;
      Q.setFromUnitVectors(V.set(1, 0, 0), S.set(dx / far, dh / far, dy / far));
      const { long, w, c, round } = s.k, i = round ? r++ : b++;
      this.put(round ? this.balls : this.bullets, i, x, h, y, long, w, w, c, Q); this.put(round ? this.ballRims : this.bulletRims, i, x, h, y, long + 0.075, w + 0.075, w + 0.075, 0xffffff, Q);
    }
    this.done(this.bullets, b); this.done(this.balls, r); this.done(this.bulletRims, b); this.done(this.ballRims, r);
    Q.identity(); this.done(this.tracers, n);
    this.flares = this.flares.filter(l => (l.life -= dt) > 0);
    for (const l of this.flares) { if (f > 430) break; const s = l.s * (0.7 + Math.min(0.5, l.life * 3)); /* Held up off the ground, which would cut it off in a straight line. */ this.put(this.sparks, f++, l.x, Math.max(l.h, s * 0.32), l.y, s, s, 1, l.c, this.camera.quaternion); }
    this.puffs = this.puffs.filter(p => (p.life -= dt) > 0);
    for (const p of this.puffs) {
      p.x += p.vx * dt; p.h = Math.max(0.15, p.h + p.vh * dt); p.y += p.vy * dt;
      const k = 1 - p.life / p.max, s = p.from + (p.to - p.from) * k, fade = Math.min(1, (1 - k) * 2.2);
      this.put(this.sparks, f, p.x, p.h, p.y, s, s, 1, 0, this.camera.quaternion); this.sparks.setColorAt(f++, COL.setHex(p.c).lerp(COL2.setHex(p.c1), k).multiplyScalar(fade * 0.8));
    }
    // Fireflies by night and drifting seeds by day, each on its own slow loop.
    for (let i = 0; i < 64; i++) {
      const a = (i * 0.618) % 1, b = (i * 0.381 + 0.13) % 1, t = this.time * 0.22 + i * 1.7, beat = Math.max(0, Math.sin(this.time * 1.4 + i * 2.1)), s = (0.1 + 0.26 * this.dim) * (this.dim > 0.5 ? beat : 0.6);
      if (s > 0.03) this.put(this.sparks, f++, a * SIZE + Math.sin(t) * 1.6, 0.9 + b * 1.4 + Math.sin(t * 1.7) * 0.4, b * SIZE + Math.cos(t * 0.8) * 1.6, s, s, 1, this.dim > 0.5 ? 0xd8ff6a : 0xfff4c0, this.camera.quaternion);
    }
    this.done(this.sparks, f);
  }
  private drawBars(game: Game) {
    let n = 0;
    const bar = (x: number, h: number, y: number, w: number, k: number, c: number) => {
      if (n + 3 > MAX_BARS) return;
      const tall = Math.min(0.2, 0.09 + w * 0.08);
      this.put(this.bars, n++, x, h, y, w + 0.12, tall + 0.12, 1, 0x0f1f28, this.camera.quaternion);
      this.put(this.bars, n++, x + 0.01, h, y + 0.01, w, tall, 1, 0x47606c, this.camera.quaternion);
      // Across the screen is along the diagonal of the grid.
      const left = w * (1 - k) / 2 * Math.SQRT1_2;
      this.put(this.bars, n++, x - left + 0.02, h, y + left + 0.02, w * k, tall, 1, c, this.camera.quaternion);
    };
    for (const z of game.zombies) if (z.hp < z.max || z.kind === 'boss') bar(z.x, z.kind === 'boss' ? 3.6 : z.kind === 'brute' ? 2.1 : 1.6, z.y, z.kind === 'boss' ? 2.2 : 0.7, z.hp / z.max, 0xd6452f);
    for (const b of game.buildings) {
      if (b.hp <= 0 && !b.doing || isFlat(b.kind)) continue;
      const max = maxHp(b.kind, b.level), c = game.center(b), w = Math.min(1.5, BUILDINGS[b.kind].size * 0.6), h = isLine(b.kind) ? 1.6 : b.level < 1 ? 1.9 : b.kind === 'core' ? 3.6 : b.kind === 'farm' ? 1.7 : b.kind === 'barge' || b.kind === 'juke' || b.kind === 'flood' ? 2.1 : 2.9;
      if (b.hp < max && b.hp > 0) bar(c.x, h, c.y, w, b.hp / max, b.hp < max * 0.3 ? 0xff6a3a : 0x8ee04a);
      if (b.doing) bar(c.x, h + 0.35, c.y, w, 1 - b.work / b.total, 0xffb52a);
    }
    for (const w of game.wild) if (w.total) { const s = WILD[w.kind].size; bar(w.x + s / 2, 2, w.y + s / 2, 1, 1 - w.left / w.total, 0xffc23a); }
    this.done(this.bars, n);
  }

  private drawBeams(game: Game, dt: number) {
    const lit = game.dark ? game.buildings.filter(b => b.kind === 'flood' && game.works(b)) : [], spots = game.dark ? game.guard.filter(c => c.watch) : [];
    const more = (list: THREE.Mesh[], n: number, g: () => THREE.BufferGeometry, color: number, opacity: number) => { while (list.length < n) { const m = new THREE.Mesh(g().rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, map: list === this.beams ? this.pool : null, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.scene.add(m); list.push(m); } };
    more(this.beams, lit.length, () => new THREE.CircleGeometry(1, 56), 0xcfe4ff, 0.26); more(this.marks, spots.length, () => new THREE.RingGeometry(0.88, 1, 40), 0xffd23a, 0.9);
    this.beams.forEach((m, i) => { const b = lit[i]; m.visible = !!b; if (b) { m.position.set(b.x + 0.5, 0.055 + i * 0.001, b.y + 0.5); m.scale.setScalar(FLOOD.range); } });
    this.marks.forEach((m, i) => { const w = spots[i]?.watch; m.visible = !!w; if (w) { m.position.set(w.x, 0.09, w.y); m.scale.setScalar(1.1 + Math.sin(this.time * 4) * 0.12); } });
    // Notes float out of a jukebox while it plays.
    if (game.dark) for (const b of game.buildings) if (b.kind === 'juke' && b.hp > 0 && Math.random() < dt * 5) this.note(b.x + 0.2 + Math.random() * 0.6, 1.3, b.y + 0.2 + Math.random() * 0.6, [0xff7ab0, 0xffd23a, 0x6af0c0, 0x8fe8ff][Math.floor(Math.random() * 4)]);
  }
  private drawLamps(game: Game) {
    const lit = game.zombies.filter(z => z.lamp && z.hp > 0);
    while (this.lamps.length < lit.length) {
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 1), new THREE.MeshBasicMaterial({ color: 0xffb52e, fog: false }));
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      this.scene.add(bulb, pool); this.lamps.push({ bulb, pool });
    }
    this.lamps.forEach(({ bulb, pool }, i) => {
      const z = lit[i]; bulb.visible = pool.visible = !!z; if (!z) return;
      // It turns red, and the light tightens, while everyone is aiming at it.
      const on = game.mark?.z === z, beat = Math.sin(this.time * (on ? 12 : 4));
      bulb.position.set(z.x, 1.75 + beat * 0.05, z.y); bulb.scale.setScalar(1 + beat * 0.12); (bulb.material as THREE.MeshBasicMaterial).color.setHex(on ? 0xff5a3a : 0xffb52e);
      pool.position.set(z.x, 0.05, z.y); pool.scale.setScalar((on ? 1.5 : 2) + beat * 0.08);
      const m = pool.material as THREE.MeshBasicMaterial; m.color.setHex(on ? 0xff4a2e : 0xffb43a); m.opacity = on ? 0.75 : 0.5;
    });
  }
  /** Circles on every place to stand, and light round everyone who is up there. */
  private drawWatch(game: Game, choosing: boolean) {
    let n = 0, p = 0;
    if (choosing) for (const b of game.buildings) {
      if (!ROOFS[b.kind] || !game.works(b)) continue;
      const roof = ROOF[b.kind]!, c = game.center(b), on = game.on(b).length;
      for (let i = on; i < ROOFS[b.kind]!; i++) this.put(this.spots, n++, c.x + roof.at[i][0], roof.h + 0.25, c.y + roof.at[i][1], 1, 1, 1, 0xffd86a, this.camera.quaternion);
    }
    this.done(this.spots, n);
    if (game.dark) for (const c of game.guard) {
      let m = this.pools[p];
      if (!m) { m = this.pools[p] = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc488, map: this.pool, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.scene.add(m); }
      p++;
      m.visible = !c.go; m.position.set(c.x, 0.03 + p * 0.0006, c.y); m.scale.setScalar(game.reach(c));
      (m.material as THREE.MeshBasicMaterial).opacity = this.dim * (0.17 - this.red * 0.08) / (game.crew.length / 2) ** 0.7;
    }
    for (; p < this.pools.length; p++) this.pools[p].visible = false;
  }
  /** Everything big stands on its own patch of worn earth. */
  private drawGrass(game: Game, cursor: BuildCursor | null) {
    const hidden = cursor?.moving ?? []; let n = 0;
    // What is being placed stands on a bright tile: green where it fits, red where it does not.
    for (const p of cursor?.spots ?? []) { if (n > 100) break; const s = BUILDINGS[p.kind].size; this.put(this.grass, n++, p.x + s / 2, 0.05, p.y + s / 2, s * 0.96, 1, s * 0.96, cursor!.ok ? 0x3aff3a : 0xff3a20); }
    for (const b of game.buildings) { if (isLine(b.kind) || hidden.includes(b) || n > 118) continue; const c = game.center(b), s = BUILDINGS[b.kind].size + (b.kind === 'core' ? 1 : BUILDINGS[b.kind].size > 1 ? 0.6 : 0.1); this.put(this.grass, n++, c.x, 0.018 + n * 0.0001, c.y, s, 1, s, game.dark ? 0xd8c4a0 : 0xe6c890); }
    // A dark edge close in round each one, over everybody's paths.
    for (const b of game.buildings) { if (isFlat(b.kind) || isLine(b.kind) || BUILDINGS[b.kind].size < 2 || hidden.includes(b) || n > 236) continue; const c = game.center(b), s = BUILDINGS[b.kind].size * fit(b.kind)[0] * 1.2 + 0.12; this.put(this.grass, n++, c.x, 0.035, c.y, s, 1, s, 0x6e4c30); }
    this.done(this.grass, n);
  }
  private drawWeather(game: Game, dt: number) {
    const w = game.weather, wet = w === 'rain' || w === 'storm', n = wet ? 260 : w === 'snow' ? 200 : 0;
    for (let i = 0; i < n; i++) {
      // Each drop runs its own loop through the view.
      const a = (i * 0.618) % 1, b = (i * 0.381 + i * i * 0.013) % 1, k = (this.time * (wet ? 1.9 : 0.16) * (0.8 + a * 0.4) + b) % 1, r = 17 * this.zoom;
      this.put(this.fall, i, this.look.x + (a - 0.5) * 2 * r + (wet ? 0 : Math.sin(this.time + i) * 0.5), (1 - k) * 13, this.look.z + (b - 0.5) * 2 * r, wet ? 0.025 : 0.1, wet ? 0.7 : 0.1, wet ? 0.025 : 0.1, wet ? 0xbfe0ff : 0xffffff);
    }
    this.done(this.fall, n);
    if (w === 'storm' && Math.random() < dt * 0.12) { this.flash.position.set(this.look.x, 9, this.look.z); this.flash.color.setHex(0xdfe8ff); this.flash.intensity = 60; }
  }

  /** With a survivor selected: their reach, and every roof they could go to. */
  private drawPads(game: Game, who: Survivor | null) {
    const roofs = who ? game.buildings.filter(b => b.id !== who.post && game.hasRoom(b)) : [];
    while (this.pads.length < roofs.length) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, depthWrite: false })); this.scene.add(m); this.pads.push(m); }
    this.pads.forEach((m, i) => {
      const b = roofs[i]; m.visible = !!b; if (!b) return;
      const c = game.center(b); m.position.set(c.x, 0.05, c.y); m.scale.setScalar(BUILDINGS[b.kind].size + 0.7); (m.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(this.time * 5) * 0.2;
    });
    if (who) { this.ring.visible = true; this.ring.position.set(who.x, 0.06, who.y); this.ring.scale.setScalar(game.reach(who)); }
  }
  private drawCursor(game: Game, c: BuildCursor | null, hint: Building | null, picked: Building[]) {
    this.grid.visible = !!c || this.planning;
    this.ring.visible = false; for (const g of this.ghosts) g.visible = false;
    for (const o of this.built.values()) o.mesh.visible = !c?.moving.includes(o.b);
    this.hint.visible = !!hint;
    if (hint) { const p = game.center(hint); this.hint.position.set(p.x, 0.05, p.y); this.hint.scale.setScalar(BUILDINGS[hint.kind].size + 0.6); (this.hint.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(this.time * 5) * 0.3; }
    const ring = (kind: Kind, x: number, y: number) => {
      const far = isGun(kind) ? GUNS[kind].range : kind === 'mender' ? MEND.range : kind === 'juke' ? JUKE.range : kind === 'flood' ? FLOOD.range : 0;
      if (!far) return;
      this.ring.visible = true; this.ring.position.set(x, 0.06, y); this.ring.scale.setScalar(far);
    };
    const show = !!picked.length && !c;
    if (show) {
      const wide = 0.09, out = 0.06 + Math.sin(this.time * 5) * 0.03, end = (b: Building) => BUILDINGS[b.kind].size;
      const x0 = Math.min(...picked.map(b => b.x)) - out, y0 = Math.min(...picked.map(b => b.y)) - out, x1 = Math.max(...picked.map(b => b.x + end(b))) + out, y1 = Math.max(...picked.map(b => b.y + end(b))) + out;
      this.frame.forEach((f, i) => { f.position.set(i === 0 ? x0 : i === 1 ? x1 : (x0 + x1) / 2, 0.07, i === 2 ? y0 : i === 3 ? y1 : (y0 + y1) / 2); f.scale.set(i < 2 ? wide : x1 - x0 + wide, 1, i < 2 ? y1 - y0 + wide : wide); });
      if (picked.length === 1) { const p = game.center(picked[0]); ring(picked[0].kind, p.x, p.y); }
    }
    for (const f of this.frame) f.visible = show;
    // A selected length of wall glows, because the wall itself hides most of its outline.
    const spots = c?.spots ?? (picked.length > 1 ? picked : []);
    this.ghostLook.color.setHex(!c ? 0xfff2b8 : c.ok ? 0xe8ffd0 : 0xff7a5c); this.ghostLook.opacity = c ? 0.88 : 0.4 + Math.sin(this.time * 5) * 0.12;
    const flat = spots.length > 1 && spots.every(p => p.x === spots[0].x);
    spots.forEach((p, i) => {
      let g = this.ghosts[i];
      if (!g) { g = this.ghosts[i] = new THREE.Mesh(undefined, this.ghostLook); this.scene.add(g); }
      const s = BUILDINGS[p.kind].size;
      g.visible = true; g.geometry = buildingGeo(p.kind, p.level); g.rotation.y = flat ? Math.PI / 2 : 0;
      g.position.set(p.x + s / 2, 0.02, p.y + s / 2); g.scale.setScalar(p.kind === 'core' ? 1.5 : c ? s : s * 1.05);
    });
    if (!c) return;
    const p = c.spots[0], s = BUILDINGS[p.kind].size;
    ring(p.kind, p.x + s / 2, p.y + s / 2);
  }
}
const SCAR = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), RIGHT = new THREE.Vector3(1, 0, 0), COL2 = new THREE.Color();
/** How far the end of each barrel is from the shoulder, and how hard it kicks. */
const MUZZLE: Record<string, number> = { pistol: 0.78, assault: 1.12, shotgun: 1.02, sniper: 1.4, flame: 1.18, rocket: 1.15 }, KICK: Record<string, number> = { pistol: 0.35, assault: 0.3, shotgun: 1, sniper: 1, flame: 0.12, rocket: 0.8 };
interface Shot { speed: number; long: number; w: number; c: number; /** The flash where it lands, and how big. */ glow: number; hit: number; lob: number; round?: boolean }
interface Slug { x: number; h: number; y: number; x1: number; h1: number; y1: number; t: number; time: number; k: Shot }
/** What comes out of each barrel. A sniper's shot is a line instead. */
const SLUGS = {
  pistol: { speed: 15, long: 0.34, w: 0.23, c: 0xfff6d8, glow: 0xffe0a0, hit: 0.7, lob: 0 },
  assault: { speed: 18, long: 0.44, w: 0.16, c: 0xff8a1a, glow: 0xffb060, hit: 0.6, lob: 0 },
  turret: { speed: 20, long: 0.5, w: 0.22, c: 0xcfe0f4, glow: 0xffd090, hit: 0.8, lob: 0 },
  shotgun: { speed: 19, long: 0.17, w: 0.17, c: 0xff5a3a, glow: 0xffa060, hit: 0.5, lob: 0, round: true },
  heavy: { speed: 24, long: 0.7, w: 0.32, c: 0xffd23a, glow: 0xffe0a0, hit: 1.6, lob: 0 },
  spit: { speed: 9, long: 0.34, w: 0.34, c: 0xb8f04a, glow: 0xb8f04a, hit: 0.7, lob: 0.9, round: true },
} satisfies Record<string, Shot>;
const BOOM = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
