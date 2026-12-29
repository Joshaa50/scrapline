import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.ts';
import type { SaveData, Zombie } from '../src/sim/game.ts';
import { Forecast, outlook } from '../src/sim/forecast.ts';
import { checkSave, packSave, readSave } from '../src/sim/backup.ts';
import { DAY, ITEM_KEYS, LAST_NIGHT, PERK_KEYS, PERK_MOST, STAY_HOME, WAVES, isBossNight, isTripDay, lanternGold, maxHp, waveSize, zombieHp } from '../src/sim/data.ts';
import { WHO } from '../src/sim/crew.ts';

const DT = 1 / 30;
type Inside = { changed(): void; join(w: string): void; smash(b: unknown, n: number, z?: Zombie): void; dawn(held: boolean): void; post(): void; damage(z: Zombie, n: number): void };
const inside = (g: Game) => g as unknown as Inside;
const run = (g: Game, s: number) => { for (let t = 0; t < s; t += DT) g.tick(DT); };
const pass = (g: Game) => { for (let i = 0; i < 4000 && g.working && g.hour < DAY; i++) { g.passing = true; g.tick(DT); } };
const fresh = (seed = 1, hq = 1, bare = true) => { const g = new Game(seed); if (bare) { g.wild = []; inside(g).changed(); } g.core.level = hq; g.core.hp = maxHp('core', hq); return g; };
const rich = (seed = 1, hq = 1) => { const g = fresh(seed, hq); for (const k of ITEM_KEYS) g.stash[k] = 1e6; return g; };
const more = (g: Game, n: number) => { for (const w of WHO) if (g.crew.length < n && !g.crew.some(c => c.id === w)) inside(g).join(w); };
const zombie = (kind: Zombie['kind'], x: number, y: number, hp = 1e6): Zombie => ({ id: 9999, kind, x, y, hp, max: hp, face: 0, wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special: 9 });
const quiet = (g: Game) => { g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; };
const copy = (g: Game) => JSON.parse(JSON.stringify(g.save())) as SaveData;
const trip = (g: Game) => { g.day = 12; inside(g).post(); const m = g.missions.find(m => m.kind === 'overnight')!; assert.ok(m); return m; };

test('a day can always end, whatever people are still doing', () => {
  const g = fresh(3, 1, false), c = g.crew[0], w = g.wild.find(w => w.kind === 'rock')!; g.hour = 3.5; g.stash.gold = 0;
  assert.ok(g.clear(w, c)); assert.equal(g.canSleep, false, 'not in the middle of it'); pass(g); assert.ok(g.working); assert.ok(g.canSleep); assert.ok(Game.load(copy(g)).canSleep, 'after a reload too');
  const left = w.left; assert.ok(left > 0 && left < w.total); g.startNight(); assert.ok(g.dark); g.queue = []; g.wave = WAVES.length; run(g, 1); assert.ok(g.report); assert.equal(w.left, left, 'they carry on in the morning'); assert.equal(c.job?.id, w.id);
});
test('stopping a clearing job sets them free', () => { const g = fresh(3, 1, false), c = g.crew[0], w = g.wild[0]; g.clear(w, c); g.leave(w); assert.equal(c.job, null); assert.equal(w.total, 0); assert.ok(g.wild.includes(w)); });
test('saves that were stuck come loose when they are opened', () => {
  const g = fresh(4), m = g.missions[0], c = g.crew[0]; g.setOff(m, [c]);
  const six = copy(g); six.hour = DAY; six.missions[0].left = six.missions[0].total = 7; const h = Game.load(six); assert.ok(h.canSleep); h.startNight(); assert.ok(h.dark); assert.equal(h.crew[0].job, null);
  const five = copy(g) as unknown as Record<string, unknown>; five.v = 5; five.hour = 2; delete five.wild; delete five.sides; (five.missions as { left: number; total: number }[])[0].left = 6; (five.missions as { total: number }[])[0].total = 7;
  const k = Game.load(five as unknown as SaveData); assert.equal(k.hour, 1); assert.equal(k.missions[0].left, 3, 'halved like the day'); pass(k); assert.equal(k.results.length, 1, 'home before dark');
  const lost = copy(g); lost.missions = []; assert.equal(Game.load(lost).crew[0].job, null, 'a job that is no longer there');
});
test('a reload keeps the sides, and an old save picks them once', () => {
  for (let s = 1; s < 40; s++) { const g = fresh(s); g.day = 20; const h = Game.load(copy(g)); assert.deepEqual(h.sides, g.sides); assert.equal(h.rng.s, g.rng.s); }
  const old = copy(fresh(7)); delete old.sides; const a = Game.load(old), b = Game.load(old); assert.deepEqual(a.sides, b.sides); assert.deepEqual(Game.load(copy(a)).sides, a.sides);
});
test('a bed is kept for somebody who is being rescued', () => {
  const g = rich(2), s = g.build('shelter', 10, 10, g.crew[0])!; g.rush(g.crew[0]); more(g, 5); g.missions.push({ id: 777, kind: 'call', skulls: 1, until: 9, who: 'rosa', left: 0, total: 0 });
  g.crew.pop(); assert.equal(g.crew.length, 4); assert.ok(g.setOff(g.missions.at(-1)!, [g.crew[0]])); assert.equal(g.remove(s), false); assert.ok(g.buildings.includes(s));
});
test('clearing is counted, so the goal stays done', () => { const g = fresh(3, 1, false); g.clear(g.wild.find(w => w.kind === 'bush')!, g.crew[0]); pass(g); assert.equal(g.cut, 1); assert.equal(Game.load(copy(g)).cut, 1); });

