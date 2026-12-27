// All balance numbers live here. Change these first when the game feels wrong.
import type { Class } from './crew.ts';

/** Wood, stone, metal and parts pile up. Food and ammo need somewhere to be kept. */
export type Item = 'wood' | 'stone' | 'metal' | 'parts' | 'food' | 'ammo' | 'gold';
export type Bag = Partial<Record<Item, number>>;
export const ITEMS: Record<Item, { name: string }> = {
  wood: { name: 'Wood' }, stone: { name: 'Stone' }, metal: { name: 'Metal' }, parts: { name: 'Weapon parts' }, food: { name: 'Food' }, ammo: { name: 'Ammo' }, gold: { name: 'Gold' },
};
export const ITEM_KEYS = Object.keys(ITEMS) as Item[];
export const START: Record<Item, number> = { wood: 24, stone: 6, metal: 0, parts: 0, food: 20, ammo: 25, gold: 50 };

// ---------------------------------------------------------------- the day

/** Hours of daylight, and how many seconds an hour takes while everyone is at work. */
export const DAY = 4, HOUR = 4;
/** Gold to finish an hour of work at once. */
export const RUSH = 3;
/** You go back to the last of these when the main house falls. */
export const CHECKPOINT = 5;
export const checkpointFor = (day: number) => Math.max(1, Math.floor(day / CHECKPOINT) * CHECKPOINT);

export type Weather = 'sun' | 'rain' | 'fog' | 'heat' | 'snow' | 'storm';
export const WEATHER: Record<Weather, { name: string; hint: string }> = {
  sun: { name: 'Clear', hint: 'Good weather. Make the most of the day.' },
  rain: { name: 'Rain', hint: 'Fire does half as much damage. Arc coils do more.' },
  fog: { name: 'Fog', hint: 'Nobody can shoot as far tonight.' },
  heat: { name: 'Heatwave', hint: 'The zombies are quicker tonight.' },
  snow: { name: 'Snow', hint: 'The zombies are slower tonight.' },
  storm: { name: 'Storm', hint: 'Nobody can shoot as far, and electricity does much more damage.' },
};
/** The weather each season can bring. The more often it is listed, the more often it comes. */
export const SKIES: Weather[][] = [['sun', 'sun', 'rain'], ['sun', 'sun', 'heat', 'storm'], ['sun', 'rain', 'fog', 'fog'], ['snow', 'snow', 'sun', 'fog'], ['sun', 'rain', 'heat', 'storm', 'fog']];

// ---------------------------------------------------------------- the base

/** The map is SIZE tiles square. You build on the plot in the middle, and zombies arrive at the edges. */
export const SIZE = 45;
export const PLOT = { from: 7, to: 38 };
export const MAX_LEVEL = 10;

