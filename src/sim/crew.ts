// The survivors, what they are good at, their weapons and their powers.
import type { Kind } from './data.ts';

// ---------------------------------------------------------------- weapons

export type Class = 'sniper' | 'assault' | 'pistol' | 'flame' | 'rocket' | 'shotgun';
/** `damage` is one bullet, pellet, rocket or lick of flame. `rate` is roughly how many of those land in a second, for comparing one type with another. */
export const CLASSES: Record<Class, { name: string; hint: string; range: number; every: number; damage: number; rate: number; splash: number; look: Class }> = {
  sniper: { name: 'Sniper rifle', hint: 'One big shot at the toughest zombie in range. It goes right through, and hits others in line.', range: 14, every: 2, damage: 30, rate: 0.6, splash: 0, look: 'sniper' },
  assault: { name: 'Assault rifle', hint: 'Quick bursts of four, all at the same zombie.', range: 8.5, every: 1.3, damage: 4.4, rate: 3.1, splash: 0, look: 'assault' },
  pistol: { name: 'Pistol', hint: 'Steady single shots. The only one light enough to fire while running between roofs.', range: 7.5, every: 0.45, damage: 6.2, rate: 2.2, splash: 0, look: 'pistol' },
  flame: { name: 'Flamethrower', hint: 'A stream of fire at close range. Everything in front of it burns, and keeps burning.', range: 5.5, every: 0.15, damage: 1.35, rate: 15, splash: 0, look: 'flame' },
  rocket: { name: 'Rocket launcher', hint: 'A slow rocket for the biggest crowd. The blast throws them back.', range: 10.5, every: 3, damage: 25, rate: 0.62, splash: 2, look: 'rocket' },
  shotgun: { name: 'Shotgun', hint: 'Eight pellets that spread out. Terrible news up close, and it knocks zombies back.', range: 6, every: 1.15, damage: 3.4, rate: 10, splash: 0, look: 'shotgun' },
};
export const CLASS_KEYS = Object.keys(CLASSES) as Class[];
export const BURST = { shots: 4, gap: 0.09 }, PELLETS = { n: 8, wide: 0.34, push: 0.3, far: 0.5 }, PIERCE = { most: 3, keeps: 0.6, wide: 0.45 }, CONE = { wide: 0.42, most: 6 }, BURN = { time: 3, part: 0.35 };
export type Model = 'postal' | 'orchard' | 'parade' | 'nailer' | 'stapler' | 'sewing' | 'farmgate' | 'doorbell' | 'thunder' | 'fairground' | 'lighthouse' | 'quietone' | 'fizzer' | 'cola' | 'geyser' | 'jumpstart' | 'toaster' | 'pylon' | 'brulee' | 'barbecue' | 'dragon' | 'flare' | 'bonfire' | 'newyear';
/** `rarity` runs from 0, common, to 3, supreme. */
export const MODELS: Record<Model, { name: string; cls: Class; rarity: number; text: string }> = {
  postal: { name: 'First Class', cls: 'assault', rarity: 0, text: 'Standard issue for difficult postal routes.' },
  orchard: { name: 'Apple Picker', cls: 'assault', rarity: 1, text: 'It never did get many apples down in one piece.' },
  parade: { name: 'Sunday Best', cls: 'assault', rarity: 3, text: 'Only ever used on parades. Making up for lost time.' },
  nailer: { name: 'Shelf Fitter', cls: 'assault', rarity: 0, text: 'Puts up shelves. Puts down zombies.' },
  stapler: { name: 'Office Stapler', cls: 'assault', rarity: 1, text: 'Somebody in accounts took things much too far.' },
  sewing: { name: 'Singing Needle', cls: 'assault', rarity: 2, text: 'Part sewing machine. Nobody can say which part.' },
  farmgate: { name: 'Farm Gate', cls: 'shotgun', rarity: 0, text: 'Hung over a farmhouse door for sixty years.' },
  doorbell: { name: 'The Doorbell', cls: 'shotgun', rarity: 1, text: 'It lets them know you are in.' },
  thunder: { name: 'Bad Weather', cls: 'shotgun', rarity: 2, text: 'You hear it a second after you see it.' },
  fairground: { name: 'Coconut Shy', cls: 'sniper', rarity: 1, text: 'The sights are bent. You learn to like it.' },
  lighthouse: { name: 'Lighthouse', cls: 'sniper', rarity: 2, text: 'Finds things in the dark that wish it had not.' },
  quietone: { name: 'The Quiet One', cls: 'sniper', rarity: 3, text: 'It says very little, once.' },
  fizzer: { name: 'Fizzer', cls: 'pistol', rarity: 0, text: 'Small, loud, and always a little bit fizzy.' },
  cola: { name: 'Bottle Bank', cls: 'pistol', rarity: 1, text: 'Recycles its empties, one at a time.' },
  geyser: { name: 'Old Reliable', cls: 'pistol', rarity: 2, text: 'Goes off every single time, ready or not.' },
  jumpstart: { name: 'Jump Start', cls: 'pistol', rarity: 1, text: 'Wakes the whole street up in one go.' },
  toaster: { name: 'The Toaster', cls: 'pistol', rarity: 2, text: 'Pops up twice a second, nicely browned.' },
  pylon: { name: 'Little Pylon', cls: 'pistol', rarity: 3, text: 'It hums when it is happy.' },
  brulee: { name: 'Pudding Torch', cls: 'flame', rarity: 1, text: 'For a crisp and even finish.' },
  barbecue: { name: 'Long Weekend', cls: 'flame', rarity: 2, text: 'Everybody is invited. Nobody leaves hungry.' },
  dragon: { name: 'Dragon Kite', cls: 'flame', rarity: 3, text: 'It started out as a kite.' },
  flare: { name: 'Lost at Sea', cls: 'rocket', rarity: 1, text: 'Meant for calling for help. This also helps.' },
  bonfire: { name: 'Village Fete', cls: 'rocket', rarity: 2, text: 'Banned by three parish councils.' },
  newyear: { name: 'Midnight', cls: 'rocket', rarity: 3, text: 'Ten, nine, eight. That is usually enough.' },
};
export const MODEL_KEYS = Object.keys(MODELS) as Model[];
export interface Weapon { id: number; model: Model; stars: number }
export const MAX_STARS = 5;
export const punch = (w: Weapon) => CLASSES[MODELS[w.model].cls].damage * [1, 1.35, 1.85, 2.6][MODELS[w.model].rarity] * 1.32 ** (w.stars - 1);
/** Damage over time, so different types can be compared. */
export const force = (w: Weapon) => punch(w) * CLASSES[MODELS[w.model].cls].rate;
export const starCost = (w: Weapon) => Math.round((6 + 5 * MODELS[w.model].rarity) * 1.9 ** (w.stars - 1));
/** Taking one apart gives back most of the parts put into it. */
export const scrapValue = (w: Weapon) => { let n = 4 + 4 * MODELS[w.model].rarity; for (let s = 1; s < w.stars; s++) n += Math.round(starCost({ ...w, stars: s }) * 0.7); return n; };