test('from day 4 each wave has one lantern, and never before', () => {
  for (const [day, n] of [[3, 0], [4, 3], [12, 3], [40, 3]]) { const g = fresh(day); g.day = day; g.startNight(); assert.equal(g.queue.filter(q => q.lamp).length, n, `day ${day}`); assert.equal(new Set(g.queue.filter(q => q.lamp).map(q => Math.floor(q.at / 1000))).size, n); }
});
test('tapping a lantern turns every gun on it for five seconds', () => {
  const g = rich(1, 3); g.auto = false; quiet(g); const near = zombie('walker', 24, 26), far = { ...zombie('walker', 22.5, 28), id: 5, lamp: true }; g.zombies.push(near, far);
  run(g, 0.5); assert.equal(far.hp, 1e6, 'the nearest one first'); assert.equal(g.tapLantern(near), false); assert.ok(g.tapLantern(far)); const had = near.hp; near.x = 24; near.y = 26; run(g, 1); assert.ok(far.hp < 1e6); assert.equal(near.hp, had); run(g, 4.5); assert.equal(g.mark, null);
});
test('a tapped lantern pays when it is stopped in time, goes out at a building, and auto play leaves it alone', () => {
  const g = rich(1, 3); g.day = 4; quiet(g); const z = { ...zombie('walker', 30, 30, 10), lamp: true }; g.zombies.push(z); const gold = g.stash.gold; assert.ok(g.tapLantern(z)); inside(g).damage(z, 99); assert.equal(g.stash.gold, gold + lanternGold(4)); assert.ok(g.events.some(e => e.t === 'gold'));
  const y = { ...zombie('walker', 22.5, 24.6), lamp: true }; g.zombies = [y]; assert.ok(g.tapLantern(y)); run(g, 2); assert.equal(y.lamp, false); y.hp = 1; inside(g).damage(y, 9); assert.equal(g.stash.gold, gold + lanternGold(4));
  const a = fresh(2, 3); a.day = 8; a.stash.ammo = 100; a.startNight(); let told = false; for (let i = 0; i < 6000 && a.dark; i++) { a.tick(1 / 20); told ||= !!a.mark; } assert.equal(told, false); assert.ok(a.lit);
});

test('keep them busy mends first, then clears what is near, until dark, and spends nothing', () => {
  const g = fresh(5, 2, false); g.stash.wood = 100; const t = g.build('tower', 15, 21, g.crew[0]) ?? g.build('tower', 24, 24, g.crew[0])!; assert.ok(t); t.doing = null; t.work = 0; t.level = 1; t.hp = 0; g.crew[0].job = null;
  const had = { ...g.stash }, trees = g.wild.length; assert.ok(g.hasChores); g.keepBusy(); assert.equal(t.doing, 'fix'); assert.ok(g.crew.every(c => c.job)); let low = { ...g.stash };
  for (let i = 0; i < 4000 && g.busying; i++) { g.tick(DT); for (const k of ITEM_KEYS) { assert.ok(g.stash[k] >= low[k], k); } low = { ...g.stash }; }
  assert.ok(t.hp > 0); assert.ok(g.wild.length < trees - 2); assert.ok(g.stash.gold >= had.gold); assert.equal(g.busying, false); assert.ok(g.hour > 3); assert.ok(g.canSleep);
});

