// Lures, snares, floodlights, the right weapon for the job, watching a spot, and the odd nights.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOD, ITEM_KEYS, OMENS, SNARE, SUITS, WAVES, ZKINDS, isBossNight, maxHp, omenOf, waveSize } from '../src/sim/data.ts';
import { checkSave } from '../src/sim/backup.ts';
import { Game } from '../src/sim/game.ts';
import type { Zombie } from '../src/sim/game.ts';

const rich = (hq = 4) => { const g = new Game(1); g.wild = []; g.save(); (g as unknown as { changed(): void }).changed(); g.core.level = hq; g.core.hp = maxHp('core', hq); for (const k of ITEM_KEYS) g.stash[k] = 1e6; g.auto = false; return g; };
const zombie = (kind: Zombie['kind'], x: number, y: number, hp = 1e6): Zombie => ({ id: 9999, kind, x, y, hp, max: hp, face: 0, wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special: 9 });
const quiet = (g: Game) => { g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; };
const run = (g: Game, s: number) => { for (let t = 0; t < s; t += 0.05) g.tick(0.05); };
const hurt = (g: Game, z: Zombie, n: number) => (g as unknown as { damage(z: Zombie, n: number): void }).damage(z, n);

test('zombies go for a jukebox first, but bosses and looters do not', () => {
  for (const [kind, drawn] of [['walker', true], ['brute', true], ['boss', false], ['looter', false]] as const) {
    const g = rich(), j = g.build('juke', 30, 34)!; assert.ok(j); quiet(g); for (const c of g.guard) c.loaded = false;
    const z = zombie(kind, 23, 36); g.zombies.push(z); run(g, 9);
    assert.equal(j.hp < maxHp('juke', 1), drawn, kind);
  }
});
test('a broken jukebox stops playing, and is whole again in the morning', () => {
  const g = rich(), j = g.build('juke', 30, 34)!; quiet(g); (g as unknown as { smash(b: unknown, n: number): void }).smash(j, 1e6); assert.equal(j.hp, 0);
  g.zombies = []; g.queue = []; run(g, 1); assert.ok(g.report); assert.equal(g.report!.lost, 0); assert.equal(j.hp, maxHp('juke', 1));
});
test('a snare holds one zombie, then has to be set again', () => {
  const g = rich(), s = g.build('snare', 30, 34)!; assert.ok(s); quiet(g); g.crew.length = 1; const a = zombie('walker', 30.5, 34.5), b = { ...zombie('walker', 30.5, 34.5), id: 5 }; g.zombies.push(a, b); run(g, 0.2);
  assert.equal(+!!a.caught + +!!b.caught, 1); assert.ok(s.t > SNARE.hold); const held = a.caught ? a : b, x = held.x; run(g, 2); assert.ok(Math.abs(held.x - x) < 0.6); run(g, 4); assert.ok(!held.caught);
});
test('zombies take more damage in a floodlight', () => { const g = rich(); assert.ok(g.build('flood', 30, 34)); quiet(g); const a = zombie('walker', 31, 34, 1000), b = zombie('walker', 10, 10, 1000); hurt(g, a, 100); hurt(g, b, 100); assert.equal(1000 - b.hp, 100); assert.equal(1000 - a.hp, 100 * FLOOD.more); });
test('the right weapon hits harder', () => {
  const g = rich(), c = g.crew.find(c => g.classOf(c) === 'assault')!, one = (kind: Zombie['kind']) => { g.crew = [c]; quiet(g); const z = { ...zombie(kind, 24, 25), caught: 99 }; g.zombies = [z]; g.events.length = 0; c.t = 0; c.go = null; g.tick(0.01); g.dark = false; return 1e6 - z.hp; };
  const plain = one('walker'), right = one('spitter'); assert.ok(plain > 0); assert.ok(Math.abs(right / plain - SUITS) < 0.01, `${right / plain}`); assert.ok(g.suited('spitter').includes(c)); assert.ok(!g.suited('walker').includes(c));
});
test('somebody watching a spot shoots there first, and forgets it by morning', () => {
  const g = rich(); quiet(g); const c = g.crew[0]; g.crew = [c]; c.go = null; const near = { ...zombie('walker', c.x + 2, c.y), id: 1, caught: 99 }, far = { ...zombie('walker', c.x, c.y + 6), id: 2, caught: 99 }; g.zombies = [near, far];
  assert.equal(g.watchOver(c, c.x + 40, c.y), false); assert.ok(g.watchOver(c, far.x, far.y)); g.tick(0.01); c.t = 0; g.tick(0.01); assert.ok(far.hp < 1e6); assert.equal(near.hp, 1e6);
  g.zombies = []; g.queue = []; run(g, 1); assert.equal(c.watch, undefined);
});
test('a second tap gets somebody there at once', () => { const g = rich(), t = g.build('tower', 28, 28, g.free[0])!; for (const c of g.crew) c.job = null; t.doing = null; t.level = 1; t.hp = 200; quiet(g); const c = g.crew[0]; run(g, 0.5); assert.ok(g.send(c, t)); assert.ok(c.go); assert.ok(g.hop(c)); assert.equal(c.go, null); assert.equal(c.x, 29); });
test('odd nights never land on a boss, add up, and all turn up', () => {
  const all = new Set<string>(); for (let d = 1; d < 120; d++) { const o = omenOf(d), g = rich(); g.day = d; const h = g.horde(); assert.equal(ZKINDS.reduce((a, k) => a + h[k], 0), h.total); assert.ok(ZKINDS.every(k => h[k] >= 0)); if (o) { all.add(o); assert.ok(!isBossNight(d)); } }
  assert.equal(all.size, Object.keys(OMENS).length); const g = rich(); g.day = 7; g.mood = 'calm'; assert.ok(g.horde().total > waveSize(7));
});
test('a base with all of it can be saved and opened', () => { const g = rich(); g.build('juke', 30, 34); g.build('snare', 31, 34); g.build('flood', 32, 34); assert.ok(checkSave(g.save())); assert.equal(Game.load(g.save()).count('snare'), 1); });
