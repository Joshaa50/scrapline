// Plays tonight on hidden copies of the base, a little at a time, to say how risky it looks and why.
import { TIPS, maxHp } from './data.ts';
import type { ZKind } from './data.ts';
import { Rng } from './grid.ts';
import { Game } from './game.ts';
import type { SaveData } from './game.ts';

export type Risk = 'Safe' | 'Close' | 'Dangerous';
/** The kind that does the most damage, the side it gets in from, and something that would help. */
export interface Why { worst: ZKind; side: number; tip: string }
const STEP = 1 / 20;
/** Three nights, each with its own luck. */
const LUCK = [0x5bd1e995, 0x1b873593, 0x27d4eb2f];
const riskOf = (low: number): Risk => low < 0.15 ? 'Dangerous' : low < 0.85 ? 'Close' : 'Safe';

export class Forecast {
  /** Set once enough nights have been played to the end. */
  risk: Risk | null = null;
  why: Why | null = null;
  /** The least health the main house got down to in the night that was picked, from 0 to 1. */
  low = 1;
  private save: SaveData;
  private luck: number;
  private g!: Game;
  private lowest = 1;
  private tip = '';
  private done: { low: number; why: Why }[] = [];

  /** `save` is already a copy, so nothing here can reach the real game. The luck depends only on the day, so the same base always gets the same word. */
  constructor(save: SaveData, luck = save.day * 7919) { this.save = save; this.luck = luck; this.begin(); }
  private begin() {
    const g = this.g = Game.load(this.save);
    g.rng = new Rng(this.luck ^ LUCK[this.done.length]);
    g.auto = true; g.lit = true; g.morning = false; g.door = []; g.gift = [];
    g.startNight();
    const bare = g.guard.filter(c => !c.loaded).length;
    this.lowest = 1; this.tip = bare ? `Not enough ammo for ${bare} of your people. Send somebody to look for some, or build an ammo bench.` : g.guard.some(c => c.hungry) ? 'Hungry people fight badly. Look for food, or build a garden.' : '';
  }
  /** Plays on for a number of steps. True once there is an answer. */
  work(steps: number) {
    for (; steps > 0 && !this.risk; steps--) {
      const g = this.g;
      g.tick(STEP); g.events.length = 0;
      if (g.dark) { this.lowest = Math.min(this.lowest, g.core.hp / maxHp('core', g.hq)); continue; }
      const r = g.report!;
      this.done.push({ low: r.held ? this.lowest : 0, why: { worst: r.worst, side: r.from, tip: this.tip || TIPS[r.worst] } });
      this.settle();
    }
    return !!this.risk;
  }
  /** Takes the middle night. When the first two agree, the third could not change the word, so it is left out. */
  private settle() {
    const l = [...this.done].sort((a, b) => a.low - b.low), agree = l.length === 2 && riskOf(l[0].low) === riskOf(l[1].low);
    if (l.length < 3 && !agree) { this.begin(); return; }
    const mid = l[agree ? 0 : 1]; this.low = mid.low; this.why = mid.why; this.risk = riskOf(mid.low);
  }
}
/** Everything that changes how tonight would go. When this changes, the answer is out of date. */
export const outlook = (g: Game) => [g.day, g.version, g.mood, g.weather, g.stash.ammo >= g.needsAmmo ? 'full' : g.stash.ammo, JSON.stringify(g.perks), g.sides.join('/'), g.buildings.length,
  ...g.crew.map(c => `${c.id}${c.level},${c.home},${c.hungry},${g.away(c)},${c.gun},${g.gun(c).stars}`)].join('|');
