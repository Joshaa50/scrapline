// Six types of weapon, and what sets each apart.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEM_KEYS, WAVES, WEAK, ZKINDS, maxHp } from '../src/sim/data.ts';
import { BURST, CLASS_KEYS, MODELS, MODEL_KEYS } from '../src/sim/crew.ts';
import type { Model } from '../src/sim/crew.ts';
import { packSave, readSave } from '../src/sim/backup.ts';
import { Game } from '../src/sim/game.ts';
import type { Zombie } from '../src/sim/game.ts';

/** One person with one weapon on the main house, and nobody else. */
const armed = (model: Model) => {
  const g = new Game(1); g.wild = []; g.core.level = 6; g.core.hp = maxHp('core', 6); for (const k of ITEM_KEYS) g.stash[k] = 1e6; g.auto = false; g.crew.length = 1; g.resting = [];
  g.gun(g.crew[0]).model = model; g.startNight(); g.wave = WAVES.length; g.queue = [{ at: 1e9, kind: 'walker', side: 0 }]; g.crew[0].go = null; g.crew[0].t = 0; return { g, c: g.crew[0] };
};
let id = 9000;
const zombie = (g: Game, far: number, side = 0, kind: Zombie['kind'] = 'boss', hp = 1e6): Zombie => { const c = g.crew[0], z: Zombie = { id: id++, kind, x: c.x + far, y: c.y + side, hp, max: hp, face: 0, wind: 0, cd: 9, hurt: 0, sting: 0, still: 0, special: 9, caught: 99 }; g.zombies.push(z); return z; };
const run = (g: Game, s: number) => { for (let t = 0; t < s - 1e-6; t += 0.05) g.tick(0.05); };
const lost = (z: Zombie) => z.max - z.hp;

test('there are six types, with a common to supreme spread, and every zombie is weak to two', () => {
  assert.deepEqual([...CLASS_KEYS].sort(), ['assault', 'flame', 'pistol', 'rocket', 'shotgun', 'sniper']);
  for (const k of CLASS_KEYS) { assert.ok(MODEL_KEYS.filter(m => MODELS[m].cls === k).length >= 3, k); assert.ok(ZKINDS.some(z => WEAK[z].includes(k)), k); }
  for (const z of ZKINDS) { assert.equal(WEAK[z].length, 2); assert.ok(WEAK[z].every(k => CLASS_KEYS.includes(k))); }
});
test('every weapon from an older save is still there', () => {
  const g = new Game(1); MODEL_KEYS.forEach((model, i) => g.weapons.push({ id: 5000 + i, model, stars: 1 + i % 5 }));
  const l = Game.load(readSave(packSave(g.save()))!); assert.deepEqual(l.weapons, g.weapons); for (const w of l.weapons) assert.ok(CLASS_KEYS.includes(MODELS[w.model].cls));
});
test('an assault rifle fires in bursts, then stops for breath', () => {
  const { g } = armed('postal'); zombie(g, 5); const at: number[] = []; for (let t = 0; t < 2.4; t += 0.02) { g.tick(0.02); for (const e of g.events) if (e.t === 'shot') at.push(t); g.events.length = 0; }
  const gaps = at.slice(1).map((t, i) => t - at[i]); assert.equal(at.length, BURST.shots * 2); assert.equal(gaps.filter(n => n > 0.5).length, 1); assert.ok(gaps.filter(n => n < 0.2).length === BURST.shots * 2 - 2);
});
test('a sniper goes for the toughest, and through whoever is in line', () => {
  const { g } = armed('fairground'), near = zombie(g, 5, 0, 'looter', 1e5), tough = zombie(g, 9, 0, 'looter'), aside = zombie(g, 6, 4, 'looter', 1e5); g.tick(0.02);
  assert.ok(lost(tough) > 0); assert.ok(lost(near) > 0 && lost(near) < lost(tough)); assert.equal(lost(aside), 0);
});
test('a shotgun hurts most up close, spreads, and knocks back', () => {
  const at = (far: number) => { const { g } = armed('farmgate'), z = zombie(g, far, 0, 'looter'), x = z.x; g.tick(0.02); return { n: lost(z), moved: z.x - x }; };
  const close = at(2.2), long = at(5.5); assert.ok(long.n > 0 && close.n > long.n * 2, `${close.n} ${long.n}`); assert.ok(close.moved > 0.1);
  const { g } = armed('farmgate'), a = zombie(g, 4, -0.8, 'looter'), b = zombie(g, 4, 0.8, 'looter'); g.tick(0.02); assert.ok(lost(a) > 0 && lost(b) > 0);
});
test('a flamethrower burns everything in front, which goes on burning', () => {
  const { g, c } = armed('brulee'), a = zombie(g, 3, 0, 'looter'), b = zombie(g, 4.5, 0.5, 'looter'), behind = zombie(g, -4, 0, 'looter'); run(g, 1); assert.ok(lost(a) > 0 && lost(b) > 0); assert.equal(lost(behind), 0);
  c.loaded = true; c.t = 99; const was = lost(a); run(g, 1.5); assert.ok(lost(a) > was); run(g, 3); assert.equal(a.burn, undefined); const done = lost(a); run(g, 1); assert.equal(lost(a), done);
});
test('a rocket takes time to get there, then hits everyone near', () => {
  const { g } = armed('flare'), a = zombie(g, 8, 0, 'looter'), b = zombie(g, 8, 1, 'looter'); g.tick(0.02); assert.equal(g.shells.length, 1); assert.equal(lost(a), 0); run(g, 1); assert.ok(lost(a) > 0 && lost(b) > 0); assert.equal(g.shells.length, 0);
});
test('only a pistol can be fired on the run', () => {
  for (const [m, can] of [['fizzer', true], ['postal', false], ['farmgate', false]] as const) { const { g, c } = armed(m), z = zombie(g, 4, 0, 'looter'); c.go = { x0: c.x, y0: c.y, k: 0, time: 5 }; run(g, 1); assert.equal(lost(z) > 0, can, m); }
});