export type GunKind = 'turret' | 'mortar' | 'arc' | 'sniper' | 'flamer' | 'rocket';
export type Kind = 'core' | 'shelter' | 'barge' | 'bunker' | 'bunk' | 'tower' | 'store' | 'farm' | 'press' | 'radio' | 'sickbay' | 'wall' | 'spikes' | 'trench' | 'mine' | 'keg' | 'snare' | 'juke' | 'flood' | 'mender' | 'flowers' | 'lamp' | 'fire' | 'statue' | GunKind;
export type Tab = 'Housing' | 'Defences' | 'Decorations';
export const TABS: Tab[] = ['Housing', 'Defences', 'Decorations'];
export interface Def {
  name: string; hint: string; tab?: Tab; size: number; hp: number;
  /** The price of level 1, and the hours it takes. Each level after that costs more. */
  cost: Bag; hours: number;
  /** How many you may have at each level of the main house. */
  limit: number[];
}
const decor = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
export const BUILDINGS: Record<Kind, Def> = {
  core: { name: 'Main house', hint: 'If it falls, the night is lost. Nothing can go higher than this.', size: 3, hp: 600, cost: {}, hours: 3.5, limit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  tower: { name: 'Watchtower', hint: 'One survivor keeps watch here and sees much further.', tab: 'Housing', size: 2, hp: 200, cost: { wood: 12 }, hours: 3.9, limit: [2, 2, 3, 3, 4, 4, 5, 5, 6, 6] },
  shelter: { name: 'Shack', hint: 'Beds for two more survivors, who can shoot from inside.', tab: 'Housing', size: 2, hp: 240, cost: { wood: 7 }, hours: 3, limit: [2, 2, 3, 3, 4, 4, 5, 5, 6, 6] },
  bunker: { name: 'Bunker', hint: 'Very tough. Beds for two, and room for three to shoot from.', tab: 'Housing', size: 2, hp: 700, cost: { wood: 30, stone: 30 }, hours: 6, limit: [0, 1, 1, 2, 2, 3, 3, 4, 4, 4] },
  barge: { name: 'Canal barge', hint: 'Hauled up the hill by nobody knows who. Beds for four, and four can shoot from the portholes. Bought with gold, and ready at once.', tab: 'Housing', size: 3, hp: 1800, cost: { gold: 800 }, hours: 0, limit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  bunk: { name: 'Bunkhouse', hint: 'Beds for four who are resting. Tap it to choose who is in the base today.', tab: 'Housing', size: 2, hp: 260, cost: { wood: 10, stone: 4 }, hours: 3, limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] },
  store: { name: 'Storehouse', hint: 'Keeps more food and ammo. If it is wrecked, you lose the room.', tab: 'Housing', size: 2, hp: 260, cost: { wood: 14 }, hours: 3, limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] },
  farm: { name: 'Vegetable garden', hint: 'Grows food every night.', tab: 'Housing', size: 2, hp: 180, cost: { wood: 14 }, hours: 3, limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] },
  press: { name: 'Ammo bench', hint: 'Makes ammo every night.', tab: 'Housing', size: 2, hp: 200, cost: { wood: 12, stone: 8 }, hours: 3, limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] },
  radio: { name: 'Radio mast', hint: 'Hears survivors calling for help, and finds more missions.', tab: 'Housing', size: 2, hp: 200, cost: { wood: 8 }, hours: 2, limit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  sickbay: { name: 'Sickbay', hint: 'Hurt survivors get back on their feet sooner. Beds for two of them, and one more with each level.', tab: 'Housing', size: 2, hp: 240, cost: { wood: 14, stone: 6 }, hours: 3, limit: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1] },

  wall: { name: 'Fence', hint: 'Drag to draw a line. Zombies break through the weakest way in.', tab: 'Defences', size: 1, hp: 90, cost: { wood: 1 }, hours: 0, limit: [40, 56, 72, 88, 104, 120, 140, 160, 180, 200] },
  spikes: { name: 'Spikes', hint: 'Zombies walk over them and get hurt.', tab: 'Defences', size: 1, hp: 1, cost: { wood: 3 }, hours: 0, limit: [0, 6, 9, 12, 16, 20, 24, 28, 32, 40] },
  mine: { name: 'Mine', hint: 'Goes off under the first zombie to step on it. Laid again every morning.', tab: 'Defences', size: 1, hp: 1, cost: { metal: 4 }, hours: 0, limit: [0, 2, 4, 5, 6, 8, 9, 10, 12, 14] },
  keg: { name: 'Powder keg', hint: 'Tap it at night to blow up everything near it. Replaced every morning.', tab: 'Defences', size: 1, hp: 1, cost: { wood: 6, stone: 2 }, hours: 0, limit: [1, 2, 2, 3, 3, 4, 4, 5, 5, 6] },
  trench: { name: 'Trench', hint: 'Zombies wade through it at half speed.', tab: 'Defences', size: 1, hp: 1, cost: { stone: 3 }, hours: 0, limit: [0, 0, 10, 14, 18, 22, 26, 30, 36, 40] },
  snare: { name: 'Snare', hint: 'Holds one zombie still for a few seconds, then sets itself again.', tab: 'Defences', size: 1, hp: 1, cost: { wood: 4, metal: 3 }, hours: 0, limit: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10] },
  juke: { name: 'Jukebox', hint: 'Zombies nearby cannot resist the music, and go for it before anything else. Put it by a gap in your fence, behind some traps.', tab: 'Defences', size: 1, hp: 800, cost: { wood: 10, stone: 4 }, hours: 0, limit: [1, 1, 1, 2, 2, 3, 3, 4, 4, 4] },
  flood: { name: 'Floodlight', hint: 'Zombies in its light take a quarter more damage from everything.', tab: 'Defences', size: 1, hp: 160, cost: { wood: 10, metal: 10 }, hours: 0, limit: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4] },
  turret: { name: 'Gun turret', hint: 'Shoots by itself. Weak against armour.', tab: 'Defences', size: 2, hp: 220, cost: { wood: 14, metal: 8 }, hours: 4, limit: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5] },
  mortar: { name: 'Mortar', hint: 'Slow blasts that hit a whole group.', tab: 'Defences', size: 2, hp: 200, cost: { stone: 28, metal: 16 }, hours: 5, limit: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3] },
  arc: { name: 'Arc coil', hint: 'Shocks several zombies at once, armour or not.', tab: 'Defences', size: 2, hp: 220, cost: { stone: 25, metal: 30 }, hours: 5, limit: [0, 0, 0, 1, 1, 2, 2, 3, 3, 4] },
  mender: { name: 'Repair post', hint: 'Mends buildings around it during the night.', tab: 'Defences', size: 2, hp: 220, cost: { wood: 60, metal: 30 }, hours: 5, limit: [0, 0, 0, 0, 1, 1, 1, 2, 2, 2] },
  sniper: { name: 'Sniper tower', hint: 'Very long range. Always aims at the toughest zombie.', tab: 'Defences', size: 2, hp: 200, cost: { wood: 80, metal: 45 }, hours: 6, limit: [0, 0, 0, 0, 1, 1, 2, 2, 2, 3] },
  flamer: { name: 'Flamethrower', hint: 'Short range, and burns everything in front of it.', tab: 'Defences', size: 2, hp: 300, cost: { stone: 90, metal: 70 }, hours: 6, limit: [0, 0, 0, 0, 0, 1, 1, 2, 2, 3] },
  rocket: { name: 'Rockets', hint: 'Huge blasts, very long range.', tab: 'Defences', size: 2, hp: 240, cost: { stone: 160, metal: 140 }, hours: 8, limit: [0, 0, 0, 0, 0, 0, 0, 1, 1, 2] },

  flowers: { name: 'Flower bed', hint: 'Cheers everyone up, so their powers are ready sooner.', tab: 'Decorations', size: 1, hp: 30, cost: { wood: 5 }, hours: 0, limit: decor },
  lamp: { name: 'Street lamp', hint: 'Cheers everyone up, so their powers are ready sooner.', tab: 'Decorations', size: 1, hp: 30, cost: { wood: 6, metal: 2 }, hours: 0, limit: decor },
  fire: { name: 'Campfire', hint: 'Cheers everyone up, so their powers are ready sooner.', tab: 'Decorations', size: 1, hp: 30, cost: { wood: 8, stone: 4 }, hours: 0, limit: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5] },
  statue: { name: 'Statue', hint: 'Cheers everyone up, so their powers are ready sooner.', tab: 'Decorations', size: 2, hp: 100, cost: { stone: 60 }, hours: 0, limit: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3] },
};
export const KINDS = Object.keys(BUILDINGS) as Kind[];
export const byTab = (t: Tab) => KINDS.filter(k => BUILDINGS[k].tab === t);
/** Laid by dragging, in lengths you can select and move together. */
export const isLine = (k: Kind) => k === 'wall' || k === 'spikes' || k === 'trench' || k === 'mine' || k === 'keg' || k === 'snare';
/** Zombies walk over these and take no notice of them. */
export const isFlat = (k: Kind) => k === 'spikes' || k === 'trench' || k === 'mine' || k === 'keg' || k === 'snare';
export const isDecor = (k: Kind) => BUILDINGS[k].tab === 'Decorations';
/** Goes up at once, with nobody needed to build it. */
export const isQuick = (k: Kind) => isLine(k) || isDecor(k) || k === 'barge' || k === 'juke' || k === 'flood';
export const topLevel = (k: Kind) => isDecor(k) || k === 'radio' || k === 'bunk' || k === 'barge' || k === 'flood' ? 1 : k === 'sickbay' ? 5 : MAX_LEVEL;
/** Mornings somebody misses after a fall, counting the night it happens. Shorter on calm nights and while there are only a few people. */
export const HURT = 3, HURT_LESS = 2;
/** How many a sickbay looks after, and the days it takes off every night. */
export const sickBeds = (level: number) => 1 + level, nursing = (level: number) => level >= 3 ? 2 : 1;
/** The level of the main house that first allows a building. */
export const firstLevel = (k: Kind) => BUILDINGS[k].limit.findIndex(n => n > 0) + 1;
export const unlocksAt = (level: number) => KINDS.filter(k => firstLevel(k) === level && k !== 'core');

