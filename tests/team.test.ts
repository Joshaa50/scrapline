// Eight in the base each day, and everyone else asleep in the bunkhouse.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSave, packSave, readSave } from '../src/sim/backup.ts';
import { PEOPLE, TEAM, WHO } from '../src/sim/crew.ts';
import type { Who } from '../src/sim/crew.ts';
import { ITEM_KEYS } from '../src/sim/data.ts';
import { Game } from '../src/sim/game.ts';

const big = (n = 14) => {
  const g = new Game(3); g.wild = []; g.core.level = 5; g.morning = false; for (const k of ITEM_KEYS) g.stash[k] = 1e4; g.arrange(g.buildings);
  for (const [k, x, y] of [['shelter', 10, 10], ['shelter', 14, 10], ['bunk', 10, 14], ['bunk', 14, 14]] as const) { const b = g.build(k, x, y, g.crew[0])!; assert.ok(b, k); g.crew[0].job = null; b.doing = null; b.level = 1; b.hp = 200; }
  for (const w of WHO) if (g.everyone.length < n && !g.everyone.some(c => c.id === w)) (g as unknown as { join(w: Who): void }).join(w);
  return g;
};
test('every survivor has an ability nobody else has', () => { assert.equal(WHO.length, 24); assert.equal(new Set(WHO.map(w => PEOPLE[w].power)).size, 24); });
test('eight are in the base and the rest are resting', () => { const g = big(); assert.equal(g.crew.length, TEAM); assert.equal(g.resting.length, 6); assert.equal(g.beds, 16); assert.equal(g.spaces, 8); });
test('swapping keeps everyone, and nobody eats twice', () => {
  const g = big(), a = g.crew[2], b = g.resting[1], ids = g.everyone.map(c => c.id).sort(); delete b.ate; g.morning = true; g.startDay(); const food = g.stash.food;
  assert.ok(g.swap(a, b)); assert.equal(g.crew[2], b); assert.ok(g.resting.includes(a)); assert.equal(g.stash.food, food - PEOPLE[b.id].food); g.swap(b, a); g.swap(a, b); assert.equal(g.stash.food, food - PEOPLE[b.id].food);
  assert.deepEqual(g.everyone.map(c => c.id).sort(), ids); assert.equal(b.home, a.home);
});
test('busy people cannot be swapped, a full team cannot grow, and nobody swaps at night', () => {
  const g = big(), a = g.crew[0]; a.job = { how: 'build', id: 1 }; assert.equal(g.swap(a, g.resting[0]), false); a.job = null; assert.equal(g.callIn(g.resting[0]), false); assert.ok(g.standDown(a)); assert.ok(g.callIn(a)); g.startNight(); assert.equal(g.swap(g.crew[0], g.resting[0]), false);
});
test('the best team for tonight leaves out whoever is hurt, and settles', () => { const g = big(); g.resting[0].level = 15; const star = g.resting[0], sick = g.crew[1]; sick.hurt = 2; assert.ok(g.pickTeam()); assert.ok(g.crew.includes(star)); assert.ok(g.resting.includes(sick)); assert.equal(g.crew.length, 8); assert.equal(g.pickTeam(), false); });
test('resting people heal overnight and make the team stronger', () => { const g = big(), c = g.resting[0]; c.hurt = 1; const n = g.hits(g.crew[0]); g.startNight(); (g as unknown as { dawn(h: boolean): void }).dawn(true); assert.equal(c.hurt, 0); assert.ok(c.xp > 0); g.resting.length = 0; assert.ok(g.hits(g.crew[0]) < n); });
test('an old base with more than eight loses nobody', () => {
  const g = big(); const s = g.save(); s.crew = [...s.crew, ...s.resting!]; delete s.resting; const ids = s.crew.map(c => c.id).sort(), busy = s.crew[12]; busy.job = { how: 'mission', id: 991 }; s.missions.push({ id: 991, kind: 'look', skulls: 1, until: 9, left: 1, total: 2 });
  assert.ok(checkSave(JSON.parse(JSON.stringify(s)))); const h = Game.load(s); assert.equal(h.crew.length, 8); assert.deepEqual(h.everyone.map(c => c.id).sort(), ids); assert.ok(h.crew.some(c => c.id === busy.id));
  const t = readSave(packSave(h.save()))!; assert.equal(t.resting!.length, 6); const bad = h.save(); bad.resting![0].id = bad.crew[0].id; assert.equal(checkSave(bad), null);
});
test('someone resting keeps their weapon', () => { const g = big(), c = g.resting[0], w = g.gun(c); assert.equal(g.holder(w), c); assert.equal(g.dismantle(w), false); });