// ---------------------------------------------------------------- powers

export type Power = 'parcel' | 'mend' | 'stomp' | 'bullseye' | 'chill' | 'encore' | 'spark' | 'flambe' | 'finale' | 'swarm'
  | 'express' | 'hush' | 'bricks' | 'patch' | 'binday' | 'rounds' | 'brace' | 'beam' | 'overwind' | 'strafe' | 'oven' | 'net' | 'vanish' | 'shine';
export const POWERS: Record<Power, { name: string; hint: string; wait: number }> = {
  parcel: { name: 'Special delivery', hint: 'Throws an exploding parcel at the biggest crowd.', wait: 22 },
  mend: { name: 'Quick fix', hint: 'Repairs a quarter of every building and fence still standing.', wait: 30 },
  stomp: { name: 'Body slam', hint: 'Knocks back and hurts every zombie nearby.', wait: 20 },
  bullseye: { name: 'Bullseye', hint: 'One enormous shot at the toughest zombie.', wait: 22 },
  chill: { name: 'Brain freeze', hint: 'Slows every zombie right down for 6 seconds.', wait: 32 },
  encore: { name: 'Encore', hint: 'Every survivor and gun fires twice as fast for 6 seconds.', wait: 35 },
  spark: { name: 'Short circuit', hint: 'Lightning jumps between the ten closest zombies.', wait: 24 },
  flambe: { name: 'Flambé', hint: 'Sets a large crowd on fire.', wait: 24 },
  finale: { name: 'Grand finale', hint: 'Five fireworks, all over the horde.', wait: 30 },
  swarm: { name: 'Release the bees', hint: 'Stings every zombie on the map.', wait: 30 },
  express: { name: 'Right on time', hint: "Fills everybody else's power by a third.", wait: 34 },
  hush: { name: 'Quiet, please', hint: 'Every zombie stands still for 3 seconds. Bosses only stop for one.', wait: 34 },
  bricks: { name: 'Fresh bricks', hint: 'Puts back up to ten broken pieces of fence, and mends the rest.', wait: 28 },
  patch: { name: 'Night shift', hint: 'Fully repairs whichever building is worst off. The main house gets back a third.', wait: 28 },
  binday: { name: 'Bin day', hint: 'A terrible smell. Every zombie takes a third more damage for 8 seconds.', wait: 30 },
  rounds: { name: 'Three drops', hint: 'Explosives for the three zombies closest to the main house.', wait: 22 },
  brace: { name: 'Load bearing', hint: 'Every building and fence takes half damage for 8 seconds.', wait: 30 },
  beam: { name: 'Full beam', hint: 'Burns every zombie in one long line.', wait: 24 },
  overwind: { name: 'Overwound', hint: 'Turrets fire three times as fast for 8 seconds, and used mines and snares are set again.', wait: 30 },
  strafe: { name: 'Low pass', hint: 'Flies over and drops eight bombs in a line across the horde.', wait: 30 },
  oven: { name: 'Out of the oven', hint: 'Leaves burning ground under the biggest crowd for 6 seconds.', wait: 24 },
  net: { name: 'Big catch', hint: 'Nets the biggest crowd. They are stuck for 5 seconds.', wait: 26 },
  vanish: { name: 'Now you see them', hint: 'The five zombies closest to the main house go back to where they came from.', wait: 28 },
  shine: { name: 'Finders keepers', hint: 'For 10 seconds every zombie beaten drops gold.', wait: 32 },
};
export const ENCORE = 6, CHILL = 6, HUSH = 3, NET = 5, SMELL = { time: 8, more: 1.33 }, BRACE = { time: 8, takes: 0.5 }, WOUND = { time: 8, fast: 3 }, SHINE = 10;
/** Everyone learns to use their power at this level. */
export const POWER_LEVEL = 3;