const HOUSE: Bag[] = [
  {}, { wood: 20 }, { wood: 60, stone: 25 }, { wood: 130, stone: 60, metal: 15 }, { wood: 240, stone: 130, metal: 45 }, { wood: 420, stone: 250, metal: 100 },
  { wood: 700, stone: 430, metal: 190 }, { wood: 1100, stone: 700, metal: 330 }, { wood: 1650, stone: 1100, metal: 540 }, { wood: 2400, stone: 1650, metal: 850 },
];
const WALL_COST: Bag[] = [{ wood: 1 }, { wood: 2 }, { wood: 4 }, { stone: 4 }, { stone: 7 }, { stone: 11 }, { metal: 6 }, { metal: 9 }, { metal: 13 }, { metal: 18 }];
const WALL_HP = [90, 150, 230, 340, 490, 700, 980, 1350, 1850, 2500];

/** The price to go from this level to the next. */
export function upgradeCost(kind: Kind, level: number): Bag {
  if (kind === 'core') return HOUSE[level];
  if (kind === 'wall') return WALL_COST[level];
  const base = BUILDINGS[kind].cost, out: Bag = {};
  for (const k of ITEM_KEYS) if (base[k]) out[k] = Math.round(base[k]! * 1.5 ** level * 1.15);
  // From level 4 everything needs a little metal too.
  if (level >= 3 && !isLine(kind)) out.metal = (out.metal ?? 0) + Math.round(3 * 1.5 ** (level - 2));
  return out;
}
/** Hours of work for somebody with no crafting skill. */
export const buildHours = (kind: Kind, to: number) => isQuick(kind) ? 0 : Math.min(9, BUILDINGS[kind].hours + (to - 1) * (kind === 'core' ? 0.6 : 0.3));
export const FIX_HOURS = 1;
/** The last three levels of the main house make it much tougher, so late nights can hurt it without ending at once. */
const stout = (kind: Kind, level: number) => kind === 'core' ? 1 + Math.max(0, level - 7) / 2 : 1;
export const maxHp = (kind: Kind, level: number) => level < 1 ? 80 : kind === 'wall' ? WALL_HP[level - 1] : Math.round(BUILDINGS[kind].hp * 1.25 ** (level - 1) * stout(kind, level));

