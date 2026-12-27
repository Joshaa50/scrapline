// A sensible, unhurried player, for checking the balance over the whole game.
import { BUILDINGS, DAY, MISSIONS, ROOFS_FIRST, isQuick, topLevel } from './help.ts';
import type { Kind } from '../src/sim/data.ts';
import { MODELS, PEOPLE, punch, starCost } from '../src/sim/crew.ts';
import { Game } from '../src/sim/game.ts';
import type { Building } from '../src/sim/game.ts';
import type { Survivor } from '../src/sim/crew.ts';

/** Finds room for a building, near the main house and a little spread out. */
export function room(g: Game, kind: Kind) {
  const c = g.center(g.core), s = BUILDINGS[kind].size;
  let best: { x: number; y: number } | null = null, near = 1e9;
  for (let y = 8; y < 37; y++) for (let x = 8; x < 37; x++) {
    if (!g.fits(kind, x, y)) continue;
    const d = Math.hypot(x + s / 2 - c.x, y + s / 2 - c.y), want = kind === 'tower' || kind === 'bunker' ? 6 : 4;
    const v = Math.abs(d - want) + ((x + y) % 2) * 0.1 + g.buildings.filter(b => b.kind === kind).reduce((a, b) => a + 6 / (1 + Math.hypot(b.x - x, b.y - y)), 0);
    if (v < near) { near = v; best = { x, y }; }
  }
  return best;
}
/** Perks worth having for a base that mostly runs itself, best first. */
const LIKES = ['aim', 'guns', 'house', 'powers', 'fences', 'hands', 'garden', 'maps', 'kegs', 'gold'];
export function manage(g: Game) {
  if (g.gift.length) g.choose([...g.gift].sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0]);
  g.pickTeam();
  for (const c of g.everyone) if (g.canLevel(c)) g.levelUp(c);
  for (const c of g.crew) {
    if (g.canLevel(c)) g.levelUp(c);
    const spare = g.weapons.filter(w => !g.holder(w)).sort((a, b) => punch(b) - punch(a))[0];
    if (spare && MODELS[spare.model].rarity > MODELS[g.gun(c).model].rarity) g.arm(c, spare);
  }
  for (const w of [...g.weapons]) if (!g.holder(w) && MODELS[w.model].rarity < 2) g.dismantle(w);
  for (let n = 0; n < 30; n++) { const w = g.weapons.filter(w => g.holder(w) && w.stars < 5).sort((a, b) => starCost(a) - starCost(b))[0]; if (!w || starCost(w) > g.stash.parts) break; g.star(w); }
}
const best = (list: Survivor[], f: (c: Survivor) => number) => [...list].sort((a, b) => f(b) - f(a))[0];
/** Gives everyone who is free something to do. */
export function assign(g: Game, upgrades = true, trips = true) {
  const build = () => {
    const c = best(g.free, c => g.stat(c, 'crafting')); if (!c) return false;
    const wreck = g.buildings.find(b => b.hp <= 0 && !b.doing); if (wreck) return g.fix(wreck, c);
    if (!upgrades) return false;
    const needBeds = g.everyone.length >= g.beds;
    const order: Kind[] = [...(needBeds ? [...(g.spaces < 8 ? ['shelter', 'bunker'] : ['bunk']), 'shelter', 'bunk'] as Kind[] : []), 'radio', 'tower', ...(g.appetite > g.storage * 0.6 || g.needsAmmo > g.storage * 0.6 ? ['store'] as Kind[] : []), 'farm', 'press', 'turret', 'bunker', 'store', 'mortar', 'arc', 'sniper', 'flamer', 'rocket', 'mender', 'shelter'];
    // Hopeless without space, so somebody clears the nearest tree or rock now and then.
    const near = g.wild.filter(w => !w.total).sort((a, b) => Math.hypot(a.x - 22, a.y - 22) - Math.hypot(b.x - 22, b.y - 22))[0];
    if (near && (g.hoursLeft < 2 || order.some(k => !g.buildProblem(k) && !room(g, k)))) return g.clear(near, c);
    for (const k of order) if (!g.buildProblem(k)) { const p = room(g, k); if (p && g.build(k, p.x, p.y, c)) return true; }
    if (!g.upgradeProblem(g.core)) return g.upgrade(g.core, c);
    const saving = g.hq < 10 && !g.core.doing && g.hq * 4.5 < g.day;
    const up = g.buildings.filter(b => !isQuick(b.kind) && b.kind !== 'core' && b.level < topLevel(b.kind) && !g.upgradeProblem(b)).sort((a, b) => a.level - b.level)[0];
    return up && !saving ? g.upgrade(up, c) : false;
  };
  const go = () => {
    const open = g.missions.filter(m => !m.total && m.kind !== 'overnight').sort((a, b) => score(b) - score(a));
    for (const m of open) for (const size of [1, 2]) {
      const who = [...g.free].sort((a, b) => g.stat(b, 'wits') - g.stat(a, 'wits')).slice(0, size);
      if (who.length === size && !g.missionProblem(m, who) && (g.chance(m, who) > 0.6 || size === 2 && g.chance(m, who) > 0.35)) return g.setOff(m, who);
    }
    return false;
  };
  const short = (k: 'food' | 'ammo') => g.stash[k] < (k === 'food' ? g.appetite : g.needsAmmo) * 1.6;
  const score = (m: { kind: keyof typeof MISSIONS }) => m.kind === 'call' ? 99 : (m.kind === 'garden' && short('food') || m.kind === 'depot' && short('ammo') ? 50 : 0) + MISSIONS[m.kind].cards[1] + (MISSIONS[m.kind].weapon ?? 0) * 3;
  // Two of a big enough crew go out for the night when it looks promising.
  const trip = trips && g.crew.length >= 6 ? g.missions.find(m => m.kind === 'overnight' && !m.total) : null;
  if (trip) { const who = [...g.free].sort((a, b) => g.stat(b, 'wits') - g.stat(a, 'wits')).slice(0, 2); if (!g.missionProblem(trip, who) && g.chance(trip, who) > 0.6) g.setOff(trip, who); }
  for (let n = 0; n < 60 && g.free.length; n++) if (!(n % 2 ? go() || build() : build() || go())) break;
}
export function walls(g: Game) {
  const quick = (k: Kind, spots: [number, number][]) => { for (const [x, y] of spots) if (!g.buildProblem(k) && g.stash.wood > 25 && g.fits(k, x, y)) g.build(k, x, y); };
  const line: [number, number][] = []; for (let i = 12; i <= 33; i++) line.push([i, 12], [i, 33], [12, i], [33, i]);
  quick('wall', line);
  quick('mine', [[22, 36], [36, 22], [22, 9], [9, 22], [20, 36], [36, 20], [20, 9], [9, 20]]);
  quick('keg', [[23, 35], [35, 23], [23, 10], [10, 23]]);
  const w = g.buildings.filter(b => b.kind === 'wall');
  if (w.length > 40 && g.weakest(w)[0].level < g.hq && g.stash.wood > 200 + g.hq * 60) g.upgradeRow(w);
}
export interface Played { days: number; losses: number[]; seconds: number; game: Game; log: string[] }
export function playAll(seed: number, to = 50, upgrades = true, most = 40, mood: Game['mood'] = 'tense', trips = true, taps = false): Played {
  const g = new Game(seed); g.mood = mood; const losses: number[] = [], log: string[] = [];
  let seconds = 0;
  const run = () => { g.tick(1 / 20); seconds += 1 / 20; g.events.length = 0; };
  while (g.record <= to && losses.length < most) {
    g.report = null; g.results = []; if (g.gift.length) manage(g); g.startDay(); if (g.door.length) g.welcome(g.door[0]);
    manage(g);
    for (let n = 0; n < 40; n++) {
      assign(g, upgrades, trips); if (upgrades) walls(g);
      if (!g.working || g.hour >= DAY) break;
      g.passing = true;
      for (let i = 0; i < 800 && g.passing && !g.results.length; i++) run();
      g.results = []; seconds += 6;
    }
    // Sharp eyes and long range go in the towers.
    const slots = g.buildings.filter(b => ROOFS_FIRST.includes(b.kind) && g.works(b));
    for (const c of [...g.crew].sort((a, b) => g.reach(b) - g.reach(a))) { const b = slots.find(b => g.hasRoom(b)); if (b && g.under(c).kind === 'core') g.send(c, b); }
    seconds += 15;
    const day = g.day, had = g.stash.ammo - g.needsAmmo, fed = g.crew.filter(c => c.hungry).length;
    g.startNight();
    for (let i = 0; i < 9000 && g.dark; i++) { if (g.zombies.length > 7 && i % 60 === 0) { const z = g.zombies[0]; g.toss('grenade', z.x, z.y) || g.toss('molotov', z.x, z.y); } if (taps && i % 20 === 0) { const z = g.zombies.find(z => z.lamp && !z.told && Math.hypot(z.x - 22.5, z.y - 22.5) < 13); if (z) g.tapLantern(z); } run(); }
    const r = g.report!; if (!r.held) losses.push(day);
    const s = g.stash;
    log.push(`${String(day).padStart(2)} ${r.held ? 'held' : 'LOST'} hq${g.hq} ${g.crew.length}+${g.resting.length} people lvl ${(g.crew.reduce((a, c) => a + c.level, 0) / g.crew.length).toFixed(1)} rank ${g.rank} lost ${r.lost} hungry ${fed} ammo ${had} | wood ${s.wood} stone ${s.stone} metal ${s.metal} parts ${s.parts} food ${s.food}/${g.storage} | ${Math.round(seconds / 60)} min ${r.best.map(b => b.name + ' ' + Math.round(b.share * 100)).join(', ')}`);
  }
  return { days: g.record, losses, seconds, game: g, log };
}
export { PEOPLE };
export type { Building };