test('keep them busy tells everything it cleared at once, and can be stopped', () => {
  const g = fresh(5, 2, false), said: string[] = []; const keep = () => { for (const e of g.events) if (e.t === 'toast') said.push(e.text); g.events.length = 0; };
  g.keepBusy(); for (let i = 0; i < 300; i++) { g.tick(DT); keep(); }
  assert.equal(said.filter(t => t.includes('cleared')).length, 0); g.rest(); keep();
  assert.equal(said.filter(t => t.includes('trees and rocks cleared')).length, 1); assert.equal(g.busying, false); assert.equal(g.passing, false); g.rest(); keep(); assert.equal(said.length, 1);
});
test('looking ahead never touches the real game', () => {
  for (const seed of [1, 2, 3]) {
    const g = fresh(seed, 2, false); g.day = 9; g.build('wall', 18, 18); const was = JSON.stringify(g.save()), s = g.rng.s, of = outlook(g), f = new Forecast(g.save()); let n = 0;
    while (!f.work(7) && n++ < 5000); assert.ok(f.risk); assert.equal(JSON.stringify(g.save()), was); assert.equal(g.rng.s, s); assert.equal(outlook(g), of); assert.equal(g.dark, false);
    const again = new Forecast(g.save()); while (!again.work(500)); assert.equal(again.risk, f.risk, 'the same base gets the same word');
  }
});
test('the word fits the base', () => {
  const strong = rich(1, 5); more(strong, 6); strong.crew.forEach(c => { c.level = 12; }); const f = new Forecast(strong.save()); while (!f.work(500)); assert.equal(f.risk, 'Safe');
  const weak = fresh(1); weak.day = 15; weak.mood = 'grim'; const h = new Forecast(weak.save()); while (!h.work(500)); assert.equal(h.risk, 'Dangerous');
  const of = outlook(weak); weak.build('wall', 18, 18); assert.notEqual(outlook(weak), of, 'and is worked out again after a change');
});

test('an overnight trip costs defenders, comes back at dawn, and never empties the base', () => {
  assert.ok(!isTripDay(6) && !isTripDay(11) && isTripDay(12) && !isTripDay(13)); for (let d = 1; d < 90; d++) assert.ok(!(isTripDay(d) && isBossNight(d)));
  const g = rich(3, 3); let m = trip(g); assert.ok(g.missionProblem(m, [g.crew[0]]), 'two people is too few'); more(g, STAY_HOME + 1); m = g.missions.find(m => m.kind === 'overnight')!;
  assert.ok(g.missionProblem(m, g.crew.slice(0, 2)), 'nobody would be left'); const c = g.crew[0], ammo = g.needsAmmo; assert.ok(g.setOff(m, [c])); assert.ok(g.away(c)); assert.equal(g.guard.length, STAY_HOME); assert.ok(g.needsAmmo < ammo);
  assert.ok(g.canSleep, 'nobody waits for them'); const h = Game.load(copy(g)); assert.ok(h.away(h.crew[0])); assert.ok(g.callBack(m)); assert.equal(c.job, null); assert.equal(c.post, c.home); assert.ok(g.setOff(m, [c])); assert.equal(g.rush(c), false);
  quiet(g); c.level = 5; c.charge = 1; assert.equal(g.ready(c), false); assert.equal(g.send(c, g.core), false); g.zombies.push(zombie('walker', 24, 26)); run(g, 3); assert.equal(c.kills, 0); assert.ok(g.away(c));
  g.zombies = []; g.queue = []; run(g, 1); assert.ok(g.report); assert.equal(c.job, null); assert.equal(g.results.length, 1); assert.equal(g.results[0].kind, 'overnight'); assert.ok(g.on(g.core).length <= 4); assert.ok(!g.missions.some(m => m.kind === 'overnight'));
});
test('they come home after a lost night too', () => { const g = rich(3, 3); more(g, 5); const m = trip(g); g.setOff(m, g.crew.slice(0, 2)); quiet(g); inside(g).smash(g.core, 1e9, { ...zombie('brute', 0, 0), side: 2 }); assert.equal(g.report?.held, false); assert.equal(g.results.length, 1); assert.ok(g.crew.every(c => !c.job)); });

