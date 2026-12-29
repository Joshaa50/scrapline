// The hint card always has somewhere to go, and the one-tap jobs do what they say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, ITEM_KEYS, maxHp } from '../src/sim/data.ts';
import type { Kind } from '../src/sim/data.ts';
import { WHO, force, xpNeeds } from '../src/sim/crew.ts';
import { Game } from '../src/sim/game.ts';
import type { Building } from '../src/sim/game.ts';
import { SOURCES, nextStep } from '../src/sim/next.ts';

/** Puts something up at once, which the game itself keeps private. */
const raw = (g: Game) => g as unknown as { changed(): void; add(k: Kind, x: number, y: number, level: number): Building };
const rich = (g: Game) => { for (const k of ITEM_KEYS) g.stash[k] = 1e5; };
test('a new base starts with a watchtower, and says what is missing when it cannot be paid for', () => {
  const g = new Game(1); assert.deepEqual(nextStep(g)!.go, { to: 'build', kind: 'tower' });
  g.stash.wood = 2; const s = nextStep(g)!; assert.match(s.text, /Needs 10 more wood first\. Tap here for the nearest tree/); assert.equal(g.buildProblem('tower'), 'Needs 10 more wood');
});
test('when the first days end it says to start the night', () => { const g = new Game(1); g.hour = 4; assert.equal(nextStep(g)!.go!.to, 'night'); g.startNight(); assert.equal(nextStep(g), null); });
test('wrecks come first, and one tap sets everyone free to mending', () => {
  const g = new Game(1); rich(g); const b = g.buildings[0], w = g.wild; g.wild = []; raw(g).changed(); const a = raw(g).add('tower', 26, 26, 1), c = raw(g).add('tower', 29, 26, 1); g.wild = w; a.hp = c.hp = 0; assert.ok(b);
  assert.equal(nextStep(g)!.go!.to, 'mend'); assert.match(nextStep(g)!.title, /2 wrecks/); assert.equal(g.mendAll(), 2); assert.ok(a.doing && c.doing); assert.equal(g.free.length, 0); assert.notEqual(nextStep(g)?.go?.to, 'mend');
});
test('everyone who can level up does so together', () => {
  const g = new Game(1); g.day = 2; for (const c of g.crew) c.xp = xpNeeds(c.level); assert.equal(nextStep(g)!.go!.to, 'level'); assert.equal(g.levelAll(), 2); assert.ok(g.crew.every(c => c.level === 2)); assert.notEqual(nextStep(g)?.go?.to, 'level');
});
test('sharing out weapons gives the best shot the best one, and loses none', () => {
  const g = new Game(1); g.weapons.push({ id: 801, model: 'quietone', stars: 5 }, { id: 802, model: 'fizzer', stars: 1 }); const n = g.weapons.length;
  assert.equal(g.shareGuns(), true); const best = [...g.crew].sort((a, b) => g.stat(b, 'weapons') - g.stat(a, 'weapons'))[0];
  assert.equal(force(g.gun(best)), Math.max(...g.weapons.map(force))); assert.equal(new Set(g.everyone.map(c => c.gun)).size, g.everyone.length); assert.equal(g.weapons.length, n); assert.equal(g.shareGuns(), false);
});
test('after the lessons it goes on suggesting, and never points at something that cannot be done', () => {
  const g = new Game(1); g.day = 20; g.record = 20; g.xp = 0; rich(g); g.core.level = 3; g.core.hp = maxHp('core', 3);
  let seen = 0; for (let i = 0; i < 40; i++) { const s = nextStep(g); if (!s?.go) break; seen++; const go = s.go; if (go.to === 'house') { assert.equal(g.upgradeProblem(go.b), null); go.b.level++; } else if (go.to === 'build') { assert.ok(BUILDINGS[go.kind].tab); g.crew.forEach(c => { c.hurt = 0; }); if (g.buildProblem(go.kind)) break; const k = go.kind; for (let y = 0; y < 45 && !g.count(k); y++) for (let x = 0; x < 45 && !g.count(k); x++) if (g.fits(k, x, y)) raw(g).add(k, x, y, 1); if (k === 'wall') break; } else break; }
  assert.ok(seen > 0); assert.ok(WHO.length); for (const k of ITEM_KEYS) assert.ok(SOURCES[k].get);
});
test('when everybody is busy it says so, and beds on the way are not asked for again', () => {
  const g = new Game(1); rich(g); const spot = (k: Kind) => { for (let y = 0; y < 45; y++) for (let x = 0; x < 45; x++) if (g.fits(k, x, y)) return [x, y] as const; throw Error('no room'); };
  assert.ok(g.build('tower', ...spot('tower'), g.crew[0])); assert.ok(g.build('shelter', ...spot('shelter'), g.crew[1]));
  const s = nextStep(g)!; assert.equal(s.title, 'Everyone is busy'); assert.equal(s.go, null); assert.ok(g.bedsSoon > g.beds);
  g.crew[0].job = null; g.day = 7; g.xp = 0; assert.notEqual(nextStep(g)?.title, 'Make beds');
});
test('missions on the first day always work, and later ones can fail', () => {
  const g = new Game(4), m = g.missions[0], c = g.crew[0]; assert.equal(g.chance(m, [c]), 1); g.day = 2; assert.ok(g.chance(m, [c]) < 1); assert.equal(g.chance(m, []), 0);
});
