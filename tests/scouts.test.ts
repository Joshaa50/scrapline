// Zombies that answer how the base is built.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEM_KEYS, SCOUTS, SCOUT_KEYS, WAVES, ZKINDS, ZOMBIES, maxHp } from '../src/sim/data.ts';
import type { Kind } from '../src/sim/data.ts';
import { checkSave, packSave, readSave } from '../src/sim/backup.ts';
import { Game } from '../src/sim/game.ts';
import type { Building, Zombie } from '../src/sim/game.ts';

type Inside = { changed(): void; scout(): string[]; dawn(held: boolean): void };
const rich = (hq = 10) => { const g = new Game(1); g.wild = []; g.core.level = hq; g.core.hp = maxHp('core', hq); (g as unknown as Inside).changed(); for (const k of ITEM_KEYS) g.stash[k] = 1e6; g.auto = false; return g; };
const put = (g: Game, kind: Kind, x: number, y: number) => { const b = g.build(kind, x, y, g.free[0]) as Building; assert.ok(b, `${kind} ${x} ${y}`); b.level = 1; b.doing = null; b.hp = maxHp(kind, 1); for (const c of g.crew) c.job = null; (g as unknown as Inside).changed(); return b; };
const zombie = (kind: Zombie['kind'], x: number, y: number, special = 0): Zombie => ({ id: 9999, kind, x, y, hp: 1e6, max: 1e6, face: 0, wind: 0, cd: 0, hurt: 0, sting: 0, still: 0, special });
const quiet = (g: Game) => { g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; };
const run = (g: Game, s: number) => { for (let t = 0; t < s; t += 0.05) g.tick(0.05); };
const scout = (g: Game) => (g as unknown as Inside).scout();

test('a plain base gets no special answer, and leaning on something does', () => {
  const g = rich(); g.day = 40; assert.deepEqual(scout(g), []);
  put(g, 'juke', 30, 34); assert.deepEqual(scout(g), ['loner']); g.day = 5; assert.deepEqual(scout(g), []); g.day = 40;
  for (let x = 10; x < 10 + SCOUTS.digger.at / 2; x++) { put(g, 'wall', x, 10); put(g, 'wall', x, 36); }
  assert.deepEqual([...scout(g)].sort(), ['digger', 'loner']); g.day = 20; assert.equal(scout(g).length, 1);
});
test('they replace other zombies, so the night is no bigger', () => {
  for (const day of [12, 25, 40, 50]) { const g = rich(); g.day = day; const was = g.horde(); g.scouted = SCOUT_KEYS.filter(k => ZOMBIES[k].from <= day).slice(0, 2); const h = g.horde(); assert.equal(h.total, was.total); assert.equal(ZKINDS.reduce((a, k) => a + h[k], 0), h.total); assert.ok(ZKINDS.every(k => h[k] >= 0)); for (const k of g.scouted) assert.ok(h[k] > 0); }
});
test('what they saw is settled at dawn, saved, and worked out for older saves', () => {
  const g = rich(); g.day = 30; put(g, 'juke', 30, 34); assert.deepEqual(g.scouted, []); g.startNight(); (g as unknown as Inside).dawn(true); assert.deepEqual(g.scouted, ['loner']);
  const s = g.save(); assert.deepEqual(Game.load(s).scouted, ['loner']); assert.deepEqual(readSave(packSave(s))!.scouted, ['loner']);
  const old = { ...s }; delete old.scouted; assert.ok(checkSave(old)); assert.deepEqual(Game.load(old).scouted, ['loner']); assert.equal(checkSave({ ...s, scouted: ['nobody'] }), null);
});
test('a loner walks past a jukebox', () => {
  const g = rich(), j = put(g, 'juke', 30, 34); quiet(g); for (const c of g.guard) c.loaded = false;
  g.zombies.push(zombie('loner', 23, 36)); run(g, 9); assert.equal(j.hp, maxHp('juke', 1));
});
test('a sweeper clears three traps and no more, and they are back in the morning', () => {
  const g = rich(), traps = [30, 31, 32, 33].map(x => put(g, 'spikes', x, 34)); quiet(g); g.crew.length = 1;
  const z = zombie('sweeper', 30.5, 34.5, 3); g.zombies.push(z);
  for (const t of traps) { z.x = t.x + 0.5; z.y = t.y + 0.5; z.sting = 0; g.tick(0.05); }
  assert.deepEqual(traps.map(t => t.hp > 0), [false, false, false, true]); assert.ok(z.hp < 1e6);
  g.zombies = []; g.queue = []; run(g, 1); assert.ok(traps.every(t => t.hp > 0));
});
test('a climber goes for a tower, and stops whoever is up there from shooting', () => {
  const g = rich(), t = put(g, 'tower', 30, 21), c = g.crew[0]; g.send(c, t); run(g, 0.05); quiet(g); c.home = c.post = t.id; c.go = null; g.crew.length = 1;
  const z = zombie('climber', 34, 22); g.zombies.push(z); run(g, 6); assert.ok(t.hp < maxHp('tower', 1)); const was = z.hp; run(g, 3); assert.equal(z.hp, was);
});
test('a digger tunnels under a thick fence, but not from a trench', () => {
  for (const dug of [false, true]) {
    const g = rich(); for (const x of [30, 31]) for (let y = 8; y < 37; y++) put(g, 'wall', x, y); if (dug) for (let y = 8; y < 37; y++) put(g, 'trench', 32, y);
    quiet(g); g.crew.length = 1; const z = zombie('digger', 34.5, 22.5); g.zombies.push(z); run(g, 7); assert.equal(z.x < 30, !dug, `${dug} ${z.x}`);
  }
});
test('a jammer stops the guns near it', () => {
  const g = rich(), t = put(g, 'turret', 30, 34); quiet(g); g.crew.length = 1; g.crew[0].loaded = false; const z = zombie('walker', 33, 38), j = zombie('jammer', 33, 36); g.zombies.push(z, j);
  assert.ok(g.jammed(t)); g.zombies.pop(); assert.ok(!g.jammed(t)); run(g, 1); assert.ok(z.hp < 1e6);
});
