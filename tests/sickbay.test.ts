// Being hurt in the night, and getting better.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HURT, ITEM_KEYS, maxHp, sickBeds } from '../src/sim/data.ts';
import { checkSave } from '../src/sim/backup.ts';
import { Game } from '../src/sim/game.ts';
import type { Building } from '../src/sim/game.ts';

type Inside = { changed(): void; dawn(held: boolean): void; smash(b: Building, n: number): void; join(id: string): void };
const inside = (g: Game) => g as unknown as Inside;
const rich = (mood: Game['mood'] = 'tense') => { const g = new Game(1); g.wild = []; g.mood = mood; g.core.level = 6; g.core.hp = maxHp('core', 6); inside(g).changed(); for (const k of ITEM_KEYS) g.stash[k] = 1e6; g.auto = false; for (const id of ['jun', 'pippa', 'otis', 'nell'] as const) inside(g).join(id); return g; };
const bay = (g: Game, level = 1) => { const b = g.build('sickbay', 12, 12, g.free[0])!; assert.ok(b); b.level = level; b.doing = null; b.hp = maxHp('sickbay', level); for (const c of g.crew) c.job = null; inside(g).changed(); return b; };
const night = (g: Game) => { g.startNight(); inside(g).dawn(true); g.report = null; g.door = []; g.startDay(); };

test('hurt people miss two days, or one with a sickbay, and then work again', () => {
  for (const [level, days] of [[0, 2], [1, 1], [3, 0]]) {
    const g = rich(), c = g.crew[0]; if (level) bay(g, level); c.hurt = HURT; night(g);
    let n = 0; while (g.workProblem(c)) { assert.equal(g.healing(c), days - n); n++; night(g); assert.ok(n < 9); }
    assert.equal(n, days); assert.ok(g.crew.includes(c));
  }
});
test('a falling roof hurts whoever is on it, less so on calm nights and early on, and the morning says who', () => {
  for (const [mood, few, hurt] of [['tense', false, 2], ['calm', false, 1], ['tense', true, 1]] as const) {
    const g = rich(mood), t = g.build('tower', 30, 21, g.free[0])!; t.level = 1; t.doing = null; t.hp = 50; for (const c of g.crew) c.job = null; inside(g).changed(); if (few) g.resting = [];
    const c = g.crew[0]; g.startNight(); c.post = t.id; c.go = null; inside(g).smash(t, 1e6); inside(g).dawn(true);
    assert.deepEqual(g.report!.hurt, [c.id]); assert.equal(c.hurt, hurt); assert.ok(g.everyone.includes(c));
    g.report = null; g.door = []; g.startDay(); g.startNight(); inside(g).dawn(true); assert.deepEqual(g.report!.hurt, []);
  }
});
test('the sickbay takes the worst hurt first, resting people too, and is no help when wrecked', () => {
  const g = rich(), b = bay(g); assert.equal(g.resting.length, 2); g.crew.forEach(c => { c.hurt = 1; }); const worst = g.resting[1], n = g.patients; worst.hurt = 3; assert.equal(g.patients.length, sickBeds(1)); assert.equal(g.patients[0], worst); assert.equal(n.length, 2); assert.match(g.status(b), /Looking after/);
  b.hp = 0; assert.equal(g.patients.length, 0); assert.equal(g.healing(worst), 3);
});
test('a base with a sickbay and hurt people saves and loads', () => { const g = rich(); bay(g, 2); g.crew[1].hurt = 2; const s = g.save(); assert.ok(checkSave(s)); const l = Game.load(s); assert.equal(l.patients.length, 1); assert.equal(l.count('sickbay'), 1); });