// ---------------------------------------------------------------- people

export type Stat = 'weapons' | 'eyesight' | 'crafting' | 'wits' | 'speed' | 'morale';
export const STATS: Record<Stat, { name: string; hint: string }> = {
  weapons: { name: 'Weapons', hint: 'More damage' }, eyesight: { name: 'Eyesight', hint: 'Shoots further' }, crafting: { name: 'Crafting', hint: 'Builds faster' },
  wits: { name: 'Intelligence', hint: 'Better chance on missions' }, speed: { name: 'Speed', hint: 'Quicker missions, and quicker between buildings' }, morale: { name: 'Morale', hint: 'Power is ready sooner' },
};
export const STAT_KEYS = Object.keys(STATS) as Stat[];
export type Job = 'Defender' | 'Builder' | 'Scout' | 'All-rounder';
/** What each job gets better at, in turn, as they level up. */
export const GROWS: Record<Job, Stat[]> = {
  Defender: ['weapons', 'eyesight', 'weapons', 'morale'], Builder: ['crafting', 'weapons', 'crafting', 'speed'],
  Scout: ['wits', 'speed', 'eyesight', 'wits'], 'All-rounder': ['weapons', 'wits', 'crafting', 'speed', 'eyesight', 'morale'],
};
export type Who = 'dot' | 'marlow' | 'nell' | 'jun' | 'pippa' | 'otis' | 'abe' | 'rosa' | 'fitz' | 'viv' | 'gus' | 'mina' | 'walt' | 'ines' | 'theo' | 'bea' | 'kofi' | 'lars' | 'yuki' | 'hattie' | 'joan' | 'greta' | 'omar' | 'priya';
type Person = { name: string; was: string; bio: string; job: Job; rarity: number; gun: Model; power: Power; stats: [number, number, number, number, number, number]; food: number; ammo: number; from: number };
/** Stats are in the order above. `from` is the first day they may call on the radio. */
export const PEOPLE: Record<Who, Person> = {
  nell: { name: 'Nell', was: 'Drummer', bio: 'Her band never made it. She has a much bigger crowd now.', job: 'Defender', rarity: 1, gun: 'orchard', power: 'encore', stats: [3, 2, 0, 1, 2, 4], food: 2, ammo: 3, from: 8 },
  marlow: { name: 'Marlow', was: 'Carpenter', bio: 'Built half the houses in town. Takes it personally when somebody eats one.', job: 'Builder', rarity: 0, gun: 'nailer', power: 'mend', stats: [1, 0, 3, 1, 1, 1], food: 2, ammo: 2, from: 1 },
  dot: { name: 'Dot', was: 'Postwoman', bio: 'Forty years on the same round. Neither dogs nor the undead have ever stopped her.', job: 'All-rounder', rarity: 0, gun: 'postal', power: 'parcel', stats: [2, 2, 0, 2, 1, 1], food: 2, ammo: 2, from: 1 },
  jun: { name: 'Big Jun', was: 'Wrestler', bio: 'Retired undefeated. Cries at films, and is not sorry about it.', job: 'Defender', rarity: 0, gun: 'farmgate', power: 'stomp', stats: [3, 0, 1, 1, 0, 2], food: 3, ammo: 2, from: 2 },
  mina: { name: 'Mina', was: 'Librarian', bio: 'Has read every survival guide. Has notes on most of them.', job: 'Scout', rarity: 0, gun: 'postal', power: 'hush', stats: [1, 2, 0, 4, 1, 1], food: 2, ammo: 2, from: 3 },
  gus: { name: 'Gus', was: 'Bus driver', bio: 'Always on time, even now. Nobody is quite sure on time for what.', job: 'Scout', rarity: 0, gun: 'fizzer', power: 'express', stats: [1, 1, 1, 2, 3, 1], food: 2, ammo: 2, from: 3 },
  pippa: { name: 'Pippa', was: 'Fairground sharpshooter', bio: 'Banned from every stall on the pier for winning too many bears.', job: 'Defender', rarity: 1, gun: 'fairground', power: 'bullseye', stats: [3, 4, 0, 1, 1, 1], food: 2, ammo: 3, from: 5 },
  walt: { name: 'Walt', was: 'Bricklayer', bio: 'Slow and steady, and extremely level.', job: 'Builder', rarity: 0, gun: 'farmgate', power: 'bricks', stats: [2, 0, 4, 1, 0, 1], food: 3, ammo: 2, from: 5 },
  otis: { name: 'Otis', was: 'Ice cream man', bio: 'The van still plays its tune. That may be how they keep finding you.', job: 'All-rounder', rarity: 1, gun: 'cola', power: 'chill', stats: [2, 1, 1, 2, 2, 4], food: 2, ammo: 2, from: 6 },
  bea: { name: 'Bea', was: 'Nurse', bio: 'Three night shifts in a row used to be the hard part.', job: 'Scout', rarity: 1, gun: 'stapler', power: 'patch', stats: [2, 1, 1, 4, 3, 2], food: 1, ammo: 2, from: 8 },
  abe: { name: 'Abe', was: 'Electrician', bio: 'Has been struck by lightning four times and calls it field research.', job: 'Builder', rarity: 1, gun: 'jumpstart', power: 'spark', stats: [3, 1, 4, 3, 1, 1], food: 2, ammo: 2, from: 11 },
  theo: { name: 'Theo', was: 'Bin man', bio: 'Knows every back alley in town, by smell.', job: 'Scout', rarity: 0, gun: 'doorbell', power: 'binday', stats: [2, 1, 2, 3, 3, 1], food: 2, ammo: 2, from: 12 },
  joan: { name: 'Joan', was: 'Baker', bio: 'Up at four every morning regardless. Somebody has to be.', job: 'All-rounder', rarity: 1, gun: 'brulee', power: 'oven', stats: [3, 1, 3, 2, 1, 3], food: 1, ammo: 2, from: 10 },
  greta: { name: 'Greta', was: 'Trawler skipper', bio: 'Forty years at sea. Says the smell is about the same.', job: 'Defender', rarity: 1, gun: 'doorbell', power: 'net', stats: [4, 2, 2, 1, 1, 2], food: 3, ammo: 2, from: 13 },
  rosa: { name: 'Rosa', was: 'Chef', bio: 'Two stars, one temper. Everything leaves her kitchen well done.', job: 'Defender', rarity: 2, gun: 'brulee', power: 'flambe', stats: [5, 1, 1, 2, 2, 3], food: 1, ammo: 3, from: 14 },
  ines: { name: 'Ines', was: 'Architect', bio: 'The base finally has a proper drainage plan.', job: 'Builder', rarity: 2, gun: 'stapler', power: 'brace', stats: [2, 2, 6, 4, 1, 1], food: 2, ammo: 2, from: 16 },
  kofi: { name: 'Kofi', was: 'Cycle courier', bio: 'Has never once waited for a green light.', job: 'Scout', rarity: 1, gun: 'orchard', power: 'rounds', stats: [3, 3, 0, 4, 6, 2], food: 2, ammo: 2, from: 18 },
  fitz: { name: 'Fitz', was: 'Fireworks maker', bio: 'Still has both eyebrows, most weeks.', job: 'Defender', rarity: 2, gun: 'flare', power: 'finale', stats: [6, 2, 2, 1, 1, 4], food: 2, ammo: 4, from: 20 },
  omar: { name: 'Omar', was: 'Magician', bio: 'Still has not told anybody how the trick with the van worked.', job: 'Scout', rarity: 2, gun: 'cola', power: 'vanish', stats: [3, 3, 1, 6, 5, 3], food: 2, ammo: 2, from: 21 },
  lars: { name: 'Lars', was: 'Lighthouse keeper', bio: 'Used to being alone, and to staring into the dark.', job: 'Defender', rarity: 2, gun: 'lighthouse', power: 'beam', stats: [5, 7, 1, 2, 0, 1], food: 2, ammo: 3, from: 23 },
  viv: { name: 'Viv', was: 'Beekeeper', bio: 'The bees survived as well. They are not happy about any of this.', job: 'All-rounder', rarity: 2, gun: 'geyser', power: 'swarm', stats: [5, 3, 2, 4, 3, 3], food: 2, ammo: 2, from: 26 },
  priya: { name: 'Priya', was: 'Jeweller', bio: 'Can spot a real diamond from the far end of a dark field.', job: 'All-rounder', rarity: 2, gun: 'jumpstart', power: 'shine', stats: [4, 6, 4, 4, 2, 2], food: 1, ammo: 2, from: 28 },
  yuki: { name: 'Yuki', was: 'Watchmaker', bio: 'Can fix anything with small enough screws.', job: 'Builder', rarity: 3, gun: 'toaster', power: 'overwind', stats: [5, 4, 9, 6, 3, 2], food: 1, ammo: 2, from: 30 },
  hattie: { name: 'Hattie', was: 'Stunt pilot, 84', bio: 'Came out of retirement for this. Says it is all a bit tame.', job: 'Defender', rarity: 3, gun: 'bonfire', power: 'strafe', stats: [9, 6, 2, 5, 5, 6], food: 1, ammo: 3, from: 35 },
};
export const WHO = Object.keys(PEOPLE) as Who[];
export const MAX_SKILL = 20;
export const xpNeeds = (level: number) => Math.round(30 * 1.33 ** (level - 1) / 5) * 5;

