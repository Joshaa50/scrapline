// Rearranging the whole base: undo, swaps, putting things away, and leaving it all as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEM_KEYS } from '../src/sim/data.ts';
import { Editor } from '../src/sim/edit.ts';
import { Game } from '../src/sim/game.ts';

const base = () => {
  const g = new Game(1); g.wild = []; g.core.level = 5; for (const k of ITEM_KEYS) g.stash[k] = 1e6; g.arrange(g.buildings);
  const up = (k: 'tower' | 'farm', x: number, y: number) => { const b = g.build(k, x, y, g.free[0])!; for (const c of g.crew) c.job = null; b.doing = null; b.level = 1; b.hp = 180; return b; };
  const t = up('tower', 26, 26), f = up('farm', 16, 16), walls = [10, 11, 12, 13].map(x => g.build('wall', x, 30)!); return { g, t, f, walls };
};
const look = (g: Game) => JSON.stringify(g.save().buildings);

test('cancelling puts everything back exactly', () => { const { g, t, walls } = base(), was = look(g), stash = JSON.stringify(g.stash), e = new Editor(g); assert.ok(e.drop([t], [{ x: 30, y: 30 }])); e.stow(walls); e.stowAll(); assert.equal(g.buildings.length, 1); e.cancel(); assert.equal(look(g), was); assert.equal(JSON.stringify(g.stash), stash); });
test('undo and redo walk back and forth', () => { const { g, t } = base(), e = new Editor(g), a = look(g); e.drop([t], [{ x: 30, y: 30 }]); const b = look(g); e.stow([t]); assert.ok(e.undo()); assert.equal(look(g), b); assert.ok(e.undo()); assert.equal(look(g), a); assert.equal(e.undo(), false); e.redo(); assert.equal(look(g), b); e.redo(); assert.equal(e.tray.length, 1); });
test('dropping one on another of its size swaps them', () => { const { g, t, f } = base(), e = new Editor(g); assert.ok(e.drop([t], [{ x: 16, y: 16 }])); assert.deepEqual([t.x, t.y, f.x, f.y], [16, 16, 26, 26]); assert.equal(g.at(16, 16), t); assert.equal(g.at(27, 27), f); });
test('it slides to the nearest space, and is refused when there is none', () => { const { g, t } = base(), e = new Editor(g), c = g.core; assert.ok(e.drop([t], [{ x: c.x + 2, y: c.y + 2 }])); assert.ok(g.at(t.x, t.y) === t && g.at(c.x, c.y) === c); assert.equal(e.drop([t], [{ x: -9, y: -9 }]), false); });
test('put away and placed again, and it is only whole when nothing is left over', () => {
  const { g, walls } = base(), e = new Editor(g), order = g.buildings.map(b => b.id); e.stow(walls); assert.equal(e.whole, false); assert.deepEqual(e.piles, [{ kind: 'wall', level: 1, n: 4 }]);
  const m = e.mark; for (let i = 0; i < 4; i++) assert.ok(e.place('wall', 1, 20 + i, 34, true)); assert.equal(e.place('wall', 1, 30, 34, true), null); e.join(m); assert.ok(e.whole); assert.deepEqual(g.buildings.map(b => b.id), order); e.undo(); assert.equal(e.tray.length, 4);
});
test('the main house can move but never goes in the tray', () => { const { g } = base(), e = new Editor(g); assert.equal(e.stow([g.core]), false); assert.ok(e.drop([g.core], [{ x: 12, y: 20 }])); assert.equal(g.core.x, 12); });
test('people stay on their own roof through all of it', () => { const { g, t } = base(), c = g.crew[0]; g.send(c, t); c.go = null; const e = new Editor(g); e.stowAll(); e.place('tower', 1, 30, 20); assert.equal(g.under(c), t); assert.equal(c.x, 31); });
