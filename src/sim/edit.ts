// Rearranging the whole base at once. Nothing counts until it is saved, and cancelling puts everything back.
import { BUILDINGS } from './data.ts';
import type { Kind } from './data.ts';
import type { Building, Game, Spot } from './game.ts';

/** Where everything stands, in the order it was built. null is put away. */
type Plan = (Spot | null)[];
/** Where something would end up if it was let go, and what it would swap places with. */
export interface Landing { spots: Spot[]; swap: Building | null }
/** How far a building slides to find room when it is dropped where it does not fit. */
const SLIDE = 2;

export class Editor {
  /** Everything put away for now. */
  tray: Building[] = [];
  readonly all: Building[];
  private g: Game;
  private past: Plan[] = [];
  private ahead: Plan[] = [];
  private first: Plan;

  constructor(g: Game) { this.g = g; this.all = [...g.buildings]; this.first = this.plan(); }
  private plan(): Plan { const away = new Set(this.tray); return this.all.map(b => away.has(b) ? null : { x: b.x, y: b.y }); }
  private lay(p: Plan) {
    this.tray = this.all.filter((_, i) => !p[i]);
    this.all.forEach((b, i) => { const s = p[i]; if (s) { b.x = s.x; b.y = s.y; } });
    this.g.arrange(this.all.filter((_, i) => p[i]));
  }
  /** Makes a change that can be undone. */
  private change(f: () => void) { this.past.push(this.plan()); if (this.past.length > 200) this.past.shift(); this.ahead = []; f(); this.g.arrange(this.all.filter(b => !this.tray.includes(b))); }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.ahead.length > 0; }
  undo() { const p = this.past.pop(); if (!p) return false; this.ahead.push(this.plan()); this.lay(p); return true; }
  redo() { const p = this.ahead.pop(); if (!p) return false; this.past.push(this.plan()); this.lay(p); return true; }
  /** How many changes there have been, so a whole stroke can be made into one, or taken back. */
  get mark() { return this.past.length; }
  /** Makes everything since `mark` one step to undo. */
  join(mark: number) { if (this.past.length > mark + 1) this.past.length = mark + 1; }

  /** Where these would land. A single building swaps with another of its size, or slides to the nearest space. */
  land(list: Building[], spots: Spot[]): Landing | null {
    const g = this.g;
    if (g.fitsAll(list, spots)) return { spots, swap: null };
    if (list.length === 1) {
      const b = list[0], s = BUILDINGS[b.kind].size, o = g.at(Math.floor(spots[0].x + s / 2), Math.floor(spots[0].y + s / 2));
      if (o && o !== b && !this.tray.includes(b) && BUILDINGS[o.kind].size === s) return { spots: [{ x: o.x, y: o.y }], swap: o };
    }
    let best: Spot[] | null = null, near = 1e9;
    for (let dy = -SLIDE; dy <= SLIDE; dy++) for (let dx = -SLIDE; dx <= SLIDE; dx++) {
      const d = dx * dx + dy * dy; if (d >= near) continue;
      const to = spots.map(p => ({ x: p.x + dx, y: p.y + dy }));
      if (g.fitsAll(list, to)) { near = d; best = to; }
    }
    return best && { spots: best, swap: null };
  }
  drop(list: Building[], spots: Spot[]) {
    const l = this.land(list, spots); if (!l) return false;
    if (list.every((b, i) => b.x === l.spots[i].x && b.y === l.spots[i].y)) return true;
    this.change(() => { if (l.swap) { l.swap.x = list[0].x; l.swap.y = list[0].y; } list.forEach((b, i) => { b.x = l.spots[i].x; b.y = l.spots[i].y; }); });
    return true;
  }
  /** Puts these away. The main house always stays out. */
  stow(list: Building[]) {
    const out = list.filter(b => b.kind !== 'core' && !this.tray.includes(b)); if (!out.length) return false;
    this.change(() => { this.tray = [...this.tray, ...out]; });
    return true;
  }
  stowAll() { return this.stow(this.all); }
  /** The next one of these waiting to be put back. */
  next(kind: Kind, level: number) { return this.tray.find(b => b.kind === kind && b.level === level) ?? null; }
  /** Puts one back out, here or as near as it fits. `exact` never slides, for drawing lines. */
  place(kind: Kind, level: number, x: number, y: number, exact = false) {
    const b = this.next(kind, level); if (!b) return null;
    const l = exact ? this.g.fits(kind, x, y) ? { spots: [{ x, y }] } : null : this.land([b], [{ x, y }]); if (!l) return null;
    this.change(() => { this.tray = this.tray.filter(o => o !== b); b.x = l.spots[0].x; b.y = l.spots[0].y; });
    return b;
  }
  /** What is put away, one entry for each kind and level. */
  get piles() {
    const out: { kind: Kind; level: number; n: number }[] = [];
    for (const b of this.tray) { const p = out.find(p => p.kind === b.kind && p.level === b.level); if (p) p.n++; else out.push({ kind: b.kind, level: b.level, n: 1 }); }
    return out;
  }
  /** Everything is somewhere, so it can be kept. */
  get whole() { return !this.tray.length; }
  cancel() { this.past = []; this.ahead = []; this.lay(this.first); }
}