/** How many can stand and shoot from each building, and how many it has beds for. */
export const ROOFS: Partial<Record<Kind, number>> = { core: 4, tower: 1, shelter: 2, bunker: 3, barge: 4 };
export const BEDS: Partial<Record<Kind, number>> = { core: 4, shelter: 2, bunker: 2, barge: 4, bunk: 4 };
/** The most who can be in the base on any one day. Everyone else rests. */
export const TEAM = 8;
/** What each person resting adds to the team: they cook, mend and sharpen for the others. */
export const HELP = { fight: 0.35, work: 0.2 };
/** From a watchtower they see further. */
export const seesFurther = (level: number) => 1.35 + 0.03 * level;
export const RUN = 7;

export interface Survivor {
  id: Who; level: number; xp: number;
  /** The weapon they carry. */
  gun: number;
  /** The building they belong on, and the one they are on or running to right now. */
  home: number; post: number;
  /** What they are doing today: working on a building, or out on a mission. */
  job: { how: 'build' | 'mission' | 'clear'; id: number } | null;
  /** Had nothing to eat this morning. */
  hungry: boolean;
  /** Days left of resting after a fall. */
  hurt: number;
  /** Has ammo for tonight. */
  loaded: boolean;
  x: number; y: number;
  go: { x0: number; y0: number; k: number; time: number } | null;
  t: number; charge: number; idle: number; kills: number;
  /** Sent somewhere by hand tonight, so auto leaves them alone. */
  told: boolean;
  aim: number;
  /** A spot they were told to watch tonight. Zombies near it are shot first. */
  watch?: { x: number; y: number };
  /** The last day they had breakfast, so nobody eats twice by swapping. */
  ate?: number;
}
