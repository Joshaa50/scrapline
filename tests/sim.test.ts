import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.ts';
import type { Zombie } from '../src/sim/game.ts';
import { BUILDINGS, CHECKPOINT, DAY, ITEM_KEYS, KINDS, PLOT, WAVES, ZKINDS, checkpointFor, isBossNight, maxHp, topLevel, upgradeCost } from '../src/sim/data.ts';
import { MODELS, PEOPLE, WHO, starCost } from '../src/sim/crew.ts';

const DT = 1 / 30;
const run = (g: Game, s: number) => { for (let t = 0; t < s; t += DT) g.tick(DT); };
/** Lets the whole day go by, or until everybody is done. */
const pass = (g: Game) => { for (let i = 0; i < 4000 && g.working && g.hour < DAY; i++) { g.passing = true; g.tick(DT); } };
const fresh = (seed = 1, hq = 1) => { const g = new Game(seed); g.morning = false; g.wild = []; (g as unknown as { changed(): void }).changed(); g.core.level = hq; g.core.hp = maxHp('core', hq); return g; };
const rich = (seed = 1, hq = 1) => { const g = fresh(seed, hq); for (const k of ITEM_KEYS) g.stash[k] = 1e6; return g; };
/** A building that is already finished. */
const put = (g: Game, kind: Parameters<Game['build']>[0], x: number, y: number, level = 1) => { const b = g.build(kind, x, y, g.free[0])!; assert.ok(b, `${kind} fits`); if (b.doing) { for (const c of g.crew) if (c.job?.how === 'build' && c.job.id === b.id) c.job = null; b.doing = null; b.work = 0; } b.level = level; b.hp = maxHp(kind, level); return b; };
const zombie = (kind: Zombie['kind'], x: number, y: number, hp = 1e6): Zombie => ({ id: 9999, kind, x, y, hp, max: hp, face: 0, wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special: 9 });
const quiet = (g: Game) => { g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; };

