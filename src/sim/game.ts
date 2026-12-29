import {
  ARRIVE, BUILDINGS, BURST_RANGE, CARDS, CHAPTERS, CHECKPOINT, DAY, FIX_HOURS, FLOOD, GUNS, HOUR, HOUSE_HOLDS, ITEMS, ITEM_KEYS, JUKE, KEG, LANTERN, LAST_NIGHT, LEAP, LONGEST, MAX_LEVEL, MEND, MINE, MISSIONS, MISSION_KEYS, MOON, MOST_TOSSES, NEXT, PERK_KEYS, PERK_MOST, PLATED_TAKES, PLOT, READY, RARITY,
  SIZE, SKIES, SNARE, SPIKES, SPIT_RANGE, START, STAY_HOME, SUITS, SWARM, TIPS, TOSSES, TRENCH, WAVES, WEAK, WILD, WILD_KINDS, RUSH, ZKINDS, ZOMBIES,
  buildHours, cardSize, chanceOf, chapterOf, checkpointFor, firstLevel, isBossNight, isDecor, isFlat, isGun, isLine, isQuick, isSupply, isTripDay, lanternGold, makes, maxHp, omenOf, power, pressure, rankNeeds, storeHolds, topLevel, unlocksAt, upgradeCost,
  waveMix, waveSides, waveSize, zombieHp, zombieHurt, DIG, JAM, RATTLE, SCOUTS, SCOUT_KEYS, SCOUT_TWO, SWEEPS, scoutShare, HURT, HURT_LESS, nursing, sickBeds } from './data.ts';
import type { Bag, Item, Kind, MissionKind, Mood, Omen, Perk, Scout, Toss, Trait, Weather, WildKind, ZKind } from './data.ts';
import { HELP, TEAM, HUSH, NET, SMELL, BRACE, WOUND, SHINE, BEDS, CHILL, CLASSES, ENCORE, GROWS, MAX_SKILL, MAX_STARS, MODELS, MODEL_KEYS, PEOPLE, POWERS, POWER_LEVEL, ROOFS, RUN, STAT_KEYS, WHO, BURN, BURST, CONE, PELLETS, PIERCE, force, punch, scrapValue, seesFurther, starCost, xpNeeds } from './crew.ts';
import type { Class, Model, Stat, Survivor, Weapon, Who } from './crew.ts';
import { DX, DY, Rng, downhill, flowField, moveCircle } from './grid.ts';

export interface Spot { x: number; y: number }
export interface Building {
  id: number; kind: Kind; x: number; y: number;
  /** 0 while it is first being built. */
  level: number;
  /** At 0 it is rubble. Fences and traps are put right by the morning, and anything else needs somebody to mend it. */
  hp: number;
  /** What is being done to it, the hours left and the hours in all. */
  doing: 'build' | 'upgrade' | 'fix' | null;
  work: number; total: number;
  t: number; aim: number;
}
export interface Zombie {
  id: number; kind: ZKind; x: number; y: number; hp: number; max: number; face: number;
  wind: number; cd: number; hurt: number; sting: number; still: number; special: number;
  /** The side it came from. */
  side?: number;
  /** Seconds left in a snare. */
  caught?: number;
  /** Carries a lantern, which goes out when it reaches a building. */
  lamp?: boolean;
  /** Somebody tapped it, so stopping it pays. */
  told?: boolean;
  /** Set while a leaper is in the air: where from, where to, and how far through it is. */
  /** Seconds left of moving slowly. */
  cold?: number;
  /** On fire: seconds left, damage a second, and who lit it. */
  burn?: { left: number; t: number; n: number; by?: Kind | Who };
  leap?: { x0: number; y0: number; x1: number; y1: number; k: number; /** Under the ground, not through the air. */ dig?: boolean };
}
export interface Mission {
  id: number; kind: MissionKind; skulls: number;
  /** The last day it can be done. */
  until: number;
  /** For a call on the radio: who is asking. */
  who?: Who;
  /** Hours left and hours in all, once somebody has set off. */
  left: number; total: number;
}
/** A tree or a rock on the plot. `left` and `total` are the hours of work once somebody starts on it. */
export interface Wild { id: number; kind: WildKind; x: number; y: number; left: number; total: number }
/** One thing out of a bag. */
export interface Card { what: Item | Toss | 'weapon'; n: number; rarity: number; model?: Model }
/** How a shot looks and sounds. The last three are for powers and spitters. */
export type Look = Class | 'turret' | 'mortar' | 'arc' | 'fire' | 'heavy' | 'spit';
export interface Shell { id: number; kind: 'rocket' | 'mortar'; x0: number; y0: number; x1: number; y1: number; /** From 0 to 1 on its way. */ k: number; time: number; z: Zombie; n: number; r: number; by: Who | Kind; cls?: Class }
const ROCKET_SPEED = 13;
export type GameEvent =
  | { t: 'shot'; x0: number; y0: number; x1: number; y1: number; look: Look; who?: Who; /** Where each pellet of a shotgun, or each zombie in line, was hit. */ ends?: [number, number][] }
  | { t: 'power'; who: Who; x: number; y: number }
  | { t: 'boom'; x: number; y: number; r: number } | { t: 'hit' | 'levelup'; x: number; y: number } | { t: 'smash'; id: number; x: number; y: number; dead: boolean }
  | { t: 'die'; id: number; x: number; y: number; /** What it was, when it was killed and not just gone in the morning. */ kind?: ZKind }
  | { t: 'boss' | 'leap'; x: number; y: number }
  | { t: 'gold'; x: number; y: number; n: number }
  | { t: 'wave'; n: number } | { t: 'day'; n: number }
  | { t: 'loot' | 'build' | 'night' | 'dawn' | 'deny' | 'heal' | 'fell' }
  | { t: 'toast'; text: string; bad?: boolean };

export interface SaveData {
  v: 6; wild: Wild[]; door?: Who[]; mood?: Mood; seed: number; day: number; record: number; hour: number; morning: boolean; weather: Weather; stash: Record<Item, number>; tosses: Record<Toss, number>;
  /** Added later, so older saves may not have these. */
  sides?: number[][]; perks?: Partial<Record<Perk, number>>; gift?: Perk[]; cut?: number; lit?: boolean; resting?: Survivor[]; scouted?: Scout[];
  buildings: Building[]; crew: Survivor[]; weapons: Weapon[]; missions: Mission[]; nextId: number; rank: number; xp: number; kills: number; won: boolean; auto: boolean; crate: number; done: number;
}
/** How last night went. Shown once, then cleared. */
export interface Report { day: number; held: boolean; kills: number; xp: number; rank: number; ranked: boolean; cards: Card[]; crate: boolean; lost: number; /** Who did the most, best first. */ best: { name: string; share: number; kills: number }[]; back: number; /** After a loss: the side they broke in from, the kind that did the most damage, and something to try. */ from: number; worst: ZKind; tip: string; /** Who fell tonight. */ hurt: Who[] }
export interface Outcome { kind: MissionKind; went: Who[]; good: boolean; chance: number; xp: number; cards: Card[]; joined?: Who }
/** How far round a watched spot counts as being there. */
export const WATCH = 3;
const cellOf = (v: number) => Math.max(0, Math.min(SIZE - 1, Math.floor(v)));

export class Game {
  rng: Rng;
  /** The day it is, or the night being fought. */
  day = 1;
  record = 1;
  /** Hours gone since the morning. */
  hour = 0;
  /** Before the day has begun: the weather is in, and nobody has had breakfast. */
  morning = false;
  weather: Weather = 'sun';
  dark = false;
  nightTime = 0;
  stash = { ...START };
  tosses: Record<Toss, number> = { grenade: 3, molotov: 0, toolkit: 1 };
  /** Seconds until each can be thrown again. */
  waits: Record<Toss, number> = { grenade: 0, molotov: 0, toolkit: 0 };
  buildings: Building[] = [];
  /** Who is in the base today. */
  crew: Survivor[] = [];
  /** Everyone else, asleep in the bunkhouse. */
  resting: Survivor[] = [];
  wild: Wild[] = [];
  mood: Mood = 'tense';
  /** Strangers waiting outside this morning. */
  door: Who[] = [];
  weapons: Weapon[] = [];
  missions: Mission[] = [];
  zombies: Zombie[] = [];
  fires: { x: number; y: number; r: number; left: number; t: number; hurt: number; by?: Who }[] = [];
  queue: { at: number; kind: ZKind; side: number; lamp?: boolean }[] = [];
  /** Which wave is on, counting from 1. 0 is the time before the first. */
  wave = 0;
  /** Seconds until the next wave comes by itself. */
  next = 0;
  /** The sides each of tonight's waves comes from: 0 east, 1 south, 2 west, 3 north. */
  sides: number[][] = [];
  /** The kinds coming tonight because of how the base is built. Settled at dawn, so there is a day to answer back. */
  scouted: Scout[] = [];
  report: Report | null = null;
  results: Outcome[] = [];
  won = false;
  rank = 1;
  xp = 0;
  kills = 0;
  tonight = 0;
  /** The last checkpoint whose crate has been opened. */
  crate = 0;
  /** Missions done. */
  done = 0;
  /** Survivors move to where they are needed and use their powers by themselves. */
  auto = true;
  /** Trees and rocks cleared. */
  cut = 0;
  /** The lantern has been explained. */
  lit = false;
  /** Small bonuses chosen at checkpoints, and how many times each. */
  perks: Partial<Record<Perk, number>> = {};
  /** The two waiting to be chosen from. */
  gift: Perk[] = [];
  /** Set to let time pass while somebody is still free. */
  passing = false;
  /** Set while whoever is free mends and clears by themselves. */
  busying = false;
  /** What they have cleared since then, told all at once at the end. */
  private haul: { n: number; got: Bag } = { n: 0, got: {} };
  /** The zombie everyone is aiming at, and the seconds left. */
  mark: { z: Zombie; left: number } | null = null;
  private encore = 0;
  /** Rockets and mortar shells on their way. They follow whatever they were fired at. */
  shells: Shell[] = [];
  /** Bullets left in the burst each person is firing. */
  private rounds = new Map<Who, number>();
  /** Seconds left of each power that lasts. */
  smell = 0; braced = 0; wound = 0; shine = 0;
  private think = 0;
  events: GameEvent[] = [];
  /** Goes up whenever a building changes, so the view knows to redraw. */
  version = 0;
  private grid: (Building | null)[] = [];
  private overgrown: (Wild | null)[] = [];
  /** Ways to the main house, and to the nearest supplies. */
  private flows: Record<string, Float32Array> = {};
  /** The jukeboxes still playing and the floodlights still lit. */
  private lures: Building[] = [];
  private floods: Spot[] = [];
  private tally = new Map<string, { dealt: number; kills: number }>();
  private nextId = 1;
  private lost = 0;
  private fallen: Who[] = [];
  /** Damage done to the base tonight by each kind, and to the main house from each side. */
  private harm: Partial<Record<ZKind, number>> = {};
  private breach = [0, 0, 0, 0];

  /** `empty` leaves out the trees and rocks, for loading. */
  constructor(seed = 1, empty = false) {
    this.rng = new Rng(seed);
    this.add('core', 21, 21, 1);
    this.join('dot'); this.join('marlow');
    if (!empty) this.grow(150);
    this.missions = [this.offer('look'), this.offer('garden'), this.offer('depot')];
    this.sides = this.rollSides();
  }
  private add(kind: Kind, x: number, y: number, level = 0) {
    const b: Building = { id: this.nextId++, kind, x, y, level, hp: maxHp(kind, level), doing: null, work: 0, total: 1, t: 0, aim: 0.8 };
    this.buildings.push(b);
    this.changed();
    return b;
  }
  private changed() {
    this.version++; this.flows = {}; this.listen();
    this.grid = new Array(SIZE * SIZE).fill(null);
    for (const b of this.buildings) for (let i = 0, s = BUILDINGS[b.kind].size; i < s * s; i++) this.grid[(b.y + Math.floor(i / s)) * SIZE + b.x + i % s] = b;
    this.overgrown = new Array(SIZE * SIZE).fill(null);
    for (const w of this.wild) for (let i = 0, s = WILD[w.kind].size; i < s * s; i++) this.overgrown[(w.y + Math.floor(i / s)) * SIZE + w.x + i % s] = w;
  }

  private listen() {
    this.lures = this.buildings.filter(b => b.kind === 'juke' && this.works(b));
    this.floods = this.buildings.filter(b => b.kind === 'flood' && this.works(b)).map(b => this.center(b));
  }

  save(): SaveData {
    return JSON.parse(JSON.stringify({
      v: 6, wild: this.wild, door: this.door, mood: this.mood, seed: this.rng.s, day: this.day, record: this.record, hour: this.hour, morning: this.morning, weather: this.weather, stash: this.stash, tosses: this.tosses, buildings: this.buildings, crew: this.crew, weapons: this.weapons,
      missions: this.missions, nextId: this.nextId, rank: this.rank, xp: this.xp, kills: this.kills, won: this.won, auto: this.auto, crate: this.crate, done: this.done,
      sides: this.sides, perks: this.perks, gift: this.gift, cut: this.cut, lit: this.lit, resting: this.resting, scouted: this.scouted,
    } satisfies SaveData));
  }
  static load(s: SaveData) {
    const g = new Game(1, true), { v, seed, sides, ...rest } = JSON.parse(JSON.stringify(s)) as SaveData;
    if ((v as number) === 5) { rest.hour /= 2; for (const m of rest.missions) { m.left /= 2; m.total /= 2; } rest.wild = []; rest.stash.gold ??= START.gold; }
    // Bases from before there was a choice stay as gentle as they were.
    g.mood = 'calm';
    Object.assign(g, rest);
    g.rng.s = seed; g.sides = sides ?? g.rollSides();
    g.hour = Math.min(DAY, g.hour);
    // Nobody is ever out for longer than the day has left, or busy with something that is no longer there.
    for (const m of g.missions) if (m.total && m.kind !== 'overnight') m.left = Math.min(m.left, g.hoursLeft);
    for (const c of g.crew) { const j = c.job; if (j && !(j.how === 'build' ? g.buildings.some(b => b.id === j.id && b.doing) : j.how === 'clear' ? g.wild.some(w => w.id === j.id && w.total) : g.missions.some(m => m.id === j.id && m.total))) c.job = null; }
    // Work can never be longer than it is now, for bases saved when days were longer.
    for (const b of g.buildings) if (b.doing) { const n = b.doing === 'fix' ? FIX_HOURS : buildHours(b.kind, b.level + 1); b.work = Math.min(b.work, n) ; b.total = n; }
    // Nothing is saved at night, so the main house is always whole, even if it could take less when this was saved.
    g.core.hp = maxHp('core', g.hq);
    g.changed(); g.trim();
    if (!s.scouted) g.scouted = g.scout();
    if ((v as number) === 5) g.grow(110);
    return g;
  }