/** Trees and rocks stand where you want to build. Clearing them brings something in, and new ones grow. */
export type WildKind = 'tree' | 'bloom' | 'pine' | 'bush' | 'log' | 'stone' | 'rock';
export const WILD: Record<WildKind, { name: string; size: number; hours: number; gives: Bag; often: number }> = {
  tree: { name: 'Oak tree', size: 1, hours: 1, gives: { wood: 6 }, often: 5 }, bloom: { name: 'Blossom tree', size: 1, hours: 1, gives: { wood: 5 }, often: 5 }, pine: { name: 'Pine tree', size: 1, hours: 1, gives: { wood: 6 }, often: 2 },
  bush: { name: 'Berry bush', size: 1, hours: 0.5, gives: { food: 3 }, often: 2 }, log: { name: 'Fallen log', size: 2, hours: 1.5, gives: { wood: 12 }, often: 1 },
  stone: { name: 'Small rocks', size: 1, hours: 1, gives: { stone: 5 }, often: 2.4 }, rock: { name: 'Boulder', size: 2, hours: 2, gives: { stone: 14 }, often: 1 },
};
export const WILD_KINDS = Object.keys(WILD) as WildKind[];

/** Room for food and ammo, and what a garden or ammo bench makes in a night. */
export const HOUSE_HOLDS = 25;
export const storeHolds = (level: number) => 10 + 5 * level;
export const makes = (level: number) => 3 + 2 * level;

export const power = (level: number) => 1.3 ** (level - 1);
export const GUNS: Record<GunKind, { range: number; every: number; damage: number; targets: number; splash: number }> = {
  turret: { range: 8.5, every: 0.5, damage: 7, targets: 1, splash: 0 },
  mortar: { range: 13, every: 2.4, damage: 26, targets: 1, splash: 1.9 },
  arc: { range: 7, every: 0.8, damage: 11, targets: 4, splash: 0 },
  sniper: { range: 17, every: 1.8, damage: 75, targets: 1, splash: 0 },
  flamer: { range: 5.5, every: 0.15, damage: 3.3, targets: 9, splash: 0 },
  rocket: { range: 18, every: 3.6, damage: 90, targets: 1, splash: 2.7 },
};
export const isGun = (k: Kind): k is GunKind => k in GUNS;
export const SPIKES = { damage: 7, every: 0.5 };
export const KEG = { damage: 90, r: 3 };
export const MINE = { damage: 70, r: 1.8 };
export const TRENCH = 0.5;
/** Seconds a snare holds a zombie, seconds until it is set again, and what the bite does. Bosses pull free sooner. */
export const SNARE = { hold: 4, boss: 1, wait: 9, damage: 30 };
/** How far the music carries. Bosses do not care for it, and looters only have eyes for your supplies. */
export const JUKE = { range: 9 };
export const FLOOD = { range: 4.5, more: 1.25 };
/** A repair post heals this much each second, on the most damaged thing nearby. */
export const MEND = { range: 9, heal: 12 };

/** Things you throw yourself. */
export type Toss = 'grenade' | 'molotov' | 'toolkit';
export const TOSSES: Record<Toss, { name: string; hint: string; wait: number; r: number }> = {
  grenade: { name: 'Grenade', hint: 'A big blast. Click it, then click where to throw.', wait: 25, r: 2.6 },
  molotov: { name: 'Fire bottle', hint: 'Leaves a patch of fire for a few seconds.', wait: 25, r: 2.4 },
  toolkit: { name: 'Toolkit', hint: 'Click it, then a building, to repair half of it.', wait: 30, r: 0 },
};
export const TOSS_KEYS = Object.keys(TOSSES) as Toss[];
export const MOST_TOSSES = 10;

