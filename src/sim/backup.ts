// Checks a save that came from outside, so a bad one can never replace a good one.
import { BUILDINGS, ITEM_KEYS, MISSIONS, MOODS, PERKS, PERK_MOST, PLOT, SCOUTS, TOSS_KEYS, WAVES, WEATHER, WILD, topLevel } from './data.ts';
import { MAX_SKILL, MAX_STARS, MODELS, PEOPLE } from './crew.ts';
import { Game } from './game.ts';
import type { SaveData } from './game.ts';

type Loose = Record<string, unknown>;
const KNOWN: Record<keyof SaveData, true> = {
  v: true, wild: true, door: true, mood: true, seed: true, day: true, record: true, hour: true, morning: true, weather: true, stash: true, tosses: true, sides: true, perks: true, gift: true, cut: true, lit: true,
  buildings: true, crew: true, weapons: true, missions: true, nextId: true, rank: true, xp: true, kills: true, won: true, auto: true, crate: true, done: true, resting: true, scouted: true,
};
const obj = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, from = -1e9, to = 1e9): v is number => typeof v === 'number' && Number.isFinite(v) && v >= from && v <= to;
const int = (v: unknown, from = 0, to = 1e9): v is number => num(v, from, to) && Number.isInteger(v);
const key = (v: unknown, of: object): v is string => typeof v === 'string' && Object.hasOwn(of, v);
const list = (v: unknown, ok: (o: Loose) => boolean): v is Loose[] => Array.isArray(v) && v.length < 5000 && v.every(o => obj(o) && ok(o));
const once = (l: unknown[]) => new Set(l).size === l.length;
const maybe = (v: unknown, ok: (v: unknown) => boolean) => v === undefined || ok(v);

/** The save in here, or null if anything about it is wrong. */
export function checkSave(v: unknown): SaveData | null {
  if (!obj(v) || v.v !== 5 && v.v !== 6) return null;
  const s = Object.fromEntries(Object.entries(v).filter(([k]) => Object.hasOwn(KNOWN, k))) as Loose, old = v.v === 5;
  const spot = (o: Loose, size: number) => int(o.x, PLOT.from, PLOT.to - size) && int(o.y, PLOT.from, PLOT.to - size);
  const people = (l: unknown) => list(l, c => key(c.id, PEOPLE) && int(c.level, 1, MAX_SKILL) && [c.xp, c.home, c.post, c.hurt, c.x, c.y, c.t, c.charge, c.idle, c.kills, c.aim].every(n => num(n)) && [c.hungry, c.loaded, c.told].every(b => typeof b === 'boolean') && maybe(c.ate, n => int(n))
      && (s.weapons as Loose[]).some(w => w.id === c.gun) && (c.job === null || obj(c.job) && int(c.job.id) && ['build', 'mission', 'clear'].includes(c.job.how as string)) && (c.go === null || obj(c.go) && [c.go.x0, c.go.y0, c.go.k].every(n => num(n)) && num(c.go.time, 0.01)));
  const ok = int(s.seed, 0, 2 ** 32) && int(s.day, 1, 1e5) && int(s.record, 1, 1e5) && num(s.hour, 0, old ? 8 : 4) && key(s.weather, WEATHER)
    && [s.morning, s.won, s.auto].every(b => typeof b === 'boolean') && [s.nextId, s.rank].every(n => int(n, 1)) && [s.xp, s.kills, s.crate, s.done].every(n => num(n, 0))
    && obj(s.stash) && ITEM_KEYS.every(k => num((s.stash as Loose)[k], 0) || old && k === 'gold' && (s.stash as Loose)[k] === undefined) && obj(s.tosses) && TOSS_KEYS.every(k => int((s.tosses as Loose)[k], 0, 99))
    && list(s.buildings, b => int(b.id) && key(b.kind, BUILDINGS) && spot(b, BUILDINGS[b.kind as 'core'].size) && int(b.level, 0, topLevel(b.kind as 'core')) && num(b.hp, 0) && [null, 'build', 'upgrade', 'fix'].includes(b.doing as null) && [b.work, b.total, b.t, b.aim].every(n => num(n)))
    && s.buildings.length > 0 && s.buildings.every((b, i) => (b.kind === 'core') === (i === 0)) && int(s.buildings[0].level, 1) && once(s.buildings.map(b => b.id))
    && list(s.weapons, w => int(w.id) && key(w.model, MODELS) && int(w.stars, 1, MAX_STARS))
    && people(s.crew) && (s.resting === undefined || people(s.resting)) && (s.crew as Loose[]).length > 0
    && once([...s.crew as Loose[], ...(s.resting ?? []) as Loose[]].map(c => c.id)) && once([...s.crew as Loose[], ...(s.resting ?? []) as Loose[]].map(c => c.gun))
    && list(s.missions, m => int(m.id) && key(m.kind, MISSIONS) && int(m.skulls, 0, 5) && num(m.until) && num(m.left, 0) && num(m.total, 0) && (m.kind === 'call' ? key(m.who, PEOPLE) : true))
    && (old && s.wild === undefined || list(s.wild, w => int(w.id) && key(w.kind, WILD) && spot(w, WILD[w.kind as 'tree'].size) && num(w.left, 0) && num(w.total, 0)))
    && maybe(s.mood, m => key(m, MOODS)) && maybe(s.door, d => Array.isArray(d) && d.length < 3 && d.every(w => key(w, PEOPLE)))
    && maybe(s.sides, a => Array.isArray(a) && a.length === WAVES.length && a.every(w => Array.isArray(w) && w.length > 0 && w.length < 5 && w.every(n => int(n, 0, 3))))
    && maybe(s.perks, p => obj(p) && Object.entries(p).every(([k, n]) => key(k, PERKS) && int(n, 0, PERK_MOST))) && maybe(s.gift, a => Array.isArray(a) && a.length < 3 && a.every(p => key(p, PERKS)))
    && maybe(s.cut, n => int(n)) && maybe(s.lit, b => typeof b === 'boolean') && maybe(s.scouted, a => Array.isArray(a) && a.length < 3 && a.every(k => key(k, SCOUTS)));
  if (!ok) return null;
  // Last of all, open it and let it run for a moment.
  try { const g = Game.load(s as unknown as SaveData); g.save(); for (let i = 0; i < 20; i++) g.tick(0.05); return s as unknown as SaveData; } catch { return null; }
}
const MARK = 'SCRAPLINE1.';
/** A save as one long word, which survives being pasted into notes and messages. */
export const packSave = (s: SaveData) => MARK + btoa(JSON.stringify(s));
export function readSave(text: string): SaveData | null {
  const t = text.replace(/\s+/g, '');
  if (!t.startsWith(MARK) || t.length > 4e6) return null;
  try { return checkSave(JSON.parse(atob(t.slice(MARK.length)))); } catch { return null; }
}
