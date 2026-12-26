import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.ts';
import type { Zombie } from '../src/sim/game.ts';
import { Forecast } from '../src/sim/forecast.ts';
import { ITEM_KEYS, LANTERN, MISSIONS, TIPS, WAVES, isTripDay, lanternGold, maxHp, pressure } from '../src/sim/data.ts';

type Inside = { smash(b: unknown, n: number, z?: Zombie): void; post(): void; damage(z: Zombie, n: number): void };
const inside = (g: Game) => g as unknown as Inside;
const rich = (seed = 1, hq = 3) => { const g = new Game(seed); g.wild = []; g.core.level = hq; g.core.hp = maxHp('core', hq); for (const k of ITEM_KEYS) g.stash[k] = 1e6; return g; };
const zombie = (kind: Zombie['kind'], x: number, y: number, hp = 1e6): Zombie => ({ id: 9999, kind, x, y, hp, max: hp, face: 0, wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special: 9 });
const quiet = (g: Game) => { g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; };
const answer = (f: Forecast) => { while (!f.work(500)); return f; };

test('late nights keep some weight on Tense and Grim, and none on Calm', () => {
  for (let n = 41; n <= 100; n++) {
    assert.deepEqual(pressure('calm', n), { hp: 1, hurt: 1, more: 1 });
    const t = pressure('tense', n), g = pressure('grim', n); assert.ok(t.hp >= (n % 10 ? 1.7 : 1.35), `night ${n}`); assert.ok(t.hurt > 1); assert.ok(g.hp >= t.hp);
  }
  assert.equal(pressure('tense', 61).hp, pressure('tense', 99).hp, 'it stops easing off');
});
test('the main house gets much tougher over its last three levels', () => {
  assert.ok(maxHp('core', 7) / maxHp('core', 6) < 1.3); for (const l of [8, 9, 10]) assert.ok(maxHp('core', l) / maxHp('core', l - 1) > 1.4);
  const g = rich(1, 10), s = JSON.parse(JSON.stringify(g.save())); s.buildings[0].hp = 100; assert.equal(Game.load(s).core.hp, maxHp('core', 10), 'an older save opens with it whole');
});
test('a lantern pays gold and power only if it was tapped', () => {
  const go = (tap: boolean) => { const g = rich(); g.day = 4; g.auto = false; quiet(g); const z = { ...zombie('walker', 30, 30, 10), lamp: true }; g.zombies.push(z); for (const c of g.crew) c.charge = 0.2; g.crew[0].charge = 0.9; const had = g.stash.gold; if (tap) assert.ok(g.tapLantern(z)); inside(g).damage(z, 99); return { gold: g.stash.gold - had, first: g.crew[0].charge, last: g.crew.at(-1)!.charge }; };
  assert.deepEqual(go(false), { gold: 0, first: 0.9, last: 0.2 }); const t = go(true); assert.equal(t.gold, lanternGold(4)); assert.equal(t.first, 1, 'never more than full'); assert.ok(Math.abs(t.last - 0.2 - LANTERN.charge) < 1e-9);
});
test('overnight trips start on day 12', () => { for (let d = 1; d < 12; d++) assert.ok(!isTripDay(d), `day ${d}`); assert.ok(isTripDay(12)); const g = rich(); g.day = 6; inside(g).post(); assert.ok(!g.missions.some(m => m.kind === 'overnight')); });
test('a lost convoy brings 4 to 6 cards', () => { assert.deepEqual(MISSIONS.convoy.cards, [4, 6]); });
test('looking ahead takes the middle of up to three nights, and says why', () => {
  const g = new Game(2); g.day = 15; g.mood = 'grim'; g.stash.ammo = 500; g.stash.food = 500; const was = JSON.stringify(g.save()), f = answer(new Forecast(g.save()));
  assert.equal(JSON.stringify(g.save()), was); assert.ok(f.low >= 0 && f.low <= 1); assert.ok(f.why!.side >= 0 && f.why!.side < 4); assert.ok(f.why!.tip.length > 10);
  g.rng.next(); assert.equal(answer(new Forecast(g.save())).risk, f.risk, 'luck used up in the real game does not change the word');
  const lows = (f as unknown as { done: { low: number }[] }).done.map(d => d.low).sort((a, b) => a - b); assert.ok(lows.length === 2 || lows.length === 3); assert.equal(f.low, lows.length === 3 ? lows[1] : lows[0]);
});
test('the reason names missing ammo first', () => { const g = new Game(1); g.day = 15; g.mood = 'grim'; g.stash.ammo = 0; const f = answer(new Forecast(g.save())); assert.match(f.why!.tip, /ammo/); assert.ok(TIPS[f.why!.worst]); });
test('a killed zombie says what kind it was, and one that leaves at dawn does not', () => {
  const g = rich(); g.auto = false; quiet(g); const z = zombie('brute', 30, 30, 10); g.zombies.push(z); g.events.length = 0; inside(g).damage(z, 99); const e = g.events.find(e => e.t === 'die'); assert.ok(e && e.t === 'die' && e.kind === 'brute');
  g.zombies.push({ ...zombie('walker', 2, 2), id: 5 }); g.events.length = 0; inside(g).smash(g.core, 1e9, zombie('walker', 0, 0)); assert.ok(g.events.every(e => e.t !== 'die' || !e.kind));
});