  // ---------------------------------------------------------------- facts

  get core() { return this.buildings[0]; }
  get hq() { return this.core.level; }
  get omen(): Omen | null { return omenOf(this.day); }
  get chapter() { return CHAPTERS[chapterOf(this.day) - 1]; }
  /** Built, and still standing. */
  works(b: Building) { return b.level > 0 && b.hp > 0; }
  /** Room for food, and the same for ammo. */
  get storage() { return HOUSE_HOLDS + this.buildings.reduce((a, b) => a + (b.kind === 'store' && this.works(b) ? storeHolds(b.level) : 0), 0); }
  /** Out on an overnight trip, and back at dawn. */
  away(c: Survivor) { return c.job?.how === 'mission' && this.missions.some(m => m.id === c.job!.id && m.kind === 'overnight'); }
  /** Everyone who is here tonight. */
  get guard() { return this.crew.filter(c => !this.away(c)); }
  perk(p: Perk) { return this.perks[p] ?? 0; }
  /** People already on their way here with a rescuer, who will need a bed. */
  get coming() { return this.missions.filter(m => m.kind === 'call' && m.total).length; }
  get everyone() { return [...this.crew, ...this.resting]; }
  /** Damage and work, for everyone in the team, from the people resting. */
  get helped() { const n = this.resting.length; return { fight: 1 + HELP.fight * n, work: 1 + HELP.work * n }; }
  /** How many can be in the base in one day. The bunkhouse is only for resting. */
  get spaces() { return Math.min(TEAM, this.buildings.reduce((a, b) => a + (b.level > 0 && b.kind !== 'bunk' ? BEDS[b.kind] ?? 0 : 0), 0)); }
  /** Beds there will be once everything being built is finished. */
  get bedsSoon() { return this.buildings.reduce((a, b) => a + (BEDS[b.kind] ?? 0), 0); }
  get beds() { return this.buildings.reduce((a, b) => a + (b.level > 0 ? BEDS[b.kind] ?? 0 : 0), 0); }
  get cheer() { return 1 + Math.min(0.5, this.buildings.filter(b => isDecor(b.kind)).length * 0.03); }
  get hasRadio() { return this.buildings.some(b => b.kind === 'radio' && this.works(b)); }
  get hoursLeft() { return Math.max(0, DAY - this.hour); }
  at(x: number, y: number) { return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.grid[y * SIZE + x] : null; }
  center(b: Building) { const s = BUILDINGS[b.kind].size / 2; return { x: b.x + s, y: b.y + s }; }
  count(k: Kind) { return this.buildings.filter(b => b.kind === k).length; }
  limit(k: Kind) { return BUILDINGS[k].limit[this.hq - 1]; }
  /** The tree or rock on this tile. */
  wildAt(x: number, y: number) { return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.overgrown[y * SIZE + x] : null; }
  /** What is missing to pay for something, in words, or null if nothing is. */
  missing(c: Bag) { const l = ITEM_KEYS.filter(k => this.stash[k] < (c[k] ?? 0)); return l.length ? `Needs ${listing(l.map(k => `${c[k]! - this.stash[k]} more ${ITEMS[k].name.toLowerCase()}`))}` : null; }
  affordable(c: Bag) { return ITEM_KEYS.every(k => this.stash[k] >= (c[k] ?? 0)); }
  /** Zombies cannot walk through this tile. */
  solid = (x: number, y: number) => { const b = this.at(x, y); return !!b && b.hp > 0 && !isFlat(b.kind); };
  horde() {
    const o = this.omen, n = Math.round(waveSize(this.day) * pressure(this.mood, this.day).more * (o === 'swarm' ? SWARM.more : o === 'moon' ? MOON.more : 1)), m = waveMix(this.day), out = Object.fromEntries(ZKINDS.map(k => [k, Math.round(n * (m[k] ?? 0))])) as Record<ZKind, number>;
    const took = this.scouted.filter(k => this.day >= ZOMBIES[k].from), share = scoutShare(this.day);
    for (const k of ZKINDS) out[k] = Math.round(out[k] * (1 - share * took.length));
    for (const k of took) out[k] = Math.max(1, Math.round(n * share));
    out.walker = n - ZKINDS.reduce((a, k) => a + out[k], 0);
    if (o === 'stampede') { const half = out.walker >> 1; out.walker -= half; out.runner += half; }
    out.boss = isBossNight(this.day) ? 1 : 0;
    return { ...out, total: n + out.boss };
  }
  /** What they make of the base: the kinds that answer whatever it leans on most. The same ones seldom come twice running. */
  private scout(): Scout[] {
    const n = (ok: (b: Building) => boolean) => this.buildings.filter(b => b.level > 0 && ok(b)).length, had = this.scouted;
    const seen: Record<Scout, number> = { loner: n(b => b.kind === 'juke'), sweeper: n(b => b.kind === 'mine' || b.kind === 'spikes' || b.kind === 'snare'), climber: n(b => b.kind === 'tower'), digger: n(b => b.kind === 'wall'), jammer: n(b => isGun(b.kind)) };
    const pull = (k: Scout) => Math.min(2, seen[k] / SCOUTS[k].at) * (had.includes(k) ? 0.4 : 1);
    return SCOUT_KEYS.filter(k => this.day >= ZOMBIES[k].from && seen[k] >= SCOUTS[k].at).sort((a, b) => pull(b) - pull(a)).slice(0, this.day >= SCOUT_TWO ? 2 : 1);
  }
  private rollSides() {
    return WAVES.map((_, w) => { const all = [0, 1, 2, 3], out: number[] = []; for (let n = waveSides(this.day, w); n > 0; n--) out.push(all.splice(this.rng.int(0, all.length - 1), 1)[0]); return out; });
  }
  private toast(text: string, bad = false) { this.events.push({ t: 'toast', text, bad }); }
  private refuse(text: string) { this.toast(text, true); this.events.push({ t: 'deny' }); return false; }
  private pay(c: Bag) { for (const k of ITEM_KEYS) this.stash[k] -= c[k] ?? 0; }
  /** Puts things away, as far as they fit. */
  private keep(item: Item, n: number) { this.stash[item] = item === 'food' || item === 'ammo' ? Math.max(this.stash[item], Math.min(this.storage, this.stash[item] + n)) : this.stash[item] + n; }

  // ---------------------------------------------------------------- building

  /** Is there room here? `self` may overlap with where it stands now. */
  fits(kind: Kind, x: number, y: number, self: Building | null = null) {
    const s = BUILDINGS[kind].size;
    if (x < PLOT.from || y < PLOT.from || x + s > PLOT.to || y + s > PLOT.to) return false;
    for (let i = 0; i < s * s; i++) { const b = this.at(x + i % s, y + Math.floor(i / s)); if (b && b !== self || this.wildAt(x + i % s, y + Math.floor(i / s))) return false; }
    return true;
  }
  buildProblem(kind: Kind): string | null {
    const n = this.limit(kind);
    if (!n) return `Needs main house ${firstLevel(kind)}`;
    if (this.count(kind) >= n) return n < BUILDINGS[kind].limit[MAX_LEVEL - 1] ? 'Upgrade the main house to build more' : 'You have them all';
    return this.missing(BUILDINGS[kind].cost);
  }
  /** Puts something up. Anything big needs somebody to build it. */
  build(kind: Kind, x: number, y: number, by: Survivor | null = null): Building | null {
    const why = this.dark ? 'Wait for the morning' : this.buildProblem(kind) ?? (this.fits(kind, x, y) ? null : 'No room there') ?? (isQuick(kind) ? null : by ? this.workProblem(by) : 'Somebody has to build it');
    if (why) { this.refuse(why); return null; }
    this.pay(BUILDINGS[kind].cost);
    this.events.push({ t: 'build' });
    const b = this.add(kind, x, y, isQuick(kind) ? 1 : 0);
    if (!isQuick(kind)) this.begin(b, 'build', by!);
    return b;
  }
  /** For the edit mode: these are the buildings standing for now, wherever they have been put. */
  arrange(list: Building[]) {
    this.buildings = list; this.changed();
    for (const c of this.crew) if (!c.go) Object.assign(c, this.place(c));
  }
  move(b: Building, x: number, y: number) { return this.moveAll([b], [{ x, y }]); }
  /** Is there room for all of these at once? They may overlap with where they stand now. */
  fitsAll(list: Building[], spots: Spot[]) {
    return list.every((b, n) => {
      const s = BUILDINGS[b.kind].size, { x, y } = spots[n];
      if (x < PLOT.from || y < PLOT.from || x + s > PLOT.to || y + s > PLOT.to) return false;
      for (let i = 0; i < s * s; i++) { const o = this.at(x + i % s, y + Math.floor(i / s)); if (o && !list.includes(o) || this.wildAt(x + i % s, y + Math.floor(i / s))) return false; }
      return true;
    });
  }
  /** Moves a group as one piece: either all of it fits, or nothing moves. */
  moveAll(list: Building[], spots: Spot[]) {
    if (this.dark) return this.refuse('Wait for the morning');
    if (!this.fitsAll(list, spots)) return this.refuse('No room there');
    list.forEach((b, n) => { b.x = spots[n].x; b.y = spots[n].y; });
    this.changed();
    for (const c of this.crew) if (!c.go) Object.assign(c, this.place(c));
    this.events.push({ t: 'build' });
    return true;
  }
  /** The unbroken straight line of walls or spikes from this one towards a tile, as far as that tile. */
  line(b: Building, x: number, y: number): Building[] {
    const dx = x - b.x, dy = y - b.y, wide = Math.abs(dx) >= Math.abs(dy), n = Math.abs(wide ? dx : dy), out = [b];
    for (let i = 1; i <= n; i++) {
      const o = this.at(b.x + (wide ? Math.sign(dx) * i : 0), b.y + (wide ? 0 : Math.sign(dy) * i));
      if (o?.kind !== b.kind) break;
      out.push(o);
    }
    return out;
  }
  /** The whole straight row this one stands in, end to end. */
  row(b: Building, wide: boolean): Building[] {
    const back = wide ? this.line(b, -SIZE, b.y) : this.line(b, b.x, -SIZE), on = wide ? this.line(b, SIZE * 2, b.y) : this.line(b, b.x, SIZE * 2);
    return [...back.reverse(), ...on.slice(1)];
  }
  /** Everything spent on it comes back, so trying a new layout is free. */
  value(b: Building): Bag {
    const out: Bag = {};
    const put = (c: Bag) => { for (const k of ITEM_KEYS) if (c[k]) out[k] = (out[k] ?? 0) + c[k]!; };
    put(BUILDINGS[b.kind].cost);
    for (let l = 1; l < b.level + (b.doing === 'upgrade' ? 1 : 0); l++) put(upgradeCost(b.kind, l));
    return out;
  }
  remove(b: Building) {
    if (b.kind === 'core') return false;
    if (this.dark) return this.refuse('Wait for the morning');
    if (BEDS[b.kind] && b.level > 0 && this.everyone.length + this.coming > this.beds - BEDS[b.kind]!) return this.refuse(this.everyone.length > this.beds - BEDS[b.kind]! ? 'Somebody sleeps there' : 'Somebody is on their way, and needs that bed');
    const v = this.value(b);
    for (const k of ITEM_KEYS) this.stash[k] += v[k] ?? 0;
    this.buildings.splice(this.buildings.indexOf(b), 1);
    this.changed();
    for (const c of this.crew) { if (c.job?.how === 'build' && c.job.id === b.id) c.job = null; if (c.home === b.id) this.settle(c); }
    this.events.push({ t: 'build' });
    return true;
  }
  /** Why it cannot be upgraded now, or null if it can. */
  upgradeProblem(b: Building): string | null {
    if (b.level >= topLevel(b.kind)) return 'Highest level';
    if (b.doing) return 'Already being worked on';
    if (this.dark) return 'Wait for the morning';
    if (b.hp <= 0) return 'Rebuild it first';
    if (b.kind !== 'core' && b.level >= this.hq) return `Needs main house ${b.level + 1}`;
    return this.missing(upgradeCost(b.kind, b.level));
  }
  /** Fences and traps go up at once. Anything else needs somebody to do it. */
  upgrade(b: Building, by: Survivor | null = null) {
    const why = this.upgradeProblem(b) ?? (isQuick(b.kind) ? null : by ? this.workProblem(by) : 'Somebody has to do it');
    if (why) return this.refuse(why);
    this.pay(upgradeCost(b.kind, b.level));
    if (isQuick(b.kind)) { b.level++; b.hp = maxHp(b.kind, b.level); this.version++; this.events.push({ t: 'levelup', ...this.center(b) }); } else this.begin(b, 'upgrade', by!);
    return true;
  }
  /** Puts somebody to work mending a wreck. It costs nothing but time. */
  fix(b: Building, by: Survivor) {
    const why = b.hp > 0 || b.doing ? 'It does not need that' : this.dark ? 'Wait for the morning' : this.workProblem(by);
    if (why) return this.refuse(why);
    this.begin(b, 'fix', by);
    return true;
  }
  /** Sets every free person to mending, the best builders first. */
  mendAll() { let n = 0; for (const c of this.free.sort((a, b) => this.craft(b) - this.craft(a))) { const b = this.buildings.find(b => b.hp <= 0 && !b.doing); if (b && this.fix(b, c)) n++; } if (n) this.toast(n > 1 ? `${n} people are rebuilding` : 'The rebuilding has started'); return n; }
  /** Everyone who has the experience goes up a level. */
  levelAll() { const l = this.everyone.filter(c => this.canLevel(c)); for (const c of l) this.levelUp(c); if (l.length) this.toast(`${listing(l.map(c => PEOPLE[c.id].name))} levelled up`); return l.length; }
  /** Gives the strongest weapons to the best shots, and to the people in the base before the ones resting. */
  shareGuns() {
    const best = [...this.weapons].sort((a, b) => force(b) - force(a)), was = this.everyone.map(c => c.gun).join(), by = (l: Survivor[]) => [...l].sort((a, b) => this.stat(b, 'weapons') - this.stat(a, 'weapons') || b.level - a.level);
    [...by(this.crew), ...by(this.resting)].forEach((c, i) => { c.gun = best[i].id; });
    return this.everyone.map(c => c.gun).join() !== was;
  }
  /** The ones an upgrade of this group is for: those at its lowest level. */
  weakest(list: Building[]) { const low = Math.min(...list.map(b => b.level)); return list.filter(b => b.level === low); }
  upgradeAll(b: Building) { return this.upgradeRow(this.buildings.filter(o => o.kind === b.kind && o.level === b.level)); }
  /** Upgrades the weakest of a group, as many as you can pay for. */
  upgradeRow(list: Building[]) {
    const low = this.weakest(list), to = low[0].level + 1;
    let n = 0;
    for (const o of low) if (!this.upgradeProblem(o)) { this.upgrade(o); n++; }
    if (!n) return this.refuse(this.upgradeProblem(low[0]) ?? 'Nothing to upgrade');
    this.toast(`${n} upgraded to level ${to}`);
    return true;
  }
  /** One line on what a building does. */
  status(b: Building): string {
    if (b.doing) { const c = this.builder(b); return `${c ? PEOPLE[c.id].name : 'Somebody'} is ${b.doing === 'fix' ? 'mending' : b.doing === 'build' ? 'building' : 'upgrading'} it. ${hours(b.work / (c ? this.craft(c) : 1))} to go.`; }
    if (b.hp <= 0) return 'It was wrecked in the night. Somebody has to rebuild it.';
    if (b.kind === 'store') return `Room for ${storeHolds(b.level)} more food and ammo`;
    if (b.kind === 'farm') return `Grows ${this.made(b)} food every night`;
    if (b.kind === 'press') return `Makes ${this.made(b)} ammo every night`;
    if (b.kind === 'sickbay') { const who = this.patients.map(c => PEOPLE[c.id].name); return who.length ? `Looking after ${listing(who)}.` : `Nobody is hurt. Beds for ${sickBeds(b.level)}, who get better ${b.level < 3 ? 'twice' : 'three times'} as fast.`; }
    return BUILDINGS[b.kind].hint;
  }