// ---------------------------------------------------------------- loot and missions

export const RARITY = ['Common', 'Valuable', 'Rare', 'Supreme'];
/** What one card of each thing is worth on day 1, how often it turns up, and from which day. */
export const CARDS: Record<Item, { n: number; often: number; from: number; grows: number }> = {
  wood: { n: 7, often: 4.6, from: 1, grows: 1.045 }, stone: { n: 5, often: 3.4, from: 1, grows: 1.05 }, metal: { n: 3, often: 3, from: 3, grows: 1.074 }, parts: { n: 3, often: 1.4, from: 3, grows: 1.05 }, food: { n: 5, often: 1.8, from: 1, grows: 1.012 }, ammo: { n: 5, often: 1.8, from: 1, grows: 1.012 }, gold: { n: 6, often: 0.9, from: 1, grows: 1.02 },
};
export const cardSize = (item: Item, day: number) => CARDS[item].n * CARDS[item].grows ** (day - 1);

export type MissionKind = 'look' | 'overnight' | 'garden' | 'timber' | 'quarry' | 'yard' | 'depot' | 'armoury' | 'convoy' | 'call';
export const MISSIONS: Record<MissionKind, { name: string; text: string; hours: number; cards: [number, number]; gives: Item[]; skulls: [number, number]; from: number; often: number; weapon?: number }> = {
  look: { name: 'Have a look round', text: 'No plan at all. Poke about in the empty houses and see what turns up.', hours: 2, cards: [2, 3], gives: [], skulls: [1, 1], from: 1, often: 0 },
  garden: { name: 'Allotments', text: 'Somebody kept a lovely vegetable patch here. Somebody is probably still in it.', hours: 3.75, cards: [3, 4], gives: ['food'], skulls: [1, 2], from: 2, often: 3 },
  depot: { name: 'Hunting shop', text: 'The shutters are down, but the back door never closed properly.', hours: 2, cards: [3, 4], gives: ['ammo', 'ammo', 'food'], skulls: [1, 2], from: 2, often: 3 },
  timber: { name: 'Timber yard', text: 'Planks as far as you can see. Mind your fingers.', hours: 3, cards: [3, 4], gives: ['wood'], skulls: [1, 2], from: 2, often: 3 },
  quarry: { name: 'Quarry', text: 'Lots of stone, and a very loud echo.', hours: 3, cards: [3, 4], gives: ['stone'], skulls: [1, 3], from: 4, often: 3 },
  yard: { name: 'Scrapyard', text: 'The guard dog has gone. Whatever ate it has not.', hours: 3.25, cards: [3, 4], gives: ['metal', 'metal', 'parts'], skulls: [2, 3], from: 5, often: 3 },
  armoury: { name: 'Police station', text: 'There should be something good in the lockers downstairs.', hours: 3.75, cards: [1, 2], gives: ['ammo', 'parts'], skulls: [2, 4], from: 5, often: 1.6, weapon: 1 },
  convoy: { name: 'The lost convoy', text: 'Six army lorries, still packed. Nobody has come back from there yet.', hours: 4, cards: [4, 6], gives: [], skulls: [3, 5], from: 12, often: 1.4, weapon: 1 },
  overnight: { name: 'Overnight trip', text: 'Too far for one day. They come home at dawn, with better loot.', hours: 0, cards: [8, 10], gives: [], skulls: [2, 3], from: 12, often: 0, weapon: 2 },
  call: { name: 'Voice on the radio', text: 'Somebody is stuck out there and needs a hand getting here.', hours: 3, cards: [0, 0], gives: [], skulls: [1, 1], from: 2, often: 0 },
};
/** An overnight trip comes up every few days, never on a boss night, and always leaves this many people at home. */
export const isTripDay = (day: number) => day >= MISSIONS.overnight.from && day % 3 === 0 && !isBossNight(day);
export const STAY_HOME = 2;
export const MISSION_KEYS = Object.keys(MISSIONS) as MissionKind[];
/** `wits` is everyone's intelligence added up. Each skull makes it harder. */
export const chanceOf = (skulls: number, wits: number, maps = 0) => Math.max(0.05, Math.min(0.98, 0.35 + 0.05 * maps + 0.14 * wits - 0.17 * (skulls - 1)));

export const rankNeeds = (rank: number) => Math.round(60 * 1.32 ** (rank - 1) / 10) * 10 + 40;

// ---------------------------------------------------------------- the horde