test('nothing happens while somebody is free, however long you wait', () => { const g = fresh(3); run(g, 900); assert.equal(g.hour, 0); assert.equal(g.dark, false); assert.equal(g.zombies.length, 0); });
test('a survivor builds it, better hands build faster, and the clock only runs meanwhile', () => {
  const g = rich(), [a, b] = [...g.crew].sort((x, y) => g.stat(y, 'crafting') - g.stat(x, 'crafting'));
  assert.ok(g.takes(a, null, 'tower', 1) < g.takes(b, null, 'tower', 1));
  const t = g.build('tower', 10, 10, a)!; assert.equal(t.level, 0); assert.equal(g.running, false, 'the other one is free'); assert.ok(g.workProblem(a));
  pass(g); assert.equal(t.level, 1); assert.equal(a.job, null); assert.ok(Math.abs(g.hour - g.takes(a, null, 'tower', 1)) < 0.7);
});
test('work that does not fit in the day carries on, and stopping it gives everything back', () => {
  const g = rich(1, 3), a = g.crew[0], was = { ...g.stash }; g.hour = DAY - 3;
  const b = g.build('bunker', 10, 10, a)!; pass(g); assert.equal(b.level, 0); assert.ok(b.work > 0 && b.work < b.total);
  g.cancel(b); assert.deepEqual(g.stash, was); assert.equal(a.job, null); assert.ok(!g.buildings.includes(b));
});
test('buildings need room, an unlock and somebody free, and stay inside the plot', () => {
  const g = rich(), a = g.crew[0];
  assert.equal(g.build('tower', 21, 21, a), null, 'on the main house'); assert.equal(g.build('tower', PLOT.to - 1, 20, a), null, 'sticks out'); assert.equal(g.build('bunker', 10, 10, a), null, 'locked');
  assert.ok(g.build('tower', 10, 10, a)); assert.equal(g.build('shelter', 14, 14, a), null, 'already busy');
  const poor = fresh(); poor.stash.wood = 0; assert.equal(poor.build('tower', 10, 10, poor.crew[0]), null, 'too dear');
});
test('moving is free and removing gives everything back', () => {
  const g = rich(1, 3), was = { ...g.stash }, t = put(g, 'tower', 10, 10);
  assert.ok(g.move(t, 11, 10), 'may overlap where it was'); assert.equal(g.at(10, 10), null); assert.equal(g.at(12, 11), t); assert.equal(g.move(t, 21, 21), false);
  g.remove(t); assert.deepEqual(g.stash, was); assert.equal(g.at(11, 10), null);
});
test('a length of fence goes up at once, and moves and upgrades as one piece', () => {
  const g = rich(1, 2); for (let x = 10; x < 16; x++) assert.ok(g.build('wall', x, 10)); for (let y = 11; y < 14; y++) g.build('wall', 10, y);
  const first = g.at(10, 10)!, mid = g.at(12, 10)!; assert.equal(first.level, 1);
  assert.equal(g.line(mid, 14, 11).length, 3, 'only as far as the mouse'); assert.equal(g.row(mid, true).length, 6); assert.equal(g.row(first, false).length, 4);
  const list = g.row(mid, true), by = (x: number, y: number) => list.map(b => ({ x: b.x + x, y: b.y + y }));
  assert.ok(g.moveAll(list, by(1, 0))); const was = JSON.stringify(g.buildings);
  assert.equal(g.moveAll(list, by(-1, 1)), false, 'one piece is blocked'); assert.equal(JSON.stringify(g.buildings), was, 'so nothing moved');
  const wood = g.stash.wood; assert.ok(g.upgradeRow(list)); assert.ok(list.every(b => b.level === 2)); assert.equal(g.stash.wood, wood - 6 * (upgradeCost('wall', 1).wood ?? 0));
});
test('only the main house can go above the main house', () => { const g = rich(), t = put(g, 'tower', 10, 10); assert.equal(g.upgrade(t, g.crew[0]), false); assert.ok(g.upgrade(g.core, g.crew[0])); for (let i = 0; i < 3 && g.hq < 2; i++) { g.hour = 0; pass(g); } assert.equal(g.hq, 2); assert.equal(g.upgradeProblem(t), null); });
test('trees and rocks are in the way until somebody clears them, and they pay', () => {
  const g = new Game(3), w = g.wild.find(w => w.kind === 'tree')!, c = g.crew[0], wood = g.stash.wood; assert.ok(w); assert.equal(g.fits('wall', w.x, w.y), false);
  assert.ok(g.clear(w, c)); assert.equal(g.clear(w, g.crew[1]), false, 'one person is enough'); pass(g); assert.ok(g.stash.wood > wood); assert.equal(g.wildAt(w.x, w.y), null); assert.ok(g.fits('wall', w.x, w.y)); assert.equal(c.job, null);
});
test('gold finishes a job at once, without using up the day', () => {
  const g = rich(), c = g.crew[0], b = g.build('tower', 10, 10, c)!, cost = g.rushCost(c), had = g.stash.gold; assert.ok(cost > 0); assert.ok(g.rush(c)); assert.equal(b.level, 1); assert.equal(g.stash.gold, had - cost); assert.equal(g.hour, 0); assert.equal(c.job, null);
  g.stash.gold = 0; g.build('shelter', 14, 14, c); assert.equal(g.rush(c), false, 'no gold');
});
test('a base saved when days were longer still opens', () => { const g = fresh(2), s = g.save() as unknown as Record<string, unknown>; s.v = 5; s.hour = 6; delete s.wild; delete (s.stash as Record<string, unknown>).gold; const h = Game.load(s as never); assert.equal(h.hour, 3); assert.ok(h.wild.length > 20); assert.ok(h.stash.gold >= 0); for (const w of h.wild) assert.equal(h.at(w.x, w.y), null); });
test('missions: smarter people do better, two are better than one, and the pay arrives', () => {
  const g = fresh(4), m = g.missions[0]; g.day = 2; assert.ok(m); const [a, b] = [...g.crew].sort((x, y) => g.stat(y, 'wits') - g.stat(x, 'wits'));
  assert.ok(g.chance(m, [a]) >= g.chance(m, [b])); assert.ok(g.chance(m, [a, b]) > g.chance(m, [a]));
  const had = ITEM_KEYS.reduce((n, k) => n + g.stash[k], 0) + g.weapons.length; assert.ok(g.setOff(m, [a, b])); assert.equal(g.setOff(m, [a]), false); run(g, 30);
  assert.equal(g.results.length, 1); assert.ok(a.xp > 0); assert.equal(a.job, null); assert.ok(ITEM_KEYS.reduce((n, k) => n + g.stash[k], 0) + g.weapons.length + Object.values(g.tosses).reduce((x, y) => x + y) > had);
});
test('a rescue brings somebody new, and needs a bed', () => {
  const g = rich(2); g.missions.push({ id: 777, kind: 'call', skulls: 0, until: 9, who: 'rosa', left: 0, total: 0 }); const m = g.missions.at(-1)!;
  while (g.crew.length < g.beds) (g as unknown as { join(w: string): void }).join(WHO.find(w => w !== 'rosa' && !g.crew.some(c => c.id === w))!);
  assert.ok(g.missionProblem(m, [g.crew[0]])); g.beds; put(g, 'shelter', 10, 10); assert.equal(g.missionProblem(m, [g.crew[0]]), null);
  for (let i = 0; i < 20 && !g.crew.some(c => c.id === 'rosa'); i++) { g.hour = 0; g.setOff(m, [g.crew[0], g.crew[1]]); pass(g); }
  assert.ok(g.crew.some(c => c.id === 'rosa'));
});
test('everyone eats, and going without slows them down', () => {
  const g = new Game(1); g.morning = true; g.stash.food = g.appetite + 3; g.startDay(); assert.equal(g.stash.food, 3); const c = g.crew[0], n = g.craft(c); g.morning = true; g.stash.food = 0; g.startDay(); assert.ok(c.hungry); assert.ok(g.craft(c) < n);
});
test('without ammo they throw stones', () => { const g = fresh(), c = g.crew[0]; g.stash.ammo = 1e3; quiet(g); const n = g.hits(c), h = fresh(); h.stash.ammo = 0; quiet(h); assert.ok(h.hits(h.crew[0]) < n * 0.5); });
test('weapons: swapping, stars and taking apart', () => {
  const g = rich(), [a, b] = g.crew, wa = g.gun(a), wb = g.gun(b); g.arm(a, wb); assert.equal(g.gun(a), wb); assert.equal(g.gun(b), wa, 'they swap');
  const p = g.stash.parts, cost = starCost(wa), n = g.hits(b); assert.ok(g.star(wa)); assert.equal(g.stash.parts, p - cost); assert.ok(g.hits(b) > n); assert.equal(g.dismantle(wa), false, 'in use');
  const spare = { id: 4242, model: wa.model, stars: 1 }; g.weapons.push(spare); assert.ok(g.dismantle(spare)); assert.ok(!g.weapons.includes(spare));
});
test('levels need experience and make people better', () => { const g = fresh(), c = g.crew[0], n = g.hits(c); assert.equal(g.canLevel(c), false); c.xp = 1e5; const s = g.learns(c), v = g.stat(c, s); assert.ok(g.canLevel(c)); g.levelUp(c); assert.equal(c.level, 2); assert.equal(g.stat(c, s), v + 1); assert.ok(g.hits(c) > n); });
test('three waves come, calling brings the next one sooner, and dawn pays', () => {
  const g = fresh(1); g.crew.forEach(c => { c.level = 10; }); g.stash.ammo = 1e3; g.startNight(); assert.equal(g.wave, 0); g.callWave(); assert.equal(g.wave, 1);
  for (let i = 0; i < 30 * 600 && g.dark; i++) g.tick(DT); assert.ok(g.report?.held); assert.equal(g.wave, WAVES.length); assert.ok(g.report!.cards.length >= 4); assert.equal(g.day, 2); assert.ok(g.morning);
});
test('losing goes back to the checkpoint and keeps the base', () => {
  assert.equal(checkpointFor(1), 1); const g = rich(1, 3); g.day = 13; put(g, 'tower', 10, 10); const n = g.buildings.length, back = checkpointFor(13); assert.ok(back <= 13 && back > 13 - CHECKPOINT - 1);
  quiet(g); g.core.hp = 1; g.zombies.push(zombie('walker', 22, 25)); run(g, 60); assert.equal(g.report?.held, false); assert.equal(g.day, back); assert.equal(g.buildings.length, n); assert.equal(g.hq, 3); assert.ok(g.core.hp > 0);
});
test('a wreck stops working until somebody mends it, and whoever stood there rests', () => {
  const g = rich(1, 2), t = put(g, 'tower', 12, 12), c = g.crew[0]; g.auto = false; quiet(g); assert.ok(g.send(c, t)); run(g, 8); assert.equal(c.post, t.id);
  (g as unknown as { smash(b: typeof t, n: number): void }).smash(t, 1e6); assert.ok(t.hp <= 0); assert.notEqual(c.post, t.id); assert.ok(c.hurt > 0); assert.equal(g.hasRoom(t), false);
  g.zombies = []; g.queue = []; run(g, 5); assert.equal(g.dark, false); g.report = null; g.door = []; g.startDay(); assert.ok(t.hp <= 0); assert.ok(g.workProblem(c)); const d = g.crew.find(o => !o.hurt)!; assert.ok(g.fix(t, d)); pass(g); assert.equal(t.hp, maxHp('tower', t.level));
});
test('auto play moves people to the fight, but not one you sent yourself', () => {
  const g = rich(1, 2), t = put(g, 'tower', 10, 10), [a, b] = g.crew; quiet(g); g.send(a, g.core); a.told = true; g.zombies.push(zombie('walker', 8.5, 8.5)); let went = false; for (let i = 0; i < 600; i++) { g.tick(DT); went ||= b.post === t.id; } assert.ok(went); assert.equal(a.post, g.core.id);
});
test('throwables hurt, mend, run out and need a rest', () => {
  const g = fresh(); g.tosses.grenade = 2; g.crew.length = 1; quiet(g); const z = zombie('walker', 8, 8, 1e4); g.zombies.push(z); assert.ok(g.toss('grenade', z.x, z.y)); run(g, 1); assert.ok(z.hp < 1e4); assert.equal(g.tosses.grenade, 1); assert.equal(g.toss('grenade', 8, 8), false, 'still resting');
  g.tosses.toolkit = 1; g.core.hp = 100; assert.ok(g.toss('toolkit', 22, 22)); assert.ok(g.core.hp > 100);
});
test('every power does something, and then has to charge again', () => {
  for (const id of WHO) { const g = rich(1, 3); for (const c of [...g.crew]) c.id = c.id === id ? c.id : c.id; if (!g.crew.some(c => c.id === id)) (g as unknown as { join(w: string): void }).join(id); quiet(g); g.core.hp = 200; for (let i = 0; i < 6; i++) g.zombies.push({ ...zombie('walker', 25 + i * 0.4, 25), id: 500 + i }); const c = g.crew.find(c => c.id === id)!; assert.equal(g.use(c), false, `${id} not learned`); c.level = 3; c.charge = 1; assert.ok(g.use(c), id); assert.ok(c.charge < 1); }
});
test('a mine goes off once, and spikes keep hurting', () => { const g = rich(1, 4), m = put(g, 'mine', 10, 10), s = put(g, 'spikes', 30, 30); g.crew.length = 1; quiet(g); const a = zombie('walker', 10.5, 10.5, 1e5), b = zombie('walker', 30.5, 30.5, 1e5); g.zombies.push(a, b); run(g, 0.3); assert.ok(a.hp < 1e5); assert.equal(m.hp, 0); assert.ok(b.hp < 1e5); assert.ok(s.hp > 0); });
test('a keg waits for a tap, goes off once, and is back in the morning', () => {
  const g = rich(1, 3), k = put(g, 'keg', 10, 10); assert.equal(g.light(k), false, 'not by day'); g.crew.length = 1; g.auto = false; quiet(g); const z = zombie('walker', 11.5, 10.5, 1e4); g.zombies.push(z); run(g, 0.2); assert.equal(z.hp, 1e4);
  assert.ok(g.light(k)); assert.ok(z.hp < 1e4); assert.equal(g.light(k), false); g.zombies = []; g.queue = []; run(g, 1); assert.ok(g.report); assert.ok(k.hp > 0);
});
test('two strangers knock on day 2, one stays, and the game waits for you', () => {
  const g = fresh(1); g.crew.forEach(c => { c.level = 10; }); quiet(g); g.queue = []; run(g, 1); assert.equal(g.day, 2); assert.equal(g.door.length, 2); const h = Game.load(g.save()); assert.deepEqual(h.door, g.door);
  g.report = null; g.startDay(); g.startNight(); assert.equal(g.dark, false); const [a, b] = g.door, n = g.crew.length; assert.ok(g.welcome(a)); assert.equal(g.crew.length, n + 1); assert.ok(!g.crew.some(c => c.id === b)); assert.equal(g.door.length, 0); assert.equal(g.welcome(b), false);
});
test('old bases stay calm, and the choice is saved', () => { const g = fresh(); assert.equal(g.mood, 'tense'); g.mood = 'grim'; assert.equal(Game.load(g.save()).mood, 'grim'); const s = g.save(); delete s.mood; assert.equal(Game.load(s).mood, 'calm'); const n = g.horde().total; g.mood = 'calm'; assert.ok(g.horde().total < n); });
test('save and load give the same game', () => { const g = rich(5, 3); put(g, 'tower', 10, 10); g.build('shelter', 14, 14, g.free[0]); g.passing = true; run(g, 2); const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual({ ...h.save(), seed: 0 }, { ...g.save(), seed: 0 }); });
test('the numbers hang together', () => {
  assert.ok(isBossNight(10) && !isBossNight(9)); assert.ok(ZKINDS.length > 5); for (const id of WHO) assert.ok(MODELS[PEOPLE[id].gun], id);
  for (const k of KINDS) { const d = BUILDINGS[k]; assert.equal(d.limit.length, 10, k); for (let l = 1; l < topLevel(k); l++) assert.ok(ITEM_KEYS.some(i => upgradeCost(k, l)[i]), `${k} ${l}`); for (let i = 1; i < 10; i++) assert.ok(d.limit[i] >= d.limit[i - 1], k); }
  for (let n = 1; n <= 60; n++) { const g = fresh(n); g.day = n; assert.ok(g.horde().total > 5); }
});