  // ---------------------------------------------------------------- work

  stat(c: Survivor, s: Stat) {
    const p = PEOPLE[c.id], grow = GROWS[p.job];
    let n = p.stats[STAT_KEYS.indexOf(s)];
    for (let l = 2; l <= c.level; l++) if (grow[(l - 2) % grow.length] === s) n++;
    return n;
  }
  /** What the next level brings. */
  learns(c: Survivor): Stat { const g = GROWS[PEOPLE[c.id].job]; return g[(c.level - 1) % g.length]; }
  craft(c: Survivor) { return (1 + 0.18 * this.stat(c, 'crafting')) * (1 + 0.08 * this.perk('hands')) * this.helped.work * (c.hungry ? 0.5 : 1); }
  takes(c: Survivor, b: Building | null, kind: Kind, to: number) { return (b && b.hp <= 0 ? FIX_HOURS : buildHours(kind, to)) / this.craft(c); }
  builder(b: Building) { return this.crew.find(c => c.job?.how === 'build' && c.job.id === b.id) ?? null; }
  workProblem(c: Survivor): string | null { const n = PEOPLE[c.id].name; return this.dark ? 'Wait for the morning' : c.hurt ? `${n} is hurt, and can work again ${this.healing(c) > 1 ? `in ${this.healing(c)} days` : 'tomorrow'}` : c.job ? `${n} is busy` : null; }
  private get sickbay() { return this.buildings.find(b => b.kind === 'sickbay' && this.works(b)) ?? null; }
  /** Everyone with a bed in the sickbay: whoever is hurt worst first. */
  get patients() { const b = this.sickbay; return b ? this.everyone.filter(c => c.hurt && !this.away(c)).sort((a, z) => z.hurt - a.hurt).slice(0, sickBeds(b.level)) : []; }
  /** Days until somebody who is hurt can work again. */
  healing(c: Survivor) { return Math.ceil(c.hurt / (1 + (this.patients.includes(c) ? nursing(this.sickbay!.level) : 0))); }
  get free() { return this.crew.filter(c => !c.job && !c.hurt); }
  private begin(b: Building, doing: 'build' | 'upgrade' | 'fix', by: Survivor) {
    b.doing = doing; b.work = b.total = doing === 'fix' ? FIX_HOURS : buildHours(b.kind, b.level + 1);
    by.job = { how: 'build', id: b.id }; this.version++;
    this.run(by, by.post);
    this.events.push({ t: 'build' });
  }
  /** Stops work and gives everything back. */
  cancel(b: Building) {
    if (!b.doing || this.dark) return;
    const c = this.builder(b), was = b.doing;
    if (was === 'upgrade') { const v = upgradeCost(b.kind, b.level); for (const k of ITEM_KEYS) this.stash[k] += v[k] ?? 0; }
    b.doing = null; b.work = 0; this.version++;
    if (c) { c.job = null; this.run(c, c.home); }
    if (was === 'build') this.remove(b);
  }
  private finish(b: Building) {
    const c = this.builder(b), was = b.doing;
    if (was !== 'fix') b.level++;
    b.doing = null; b.work = 0; b.hp = maxHp(b.kind, b.level);
    this.changed();
    if (c) { c.job = null; this.learn(c, 6 + b.level * 3); this.run(c, c.home); }
    this.events.push({ t: 'levelup', ...this.center(b) });
    if (b.kind === 'core') { const n = unlocksAt(b.level).map(k => BUILDINGS[k].name.toLowerCase()); this.toast(`Main house ${b.level}. You can build more now${n.length ? `, including ${n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0]}` : ''}.`); }
    else this.toast(`${BUILDINGS[b.kind].name} ${was === 'fix' ? 'mended' : was === 'build' ? 'built' : `is level ${b.level}`}`);
    if (b.kind === 'radio' && !this.missions.some(m => m.kind === 'call')) this.call();
  }

  // ---------------------------------------------------------------- trees and rocks

  /** Scatters some more, thinly near the middle and thickly at the edges, and never on a building. */
  private grow(n: number) {
    const mid = SIZE / 2;
    for (let tries = 0; n > 0 && tries < n * 30 + 60; tries++) {
      const kind = this.pickBy(WILD_KINDS, k => WILD[k].often), s = WILD[kind].size, x = this.rng.int(PLOT.from, PLOT.to - s), y = this.rng.int(PLOT.from, PLOT.to - s), d = Math.hypot(x + s / 2 - mid, y + s / 2 - mid);
      if (d < 5 || this.rng.next() > ((d - 3) / 17) ** 1.6) continue;
      let clear = true;
      for (let i = 0; i < (s + 2) ** 2 && clear; i++) { const u = x - 1 + i % (s + 2), v = y - 1 + Math.floor(i / (s + 2)), b = this.at(u, v); clear = !b && !(u >= x && v >= y && u < x + s && v < y + s && this.wildAt(u, v)); }
      if (!clear) continue;
      this.wild.push({ id: this.nextId++, kind, x, y, left: 0, total: 0 }); this.changed(); n--;
    }
  }
  clearer(w: Wild) { return this.crew.find(c => c.job?.how === 'clear' && c.job.id === w.id) ?? null; }
  clearHours(w: Wild, by: Survivor) { return WILD[w.kind].hours / this.craft(by); }
  /** What it is worth today. */
  wildGives(w: Wild): Bag { const out: Bag = {}, g = WILD[w.kind].gives; for (const k of ITEM_KEYS) if (g[k]) out[k] = Math.round(g[k]! * CARDS[k].grows ** (this.day - 1)); return out; }
  clear(w: Wild, by: Survivor) {
    const why = w.total ? 'Somebody is already on it' : this.workProblem(by);
    if (why) return this.refuse(why);
    w.left = w.total = this.clearHours(w, by); by.job = { how: 'clear', id: w.id };
    this.run(by, by.post); this.events.push({ t: 'build' });
    return true;
  }
  /** Stops somebody clearing. The tree or rock stays as it was. */
  leave(w: Wild) { const c = this.clearer(w); if (!c || this.dark) return; w.left = w.total = 0; c.job = null; this.run(c, c.home); }
  private cleared(w: Wild) {
    const c = this.clearer(w), got = this.wildGives(w);
    this.wild.splice(this.wild.indexOf(w), 1); this.changed(); this.cut++;
    for (const k of ITEM_KEYS) if (got[k]) this.keep(k, got[k]!);
    if (c) { c.job = null; this.learn(c, 4); this.run(c, c.home); }
    this.events.push({ t: 'levelup', x: w.x + WILD[w.kind].size / 2, y: w.y + WILD[w.kind].size / 2 });
    if (this.busying) { this.haul.n++; for (const k of ITEM_KEYS) if (got[k]) this.haul.got[k] = (this.haul.got[k] ?? 0) + got[k]!; }
    else this.toast(`${WILD[w.kind].name} cleared. ${listed(got)}`);
  }

  // ---------------------------------------------------------------- hurrying

  /** Hours until somebody is done with what they are doing. */
  hoursOf(c: Survivor): number {
    const j = c.job; if (!j) return 0;
    if (j.how === 'build') { const b = this.buildings.find(b => b.id === j.id); return b ? b.work / this.craft(c) : 0; }
    return (j.how === 'clear' ? this.wild.find(w => w.id === j.id)?.left : this.missions.find(m => m.id === j.id)?.left) ?? 0;
  }
  rushCost(c: Survivor) { return Math.max(1, Math.ceil(this.hoursOf(c) * RUSH)); }
  /** Pays gold to have somebody done at once. The day does not go by. */
  rush(c: Survivor) {
    const j = c.job, cost = this.rushCost(c);
    if (!j || this.dark || this.away(c)) return false;
    if (this.stash.gold < cost) return this.refuse('Not enough gold');
    this.stash.gold -= cost; c.go = null;
    if (j.how === 'build') { const b = this.buildings.find(b => b.id === j.id); if (b) this.finish(b); }
    else if (j.how === 'clear') { const w = this.wild.find(w => w.id === j.id); if (w) this.cleared(w); }
    else { const m = this.missions.find(m => m.id === j.id); if (m) this.back(m); }
    return true;
  }

  // ---------------------------------------------------------------- missions

  private offer(kind: MissionKind, who?: Who): Mission {
    const m = MISSIONS[kind], grown = Math.min(2, Math.floor(this.day / 15)), skulls = kind === 'call' ? Math.min(4, 1 + PEOPLE[who!].rarity) : Math.min(5, this.rng.int(m.skulls[0], m.skulls[1]) + (kind === 'look' ? 0 : grown));
    return { id: this.nextId++, kind, skulls, until: this.day + (kind === 'look' ? 0 : this.rng.int(0, 2)), who, left: 0, total: 0 };
  }
  /** Somebody out there finds your frequency. */
  private call() {
    const out = WHO.filter(w => PEOPLE[w].from <= this.day && !this.everyone.some(c => c.id === w));
    if (out.length) this.missions.push({ ...this.offer('call', out[0]), until: this.day + 2 });
  }
  /** Fills up the board for a new day. */
  private post() {
    this.missions = this.missions.filter(m => m.kind !== 'look' && m.kind !== 'overnight' && m.until >= this.day);
    this.missions.unshift(this.offer('look'));
    if (this.crew.length > 7) this.missions.unshift(this.offer('look'));
    if (isTripDay(this.day)) this.missions.unshift({ ...this.offer('overnight'), until: this.day });
    if (this.hasRadio && !this.missions.some(m => m.kind === 'call')) this.call();
    const most = Math.min(8, (this.hasRadio ? 3 : 2) + Math.floor(this.crew.length / 3)), can = MISSION_KEYS.filter(k => MISSIONS[k].often && MISSIONS[k].from <= this.day);
    const spare = () => this.missions.filter(m => m.kind !== 'look' && m.kind !== 'overnight' && m.kind !== 'call').length;
    while (can.length && spare() < most) this.missions.push(this.offer(this.pickBy(can, k => MISSIONS[k].often / (1 + 2 * this.missions.filter(m => m.kind === k).length))));
  }
  private pickBy<T>(list: T[], weight: (t: T) => number): T { let r = this.rng.next() * list.reduce((a, t) => a + weight(t), 0); for (const t of list) if ((r -= weight(t)) <= 0) return t; return list[list.length - 1]; }
  /** The first day's missions always work, so nobody starts with bad luck. */
  chance(m: Mission, who: Survivor[]) { return who.length ? this.day === 1 ? 1 : chanceOf(m.skulls, who.reduce((a, c) => a + this.stat(c, 'wits') + (c.level - 1) * 0.3, 0), this.perk('maps')) : 0; }
  missionHours(m: Mission, who: Survivor[]) { const s = who.length ? who.reduce((a, c) => a + this.stat(c, 'speed'), 0) / who.length : 0; return MISSIONS[m.kind].hours / (1 + 0.06 * s); }
  missionProblem(m: Mission, who: Survivor[]): string | null {
    if (this.dark) return 'Wait for the morning';
    if (m.total) return 'Somebody has already gone';
    if (!who.length) return 'Choose who goes';
    for (const c of who) { const p = this.workProblem(c); if (p) return p; }
    if (m.kind === 'call' && this.everyone.length + this.coming >= this.beds) return 'You need another bed first. Build a bunkhouse.';
    if (m.kind === 'overnight') return this.guard.length - who.length < STAY_HOME ? `At least ${STAY_HOME} people have to stay for the night` : null;
    return this.missionHours(m, who) > this.hoursLeft + 0.01 ? 'They would not be back before the night' : null;
  }
  /** The cleverest person free, who is suggested for every mission. */
  get goer(): Survivor | undefined { return [...this.free].sort((a, b) => this.stat(b, 'wits') - this.stat(a, 'wits'))[0]; }
  /** Missions somebody could leave for right now. */
  get openTrips() { const c = this.goer; return c ? this.missions.filter(m => !m.total && !this.missionProblem(m, [c])) : []; }
  setOff(m: Mission, who: Survivor[]) {
    const why = this.missionProblem(m, who);
    if (why) return this.refuse(why);
    m.left = m.total = m.kind === 'overnight' ? 1 : this.missionHours(m, who);
    // Whoever is away for the night leaves their place on the roof free.
    for (const c of who) { c.job = { how: 'mission', id: m.id }; this.run(c, m.kind === 'overnight' ? -1 : c.post); }
    this.events.push({ t: 'build' });
    return true;
  }
  /** Has an overnight trip turn round, as long as it is still day. */
  callBack(m: Mission) {
    if (this.dark || m.kind !== 'overnight' || !m.total) return false;
    for (const c of this.crew) if (c.job?.how === 'mission' && c.job.id === m.id) { c.job = null; this.comeHome(c); }
    m.left = m.total = 0;
    return true;
  }
  /** Back to their usual place, or another if it has been taken. */
  private comeHome(c: Survivor) { const h = this.buildings.find(b => b.id === c.home); if (h && this.hasRoom(h)) this.run(c, h.id); else this.settle(c); }
  private back(m: Mission) {
    const went = this.crew.filter(c => c.job?.how === 'mission' && c.job.id === m.id), d = MISSIONS[m.kind], chance = this.chance(m, went), good = this.rng.next() < chance, xp = Math.round((good ? 10 : 5) * (1 + m.skulls * 0.5));
    for (const c of went) { c.job = null; this.learn(c, xp); if (m.kind === 'overnight') this.comeHome(c); else this.run(c, c.home); }
    const cards: Card[] = [];
    if (good && m.kind !== 'call') { for (let n = this.rng.int(d.cards[0], d.cards[1]); n > 0; n--) cards.push(this.draw(d.gives, m.kind === 'overnight' ? 0.12 : (m.skulls - 1) * 0.07)); if (d.weapon) cards.push(this.weaponCard(d.weapon - 1 + (m.skulls > 3 ? 1 : 0))); }
    // A trip that goes wrong still brings something home.
    if (!good && m.kind !== 'call') cards.push(this.draw(d.gives, 0));
    const joined = good && m.kind === 'call' ? m.who : undefined;
    if (joined) this.join(joined);
    if (good || m.kind !== 'call') this.missions = this.missions.filter(o => o !== m); else m.left = m.total = 0;
    this.done++;
    this.take(cards);
    this.results.push({ kind: m.kind, went: went.map(c => c.id), good, chance, xp, cards, joined });
    this.events.push({ t: good ? 'loot' : 'deny' });
  }

  // ---------------------------------------------------------------- loot

  /** Draws a card. `luck` makes the better kinds likelier. */
  private draw(from: Item[], luck: number): Card {
    const what = from.length ? this.rng.pick(from) : this.pickBy(ITEM_KEYS.filter(k => CARDS[k].from <= this.day), k => CARDS[k].often), r = this.rng.next() - luck;
    const rarity = r < 0.02 ? 3 : r < 0.1 ? 2 : r < 0.36 ? 1 : 0;
    if (!from.length && this.rng.chance(0.12)) return { what: this.rng.pick(['grenade', 'molotov', 'toolkit'] as Toss[]), n: 1 + (rarity > 1 ? 1 : 0), rarity: Math.max(1, rarity) };
    return { what, n: Math.max(1, Math.round(cardSize(what, this.day) * [1, 1.6, 2.5, 4.5][rarity] * this.rng.range(0.85, 1.15))), rarity };
  }
  private weaponCard(least: number): Card {
    const top = this.day < 8 ? 1 : this.day < 22 ? 2 : 3, r = this.rng.next(), rarity = Math.min(top, Math.max(least, r < 0.06 ? 3 : r < 0.25 ? 2 : r < 0.6 ? 1 : 0));
    return { what: 'weapon', n: 1, rarity, model: this.rng.pick(MODEL_KEYS.filter(k => MODELS[k].rarity === rarity)) };
  }
  private take(cards: Card[]) {
    for (const c of cards) {
      if (c.what === 'weapon') this.weapons.push({ id: this.nextId++, model: c.model!, stars: 1 });
      else if (c.what in TOSSES) this.tosses[c.what as Toss] = Math.min(MOST_TOSSES, this.tosses[c.what as Toss] + c.n);
      else this.keep(c.what as Item, c.n);
    }
  }
  gun(c: Survivor) { return this.weapons.find(w => w.id === c.gun)!; }
  holder(w: Weapon) { return this.everyone.find(c => c.gun === w.id) ?? null; }
  /** Gives somebody a weapon. Whoever had it takes theirs in return. */
  arm(c: Survivor, w: Weapon) { const o = this.holder(w); if (o) o.gun = c.gun; c.gun = w.id; this.events.push({ t: 'build' }); }
  starProblem(w: Weapon): string | null { return w.stars >= MAX_STARS ? 'Five stars already' : this.stash.parts < starCost(w) ? `Needs ${starCost(w) - this.stash.parts} more weapon parts` : null; }
  star(w: Weapon) { const why = this.starProblem(w); if (why) return this.refuse(why); this.stash.parts -= starCost(w); w.stars++; this.events.push({ t: 'heal' }); return true; }
  dismantle(w: Weapon) {
    if (this.holder(w)) return this.refuse('Somebody is using that one');
    this.stash.parts += scrapValue(w); this.weapons.splice(this.weapons.indexOf(w), 1);
    this.events.push({ t: 'build' });
    return true;
  }

  // ---------------------------------------------------------------- time

  tick(dt: number) {
    if (this.waiting) return;
    this.tickCrew(dt);
    if (this.dark) this.tickNight(dt); else this.tickDay(dt);
  }
  /** Something has to be read or chosen before the game goes on. */
  get waiting() { return !!this.report || this.morning || this.results.length > 0 || this.gift.length > 0 || this.door.length > 0; }
  /** Is anybody doing anything that needs time to pass? */
  get working() { return this.guard.some(c => c.job); }
  /** The night can start: the day is over, or there is nothing left to wait for. */
  get canSleep() { return !this.dark && (!this.working || this.hour >= DAY - 0.01); }
  /** The day only goes by while people are working, and it waits for you while somebody is still free. */
  get running() { return !this.dark && !this.morning && this.hour < DAY && this.working && (this.passing || !this.free.length); }
  private tickDay(dt: number) {
    if (this.busying) this.keepBusy();
    if (!this.running) { if (this.hour >= DAY || !this.working) { this.passing = false; this.rest(); } return; }
    const h = Math.min(dt / HOUR, DAY - this.hour);
    this.hour += h;
    let ended = false;
    for (const b of this.buildings) if (b.doing) { const c = this.builder(b); if (c && !c.go && (b.work -= h * this.craft(c)) <= 1e-6) { this.finish(b); ended = true; } }
    for (const m of [...this.missions]) if (m.total && m.kind !== 'overnight' && (m.left -= h) <= 1e-6) { this.back(m); ended = true; }
    for (const w of [...this.wild]) if (w.total) { const c = this.clearer(w); if (!c) w.left = w.total = 0; else if (!c.go && (w.left -= h) <= 1e-6) { this.cleared(w); ended = true; } }
    if (ended) this.passing = false;
  }
  /** The next thing a free person could do that costs nothing: mending a wreck, or else clearing whatever is nearest the main house. */
  private chore(c: Survivor): Building | Wild | null {
    const left = this.hoursLeft - 0.4, mid = this.center(this.core), far = (w: Wild) => Math.hypot(w.x - mid.x, w.y - mid.y);
    const wreck = FIX_HOURS / this.craft(c) <= left ? this.buildings.find(b => b.hp <= 0 && !b.doing && !isQuick(b.kind)) : null;
    return wreck ?? this.wild.filter(w => !w.total && this.clearHours(w, c) <= left).sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  get hasChores() { return !this.dark && this.free.some(c => this.chore(c)); }
  /** Finds work for everyone who is free, from now until dark. It never spends anything. */
  keepBusy() {
    this.busying = true;
    for (const c of this.free.sort((a, b) => this.craft(b) - this.craft(a))) { const o = this.chore(c); if (!o) continue; if ('hp' in o) this.fix(o, c); else this.clear(o, c); }
    if (this.working) this.passing = true;
  }
  /** Stops finding them work. Whatever they are in the middle of carries on. */
  rest() {
    if (!this.busying) return;
    this.busying = this.passing = false;
    if (this.haul.n) this.toast(`${this.haul.n} trees and rocks cleared. ${listed(this.haul.got)}`);
    this.haul = { n: 0, got: {} };
  }
  /** Everyone eats, as far as the food goes. */
  startDay() {
    if (!this.morning) return;
    this.morning = false;
    for (const c of this.crew) this.eat(c);
    if (this.crew.some(c => c.hungry)) this.toast('There was not enough food for everyone', true);
    this.events.push({ t: 'day', n: this.day });
  }
  private eat(c: Survivor) { const n = PEOPLE[c.id].food; c.ate = this.day; c.hungry = this.stash.food < n; if (!c.hungry) this.stash.food -= n; }
  get appetite() { return this.crew.reduce((a, c) => a + PEOPLE[c.id].food, 0); }
  get needsAmmo() { return this.guard.reduce((a, c) => a + PEOPLE[c.id].ammo, 0); }

  startNight() {
    if (this.dark || this.waiting) return;
    // Only an overnight trip stays out. Other missions fit in the day, so this just calls people in early.
    for (const m of [...this.missions]) if (m.total && m.kind !== 'overnight') { for (const c of this.crew) if (c.job?.how === 'mission' && c.job.id === m.id) c.job = null; m.left = m.total = 0; }
    this.trim(); this.rest(); this.passing = false; this.mark = null; this.harm = {}; this.breach = [0, 0, 0, 0];
    this.hour = DAY;
    const h = this.horde(), kinds: ZKind[] = ZKINDS.flatMap(k => k === 'boss' ? [] : Array<ZKind>(h[k]).fill(k));
    for (let i = kinds.length - 1; i > 0; i--) { const j = this.rng.int(0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    this.queue = [];
    let from = 0;
    WAVES.forEach((share, w) => {
      const to = w === WAVES.length - 1 ? kinds.length : Math.round(from + kinds.length * share), part = kinds.slice(from, to); from = to;
      part.forEach((kind, i) => this.queue.push({ kind, side: this.sides[w][i % this.sides[w].length], at: w * 1000 + i / part.length * ARRIVE }));
      if (this.day >= LANTERN.from) { const q = this.queue.filter(q => Math.floor(q.at / 1000) === w), plain = q.filter(q => q.kind === 'walker'); if (q.length) this.rng.pick(plain.length ? plain : q).lamp = true; }
      if (h.boss && w === WAVES.length - 1) this.queue.push({ kind: 'boss', side: this.sides[w][0], at: w * 1000 + 2 });
    });
    this.queue.sort((a, b) => a.at - b.at);
    this.dark = true; this.shells = []; this.rounds.clear(); this.nightTime = 0; this.wave = 0; this.next = READY; this.fallen = []; this.lost = 0; this.tonight = 0; this.tally.clear(); this.encore = this.smell = this.braced = this.wound = this.shine = 0; this.fires = [];
    for (const k in this.waits) this.waits[k as Toss] = 0;
    let bare = 0;
    for (const c of this.crew) c.kills = 0;
    for (const c of this.guard) { const n = PEOPLE[c.id].ammo; c.loaded = this.stash.ammo >= n; if (c.loaded) this.stash.ammo -= n; else bare++; c.t = c.idle = c.kills = 0; c.told = false; delete c.watch; c.charge = 0.4; c.post = c.home; this.run(c, c.home); }
    if (bare) this.toast(`${bare} ${bare === 1 ? 'survivor has' : 'survivors have'} no ammo, and can only throw stones`, true);
    for (const b of this.buildings) if (b.kind === 'snare') b.t = 0;
    this.events.push({ t: 'night' });
  }
  /** Brings the next wave on now. */
  callWave() {
    if (!this.dark || this.wave >= WAVES.length) return;
    this.wave++; this.next = NEXT;
    for (const q of this.queue) if (Math.floor(q.at / 1000) === this.wave - 1) q.at = this.nightTime + q.at % 1000;
    this.queue.sort((a, b) => a.at - b.at);
    this.events.push({ t: 'wave', n: this.wave });
  }
  /** Somewhere along one side of the map. */
  private edge(side: number, kind: ZKind): Spot {
    const a = SIZE / 2 + (kind === 'boss' ? 0 : this.rng.range(-9, 9)), far = SIZE / 2 - 1.5;
    return { x: DX[side] ? SIZE / 2 + DX[side] * far : a, y: DY[side] ? SIZE / 2 + DY[side] * far : a };
  }
  private spawn(kind: ZKind, side: number, lamp = false) {
    const e = this.edge(side, kind); this.put(kind, e.x, e.y, side, lamp);
    if (lamp && !this.lit) { this.lit = true; this.toast('One of them has a lantern. Tap it and everyone aims at it. Stop it before it reaches a building for gold and faster powers.'); }
  }
  private put(kind: ZKind, x: number, y: number, side: number, lamp = false) {
    const hp = Math.round(ZOMBIES[kind].hp * zombieHp(this.day) * pressure(this.mood, this.day).hp * (kind === 'boss' ? this.chapter.hp : 1) * (lamp ? LANTERN.hp : 1) * (this.omen === 'swarm' ? SWARM.hp : 1));
    this.zombies.push({ id: this.nextId++, kind, x, y, hp, max: hp, face: Math.atan2(SIZE / 2 - y, SIZE / 2 - x), wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special: kind === 'leaper' || kind === 'digger' ? 0 : kind === 'sweeper' ? SWEEPS : 7, side, ...lamp ? { lamp } : {} });
  }
  private has(z: Zombie, t: Trait) { return z.kind === 'boss' ? this.chapter.traits.includes(t) : t === 'plated' && z.kind === 'plated'; }

  /** Has everyone in range aim at the one with the lantern for a while. */
  tapLantern(z: Zombie) {
    if (!this.dark || !z.lamp || z.hp <= 0) return false;
    z.told = true; this.mark = { z, left: LANTERN.aim };
    return true;
  }
  /** Puts the zombie everyone was told to aim at first, if it is one of these. */
  private aimed(list: Zombie[]) { const z = this.mark?.z; return z && list.includes(z) ? [z, ...list.filter(o => o !== z)] : list; }
  private get marked() { const m = this.mark; return m ? (z: Zombie) => z === m.z : null; }

  private tickNight(dt: number) {
    this.nightTime += dt;
    if (this.mark && ((this.mark.left -= dt) <= 0 || this.mark.z.hp <= 0 || !this.mark.z.lamp)) this.mark = null;
    for (const k in this.waits) this.waits[k as Toss] = Math.max(0, this.waits[k as Toss] - dt);
    if (this.wave < WAVES.length && !(this.wave > 0 && this.queue.some(q => q.at < 1000))) {
      if (this.wave > 0 && !this.zombies.length) this.next = Math.min(this.next, 2.5);
      if ((this.next -= dt) <= 0) this.callWave();
    }
    while (this.queue.length && this.queue[0].at <= this.nightTime && this.wave > 0) { const q = this.queue.shift()!; this.spawn(q.kind, q.side, q.lamp); if (q.kind === 'boss') { const z = this.zombies[this.zombies.length - 1]; this.toast(`${this.chapter.boss} is here`, true); this.events.push({ t: 'boss', x: z.x, y: z.y }); } }
    const hurry = (this.zombies.some(z => this.has(z, 'fast')) ? 1.35 : 1) * (this.weather === 'heat' ? 1.15 : this.weather === 'snow' ? 0.85 : 1);
    for (const f of this.fires) { f.left -= dt; if ((f.t -= dt) <= 0) { f.t = 0.4; for (const z of this.zombies) if (Math.hypot(z.x - f.x, z.y - f.y) < f.r) this.damage(z, f.hurt, f.by); } }
    this.fires = this.fires.filter(f => f.left > 0);
    for (const z of [...this.zombies]) { this.tickZombie(z, dt, hurry); if (this.report) return; }
    this.separate();
    this.tickGuns(dt);
    if (this.report) return;
    this.tickShells(dt);
    if (this.report) return;
    this.zombies = this.zombies.filter(z => z.hp > 0);
    if (this.wave >= WAVES.length && !this.queue.length && !this.zombies.length || this.nightTime > LONGEST) this.dawn(true);
  }
  /** The morning after, whether the main house stood or not. */
  private dawn(held: boolean) {
    for (const z of this.zombies) this.events.push({ t: 'die', id: z.id, x: z.x, y: z.y });
    this.zombies = []; this.queue = []; this.fires = []; this.shells = []; this.dark = false; this.hour = 0; this.mark = null;
    const from = this.breach.indexOf(Math.max(...this.breach)), worst = ZKINDS.reduce((a, k) => (this.harm[k] ?? 0) > (this.harm[a] ?? 0) ? k : a);
    const bare = this.guard.filter(c => !c.loaded).length, tip = bare ? `${bare === 1 ? 'One person' : `${bare} people`} had no ammo. Send somebody to look for some, or build an ammo bench.` : this.guard.some(c => c.hungry) ? 'Hungry people fight badly. Look for food, or build a garden.' : TIPS[worst];
    const day = this.day, all = [...this.tally].reduce((a, [, t]) => a + t.dealt, 0) || 1;
    const best = [...this.tally].map(([name, t]) => ({ name, share: t.dealt / all, kills: t.kills })).sort((a, b) => b.share - a.share).slice(0, 3);
    const cards: Card[] = [], xp = this.tonight + (held ? 5 + day : 0), was = this.rank;
    this.xp += xp;
    while (this.xp >= rankNeeds(this.rank)) { this.xp -= rankNeeds(this.rank); this.rank++; }
    if (held) { for (let n = 4 + (isBossNight(day) ? 3 : omenOf(day) ? 2 : 0) + (day > 20 ? 1 : 0); n > 0; n--) cards.push(this.draw([], isBossNight(day) || omenOf(day) ? 0.12 : 0)); if (this.rng.chance(0.25) || day === 3) cards.push(this.weaponCard(0)); }
    if (this.rank > was) cards.push(...this.box(0));
    const nursed = this.patients, care = this.sickbay ? nursing(this.sickbay.level) : 0;
    for (const c of this.everyone) if (c.hurt) c.hurt = Math.max(0, c.hurt - 1 - (nursed.includes(c) ? care : 0));
    for (const c of this.crew) this.learn(c, Math.round(c.kills * 0.6) + 3);
    // Resting people pick up a little from the others.
    for (const c of this.resting) { this.learn(c, 5); }
    if (held) {
      this.stash.gold += 6 + Math.round(day * 0.8) + 5 * this.perk('gold') + (isBossNight(day) ? 25 : 0);
      if (this.day % 2 === 0 && this.wild.length < 90) this.grow(3);
      if (day >= LAST_NIGHT) this.won = true;
      this.day++;
      this.record = Math.max(this.record, this.day);
    } else this.day = checkpointFor(day);
    // The gardens and benches carry on even after a bad night, so nobody gets stuck with nothing to shoot.
    this.stash.food = Math.max(this.stash.food, Math.min(this.storage, this.stash.food + this.yields('farm'))); this.stash.ammo = Math.max(this.stash.ammo, Math.min(this.storage, this.stash.ammo + this.yields('press')));
    const crate = this.day % CHECKPOINT === 0 && this.crate < this.day;
    if (crate) { this.crate = this.day; cards.push(...this.box(1)); this.gift = this.offerPerks(); }
    // Fences, traps and anything still standing are put right. Wrecks wait for somebody to mend them.
    for (const b of this.buildings) if (b.hp > 0 || isQuick(b.kind) || b.kind === 'core') b.hp = maxHp(b.kind, b.level);
    this.changed();
    this.take(cards);
    const out = this.missions.filter(m => m.kind === 'overnight' && m.total);
    for (const c of this.guard) { c.told = false; delete c.watch; const h = this.buildings.find(b => b.id === c.home); if (!h || !this.works(h)) this.settle(c); else this.run(c, c.home); }
    for (const m of out) this.back(m);
    this.trim();
    this.post(); this.door = []; if (held) this.knock();
    this.weather = this.day < 3 ? 'sun' : this.rng.pick(SKIES[chapterOf(this.day) - 1]);
    this.sides = this.rollSides(); this.scouted = this.scout();
    this.report = { day, held, kills: this.tonight, xp, rank: this.rank, ranked: this.rank > was, cards, crate, lost: this.lost, best, back: this.day, from, worst, tip, hurt: this.fallen };
    this.morning = true;
    this.events.push({ t: held ? 'dawn' : 'fell' });
  }
  private box(least: number) { return [this.weaponCard(least), this.draw([], 0.15), this.draw([], 0.15), this.draw([], 0.3)]; }
  yields(k: Kind) { return this.buildings.reduce((a, b) => a + (b.kind === k && this.works(b) ? this.made(b) : 0), 0); }
  private made(b: Building) { return makes(b.level) + this.perk('garden'); }

  // ---------------------------------------------------------------- perks

  /** Two to choose from, leaving out any you already have all of. */
  private offerPerks() {
    const can = PERK_KEYS.filter(p => this.perk(p) < PERK_MOST), out: Perk[] = [];
    while (can.length && out.length < 2) out.push(can.splice(this.rng.int(0, can.length - 1), 1)[0]);
    return out;
  }
  choose(p: Perk) {
    if (!this.gift.includes(p)) return false;
    this.perks[p] = this.perk(p) + 1; this.gift = []; this.events.push({ t: 'heal' });
    return true;
  }
  get kegReach() { return KEG.r * (1 + 0.2 * this.perk('kegs')); }

  // ---------------------------------------------------------------- kegs

  /** Sets off a powder keg. A new one stands there in the morning. */
  light(b: Building) {
    if (!this.dark || b.kind !== 'keg' || b.hp <= 0) return false;
    b.hp = 0; this.version++;
    this.blast(b.x + 0.5, b.y + 0.5, this.kegReach, KEG.damage * power(b.level), 'keg');
    return true;
  }

  // ---------------------------------------------------------------- the door

  /** Two strangers turn up on the second day and after every checkpoint, if there is a bed for one. */
  private knock() {
    if (this.day % CHECKPOINT !== 2 || this.everyone.length >= this.beds) return;
    const out = WHO.filter(w => PEOPLE[w].from <= this.day + 4 && !this.everyone.some(c => c.id === w) && !this.missions.some(m => m.who === w));
    while (out.length && this.door.length < 2) this.door.push(out.splice(this.rng.int(0, out.length - 1), 1)[0]);
  }
  /** Lets one of them in. The other moves on, and may call on the radio some day. */
  welcome(who: Who) {
    if (!this.door.includes(who)) return false;
    this.door = []; this.join(who); this.events.push({ t: 'heal' });
    return true;
  }

  // ---------------------------------------------------------------- throwing things

  toss(what: Toss, x: number, y: number) {
    if (!this.dark || this.tosses[what] < 1 || this.waits[what] > 0) return false;
    const n = power(this.hq) * 0.95 ** (this.hq - 1);
    if (what === 'toolkit') {
      const b = this.at(cellOf(x), cellOf(y));
      if (!b || b.hp <= 0 || b.level < 1) return this.refuse('Pick a building that is still standing');
      b.hp = Math.min(maxHp(b.kind, b.level), b.hp + maxHp(b.kind, b.level) / 2);
      this.events.push({ t: 'levelup', ...this.center(b) }, { t: 'heal' });
    } else if (what === 'grenade') this.blast(x, y, TOSSES.grenade.r, 80 * n);
    else { this.fires.push({ x, y, r: TOSSES.molotov.r, left: 6, t: 0, hurt: 9 * n * (this.weather === 'rain' ? 0.5 : 1) }); this.events.push({ t: 'boom', x, y, r: 1.2 }); }
    this.tosses[what]--; this.waits[what] = TOSSES[what].wait;
    return true;
  }

  // ---------------------------------------------------------------- zombies

  /** The way to the main house from every tile, counting fences by how long they take to break. */
  private paths(to: 'core' | 'supplies' | Building) {
    const name = typeof to === 'string' ? to : `at${to.id}`, had = this.flows[name];
    if (had) return had;
    const goals: number[] = [];
    // With no supplies left standing, looters go for the main house too.
    const aims = to === 'supplies' ? this.buildings.filter(b => isSupply(b.kind) && b.hp > 0) : [];
    for (const b of typeof to !== 'string' ? [to] : aims.length ? aims : [this.core]) for (let i = 0, s = BUILDINGS[b.kind].size; i < s * s; i++) goals.push((b.y + Math.floor(i / s)) * SIZE + b.x + i % s);
    const slow = 14 * zombieHurt(this.day);
    return this.flows[name] = flowField(SIZE, SIZE, goals, i => { const b = this.grid[i]; return !b || b.hp <= 0 ? 1 : b.kind === 'trench' ? 1.6 : isFlat(b.kind) ? 1 : 4 + Math.min(40, Math.round(b.hp / slow)); });
  }
  /** The nearest jukebox this one can hear. */
  private lure(z: Zombie) {
    if (z.kind === 'boss' || z.kind === 'looter' || z.kind === 'loner') return null;
    let best: Building | null = null, near = JUKE.range;
    for (const b of this.lures) { const d = Math.hypot(b.x + 0.5 - z.x, b.y + 0.5 - z.y); if (d < near) { near = d; best = b; } }
    return best;
  }
  /** The nearest tower, for climbers. One with somebody on it looks better. */
  private perch(z: Zombie) {
    let best: Building | null = null, near = 1e9;
    for (const b of this.buildings) { if (b.kind !== 'tower' || !this.works(b)) continue; const d = this.gap(z, b) + (this.crew.some(c => c.post === b.id) ? 0 : 6); if (d < near) { near = d; best = b; } }
    return best;
  }
  private hard(z: Zombie) { return ZOMBIES[z.kind].damage * zombieHurt(this.day) * pressure(this.mood, this.day).hurt * (this.omen === 'moon' ? MOON.hurt : 1); }
  private gap(z: Zombie, b: Building) { const s = BUILDINGS[b.kind].size; return Math.hypot(Math.max(b.x, Math.min(z.x, b.x + s)) - z.x, Math.max(b.y, Math.min(z.y, b.y + s)) - z.y); }
  private beside(z: Zombie, far: number, lines = true) {
    let best: Building | null = null;
    for (const b of this.buildings) { if (b.hp <= 0 || (lines ? isFlat(b.kind) : isLine(b.kind))) continue; const n = this.gap(z, b); if (n < far) { far = n; best = b; } }
    return best;
  }

  private tickZombie(z: Zombie, dt: number, hurry: number) {
    if (z.hp <= 0) return;
    if (z.cold) { z.cold = Math.max(0, z.cold - dt); dt *= 0.3; }
    const d = ZOMBIES[z.kind];
    z.hurt = Math.max(0, z.hurt - dt);
    if (z.leap) {
      const l = z.leap, k = l.k = Math.min(1, l.k + dt / (l.dig ? DIG.time : LEAP.time));
      z.x = l.x0 + (l.x1 - l.x0) * k; z.y = l.y0 + (l.y1 - l.y0) * k;
      if (k === 1) { z.leap = undefined; z.special = l.dig ? DIG.rest : LEAP.rest; }
      return;
    }
    if (z.caught) { z.caught = Math.max(0, z.caught - dt); z.wind = 0; return; }
    if ((z.sting -= dt) <= 0) {
      const under = this.at(Math.floor(z.x), Math.floor(z.y));
      if (z.kind === 'sweeper' && z.special > 0 && under && under.hp > 0 && (under.kind === 'mine' || under.kind === 'spikes' || under.kind === 'snare')) {
        z.special--; z.sting = 0.4; under.hp = 0; this.version++; this.events.push({ t: 'smash', id: under.id, ...this.center(under), dead: false }); return;
      }
      if (under?.kind === 'mine' && under.hp > 0) { under.hp = 0; this.version++; this.blast(under.x + 0.5, under.y + 0.5, MINE.r, MINE.damage * power(under.level), 'mine'); if (z.hp <= 0) return; }
      if (under?.kind === 'snare' && under.hp > 0 && under.t <= 0) { under.t = SNARE.wait; z.caught = z.kind === 'boss' ? SNARE.boss : SNARE.hold; z.still = 0; this.damage(z, SNARE.damage * power(under.level), 'snare'); return; }
      if (under?.kind === 'spikes' && under.hp > 0) { z.sting = SPIKES.every; this.damage(z, SPIKES.damage * power(under.level), 'spikes'); if (z.hp <= 0) return; }
    }
    if (this.has(z, 'brood') && (z.special -= dt) <= 0) { z.special = 8; for (let i = -1; i <= 1; i++) this.put('walker', z.x + i * 0.3, z.y, z.side ?? 0); }
    if (z.kind === 'spitter') {
      const aim = this.beside(z, SPIT_RANGE, false);
      if (aim) {
        const c = this.center(aim);
        z.face = Math.atan2(c.y - z.y, c.x - z.x); z.wind = Math.max(0, z.wind - dt);
        if ((z.cd -= dt) <= 0) { z.cd = d.every; z.wind = 0.3; this.events.push({ t: 'shot', x0: z.x, y0: z.y, x1: c.x, y1: c.y, look: 'spit' }); z.lamp = false; this.smash(aim, this.hard(z), z); }
        return;
      }
    }
    const dug = this.at(cellOf(z.x), cellOf(z.y))?.kind === 'trench' ? TRENCH : 1;
    const cx = cellOf(z.x), cy = cellOf(z.y), [nx, ny] = downhill(this.paths(z.kind === 'looter' ? 'supplies' : this.lure(z) ?? (z.kind === 'climber' ? this.perch(z) : null) ?? 'core'), SIZE, SIZE, cx, cy, this.solid);
    if (z.kind === 'leaper' && (z.special -= dt) <= 0 && this.at(nx, ny)?.kind === 'wall' && this.solid(nx, ny)) {
      const tx = nx * 2 - cx, ty = ny * 2 - cy;
      if (!this.solid(tx, ty)) {
        z.leap = { x0: z.x, y0: z.y, x1: tx + 0.5, y1: ty + 0.5, k: 0 }; z.wind = z.still = 0; z.face = Math.atan2(ty - cy, tx - cx);
        this.events.push({ t: 'leap', x: z.x, y: z.y });
        return;
      }
    }
    if (z.kind === 'digger' && (z.special -= dt) <= 0 && this.at(nx, ny)?.kind === 'wall' && this.solid(nx, ny) && dug === 1) {
      // Under the fence in a straight line, and up on the first open ground behind it.
      for (let i = 2; i <= DIG.far; i++) {
        const tx = cx + (nx - cx) * i, ty = cy + (ny - cy) * i, over = this.at(tx, ty);
        if (this.solid(tx, ty)) { if (over?.kind === 'wall') continue; break; }
        if (over?.kind === 'trench') break;
        z.leap = { x0: z.x, y0: z.y, x1: tx + 0.5, y1: ty + 0.5, k: 0, dig: true }; z.wind = z.still = 0; z.face = Math.atan2(ty - cy, tx - cx);
        return;
      }
    }
    // One that is wedged in turns on whatever is beside it.
    const b = this.solid(nx, ny) ? this.at(nx, ny) : z.still > 1.5 ? this.beside(z, 1.3) : null;
    if (b) {
      const reach = this.gap(z, b) < d.r + 0.3;
      if (reach) z.lamp = false;
      if (reach && z.kind === 'climber') for (const c of this.crew) if (c.post === b.id && !c.go) c.t = Math.max(c.t, RATTLE);
      if (reach && z.kind === 'bloater') { this.damage(z, z.hp); return; }
      z.cd -= dt;
      if (z.wind > 0) { if ((z.wind -= dt) <= 0) { z.cd = d.every; if (reach) this.smash(b, this.hard(z), z); } return; }
      if (reach) { if (z.cd <= 0) z.wind = 0.32; return; }
    } else z.wind = 0;
    const x = z.x, y = z.y, speed = d.speed * hurry * dug, dx = nx + 0.5 - x, dy = ny + 0.5 - y, far = Math.hypot(dx, dy) || 1, s = Math.min(speed * dt, far);
    z.face += angleDiff(Math.atan2(dy, dx), z.face) * Math.min(1, dt * 8);
    moveCircle(this.solid, z, dx / far * s, dy / far * s, d.r);
    z.still = Math.hypot(z.x - x, z.y - y) < speed * dt * 0.1 ? z.still + dt : 0;
  }
  private smash(b: Building, n: number, z?: Zombie) {
    if (b.hp <= 0) return;
    if (this.braced > 0) n *= BRACE.takes;
    if (b.kind === 'wall') n *= 1 - 0.12 * this.perk('fences'); if (b.kind === 'core') n *= 1 - 0.08 * this.perk('house');
    if (z) { const did = Math.min(n, b.hp); this.harm[z.kind] = (this.harm[z.kind] ?? 0) + did; if (b.kind === 'core') this.breach[z.side ?? 0] += did; }
    b.hp = Math.max(0, b.hp - n);
    this.events.push({ t: 'smash', id: b.id, ...this.center(b), dead: b.hp <= 0 });
    if (b.hp > 0) return;
    if (b.kind === 'core') { this.dawn(false); return; }
    if (!isQuick(b.kind)) this.lost++;
    this.version++; this.flows = {}; this.listen();
    // Anyone on that roof is hurt, jumps down and runs to another. They need a rest, but never come to worse than that.
    for (const c of this.crew) if (c.post === b.id) { c.post = -1; if (!this.fallen.includes(c.id)) this.fallen.push(c.id); c.hurt = this.mood === 'calm' || this.everyone.length < 5 ? HURT_LESS : HURT; this.run(c, this.roof().id); }
  }
  private separate() {
    const l = this.zombies;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j];
      if (a.leap || b.leap) continue;
      const dx = b.x - a.x, dy = b.y - a.y, r = ZOMBIES[a.kind].r + ZOMBIES[b.kind].r;
      if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
      const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      const k = (r - d) * 0.25, ux = d > 0.01 ? dx / d : Math.cos(a.id), uy = d > 0.01 ? dy / d : Math.sin(a.id);
      moveCircle(this.solid, a, -ux * k, -uy * k, ZOMBIES[a.kind].r);
      moveCircle(this.solid, b, ux * k, uy * k, ZOMBIES[b.kind].r);
    }
  }
  /** `soft` leaves out the flash and the splash, for flames. */
  private damage(z: Zombie, n: number, by?: Kind | Who, soft = false) {
    if (z.hp <= 0) return;
    if (by === 'turret' && this.has(z, 'plated')) n *= PLATED_TAKES;
    if (this.floods.some(f => Math.hypot(f.x - z.x, f.y - z.y) < FLOOD.range)) n *= FLOOD.more;
    if (this.smell > 0) n *= SMELL.more;
    if (by) { const name = by in PEOPLE ? PEOPLE[by as Who].name : BUILDINGS[by as Kind].name, t = this.tally.get(name) ?? { dealt: 0, kills: 0 }; t.dealt += Math.min(n, z.hp); if (n >= z.hp) t.kills++; this.tally.set(name, t); }
    z.hp -= n; if (!soft) { z.hurt = 0.15; this.events.push({ t: 'hit', x: z.x, y: z.y }); }
    if (z.hp > 0) return;
    this.kills++; this.tonight++;
    if (by && by in PEOPLE) this.crew.find(c => c.id === by)!.kills++;
    this.events.push({ t: 'die', id: z.id, x: z.x, y: z.y, kind: z.kind });
    if (z.lamp && z.told) { for (const c of this.guard) c.charge = Math.min(1, c.charge + LANTERN.charge); const n = lanternGold(this.day); this.stash.gold += n; this.events.push({ t: 'gold', x: z.x, y: z.y, n }); }
    if (this.shine > 0) { const n = 1 + Math.floor(this.day / 25); this.stash.gold += n; this.events.push({ t: 'gold', x: z.x, y: z.y, n }); }
    if (z.kind !== 'bloater') return;
    this.events.push({ t: 'boom', x: z.x, y: z.y, r: BURST_RANGE });
    for (const b of this.buildings) if (!this.report && !isFlat(b.kind) && this.gap(z, b) < BURST_RANGE) this.smash(b, this.hard(z), z);
  }

  // ---------------------------------------------------------------- survivors

  private join(id: Who) {
    const p = PEOPLE[id], w: Weapon = { id: this.nextId++, model: p.gun, stars: 1 }, home = this.roof(), level = Math.max(1, Math.min(MAX_SKILL, 1 + Math.floor(this.day / 7)));
    this.weapons.push(w);
    (this.crew.length < this.spaces ? this.crew : this.resting).push({ id, level, xp: 0, gun: w.id, home: home.id, post: home.id, job: null, hungry: false, hurt: 0, loaded: true, ...this.center(home), go: null, t: 0, charge: 0, idle: 0, kills: 0, told: false, aim: 0.8, ate: this.day });
  }
  // ---------------------------------------------------------------- who is in the base today

  /** Bases from before there was a limit can have more than a team. Whoever is not busy goes to rest, the least use first. */
  private trim() {
    const spare = this.crew.filter(c => !c.job).sort((a, b) => +!!b.hurt - +!!a.hurt || this.hits(a) * CLASSES[this.classOf(a)].rate - this.hits(b) * CLASSES[this.classOf(b)].rate);
    const was = this.crew.length;
    for (const c of spare) if (this.crew.length > TEAM) this.lie(c);
    const n = was - this.crew.length;
    if (n) this.toast(`${n} ${n === 1 ? 'person has' : 'people have'} gone to rest. Tap the people count to choose your ${TEAM}`);
  }
  private lie(c: Survivor) { this.crew.splice(this.crew.indexOf(c), 1); this.resting.push(c); Object.assign(c, { job: null, go: null, told: false, hungry: false, loaded: true, post: c.home }); delete c.watch; }
  /** Why somebody cannot go and rest, or come in, or null if they can. */
  teamProblem(c: Survivor): string | null {
    if (this.dark) return 'Wait for the morning';
    if (this.resting.includes(c)) return this.crew.length >= this.spaces ? this.spaces < TEAM ? 'Build a shack to have more people in the base' : `${TEAM} is the most for one day` : null;
    return c.job ? `${PEOPLE[c.id].name} is busy` : this.crew.length < 2 ? 'Somebody has to stay' : null;
  }
  standDown(c: Survivor) { const why = this.teamProblem(c); if (why || !this.crew.includes(c)) return this.refuse(why ?? 'Already resting'); this.lie(c); this.events.push({ t: 'build' }); return true; }
  callIn(c: Survivor) {
    const why = this.teamProblem(c); if (why || !this.resting.includes(c)) return this.refuse(why ?? 'Already here');
    this.resting.splice(this.resting.indexOf(c), 1); this.crew.push(c); this.wake(c); this.events.push({ t: 'build' }); return true;
  }
  /** Sets somebody up for the day, on their old roof if there is still room. */
  private wake(c: Survivor) {
    const b = this.buildings.find(b => b.kind === 'bunk' && this.works(b)) ?? this.core, h = this.buildings.find(b => b.id === c.home);
    Object.assign(c, this.center(b)); c.post = -1;
    if (h && this.hasRoom(h)) this.run(c, h.id); else this.settle(c);
    if (!this.morning && c.ate !== this.day) this.eat(c);
  }
  /** One goes to rest and the other takes their place. */
  swap(out: Survivor, into: Survivor) {
    if (!this.crew.includes(out) || !this.resting.includes(into)) return false;
    if (this.dark) return this.refuse('Wait for the morning');
    if (out.job) return this.refuse(`${PEOPLE[out.id].name} is busy`);
    const at = this.crew.indexOf(out);
    this.lie(out); this.resting.splice(this.resting.indexOf(into), 1); this.crew.splice(at, 0, into);
    into.home = out.home; this.wake(into); this.events.push({ t: 'build' });
    return true;
  }
  /** How much use somebody would be against what is coming tonight. */
  worth(c: Survivor) {
    const h = this.horde(), cls = this.classOf(c), fit = ZKINDS.reduce((a, k) => a + (WEAK[k].includes(cls) ? h[k] : 0), 0) / Math.max(1, h.total), w = CLASSES[cls];
    return c.hurt ? 0 : force(this.gun(c)) * w.range ** 0.5 * 1.1 ** (c.level - 1) * (1 + 0.08 * this.stat(c, 'weapons')) * (1 + (SUITS - 1) * fit) * (c.level >= POWER_LEVEL ? 1.25 : 1);
  }
  /** Fills the team with whoever is best for tonight. Anyone who is busy stays. */
  pickTeam() {
    if (this.dark) return this.refuse('Wait for the morning');
    const by = (a: Survivor, b: Survivor) => this.worth(b) - this.worth(a); let n = 0;
    while (this.resting.length && this.crew.length < this.spaces) { this.callIn([...this.resting].sort(by)[0]); n++; }
    for (;;) { const worst = this.crew.filter(c => !c.job).sort(by).at(-1), best = [...this.resting].sort(by)[0]; if (!worst || !best || this.worth(best) <= this.worth(worst) * 1.001 || !this.swap(worst, best)) break; n++; }
    return n > 0;
  }

  private learn(c: Survivor, n: number) { c.xp = Math.min(xpNeeds(c.level), c.xp + n); }
  canLevel(c: Survivor) { return !this.dark && c.level < MAX_SKILL && c.xp >= xpNeeds(c.level); }
  levelUp(c: Survivor) {
    if (!this.canLevel(c)) return this.refuse('They need more experience first');
    c.xp = 0; c.level++;
    this.events.push({ t: 'levelup', x: c.x, y: c.y });
    return true;
  }
  under(c: Survivor) { return this.buildings.find(b => b.id === c.post) ?? this.core; }
  /** Where somebody should be: on their roof, beside what they are building, or out past the trees. */
  place(c: Survivor): Spot {
    if (this.away(c) || c.job && !this.dark) {
      const b = c.job!.how === 'build' ? this.buildings.find(b => b.id === c.job!.id) : null;
      if (b) { const s = BUILDINGS[b.kind].size; return { x: b.x + s + 0.35, y: b.y + s * 0.6 }; }
      const w = c.job!.how === 'clear' ? this.wild.find(w => w.id === c.job!.id) : null;
      if (w) { const s = WILD[w.kind].size; return { x: w.x + s + 0.3, y: w.y + s * 0.6 }; }
      const a = c.job!.id * 2.4; return { x: SIZE / 2 + Math.cos(a) * 25, y: SIZE / 2 + Math.sin(a) * 25 };
    }
    return this.center(this.under(c));
  }
  on(b: Building) { return this.crew.filter(c => c.post === b.id); }
  hasRoom(b: Building) { return this.works(b) && this.on(b).length < (ROOFS[b.kind] ?? 0); }
  /** Any roof with room. The main house takes everyone if it has to. */
  private roof() { return this.hasRoom(this.core) ? this.core : this.buildings.find(b => this.hasRoom(b)) ?? this.core; }
  private settle(c: Survivor) { c.home = c.post = -1; c.home = this.roof().id; this.run(c, this.away(c) ? -1 : c.home); }
  private run(c: Survivor, id: number) {
    c.post = id; const to = this.place(c), far = Math.hypot(to.x - c.x, to.y - c.y);
    c.go = far < 0.05 ? null : { x0: c.x, y0: c.y, k: 0, time: Math.max(0.35, far / (this.dark ? RUN * (1 + 0.08 * this.stat(c, 'speed')) : RUN * 1.6)) };
  }
  /** Sends someone to a roof. By day it becomes their usual place. */
  send(c: Survivor, b: Building) {
    if (this.away(c)) return this.refuse(`${PEOPLE[c.id].name} is away until dawn`);
    if (c.post === b.id) return true;
    if (!ROOFS[b.kind]) return this.refuse('Nobody can shoot from there');
    if (!this.hasRoom(b)) return this.refuse(b.level < 1 ? 'It is not finished yet' : b.hp > 0 ? 'It is full' : 'It is wrecked');
    this.run(c, b.id); delete c.watch;
    if (this.dark) c.told = true; else c.home = b.id;
    this.events.push({ t: 'leap', x: c.x, y: c.y });
    return true;
  }
  /** Gets somebody who is on their way there at once. */
  hop(c: Survivor) {
    if (!this.dark || !c.go) return false;
    Object.assign(c, this.place(c)); c.go = null;
    this.events.push({ t: 'leap', x: c.x, y: c.y });
    return true;
  }
  /** Tells somebody to shoot whatever comes near a spot before anything else, for the rest of the night. */
  watchOver(c: Survivor, x: number, y: number) {
    if (!this.dark || this.away(c)) return false;
    if (Math.hypot(x - c.x, y - c.y) > this.reach(c)) return this.refuse(`${PEOPLE[c.id].name} cannot shoot that far`);
    c.watch = { x, y }; c.told = true;
    this.toast(`${PEOPLE[c.id].name} is watching that spot`);
    return true;
  }
  /** Everyone here tonight whose weapon is right for this kind. */
  suited(k: ZKind) { return this.guard.filter(c => WEAK[k].includes(this.classOf(c))); }
  classOf(c: Survivor): Class { return MODELS[this.gun(c).model].cls; }
  private far(c: Survivor) { return CLASSES[this.classOf(c)].range * (1 + 0.03 * this.stat(c, 'eyesight')) * (this.weather === 'fog' || this.weather === 'storm' ? 0.85 : 1); }
  reach(c: Survivor) { const b = this.under(c); return this.far(c) * (b.kind === 'tower' ? seesFurther(b.level) : 1); }
  /** How hard somebody hits, before their weapon counts. */
  private might(c: Survivor) { return 1.1 ** (c.level - 1) * (1 + 0.05 * this.perk('aim')) * this.helped.fight * (1 + 0.08 * this.stat(c, 'weapons')) * (c.hungry ? 0.6 : 1) * (c.loaded ? 1 : 0.3); }
  hits(c: Survivor) { return punch(this.gun(c)) * this.might(c); }
  private sky(look: string) { return (look === 'fire' || look === 'flame') && this.weather === 'rain' ? 0.5 : look === 'arc' && (this.weather === 'rain' || this.weather === 'storm') ? this.weather === 'storm' ? 1.6 : 1.3 : 1; }

  private tickCrew(dt: number) {
    for (const c of this.crew) {
      if (!c.go) continue;
      const to = this.place(c), g = c.go;
      g.k = Math.min(1, g.k + dt / g.time);
      c.x = g.x0 + (to.x - g.x0) * g.k; c.y = g.y0 + (to.y - g.y0) * g.k;
      if (g.k === 1) c.go = null;
    }
    if (!this.dark) return;
    for (const k of ['encore', 'smell', 'braced', 'wound', 'shine'] as const) this[k] = Math.max(0, this[k] - dt);
    const marked = this.marked;
    for (const c of this.guard) {
      const p = PEOPLE[c.id], w = CLASSES[this.classOf(c)];
      c.charge = Math.min(1, c.charge + dt / POWERS[p.power].wait * this.cheer * (1 + 0.08 * this.perk('powers')) * (1 + 0.06 * this.stat(c, 'morale')));
      const cls = this.classOf(c);
      // Only a pistol can be fired on the run.
      if (c.go && cls !== 'pistol' || (c.t -= this.encore > 0 ? dt * 2 : dt) > 0) continue;
      const far = this.reach(c), dist = (z: Zombie) => Math.hypot(z.x - c.x, z.y - c.y);
      const near = this.aimed(this.zombies.filter(z => z.hp > 0 && dist(z) < far).sort((a, b) => dist(a) - dist(b)));
      if (!near.length) { c.t = 0.15; c.idle += 0.15; this.rounds.delete(c.id); continue; }
      const spot = c.watch; if (spot && !marked?.(near[0])) { const by = (z: Zombie) => Math.hypot(z.x - spot.x, z.y - spot.y) < WATCH ? 0 : 1; near.sort((a, b) => by(a) - by(b)); }
      const free = !marked?.(near[0]) && !spot, first = free && w.splash ? this.crowd(near, w.splash) : free && cls === 'sniper' ? near.reduce((a, z) => z.hp > a.hp ? z : a) : near[0];
      // Whatever is left over from the last frame counts towards the next shot.
      let wait = w.every;
      if (cls === 'assault') { const left = (this.rounds.get(c.id) ?? BURST.shots) - 1; this.rounds.set(c.id, left || BURST.shots); wait = left ? BURST.gap : w.every - BURST.gap * (BURST.shots - 1); }
      c.t = Math.max(-0.1, c.t) + wait; c.idle = 0;
      c.aim = Math.atan2(first.y - c.y, first.x - c.x);
      this.fire(cls, { x: c.x, y: c.y }, first, near, this.hits(c) * this.sky(w.look), c.id, cls, w.splash);
    }
    if (this.auto && (this.think -= dt) <= 0) { this.think = 0.8; this.decide(); }
  }
  /** One shot of a type of weapon, from a person or from a building. */
  private fire(look: Look, from: Spot, first: Zombie, near: Zombie[], n: number, by: Who | Kind, cls?: Class, splash = 0) {
    const shot = (x1: number, y1: number, ends?: [number, number][]) => this.events.push({ t: 'shot', x0: from.x, y0: from.y, x1, y1, look, who: by in PEOPLE ? by as Who : undefined, ends });
    const hit = (z: Zombie, k = 1, soft = false) => this.damage(z, (cls && WEAK[z.kind].includes(cls) ? n * SUITS : n) * k, by, soft);
    const aim = Math.atan2(first.y - from.y, first.x - from.x), dist = (z: Zombie) => Math.hypot(z.x - from.x, z.y - from.y), off = (z: Zombie) => angleDiff(Math.atan2(z.y - from.y, z.x - from.x), aim);
    if (look === 'rocket' || look === 'mortar') {
      shot(first.x, first.y);
      const time = look === 'mortar' ? 0.9 : Math.max(0.18, dist(first) / ROCKET_SPEED);
      this.shells.push({ id: this.nextId++, kind: look, x0: from.x, y0: from.y, x1: first.x, y1: first.y, k: 0, time, z: first, n, r: splash, by, cls });
    } else if (look === 'sniper') {
      // Everything standing close to the line, nearest first, and always the one it was aimed at.
      const line = near.filter(z => z === first || Math.abs(off(z)) < 1 && Math.abs(Math.sin(off(z))) * dist(z) < PIERCE.wide).sort((a, b) => dist(a) - dist(b)), hits = [first, ...line.filter(z => z !== first).slice(0, PIERCE.most - 1)];
      const last = hits.reduce((a, z) => dist(z) > dist(a) ? z : a);
      shot(last.x, last.y, hits.map(z => [z.x, z.y])); hits.forEach((z, i) => hit(z, i ? PIERCE.keeps : 1));
    } else if (look === 'shotgun') {
      const far = CLASSES.shotgun.range * 1.15, ends: [number, number][] = [], took = new Map<Zombie, number>();
      for (let i = 0; i < PELLETS.n; i++) {
        const a = aim + ((i + 0.5) / PELLETS.n * 2 - 1) * PELLETS.wide, dx = Math.cos(a), dy = Math.sin(a);
        let best: Zombie | null = null, d = 1e9;
        for (const z of near) { const x = z.x - from.x, y = z.y - from.y, along = x * dx + y * dy; if (along > 0 && along < d && Math.abs(x * dy - y * dx) < ZOMBIES[z.kind].r + 0.2) { best = z; d = along; } }
        const at = best ? d : far; ends.push([from.x + dx * at, from.y + dy * at]);
        if (best) took.set(best, (took.get(best) ?? 0) + 1 - PELLETS.far * Math.min(1, d / far));
      }
      shot(first.x, first.y, ends);
      for (const [z, k] of took) { hit(z, k); this.shove(z, from, PELLETS.push * Math.min(1.5, k)); }
    } else if (look === 'flame') {
      shot(first.x, first.y);
      const most = by === 'flamer' ? 9 : CONE.most;
      for (const z of near.filter(z => z === first || Math.abs(off(z)) < CONE.wide || dist(z) < 1).slice(0, most)) {
        hit(z, 1, true);
        const each = n / CLASSES.flame.every * BURN.part; if (z.hp > 0) z.burn = { left: BURN.time, t: z.burn?.t ?? 0.5, n: Math.max(z.burn && z.burn.left > 0 ? z.burn.n : 0, by === 'flamer' ? each * 0.3 : each), by };
      }
    } else { shot(first.x, first.y); hit(first); }
  }
  /** Knocked back, though never through a fence. Brutes and bosses are too heavy. */
  private shove(z: Zombie, from: Spot, far: number) {
    if (z.hp <= 0 || z.leap || z.kind === 'boss' || z.kind === 'brute') return;
    const dx = z.x - from.x, dy = z.y - from.y, d = Math.hypot(dx, dy) || 1;
    for (let left = far; left > 0; left -= 0.15) moveCircle(this.solid, z, dx / d * Math.min(0.15, left), dy / d * Math.min(0.15, left), ZOMBIES[z.kind].r);
  }
  private tickShells(dt: number) {
    for (const s of this.shells) {
      if (s.z.hp > 0) { s.x1 = s.z.x; s.y1 = s.z.y; }
      if ((s.k += dt / s.time) < 1) continue;
      const at = { x: s.x1, y: s.y1 }; this.blast(at.x, at.y, s.r, s.n, s.by, s.cls);
      for (const z of this.zombies) if (Math.hypot(z.x - at.x, z.y - at.y) < s.r) this.shove(z, at, 0.45);
    }
    this.shells = this.shells.filter(s => s.k < 1);
    for (const z of this.zombies) {
      const b = z.burn; if (!b || z.hp <= 0) continue;
      b.left -= dt; if ((b.t -= dt) <= 0) { b.t += 0.5; this.damage(z, b.n * 0.5, b.by, true); }
      if (b.left <= 0) delete z.burn;
    }
  }
  private crowd(list: Zombie[], r: number) { const n = (z: Zombie) => list.filter(o => Math.hypot(o.x - z.x, o.y - z.y) < r).length; return list.slice(0, 20).reduce((a, z) => n(z) > n(a) ? z : a); }
  private blast(x: number, y: number, r: number, n: number, by?: Kind | Who, cls?: Class) {
    this.events.push({ t: 'boom', x, y, r });
    for (const z of this.zombies) if (Math.hypot(z.x - x, z.y - y) < r + ZOMBIES[z.kind].r) this.damage(z, cls && WEAK[z.kind].includes(cls) ? n * SUITS : n, by);
  }
  /** Auto: whoever has nothing to shoot goes where there is something. */
  private decide() {
    const live = this.zombies.filter(z => z.hp > 0);
    if (!live.length) return;
    for (const b of this.buildings) if (b.kind === 'keg' && b.hp > 0 && live.filter(z => Math.hypot(z.x - b.x - 0.5, z.y - b.y - 0.5) < this.kegReach).length >= 5) this.light(b);
    for (const c of this.guard) {
      const close = live.filter(z => Math.hypot(z.x - c.x, z.y - c.y) < 9).length, worst = Math.min(...this.buildings.filter(b => b.hp > 0).map(b => b.hp / maxHp(b.kind, b.level)));
      const p = PEOPLE[c.id].power, fences = this.buildings.filter(b => b.kind === 'wall'), worth = p === 'mend' || p === 'patch' ? worst < 0.6 : p === 'bricks' ? fences.filter(b => b.hp < maxHp('wall', b.level) * 0.3).length >= 3 : p === 'brace' ? worst < 0.85 && live.length >= 5
        : p === 'express' ? close >= 3 && this.guard.filter(o => o !== c && o.level >= POWER_LEVEL && o.charge < 0.67).length >= Math.min(3, this.guard.length - 1) : p === 'vanish' ? live.filter(z => z.kind !== 'boss' && Math.hypot(z.x - SIZE / 2, z.y - SIZE / 2) < 8).length >= 4 : p === 'overwind' ? close >= 5 && this.buildings.some(b => isGun(b.kind) && this.works(b)) : p === 'stomp' ? live.filter(z => Math.hypot(z.x - c.x, z.y - c.y) < 5).length >= 3 : close >= 5 || live.some(z => z.kind === 'boss') && close > 0;
      if (worth && this.ready(c)) this.use(c);
      if (c.told || c.go || c.idle < 1.2) continue;
      const far = this.far(c);
      let best: Building | null = null, most = 0;
      for (const b of this.buildings) {
        if (!ROOFS[b.kind] || !this.hasRoom(b)) continue;
        const m = this.center(b), r = b.kind === 'tower' ? far * seesFurther(b.level) : far, n = live.filter(z => Math.hypot(z.x - m.x, z.y - m.y) < r).length;
        if (n > most) { most = n; best = b; }
      }
      if (best) { c.idle = 0; this.run(c, best.id); }
    }
  }

  ready(c: Survivor) { return !this.away(c) && c.level >= POWER_LEVEL && c.charge >= 1; }
  /** Uses someone's power, if it is ready. */
  use(c: Survivor) {
    const live = this.zombies.filter(z => z.hp > 0);
    if (!this.dark || !this.ready(c) || !live.length) return false;
    const p = PEOPLE[c.id].power, n = this.might(c) * 1.05 ** (c.level - 1), dist = (z: Zombie) => Math.hypot(z.x - c.x, z.y - c.y);
    const shot = (z: Zombie, look: 'heavy' | 'arc' | 'fire') => this.events.push({ t: 'shot', x0: c.x, y0: c.y, x1: z.x, y1: z.y, look, who: c.id });
    c.charge = 0;
    this.events.push({ t: 'power', who: c.id, x: c.x, y: c.y });
    if (p === 'parcel') { const z = this.crowd(live, 2.5); shot(z, 'heavy'); this.blast(z.x, z.y, 2.5, 60 * n, c.id); }
    if (p === 'flambe') { const z = this.crowd(live, 3.2); shot(z, 'fire'); this.blast(z.x, z.y, 3.2, 55 * n, c.id); }
    if (p === 'finale') for (let i = 0; i < 5; i++) { const z = this.rng.pick(live); shot(z, 'heavy'); this.blast(z.x, z.y, 2, 38 * n, c.id); }
    if (p === 'bullseye') { const z = live.reduce((a, o) => o.hp > a.hp ? o : a); shot(z, 'heavy'); this.damage(z, 260 * n, c.id); }
    if (p === 'spark') for (const z of live.sort((a, b) => dist(a) - dist(b)).slice(0, 10)) { shot(z, 'arc'); this.damage(z, 42 * n, c.id); }
    if (p === 'swarm') for (const z of live) this.damage(z, 24 * n, c.id);
    if (p === 'chill') for (const z of live) z.cold = CHILL;
    if (p === 'encore') this.encore = ENCORE;
    if (p === 'mend') { for (const b of this.buildings) if (b.hp > 0) b.hp = Math.min(maxHp(b.kind, b.level), b.hp + maxHp(b.kind, b.level) / 4); this.events.push({ t: 'heal' }); }
    const core = this.center(this.core), nearest = (n: number, ok = (_: Zombie) => true) => live.filter(ok).sort((a, b) => Math.hypot(a.x - core.x, a.y - core.y) - Math.hypot(b.x - core.x, b.y - core.y)).slice(0, n);
    if (p === 'express') for (const o of this.guard) if (o !== c) o.charge = Math.min(1, o.charge + 1 / 3);
    if (p === 'hush') for (const z of live) z.caught = Math.max(z.caught ?? 0, z.kind === 'boss' ? 1 : HUSH);
    if (p === 'bricks') {
      // Never on top of a zombie, which would be stuck in it.
      const down = this.buildings.filter(b => b.kind === 'wall' && b.hp <= 0 && !live.some(z => Math.abs(z.x - b.x - 0.5) < 1.1 && Math.abs(z.y - b.y - 0.5) < 1.1)).slice(0, 10);
      for (const b of this.buildings) if (b.kind === 'wall' && (b.hp > 0 || down.includes(b))) b.hp = maxHp('wall', b.level);
      if (down.length) this.changed();
      this.events.push({ t: 'heal' });
    }
    if (p === 'patch') {
      const b = this.buildings.filter(b => b.hp > 0 && b.level > 0 && !isLine(b.kind)).sort((a, b) => a.hp / maxHp(a.kind, a.level) - b.hp / maxHp(b.kind, b.level))[0];
      if (b) { const m = maxHp(b.kind, b.level); b.hp = Math.min(m, b.hp + (b.kind === 'core' ? m / 3 : m)); this.events.push({ t: 'levelup', ...this.center(b) }, { t: 'heal' }); }
    }
    if (p === 'binday') { this.smell = SMELL.time; this.events.push({ t: 'boom', x: c.x, y: c.y, r: 3 }); }
    if (p === 'rounds') for (const z of nearest(3)) { shot(z, 'heavy'); this.blast(z.x, z.y, 1.8, 50 * n, c.id); }
    if (p === 'brace') { this.braced = BRACE.time; this.events.push({ t: 'heal' }); }
    if (p === 'beam') { const z = this.crowd(live, 2), a = Math.atan2(z.y - c.y, z.x - c.x); for (const o of live) { const dx = o.x - c.x, dy = o.y - c.y; if (dx * Math.cos(a) + dy * Math.sin(a) > 0 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < 1.3) { shot(o, 'fire'); this.damage(o, 70 * n, c.id); } } }
    if (p === 'overwind') { this.wound = WOUND.time; for (const b of this.buildings) { if (b.kind === 'mine') b.hp = maxHp('mine', b.level); if (b.kind === 'snare') b.t = 0; } this.version++; this.events.push({ t: 'heal' }); }
    if (p === 'strafe') { const z = this.crowd(live, 2.5), a = this.rng.range(0, Math.PI), at = { x: z.x, y: z.y }; for (let i = -3.5; i < 4; i++) this.blast(at.x + Math.cos(a) * i * 1.5, at.y + Math.sin(a) * i * 1.5, 1.7, 40 * n, c.id); }
    if (p === 'oven') { const z = this.crowd(live, 2.6); shot(z, 'fire'); this.fires.push({ x: z.x, y: z.y, r: 2.6, left: 6, t: 0, hurt: 9 * n * (this.weather === 'rain' ? 0.5 : 1), by: c.id }); this.events.push({ t: 'boom', x: z.x, y: z.y, r: 1.2 }); }
    if (p === 'net') { const z = this.crowd(live, 3); shot(z, 'heavy'); for (const o of live) if (Math.hypot(o.x - z.x, o.y - z.y) < 3) { o.caught = Math.max(o.caught ?? 0, o.kind === 'boss' ? 1 : NET); this.damage(o, 22 * n, c.id); } }
    if (p === 'vanish') for (const z of nearest(5, z => z.kind !== 'boss')) { this.events.push({ t: 'boom', x: z.x, y: z.y, r: 0.8 }); const e = this.edge(z.side ?? 0, z.kind); z.x = e.x; z.y = e.y; delete z.leap; delete z.caught; z.still = z.wind = 0; }
    if (p === 'shine') this.shine = SHINE;
    if (p === 'stomp') {
      this.events.push({ t: 'boom', x: c.x, y: c.y, r: 5 });
      for (const z of live) if (dist(z) < 5.5) {
        const d = dist(z) || 1, r = ZOMBIES[z.kind].r;
        if (z.kind !== 'boss' && !z.leap) for (let i = 0; i < 12; i++) moveCircle(this.solid, z, (z.x - c.x) / d * 0.2, (z.y - c.y) / d * 0.2, r);
        this.damage(z, 30 * n, c.id);
      }
    }
    return true;
  }

  // ---------------------------------------------------------------- defences

  /** A gun with a jammer close by, which cannot shoot. */
  jammed(b: Building) { const c = this.center(b); return this.zombies.some(z => z.kind === 'jammer' && z.hp > 0 && Math.hypot(z.x - c.x, z.y - c.y) < JAM); }
  private tickGuns(dt: number) {
    const marked = this.marked;
    for (const b of this.buildings) {
      if (b.kind === 'snare') { b.t -= dt; continue; }
      if (!this.works(b) || this.report) continue;
      const { x, y } = this.center(b);
      if (b.kind === 'mender') {
        let worst: Building | null = null, k = 1;
        for (const o of this.buildings) { const c = this.center(o), h = o.hp / maxHp(o.kind, o.level); if (h > 0 && h < k && Math.hypot(c.x - x, c.y - y) < MEND.range) { k = h; worst = o; } }
        if (worst) worst.hp = Math.min(maxHp(worst.kind, worst.level), worst.hp + MEND.heal * power(b.level) * dt);
      }
      if (!isGun(b.kind) || (b.t -= dt * Math.max(this.encore > 0 ? 2 : 1, this.wound > 0 ? WOUND.fast : 1)) > 0) continue;
      const g = GUNS[b.kind], dist = (z: Zombie) => Math.hypot(z.x - x, z.y - y);
      const near = this.aimed(this.zombies.filter(z => z.hp > 0 && dist(z) < g.range).sort((a, c) => dist(a) - dist(c)));
      if (!near.length || this.jammed(b)) { b.t = 0.1; continue; }
      const n = g.damage * power(b.level) * (1 + 0.07 * this.perk('guns')), told = marked?.(near[0]);
      b.t = g.every;
      let list = near.slice(0, g.targets);
      if (b.kind === 'sniper' && !told) list = [near.reduce((a, c) => c.hp > a.hp ? c : a)];
      if (g.splash && !told) { const crowd = (z: Zombie) => near.filter(c => Math.hypot(c.x - z.x, c.y - z.y) < g.splash).length; list = [near.slice(0, 14).reduce((a, c) => crowd(c) > crowd(a) ? c : a)]; }
      b.aim = Math.atan2(list[0].y - y, list[0].x - x);
      const look: Look = b.kind === 'flamer' ? 'flame' : b.kind, hit = n * this.sky(look), from = { x, y };
      if (b.kind === 'arc') { for (const z of list) { this.events.push({ t: 'shot', x0: x, y0: y, x1: z.x, y1: z.y, look }); this.damage(z, hit, b.kind); } continue; }
      this.fire(look, from, list[0], near, hit, b.kind, undefined, g.splash);
    }
  }
}

export function angleDiff(a: number, b: number) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** 1.5 hours reads as 1h 30m. */
export function hours(h: number) { const m = Math.max(0, Math.round(h * 60 / 5) * 5); return m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`; }
/** What came in, as +6 wood, +5 stone. */
const listed = (got: Bag) => ITEM_KEYS.filter(k => got[k]).map(k => `+${got[k]} ${k}`).join(', ');
export const listing = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l.join('');
export const rarityName = (n: number) => RARITY[n];