export type ZKind = 'walker' | 'runner' | 'brute' | 'looter' | 'spitter' | 'leaper' | 'plated' | 'bloater' | 'loner' | 'sweeper' | 'climber' | 'digger' | 'jammer' | 'boss';
export const ZOMBIES: Record<ZKind, { name: string; hint: string; hp: number; speed: number; damage: number; every: number; r: number; from: number }> = {
  walker: { name: 'walker', hint: '', hp: 40, speed: 1.4, damage: 9, every: 1.1, r: 0.32, from: 1 },
  runner: { name: 'runner', hint: 'Runners are quick but weak.', hp: 26, speed: 2.5, damage: 7, every: 0.8, r: 0.28, from: 3 },
  brute: { name: 'brute', hint: 'Brutes tear fences down.', hp: 210, speed: 1.1, damage: 28, every: 1.6, r: 0.42, from: 6 },
  looter: { name: 'looter', hint: 'Looters run for your supplies, not the main house. Guard your storehouses, gardens and ammo benches.', hp: 44, speed: 1.9, damage: 12, every: 1, r: 0.3, from: 8 },
  spitter: { name: 'spitter', hint: 'Spitters hit buildings from a distance.', hp: 48, speed: 1.4, damage: 14, every: 2.2, r: 0.3, from: 12 },
  leaper: { name: 'leaper', hint: 'Leapers jump over a fence. A fence two thick stops them.', hp: 50, speed: 1.7, damage: 12, every: 1, r: 0.3, from: 17 },
  plated: { name: 'plated zombie', hint: 'Plated zombies shrug off gun turrets. Use anything else.', hp: 95, speed: 1.3, damage: 16, every: 1.2, r: 0.36, from: 22 },
  bloater: { name: 'bloater', hint: 'Bloaters blow up. Kill them far from your base.', hp: 90, speed: 1.2, damage: 90, every: 1, r: 0.42, from: 32 },
  loner: { name: 'loner', hint: 'Loners wear headphones, so a jukebox does nothing to them.', hp: 42, speed: 1.7, damage: 11, every: 1, r: 0.3, from: 9 },
  sweeper: { name: 'sweeper', hint: 'Sweepers clear away the first few traps they walk over. Shoot them early.', hp: 66, speed: 1.3, damage: 12, every: 1.2, r: 0.33, from: 11 },
  climber: { name: 'climber', hint: 'Climbers go for your watchtowers, and nobody up there can shoot while one is at the bottom.', hp: 46, speed: 1.9, damage: 13, every: 1, r: 0.29, from: 14 },
  digger: { name: 'digger', hint: 'Diggers tunnel under fences, however thick. A trench in front of the fence stops them.', hp: 74, speed: 1.2, damage: 15, every: 1.2, r: 0.34, from: 18 },
  jammer: { name: 'jammer', hint: 'Turrets and other guns near a jammer stop working. Survivors can still shoot it.', hp: 80, speed: 1.2, damage: 10, every: 1.2, r: 0.33, from: 21 },
  boss: { name: 'boss', hint: '', hp: 1300, speed: 0.9, damage: 70, every: 1.8, r: 0.44, from: 10 },
};
export const ZKINDS = Object.keys(ZOMBIES) as ZKind[];
/** Buildings that looters go for. */
export const isSupply = (k: Kind) => k === 'store' || k === 'farm' || k === 'press';
/** Seconds a leap takes, and the rest before the next one. */
export const LEAP = { time: 0.7, rest: 5 };
/** How far a jammer reaches, how many traps a sweeper clears, how long one of the towers is kept busy, and a tunnel: its longest, and the seconds it takes. */
export const JAM = 5, SWEEPS = 3, RATTLE = 0.9, DIG = { far: 4, time: 1.8, rest: 6 };
/** Zombies that only come when the base leans on something. Each is an answer to what they saw the night before. */
export type Scout = 'loner' | 'sweeper' | 'climber' | 'digger' | 'jammer';
export const SCOUTS: Record<Scout, { saw: string; /** How many of those it takes. */ at: number }> = {
  loner: { saw: 'your jukebox', at: 1 }, sweeper: { saw: 'all your traps', at: 10 }, climber: { saw: 'your watchtowers', at: 3 }, digger: { saw: 'your long fences', at: 36 }, jammer: { saw: 'all your guns', at: 5 },
};
export const SCOUT_KEYS = Object.keys(SCOUTS) as Scout[];
/** Two kinds can answer at once from here on. */
export const SCOUT_TWO = 25;
/** The part of the horde each one takes. It replaces others, so there are never more zombies because of it. */
export const scoutShare = (night: number) => Math.min(0.13, 0.07 + night * 0.0015);
export const SPIT_RANGE = 4.5, BURST_RANGE = 2, PLATED_TAKES = 0.4;