test('each checkpoint offers two perks, once, and the choice is saved', () => {
  const g = rich(1, 3); g.day = 4; quiet(g); g.queue = []; run(g, 1); assert.equal(g.day, 5); assert.equal(g.gift.length, 2); assert.notEqual(g.gift[0], g.gift[1]); g.report = null; g.door = []; g.startDay(); assert.ok(g.waiting, 'the game waits'); g.startNight(); assert.equal(g.dark, false);
  const h = Game.load(copy(g)); assert.deepEqual(h.gift, g.gift); const p = g.gift[0], no = PERK_KEYS.find(k => !g.gift.includes(k))!; assert.equal(g.choose(no), false); assert.ok(g.choose(p)); assert.equal(g.perk(p), 1); assert.equal(g.waiting, false); assert.equal(Game.load(copy(g)).perk(p), 1);
  g.day = 7; quiet(g); g.core.hp = 1; inside(g).smash(g.core, 5); assert.equal(g.day, 5); assert.equal(g.gift.length, 0, 'not again after losing');
});
test('every perk does something', () => {
  const g = rich(1, 5), c = g.crew[0]; quiet(g); g.day = 2; const hits = g.hits(c), craft = g.craft(c), chance = g.chance({ ...g.missions[0], skulls: 4 }, [c]), keg = g.kegReach; for (const p of PERK_KEYS) g.perks[p] = 1;
  assert.ok(g.hits(c) > hits && g.craft(c) > craft && g.kegReach > keg); assert.ok(g.chance({ ...g.missions[0], skulls: 4 }, [c]) > chance); const hp = g.core.hp; inside(g).smash(g.core, 100); assert.ok(hp - g.core.hp < 100);
  const loot = (gold: number) => { const g = rich(1, 5); g.perks.gold = gold; quiet(g); g.queue = []; const had = g.stash.gold; run(g, 1); return g.stash.gold - had; }; assert.equal(loot(1) - loot(0), 5);
  assert.ok(PERK_KEYS.length >= 8 && PERK_KEYS.length * PERK_MOST > 20);
});
test('zombies grow more slowly after the last night of the story', () => { const up = (n: number) => zombieHp(n + 1) / zombieHp(n); assert.ok(up(LAST_NIGHT + 5) < up(LAST_NIGHT - 5)); assert.ok(up(LAST_NIGHT + 5) > 1); assert.ok(waveSize(100) - waveSize(50) < waveSize(50) - waveSize(20)); });

test('losing says which side it came from, what did it, and what to try', () => {
  const g = rich(1, 3); quiet(g); inside(g).smash(g.core, 50, { ...zombie('walker', 0, 0), side: 1 }); inside(g).smash(g.core, 1e9, { ...zombie('brute', 0, 0), side: 3 }); const r = g.report!; assert.equal(r.held, false); assert.equal(r.from, 3); assert.equal(r.worst, 'brute'); assert.match(r.tip, /Brute/);
  const h = fresh(1); h.stash.ammo = 0; quiet(h); inside(h).smash(h.core, 1e9, zombie('walker', 0, 0)); assert.match(h.report!.tip, /ammo/);
});

test('a backup comes back exactly, and anything broken is turned away', () => {
  const g = rich(6, 3); more(g, 6); g.stash.gold = 40; g.build('tower', 10, 10, g.free[0]); g.build('wall', 14, 14); g.setOff(trip(g), [g.free[0]]); const s = g.save(), text = packSave(s); assert.deepEqual(readSave(text), s); assert.deepEqual(readSave(` ${text.slice(0, 90)}\n${text.slice(90)} `), s, 'broken over lines');
  for (const t of ['', 'hello', text.slice(0, -9), text.slice(4), text.slice(0, 400) + text.slice(420), 'SCRAPLINE1.' + btoa('{}'), 'SCRAPLINE1.' + btoa('null')]) assert.equal(readSave(t), null, t.slice(0, 20));
  const bad = (f: (s: SaveData & Record<string, any>) => void) => { const c = copy(g) as SaveData & Record<string, any>; f(c); assert.equal(checkSave(c), null, String(f)); };
  bad(s => { s.v = 7 as 6; }); bad(s => { s.crew = []; }); bad(s => { s.buildings.shift(); }); bad(s => { s.crew[0].id = 'x' as 'dot'; }); bad(s => { s.crew[0].gun = -5; }); bad(s => { s.stash.wood = null as unknown as number; }); bad(s => { s.day = -1; }); bad(s => { s.buildings[1].kind = 'constructor' as 'wall'; }); bad(s => { s.buildings[1].x = 90; }); bad(s => { s.sides = [[9], [1], [1]]; }); bad(s => { s.weather = '<b>' as 'sun'; }); bad(s => { delete (s as Partial<SaveData>).missions; });
  const extra = copy(g) as SaveData & Record<string, unknown>; extra.tick = 1; assert.ok(!('tick' in checkSave(extra)!));
  const old = copy(fresh(2)) as SaveData & Record<string, any>; old.v = 5 as 6; for (const k of ['wild', 'sides', 'perks', 'gift', 'cut', 'lit', 'mood', 'door']) delete old[k]; delete (old.stash as Partial<SaveData['stash']>).gold; assert.ok(checkSave(old));
});
