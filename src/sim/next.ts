// What to do next: the first lessons, one at a time, and after those whatever helps the base most today.
import { BUILDINGS, ITEMS, ITEM_KEYS, MISSIONS, isFlat, isLine, isQuick, topLevel, upgradeCost } from './data.ts';
import type { Item, Kind } from './data.ts';
import { PEOPLE } from './crew.ts';
import type { Building, Game, Wild } from './game.ts';

/** Where tapping the card goes. It always opens the thing itself, never just the page it is on. */
export type Go = { to: 'build'; kind: Kind } | { to: 'missions'; /** What is running out, so the trips that bring it come first. */ want?: Item } | { to: 'night' | 'level' | 'mend' } | { to: 'wild'; w: Wild } | { to: 'house'; b: Building };
export interface Step { title: string; text: string; /** Null when there is nothing to tap, only something to know. */ go: Go | null }
interface Lesson { title: string; text: string; go: (g: Game) => Go | null; done: (g: Game) => boolean }

/** Where to find each supply, for whenever there is not enough. */
export const SOURCES: Record<Item, { use: string; get: string }> = {
  wood: { use: 'Most buildings.', get: 'Clear trees, or go on missions.' },
  stone: { use: 'Stronger buildings and fences.', get: 'Clear rocks, or go on missions.' },
  metal: { use: 'Guns and high levels.', get: 'Go on missions. The scrapyard has the most.' },
  parts: { use: 'Stars for your weapons.', get: 'Missions, and taking spare weapons apart.' },
  food: { use: 'Everyone eats every morning.', get: 'Vegetable gardens, missions and berry bushes.' },
  ammo: { use: 'Everyone uses it at night.', get: 'Ammo benches and missions.' },
  gold: { use: 'Finishing a job at once.', get: 'Surviving nights, and missions.' },
};
/** The first supply something needs more of. */
export const lacks = (g: Game, cost: Partial<Record<Item, number>>) => ITEM_KEYS.find(k => g.stash[k] < (cost[k] ?? 0)) ?? null;