export const CHAPTER_NIGHTS = 10, LAST_NIGHT = 50;
export type Trait = 'fast' | 'plated' | 'brood';
export const CHAPTERS: { name: string; boss: string; bossHint: string; hp: number; traits: Trait[] }[] = [
  { name: 'Spring', boss: 'The Butcher', bossHint: 'It is slow, and it hits very hard', hp: 0.7, traits: [] },
  { name: 'Summer', boss: 'The Siren', bossHint: 'It hurries the whole horde along', hp: 1, traits: ['fast'] },
  { name: 'Autumn', boss: 'The Ironclad', bossHint: 'Gun turrets barely scratch it', hp: 1.1, traits: ['plated'] },
  { name: 'Winter', boss: 'The Rotmother', bossHint: 'More walkers come for as long as it stands', hp: 1.3, traits: ['brood'] },
  { name: 'Second spring', boss: 'The First', bossHint: 'It does everything the others did', hp: 1.6, traits: ['fast', 'plated', 'brood'] },
];
/** What each kind is weak to. Survivors carrying one of these hit it harder. */
export const WEAK: Record<ZKind, Class[]> = {
  walker: ['flame', 'rocket'], runner: ['assault', 'shotgun'], brute: ['sniper', 'flame'], looter: ['pistol', 'assault'], spitter: ['assault', 'sniper'], leaper: ['shotgun', 'pistol'], plated: ['sniper', 'rocket'], bloater: ['sniper', 'pistol'],
  loner: ['assault', 'flame'], sweeper: ['shotgun', 'rocket'], climber: ['pistol', 'shotgun'], digger: ['flame', 'rocket'], jammer: ['sniper', 'assault'], boss: ['rocket', 'assault'],
};
export const SUITS = 1.4;

/** Now and then a night is out of the ordinary. It is rougher, and pays better. */
export type Omen = 'stampede' | 'swarm' | 'moon';
export const OMENS: Record<Omen, { name: string; hint: string }> = {
  swarm: { name: 'Swarm', hint: 'Far more zombies than usual, but each one is weaker.' },
  moon: { name: 'Red moon', hint: 'A quarter more zombies, and they hit a little harder.' },
  stampede: { name: 'Stampede', hint: 'Half of the walkers are runners tonight.' },
};
const OMEN_KEYS = Object.keys(OMENS) as Omen[];
/** Days that end in 7, and from day 13 those that end in 3. */
export const omenOf = (day: number): Omen | null => day % 10 === 7 || day % 10 === 3 && day > 10 ? OMEN_KEYS[(Math.floor(day / 10) * 2 + (day % 10 === 7 ? 1 : 0) + 2) % 3] : null;
export const SWARM = { more: 1.7, hp: 0.55 }, MOON = { more: 1.25, hurt: 1.1 };
export const chapterOf = (night: number) => Math.min(CHAPTERS.length, Math.ceil(night / CHAPTER_NIGHTS));
export const isBossNight = (night: number) => night % CHAPTER_NIGHTS === 0;
/** After the last night of the story everything grows slowly, so the nights can go on for as long as you like. */
const late = (night: number) => Math.max(0, night - LAST_NIGHT);
export const waveSize = (night: number) => night <= 10 ? 7 + night * 3 : 37 + Math.round((Math.min(night, LAST_NIGHT) - 10) * 1.7 + late(night) * 0.4);
export function waveMix(night: number): Partial<Record<ZKind, number>> {
  const from = (k: ZKind, first: number, step: number, most: number) => night < ZOMBIES[k].from ? 0 : Math.min(most, first + (night - ZOMBIES[k].from) * step);
  return { runner: from('runner', 0.15, 0.02, 0.2), brute: from('brute', 0.05, 0.02, 0.15), looter: from('looter', 0.08, 0.01, 0.1), spitter: from('spitter', 0.06, 0.015, 0.12), leaper: from('leaper', 0.06, 0.01, 0.1), plated: from('plated', 0.08, 0.015, 0.18), bloater: from('bloater', 0.05, 0.01, 0.1) };
}
/** Every night comes in three waves, each bigger than the last. */
export const WAVES = [0.25, 0.33, 0.42];
export const waveSides = (night: number, wave: number) => night < 3 ? 1 : Math.min(4, 1 + wave + (night > 14 ? 1 : 0));
/** How rough the nights are. It can be changed on any day. */
export type Mood = 'calm' | 'tense' | 'grim';
export const MOODS: Record<Mood, { name: string; hint: string; push: number }> = {
  calm: { name: 'Calm', hint: 'Watch the base hold.', push: 0 },
  tense: { name: 'Tense', hint: 'Close calls. Plan ahead.', push: 1.2 },
  grim: { name: 'Grim', hint: 'Expect to lose some nights.', push: 2.1 },
};
/** The extra weight of a night: it builds over the first week, holds through the middle, and eases off to EASED once the late zombies are hard enough by themselves. */
export const EASED = { hp: 0.72, hurt: 0.48 };
export function pressure(mood: Mood, night: number) {
  const { push } = MOODS[mood], build = Math.min(1, night / 7) * (isBossNight(night) ? 0.5 : 1), left = push * Math.min(1, (47 - night) / 14);
  const hp = build * Math.max(Math.min(push, EASED.hp), left), hurt = build * Math.max(Math.min(push, EASED.hurt), left);
  return { hp: 1 + hp, hurt: 1 + hurt * 0.6, more: 1 + hp * 0.2 };
}
export const MOOD_KEYS = Object.keys(MOODS) as Mood[];
export const zombieHp = (night: number) => 1.05 * 1.14 ** Math.min(night - 1, 9) * 1.095 ** Math.max(0, Math.min(night, LAST_NIGHT) - 10) * 1.015 ** late(night);
export const zombieHurt = (night: number) => 1 + 0.07 * (Math.min(night, LAST_NIGHT) - 1) + 0.03 * late(night);
/** From this night one zombie in each wave carries a lantern. Tap it and everyone in range aims at it for a few seconds. Stopping one you tapped pays gold and fills everyone's power by `charge`. */
export const LANTERN = { from: 4, hp: 2.5, aim: 5, charge: 1 / 3 };
export const lanternGold = (night: number) => 3 + Math.floor(night / 15);
/** What to try next after losing, by the kind of zombie that did the most damage. */
export const TIPS: Record<ZKind, string> = {
  walker: 'Put another watchtower or a powder keg on that side.', runner: 'Runners are weak. A fence on that side holds them up while you shoot.',
  brute: 'Brutes tear fences down. Upgrade the fence there, and save a grenade for them.', looter: 'Looters go for your supplies. Keep gardens, benches and storehouses near your towers.',
  spitter: 'Spitters hit from a distance. Survivors in watchtowers can reach them first.', leaper: 'Leapers jump a single fence. Make it two thick on that side.',
  plated: 'Gun turrets barely scratch plated zombies. Mortars, arc coils and survivors do better.', bloater: 'Bloaters blow up. Shoot them far out, from a watchtower or with a mortar.',
  loner: 'Loners cannot hear a jukebox. Put a fence or a tower on that side too.', sweeper: 'Sweepers clear traps away. Put a tower near your traps, to stop them on the way in.',
  climber: 'Climbers go for your watchtowers. Put a gun or a fence beside each one.', digger: 'Diggers tunnel under fences. Dig a trench in front of the fence on that side.', jammer: 'Jammers stop your guns. Put somebody with a sniper or assault rifle on that side.',
  boss: 'Save your grenades, kegs and powers for the boss.',
};

