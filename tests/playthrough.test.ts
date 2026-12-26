import test from 'node:test';
import assert from 'node:assert/strict';
import { playAll } from './bot.ts';

test('a tidy player gets through 50 days in about two to four hours', () => { const r = playAll(1, 50); assert.ok(r.days > 50); assert.ok(r.losses.length < 8, `${r.losses}`); const h = r.seconds / 3600; assert.ok(h > 1.8 && h < 5, `${h}`); });
test('calm nights hardly ever go wrong, and grim ones do', () => { assert.ok(playAll(2, 50, true, 40, 'calm').losses.length < 3); const r = playAll(2, 30, true, 40, 'grim'); assert.ok(r.days > 30); assert.ok(r.losses.length > 1); });
test('never upgrading anything gets you stuck', () => { const r = playAll(1, 50, false, 12); assert.ok(r.days < 30, `${r.days}`); assert.ok(r.losses.length >= 12); });