const has = (g: Game, k: Kind, n = 1) => g.count(k) >= n, build = (kind: Kind) => (): Go => ({ to: 'build', kind }), out = (): Go => ({ to: 'missions' });
/** The nearest thing to the main house that nobody is clearing yet. */
export const nearestWild = (g: Game, gives?: Item) => { const c = g.center(g.core), far = (w: Wild) => Math.hypot(w.x - c.x, w.y - c.y); return g.wild.filter(w => !w.total && (!gives || (g.wildGives(w)[gives] ?? 0) > 0)).sort((a, b) => far(a) - far(b))[0] ?? null; };
const LESSONS: Lesson[] = [
  { title: 'Build a watchtower', text: 'Tap here, choose where it goes, and pick who builds it.', go: build('tower'), done: g => has(g, 'tower') || g.day > 2 },
  { title: 'Send somebody out', text: 'Tap here and choose a mission. They bring back supplies.', go: out, done: g => g.done > 0 || g.missions.some(m => m.total) || g.day > 2 },
  { title: 'Clear some space', text: 'Trees and rocks give you wood and stone. Tap here for the nearest.', go: g => { const w = nearestWild(g); return w && { to: 'wild', w }; }, done: g => g.cut > 0 || g.wild.some(w => w.total) || g.day > 3 },
  { title: 'Survive your first night', text: 'When the work is done, start the night. Your people defend by themselves.', go: () => ({ to: 'night' }), done: g => g.day > 1 },
  { title: 'Build a radio mast', text: 'Then people who need help can reach you.', go: build('radio'), done: g => has(g, 'radio') || g.day > 6 },
  { title: 'Make beds', text: 'Build a shack, so there is room for more survivors.', go: build('shelter'), done: g => g.bedsSoon > 4 || g.day > 9 },
  { title: 'Set a trap', text: 'Put a powder keg where zombies come in. Tap it at night to set it off.', go: build('keg'), done: g => has(g, 'keg') || g.day > 8 },
  { title: 'Rescue somebody', text: 'Look for a voice on the radio in your missions.', go: out, done: g => g.everyone.length > 2 },
  { title: 'Build a bunkhouse', text: 'Beds for four more. Eight work each day, and the rest sleep there.', go: build('bunk'), done: g => has(g, 'bunk') || g.everyone.length < 5 || g.bedsSoon > g.everyone.length },
  { title: 'Look after the hurt', text: 'Build a sickbay. Anyone hurt in the night gets better sooner there.', go: build('sickbay'), done: g => has(g, 'sickbay') || !g.limit('sickbay') || !g.everyone.some(c => c.hurt) },
  { title: 'Improve the main house', text: 'Tap here, then Upgrade. Everything else depends on its level.', go: g => ({ to: 'house', b: g.core }), done: g => g.hq > 1 },
  { title: 'Keep the ammo coming', text: 'Build an ammo bench. Everyone needs ammo every night.', go: build('press'), done: g => has(g, 'press') || g.day > 12 },
  { title: 'Play them some music', text: 'Zombies go for a jukebox first. Put one where your people can shoot, with traps in front.', go: build('juke'), done: g => has(g, 'juke') || g.day > 14 },
  { title: 'Put up a fence', text: 'Drag to draw it. Select a length later to move or upgrade it.', go: build('wall'), done: g => has(g, 'wall', 5) || g.day > 14 },
];
/** The one thing most worth doing now, or null when there is nothing to say. */
export function nextStep(g: Game): Step | null {
  if (g.dark) return null;
  const free = g.free.length, wrecks = g.buildings.filter(b => b.hp <= 0 && !b.doing), up = g.everyone.filter(c => g.canLevel(c)), time = g.hoursLeft > 0.4, trips = g.openTrips;
  if (wrecks.length && free) return { title: wrecks.length > 1 ? `Rebuild ${wrecks.length} wrecks` : `Rebuild the ${BUILDINGS[wrecks[0].kind].name.toLowerCase()}`, text: 'Wrecked in the night. Tap here and your best free builders start.', go: { to: 'mend' } };
  if (up.length && g.day > 1) return { title: up.length > 1 ? `${up.length} people can level up` : `${PEOPLE[up[0].id].name} can level up`, text: `Tap here to level ${up.length > 1 ? 'them all' : 'them'} up.`, go: { to: 'level' } };
  if (free && time && g.day > 1) for (const [k, need, when] of [['food', g.appetite, 'tomorrow morning'], ['ammo', g.needsAmmo, 'tonight']] as const) if (g.stash[k] < need && trips.some(m => MISSIONS[m.kind].gives.includes(k))) return { title: `${ITEMS[k].name} is running out`, text: `You need ${need} ${when}, and have ${g.stash[k]}. Tap here to send somebody for more.`, go: { to: 'missions', want: k } };
  if (!time && g.day < 6 && g.canSleep) return { title: 'Ready for the night', text: 'The day is over. Tap here to start the night. Your people defend by themselves.', go: { to: 'night' } };
  // Every lesson needs somebody to do it, so when nobody can, the only thing to do is wait.
  if (!free && g.working && !g.canSleep) return { title: 'Everyone is busy', text: 'Time passes by itself until somebody is done.', go: null };
  const o = LESSONS.find(o => !o.done(g)), go = o?.go(g);
  if (o && go) {
    const cost = go.to === 'build' ? g.count(go.kind) < g.limit(go.kind) ? BUILDINGS[go.kind].cost : {} : go.to === 'house' ? upgradeCost(go.b.kind, go.b.level) : {}, short = lacks(g, cost);
    // When something is missing, the card goes to where there is more of it.
    if (short) {
      const w = nearestWild(g, short), need = `${g.missing(cost)} first.`;
      if (w) return { title: o.title, text: `${need} Tap here for the nearest ${short === 'stone' ? 'rocks' : short === 'wood' ? 'tree' : 'place to get it'}.`, go: { to: 'wild', w } };
      if (trips.length) return { title: o.title, text: `${need} Tap here to send somebody for it.`, go: { to: 'missions', want: short } };
      return { title: o.title, text: `${need} ${SOURCES[short].get}`, go };
    }
    if (go.to !== 'missions' || trips.length) return { title: o.title, text: o.text, go };
  }
  if (!free || !time) return null;
  if (!g.upgradeProblem(g.core)) return { title: 'Upgrade the main house', text: 'You have everything it needs. It lets you build more, and better.', go: { to: 'house', b: g.core } };
  const cheap = (b: Building) => ITEM_KEYS.reduce((a, k) => a + (upgradeCost(b.kind, b.level)[k] ?? 0), 0);
  const b = g.buildings.filter(b => b.kind !== 'core' && !isLine(b.kind) && !isFlat(b.kind) && !isQuick(b.kind) && b.level > 0 && b.level < topLevel(b.kind) && !g.upgradeProblem(b)).sort((a, b) => a.level - b.level || cheap(a) - cheap(b))[0];
  if (b) return { title: `Upgrade a ${BUILDINGS[b.kind].name.toLowerCase()}`, text: `You can afford it, and ${free > 1 ? `${free} people are` : 'somebody is'} free. Tap here to see it.`, go: { to: 'house', b } };
  if (trips.length) return { title: free > 1 ? `${free} people are free` : 'Somebody is free', text: 'Tap here to send them on a mission.', go: { to: 'missions' } };
  return null;
}