// ---------------------------------------------------------------- perks

/** Small things that last for good. You choose one of two at every checkpoint, and can have each up to PERK_MOST times. */
export type Perk = 'kegs' | 'aim' | 'fences' | 'house' | 'powers' | 'guns' | 'hands' | 'maps' | 'gold' | 'garden';
export const PERKS: Record<Perk, { name: string; hint: string; icon: string }> = {
  kegs: { name: 'Bigger bangs', hint: 'Powder kegs reach a fifth further.', icon: 'grenade' }, aim: { name: 'Steady hands', hint: 'Survivors do 5% more damage.', icon: 'gun' },
  fences: { name: 'Strong fences', hint: 'Fences take 12% less damage.', icon: 'hammer' }, house: { name: 'Thick walls', hint: 'The main house takes 8% less damage.', icon: 'heart' },
  powers: { name: 'Quick thinking', hint: 'Powers are ready 8% sooner.', icon: 'star' }, guns: { name: 'Well oiled', hint: 'Turrets and other guns do 7% more damage.', icon: 'parts' },
  hands: { name: 'Busy hands', hint: 'Building and clearing go 8% faster.', icon: 'axe' }, maps: { name: 'Good maps', hint: 'Missions are 5% more likely to go well.', icon: 'list' },
  gold: { name: 'Loose change', hint: 'Find 5 more gold after every night you survive.', icon: 'gold' }, garden: { name: 'Green fingers', hint: 'Every garden and ammo bench makes 1 more a night.', icon: 'food' },
};
export const PERK_KEYS = Object.keys(PERKS) as Perk[];
export const PERK_MOST = 3;
/** Seconds to get ready, seconds a wave takes to arrive, and the longest wait for the next one. */
export const READY = 8, ARRIVE = 9, NEXT = 22, LONGEST = 260;
