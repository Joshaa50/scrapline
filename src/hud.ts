// Everything drawn over the 3D view: the supplies, the day bar, the survivor cards and all the pages.
import {
  BUILDINGS, CHECKPOINT, DAY, ITEMS, ITEM_KEYS, LAST_NIGHT, MISSIONS, OMENS, SCOUTS, MOODS, MOOD_KEYS, PERKS, PERK_MOST, RARITY, TABS, TOSSES, TOSS_KEYS, WAVES, WEAK, WEATHER, WILD, ZKINDS, ZOMBIES,
  byTab, chapterOf, checkpointFor, isBossNight, isFlat, isLine, isQuick, maxHp, rankNeeds, nursing, sickBeds, topLevel, upgradeCost,
} from './sim/data.ts';
import type { Bag, Item, Kind, Mood, Perk, Scout, Tab, Toss, ZKind } from './sim/data.ts';
import { BEDS, CLASSES, MAX_SKILL, MAX_STARS, MODELS, PEOPLE, POWERS, POWER_LEVEL, ROOFS, STATS, STAT_KEYS, CLASS_KEYS, PELLETS, BURST, force, punch, scrapValue, starCost, xpNeeds } from './sim/crew.ts';
import type { Class, Model, Survivor, Weapon, Who } from './sim/crew.ts';
import { SOURCES, lacks, nextStep } from './sim/next.ts';
import { hours, listing } from './sim/game.ts';
import type { Building, Card, Game, Mission, SaveData, Wild } from './sim/game.ts';
import type { Risk, Why } from './sim/forecast.ts';
import type { Editor } from './sim/edit.ts';

const $ = (id: string) => document.getElementById(id)!;
/** Only touches the page when something changed. */
const put = (id: string, html: string) => { const e = $(id); if (e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } };
const pct = (n: number) => `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
import type { Pictures } from './view/models.ts';
let pics: Pictures | null = null;
export const setPictures = (p: Pictures) => { pics = p; };
const daysOff = (g: Game, c: Survivor) => { const n = g.healing(c); return `${n} day${n > 1 ? 's' : ''}`; };
const face = (id: Who) => `<img src="${pics?.faces[id] ?? ''}" alt="" draggable="false">`;
const gunPic = (c: Class | Model) => `<img class="gun" src="${pics?.guns[c] ?? ''}" alt="" draggable="false">`;
/** Each type of weapon as one bold shape, pointing right, to be told apart at a glance. */
const SHAPES: Record<Class, string> = {
  pistol: '<path d="M15 5q0-2 2-2h31q2 0 2 2v6H33q-1 6-7 5l-2 8q-.5 2-2.500 2h-8q-2 0-1.500-2l4-11h-2z"/><path d="M27 11.500h4q-.5 2.500-3.500 2.500z" fill="var(--tag)"/><path d="M45 1h3v3h-3z"/>',
  assault: '<path d="M2 8l14-1V5h6V2h3v2h13V2h3v3h12v2h9v3h-9v2H40l1 2q1 6 5 9l-6 3q-6-5-6-14h-5l-2 7q-.5 1-2 1h-4l3-9h-7L5 18H2z"/><path d="M42 7.500h9v1.300h-9z" fill="var(--tag)"/>',
  shotgun: '<path d="M2 14q0-2 2-3l15-6h43v8H36q-1 3-4 3h-8l-3-2L6 23H3q-1 0-1-2z"/><path d="M34 8.500h28v1.200H34z" fill="var(--tag)"/><path d="M26 11h4q0 3-2.500 3Q26 14 26 11z" fill="var(--tag)"/><path d="M59 3.500h3V6h-3z"/>',
  sniper: '<path d="M1 11l13-1 3-1h20l3 1.500h20v2.500H40l-3 2h-9v4h-6l-1-4h-2l-3 6h-4l1-5-9 4H1z"/><path d="M17 2h4l2 1h8l3-2h4v7h-4l-3-2h-2v3h-3V6h-2l-2 1h-5z"/><path d="M59 9h4v5h-4zM44 13l-4 11h2.500L47 13zM46 13l4 11h2.500L49 13z"/>',
  flame: '<rect x="2" y="8" width="25" height="9" rx="4.500"/><rect x="4" y="18" width="21" height="7" rx="3.500"/><path d="M12 4h22v4h12v5H34l-1 3h-3l2 8h-5l-3-10h-4z"/><path d="M49 11q0-5 5-8-1 3 2 4 2-2 1-6 6 4 6 11 0 8-7 8-7 0-7-9z"/><path d="M53 14q0-3 3-4 3 2 3 5t-3 3q-3 0-3-4z" fill="var(--tag)"/>',
  rocket: '<path d="M1 3l7 3h33v10H8l-7 3z"/><path d="M42 8h3l1-3q10 0 17 6-7 6-17 6l-1-3h-3z"/><path d="M15 16h5l-1 9h-5zM29 16h5l-1 7h-4zM21 1h9v4h-3V3h-6z"/><path d="M12 9.500h24v1.300H12z" fill="var(--tag)"/>',
};
/** The tag that says what type of weapon somebody has. */
const gunTag = (c: Class) => `<span class="gt gt-${c}" title="${CLASSES[c].name}"><svg viewBox="0 0 64 27" aria-label="${CLASSES[c].name}">${SHAPES[c]}</svg></span>`;
const housePic = (k: Kind, level: number) => `<img src="${pics?.building(k, level) ?? ''}" alt="" draggable="false">`;

const ART: Record<string, string> = {
  sound: '<path fill="currentColor" d="M3 9h4l6-5v16l-6-5H3z"/><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M16.5 8.5c2 2 2 5 0 7M19.5 6c3.4 3.4 3.4 8.600 0 12"/>',
  music: '<path fill="currentColor" d="M9 4l11-2v14.500a3.500 3 0 1 1-2.600-2.900V7L11.600 8.200V18.500A3.500 3 0 1 1 9 15.600z"/>',
  save: '<path fill="currentColor" d="M10.500 3h3v8H18l-6 6.500L6 11h4.500zM4 18h3v1.500h10V18h3v4.500H4z"/>',
  load: '<path fill="currentColor" d="M10.500 17h3V9.500H18L12 3 6 9.500h4.500zM4 18h3v1.500h10V18h3v4.500H4z"/>',
  fresh: '<path fill="currentColor" d="M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z"/>',
  wood: '<rect x="2" y="8" width="18" height="9" rx="4.5" fill="#a8683a"/><ellipse cx="18.5" cy="12.5" rx="3.6" ry="4.5" fill="#f0c890"/><ellipse cx="18.5" cy="12.5" rx="1.5" ry="2" fill="#c08850"/>',
  stone: '<path d="M3 17l2-8 6-4 8 3 2 8-3 3H5z" fill="#a8b0c0"/><path d="M5 9l6-4 8 3-7 4z" fill="#d4dae6"/>',
  metal: '<path d="M2 17l3-8h14l3 8z" fill="#8aa4c0"/><path d="M5 9l2-3h10l2 3z" fill="#d0e2f2"/>',
  parts: '<path d="M12 3l2 3 4-1 1 4 3 2-2 3 1 4-4 1-2 3-3-2-3 2-2-3-4-1 1-4-2-3 3-2 1-4 4 1z" fill="#c4d0dc"/><circle cx="12" cy="12.5" r="4" fill="#53647c"/>',
  food: '<path d="M15 8c3 3-7 13-11 13C2 21 8 6 15 8z" fill="#ff8a2a"/><path d="M14 9c0-5 2-6 3-7 1 2 1 3 0 5 2-2 4-2 5-1-1 3-4 4-8 3z" fill="#6cc83a"/>',
  ammo: '<path d="M5 21V10c0-3 1-5 2.5-7C9 5 10 7 10 10v11z" fill="#ffc83a"/><path d="M5 10c0-3 1-5 2.5-7C9 5 10 7 10 10z" fill="#e07a3a"/><path d="M14 21V10c0-3 1-5 2.5-7C18 5 19 7 19 10v11z" fill="#ffc83a"/><path d="M14 10c0-3 1-5 2.5-7C18 5 19 7 19 10z" fill="#e07a3a"/>',
  gold: '<ellipse cx="12" cy="16" rx="9" ry="5" fill="#c8841e"/><ellipse cx="12" cy="13" rx="9" ry="5" fill="#ffc83a"/><ellipse cx="12" cy="9.5" rx="9" ry="5" fill="#e09a2a"/><ellipse cx="12" cy="7.5" rx="9" ry="5" fill="#ffdc6a"/>',
  axe: '<path d="M13 5l3 3-10 13-3-2z" fill="#c4884a"/><path d="M10 6c2-4 7-5 11-2 0 5-2 8-6 9l-2-4z" fill="#dce6f0"/>', tick: '<path d="M4 13l5 5L20 6" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  grenade: '<ellipse cx="12" cy="14.5" rx="6.5" ry="7.5" fill="#4a9a4a"/><rect x="9" y="4" width="6" height="4" rx="1" fill="#8aa0a8"/><path d="M15 5l5 2-1 5" stroke="#c4d0dc" stroke-width="2" fill="none"/>',
  molotov: '<path d="M8 21V12l2-3V6h4v3l2 3v9z" fill="#4aa87a"/><path d="M12 7c-3-2 0-4 0-6 3 2 3 4 0 6z" fill="#ff9a2a"/>',
  toolkit: '<rect x="3" y="9" width="18" height="11" rx="2" fill="#e0503a"/><path d="M9 9V6h6v3" stroke="#fff" stroke-width="2" fill="none"/><rect x="3" y="13" width="18" height="2" fill="#fff"/>',
  clock: '<circle cx="12" cy="12" r="9.5" fill="#fff"/><path d="M12 6v6l4 2" stroke="#e07a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  hammer: '<path d="M11 9l3 3-8 9-3-3z" fill="#c4884a"/><path d="M8 7l5-5 8 7-3 3-3-2-3 2z" fill="#dce6f0"/>',
  skull: '<path d="M4 11a8 8 0 0116 0c0 3-1 4-3 5v3.500q0 1-1 1H8q-1 0-1-1V16c-2-1-3-2-3-5z" fill="currentColor" stroke="#1a1626" stroke-width="1.400" stroke-linejoin="round"/><path d="M6 9.500a6 5.500 0 0110-3.200" stroke="#fff" stroke-opacity=".6" stroke-width="1.600" fill="none" stroke-linecap="round"/><ellipse cx="8.900" cy="12" rx="2.200" ry="2.500" fill="#1a1626"/><ellipse cx="15.100" cy="12" rx="2.200" ry="2.500" fill="#1a1626"/><path d="M12 14.300l-1 1.800h2zM10.200 20v-2.200M13.800 20v-2.200" stroke="#1a1626" stroke-width="1.100" fill="#1a1626"/>',
  sun: '<circle cx="12" cy="12" r="6" fill="#ffd23a"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2" stroke="#ffb02a" stroke-width="2.4" stroke-linecap="round"/>',
  moon: '<path d="M15 2a10 10 0 107 15A9 9 0 0115 2z" fill="#ffe27a"/>',
  list: '<rect x="4" y="3" width="16" height="19" rx="2" fill="#fff"/><rect x="8" y="1" width="8" height="4" rx="1" fill="#e07a2a"/><path d="M8 10h8M8 14h8M8 18h5" stroke="#5a7aa8" stroke-width="2"/>',
  bag: '<path d="M4 9h16l1 10a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill="#4aa84a"/><path d="M4 9c0-3 3-5 8-5s8 2 8 5l-4 5H8z" fill="#6cc85a"/><rect x="10" y="12" width="4" height="4" rx="1" fill="#ffd23a"/>',
  gun: '<path d="M2 8h19v4h-9l-1 3H8l-2 6H2l2-7H2z" fill="#dce6f0"/>', people: '<circle cx="12" cy="8" r="5" fill="#ffd2a4"/><path d="M3 22c0-6 4-8 9-8s9 2 9 8z" fill="#4aa0e0"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>', heart: '<path d="M12 21C2 14 3 5 8 5c2 0 3 1 4 3 1-2 2-3 4-3 5 0 6 9-4 16z" fill="#ff5a4a"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2" fill="#ffc83a"/><path d="M8 10V7a4 4 0 018 0v3" stroke="#dce6f0" stroke-width="2.6" fill="none"/>', star: '<path d="M12 2l3 6.500 7 .9-5.200 4.900 1.400 7L12 17.800l-6.200 3.500 1.400-7L2 9.400l7-.9z" fill="currentColor" stroke="#1a1626" stroke-opacity=".75" stroke-width="1.300" stroke-linejoin="round"/><path d="M12 3.800l2.300 5.300 5.300.700-9.400 1.600z" fill="#fff" opacity=".45"/>',
  crate: '<rect x="2" y="8" width="20" height="12" rx="2" fill="#4a90e0"/><path d="M2 12h20" stroke="#cfe6ff" stroke-width="2"/><path d="M4 8l2-4h12l2 4z" fill="#78b4f4"/><rect x="10" y="10" width="4" height="5" rx="1" fill="#ffd23a"/>',
  up: '<path d="M12 2l9 10h-5v9H8v-9H3z" fill="#fff"/>', move: '<path d="M12 1l4 5h-3v5h5V8l5 4-5 4v-3h-5v5h3l-4 5-4-5h3v-5H6v3l-5-4 5-4v3h5V6H8z" fill="#fff"/>', bin: '<path d="M5 8h14l-1.4 13H6.4z" fill="#fff"/><path d="M3 5h18v2.4H3zM9 2h6v3H9z" fill="#ffd0c0"/>',
  undo: '<path d="M8 4L3 9l5 5M3.500 9H14a6 6 0 010 12H9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', redo: '<path d="M16 4l5 5-5 5M20.500 9H10a6 6 0 000 12h5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  plan: '<path d="M12 1l3.500 4h-7zM12 23l3.500-4h-7zM1 12l4-3.500v7zM23 12l-4-3.500v7z" fill="#fff"/><rect x="7.500" y="7.500" width="9" height="9" rx="2" fill="#ffc83a"/>', box: '<path d="M3 10h18v10a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill="#c4884a"/><path d="M12 1v9M8 6.500l4 4 4-4" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  turn: '<path d="M19 12a7 7 0 11-3-5.7" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M20 2v8h-8z" fill="#fff"/>', row: '<path d="M2 20V9l3-4 3 4v11zM9 20V9l3-4 3 4v11zM16 20V9l3-4 3 4v11z" fill="#fff"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="3" fill="#fff"/>', bolt: '<path d="M14 1L4 14h6l-1 9 11-14h-7z" fill="#ffe45a"/>',
  plaster: '<g transform="rotate(-38 12 12)"><rect x="1.5" y="7.5" width="21" height="9" rx="4.5" fill="#f6c89a" stroke="#8a4a2a" stroke-width="1.3"/><rect x="8" y="7.5" width="8" height="9" fill="#ffe9cc"/><g fill="#c8885a"><circle cx="10.5" cy="10.6" r=".9"/><circle cx="13.5" cy="10.6" r=".9"/><circle cx="10.5" cy="13.4" r=".9"/><circle cx="13.5" cy="13.4" r=".9"/></g></g>',
  bed: '<path d="M2 6v13M2 15h20v4M22 15v-3a3 3 0 00-3-3h-9v6" stroke="#fff" stroke-width="2.4" fill="none"/><circle cx="6" cy="11" r="2" fill="#fff"/>',
};
/** A little model once it has been drawn, and a flat picture until then or for plain signs. */
export const icon = (n: string, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${pics?.icons[n] ? `<image href="${pics.icons[n]}" ${n === 'gun' ? 'x="-3" y="-3" width="30" height="30"' : 'x="-1.5" y="-1.5" width="27" height="27"'}/>` : ART[n] ?? ''}</svg>`;
const skulls = (n: number) => `<span class="skulls" title="Difficulty ${n} of 5">${[1, 2, 3, 4, 5].map(i => icon('skull', i <= n ? 'on' : '')).join('')}</span>`;
const stars = (n: number, of = MAX_STARS) => `<span class="stars">${Array.from({ length: of }, (_, i) => icon('star', i < n ? 'on' : '')).join('')}</span>`;
const costHtml = (cost: Bag, have: Bag) => `<span class="cost">${ITEM_KEYS.filter(k => cost[k]).map(k => `<span class="${(have[k] ?? 0) < cost[k]! ? 'short' : ''}" title="${ITEMS[k].name}">${cost[k]}${icon(k)}</span>`).join('')}</span>`;
/** Supplies that have just changed give a little jump. */
const had: Partial<Record<Item, number>> = {}, jumped: Partial<Record<Item, number>> = {};
const jump = (g: Game, k: Item) => { if (had[k] !== undefined && had[k] !== g.stash[k]) jumped[k] = performance.now(); had[k] = g.stash[k]; return performance.now() - (jumped[k] ?? -1e9) < 450 ? 'jump' : ''; };
const pile = (g: Game, keys: Item[] = ['wood', 'stone', 'metal', 'gold']) => `<button class="pile" data-do="supplies">${keys.map(k => `<span class="${jump(g, k)}" title="${ITEMS[k].name}">${icon(k)}<b>${g.stash[k]}</b></span>`).join('')}</button>`;
/** A chunky button with a picture over its name. */
const tile = (pic: string, name: string, does: string, cls = '', more = '') => `<button class="tile ${cls}" ${does}>${icon(pic)}<b>${name}</b>${more}</button>`;
const closer = '<button class="x" data-do="close" aria-label="Close">✕</button>';

export function toast(text: string, bad = false) {
  const d = document.createElement('div');
  d.textContent = text; if (bad) d.className = 'bad';
  const box = $('toasts');
  if (box.lastElementChild?.textContent === text) box.lastElementChild.remove();
  box.append(d);
  while (box.children.length > (innerHeight < 480 ? 2 : 3)) box.firstElementChild!.remove();
  setTimeout(() => d.remove(), Math.max(bad ? 5000 : 3500, text.length * 75));
}
/** Clears old messages, when what they were about is over. */
export const hush = () => $('toasts').replaceChildren();
/** Gold, floating up from where it was won. */
export function gain(n: number, x: number, y: number) {
  const d = document.createElement('div');
  d.innerHTML = `+${n}${icon('gold')}<br>Powers up`; d.style.cssText = `left:${x}px;top:${y}px`;
  $('gains').append(d);
  setTimeout(() => d.remove(), 1500);
}
/** Big letters across the middle: the night, the day, and each wave. */
export function banner(text: string, cls = '') { const b = $('banner'); b.className = ''; b.textContent = text; void b.offsetWidth; b.className = `go ${cls}`; }
export function shout(who: Who, x: number, y: number) {
  const d = document.createElement('div');
  d.textContent = `${POWERS[PEOPLE[who].power].name}!`; d.className = 'shout'; const up = document.querySelectorAll('.shout').length; d.style.cssText = `left:${x}px;top:${y - 24 * (up % 4)}px`;
  $('gains').append(d);
  setTimeout(() => d.remove(), 1500);
}

// ---------------------------------------------------------------- a helping hand

/** What to do next. The whole card is a button that goes there. */
function goalHtml(g: Game) { const o = nextStep(g); return !o ? '' : !o.go ? `<div class="aim"><h3>${o.title}</h3><p>${o.text}</p></div>` : `<button class="aim" data-do="step"><h3>${o.title}<i>▶</i></h3><p>${o.text}</p></button>`; }
/** Why something cannot be had yet, and where to find what it needs. */
const whyNot = (g: Game, why: string | null, cost: Bag) => { const k = why?.startsWith('Needs') ? lacks(g, cost) : null; return k ? `${why}. ${SOURCES[k].get}` : why ?? ''; };
/** A button that cannot be used says why when it is tapped. */
const off = (why: string) => why ? ` aria-disabled="true" data-why="${why}"` : '';

// ---------------------------------------------------------------- the main screen

export interface Ui { tab: Tab | null; tool: Kind | null; moving: boolean; /** Something in the build menu to point at. */ point: Kind | null; who: Survivor | null; picked: Building | null; wild: Wild | null; touch: boolean; row: Building[]; hover: Building | null; speed: number; paused: boolean; toss: Toss | null; /** How tonight looks, or null while it is being worked out. */ risk: Risk | null; /** Why, once somebody has asked. */ why: Why | null; mx: number; my: number; page: boolean }

function cardsHtml(g: Game, ui: Ui) {
  return (g.dark ? g.guard : g.crew).map((c, i) => {
    const p = PEOPLE[c.id], ready = g.dark && g.ready(c), job = c.job && !g.dark ? c.job : null;
    const b = job?.how === 'build' ? g.buildings.find(b => b.id === job.id) : null, m = job?.how === 'mission' ? g.missions.find(m => m.id === job.id) : null;
    const left = job ? g.away(c) ? 'Dawn' : hours(g.hoursOf(c)) : '';
    const under = job ? `<small>${icon(b ? 'hammer' : m ? 'list' : 'axe')}${left}</small>` : c.hurt && !g.dark ? `<small>${icon('plaster')}${daysOff(g, c)}</small>` : g.dark && c.go ? '<small>Running</small>' : `<small>${p.name}</small>`;
    return `<div class="card${ui.who === c ? ' on' : ''}${job || c.hurt && !g.dark ? ' busy' : ''}${ready ? ' ready' : ''}"><button data-card="${c.id}" title="${p.name}${g.dark ? '' : ', tap for their page or drag to a roof'}">${face(c.id)}${ready || g.canLevel(c) ? '' : `<em class="lv">${c.level}</em>`}${under}${g.dark && c.level >= POWER_LEVEL ? `<i class="charge" style="width:${pct(c.charge)}"></i>` : ''}</button>${gunTag(g.classOf(c))}${ready ? `<button class="power" data-power="${c.id}" title="${POWERS[p.power].name}">${icon('star')}${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}</button>` : g.canLevel(c) ? `<button class="up" data-person="${c.id}" title="Ready to level up">▲</button>` : ''}</div>`;
  }).join('');
}

function panelHtml(g: Game, ui: Ui): string {
  if (ui.toss) return `<div class="hint"><b>${TOSSES[ui.toss].name}</b> ${ui.toss === 'toolkit' ? 'Tap the building to repair.' : 'Tap where to throw it.'}</div>`;
  const place = `<button class="go" data-do="put">${icon('tick')} Put it here</button><button class="hot" data-do="cancel">Cancel</button>`;
  if (ui.touch && ui.moving) return `<div class="hint"><span>Drag to move it.</span>${place}${ui.row.length > 1 ? '<button data-do="turn">Turn</button>' : ''}</div>`;
  if (ui.touch && ui.tool && !isLine(ui.tool)) return `<div class="hint"><b>${BUILDINGS[ui.tool].name}</b>${place}</div>`;
  if (ui.moving) return '<div class="hint">Click to put it down. Press Escape to leave it where it was. A length of fence turns with R.</div>';
  if (ui.tool) return `<div class="hint"><b>${BUILDINGS[ui.tool].name}</b> ${isLine(ui.tool) && g.limit(ui.tool) - g.count(ui.tool) > 1 ? ui.tool === 'wall' ? 'Drag to draw a line.' : 'Tap where it should go, or drag for a line.' : 'Tap where it should go.'} ${g.count(ui.tool)} of ${g.limit(ui.tool)} built. <button data-do="cancel">Stop</button></div>`;
  if (ui.who && ui.who.job) return '';
  if (ui.who) return `<div class="hint"><span><b>${PEOPLE[ui.who.id].name}:</b> ${g.dark ? 'tap a gold circle to move, or the ground to aim there.' : 'tap a gold circle.'}</span>${g.dark ? '' : `<button data-person="${ui.who.id}">Their page</button>`}</div>`;
  if (ui.tab && !g.dark) return `<div class="build"><nav>${TABS.map(t => `<button data-tab="${t}" class="${ui.tab === t ? 'on' : ''}">${t}</button>`).join('')}<button class="x" data-do="build" aria-label="Close">✕</button></nav><div class="shop">${byTab(ui.tab).map(k => {
    const d = BUILDINGS[k], why = g.buildProblem(k), locked = !g.limit(k), poor = !!why && !!g.missing(d.cost) && g.count(k) < g.limit(k);
    return `<button class="item${locked ? ' locked' : why ? '' : ' can'}${ui.point === k ? ' point' : ''}" data-build="${k}"${off(whyNot(g, why, d.cost))} title="${d.hint}"><h4>${d.name}</h4><span class="meta">${icon('hammer')}${g.count(k)}/${g.limit(k)}${isQuick(k) ? '' : ` ${icon('clock')}${hours(d.hours)}`}</span>${housePic(k, 1)}<span class="price">${locked || why && !poor ? `<em>${why}</em>` : costHtml(d.cost, g.stash)}</span></button>`;
  }).join('')}</div></div>`;
  const rush = (c: Survivor | null) => c ? tile('bolt', 'Finish now', `data-rush="${c.id}"`, 'hot', costHtml({ gold: g.rushCost(c) }, g.stash)) : '';
  if (ui.wild && !g.dark) { const w = ui.wild, c = g.clearer(w); return `<div class="about"><h3>${WILD[w.kind].name}</h3><p>${c ? `${PEOPLE[c.id].name} is clearing it. ${hours(w.left)} to go.` : 'Clear it to make room, and keep what you get.'}</p></div><div class="acts">${c ? `${rush(c)}${tile('stop', 'Stop work', 'data-do="leave"')}` : tile('axe', 'Clear it', 'data-do="clear"', 'go', `<span class="cost">+${costHtml(g.wildGives(w), g.wildGives(w))}</span>`)}</div>`; }
  const b = ui.picked;
  if (!b) return '';
  const d = BUILDINGS[b.kind], many = ui.row.length > 1, why = g.upgradeProblem(b), cost = b.level < topLevel(b.kind) && b.level > 0 ? upgradeCost(b.kind, b.level) : {};
  if (g.dark) return `<div class="about"><h3>${d.name}</h3><p>${isFlat(b.kind) ? d.hint : b.hp > 0 ? `${Math.ceil(b.hp)} of ${maxHp(b.kind, b.level)} health` : 'Wrecked'}</p></div>`;
  if (many) {
    const low = g.weakest(ui.row), one = upgradeCost(b.kind, low[0].level), sum: Bag = {}; for (const k of ITEM_KEYS) if (one?.[k]) sum[k] = one[k]! * low.length;
    return `<span class="shot">${housePic(b.kind, Math.max(1, b.level))}</span><div class="about"><h3>${ui.row.length} ${d.name.toLowerCase()} pieces</h3><p>Drag them to move them together.</p></div><div class="acts">${tile('up', `Upgrade ${low.length}`, `data-do="upgrade"${off(whyNot(g, g.upgradeProblem(low[0]), one))}`, 'go', costHtml(sum, g.stash))}${tile('move', 'Move', 'data-do="move"')}${tile('turn', 'Turn', 'data-do="turn"')}${tile('row', 'Whole row', 'data-do="row"')}${tile('bin', 'Remove', 'data-do="remove"', 'dull')}</div>`;
  }
  const same = isLine(b.kind) ? g.buildings.filter(o => o.kind === b.kind && o.level === b.level).length : 0, all: Bag = {}; for (const k of ITEM_KEYS) if (cost[k]) all[k] = cost[k]! * same;
  const acts = b.doing ? `${rush(g.builder(b))}${tile('stop', 'Stop work', 'data-do="stop"')}` : b.hp <= 0 ? tile('hammer', 'Rebuild', 'data-do="fix"', 'go') : `${topLevel(b.kind) > 1 ? tile('up', 'Upgrade', `data-do="upgrade"${off(whyNot(g, why, cost))}`, 'go', costHtml(cost, g.stash)) : ''}${same > 1 ? `${tile('up', `All ${same}`, `data-do="upgradeall"${off(whyNot(g, why, cost))}`, '', costHtml(all, g.stash))}${tile('row', 'Whole row', 'data-do="row"')}` : ''}`;
  return `<span class="shot">${housePic(b.kind, Math.max(1, b.level))}</span><div class="about"><h3>${d.name}${topLevel(b.kind) > 1 && b.level ? ` <small>Level ${b.level}</small>` : ''}</h3><p>${g.status(b)}</p>${why && !b.doing && b.hp > 0 && topLevel(b.kind) > 1 ? `<p class="why">${why}</p>` : ''}</div><div class="acts">${acts}${b.kind === 'bunk' && b.level > 0 ? tile('people', 'Team', 'data-do="team"', 'go') : ''}${tile('move', 'Move', 'data-do="move"')}${b.kind === 'core' ? '' : tile('bin', 'Remove', 'data-do="remove"', 'dull')}</div>`;
}

export function drawHud(g: Game, ui: Ui) {
  document.body.classList.toggle('night', g.dark);
  const meter = (k: Item) => `<button data-do="supplies" class="meter ${g.stash[k] < (k === 'food' ? g.appetite : g.needsAmmo) ? 'low' : ''} ${jump(g, k)}" title="${ITEMS[k].name}. You need ${k === 'food' ? `${g.appetite} every morning` : `${g.needsAmmo} every night`}.">${icon(k)}<span><i style="width:${pct(g.stash[k] / g.storage)}"></i><b>${g.stash[k]}/${g.storage}</b></span></button>`;
  put('stash', g.dark ? `<div class="meter house">${icon('heart')}<span><i style="width:${pct(g.core.hp / maxHp('core', g.hq))}"></i><b>${Math.ceil(g.core.hp)}/${maxHp('core', g.hq)}</b></span></div><div class="kills">${icon('skull')}<b>${g.tonight}</b></div>`
    : `<em class="ring" style="--p:${pct(g.xp / rankNeeds(g.rank))}" title="Your rank. ${g.xp} of ${rankNeeds(g.rank)} experience. A new rank brings a crate."><b>${g.rank}</b></em>${meter('food')}${meter('ammo')}<button class="kills" data-do="team" title="Who is in the base today">${icon('people')}<b>${g.crew.length}/${g.spaces}</b>${g.resting.length ? `${icon('bed')}<b>${g.resting.length}</b>` : ''}<i>▶</i></button>${pile(g)}`);
  let next = '';
  if (g.dark) {
    const total = g.horde().total, w = g.wave;
    put('top', `<div class="waves">${WAVES.map((_, i) => `<i class="${i < w - 1 || i === w - 1 && !g.queue.length && i === WAVES.length - 1 ? 'full' : i === w - 1 ? 'half' : ''}"></i>${icon('skull', i < w ? 'on' : '')}`).join('')}</div><p>${w ? `Night ${g.day}. Wave ${w} of ${WAVES.length}.` : `Night ${g.day}. ${total} zombies in ${Math.ceil(g.next)}s.`}</p>`);
  } else {
    const all = g.hour >= DAY - 0.01, wait = g.working && !g.running && !all, busy = g.busying ? '<button data-do="busy" title="Stop finding them work">Stop</button>' : g.hasChores ? '<button class="busy" data-do="busy" title="They mend wrecks, then clear trees and rocks. It uses up the day.">Keep them busy<small>Clears trees, uses the day</small></button>' : '';
    put('top', `<div class="day">${icon('sun')}<span class="track"><i style="width:${pct(g.hour / DAY)}"></i><b>Day ${g.day}<small>${g.running ? 'Working…' : g.hoursLeft < 0.09 ? 'Getting dark' : `${hours(g.hoursLeft)} left`}</small></b><u class="now" style="left:${pct(g.hour / DAY)}"></u>${g.guard.filter(c => c.job).map(c => `<u class="ends" title="${PEOPLE[c.id].name}" style="left:${pct((g.hour + g.hoursOf(c)) / DAY)}">${face(c.id)}</u>`).join('')}</span>${icon('moon')}</div><div class="tonight"><button class="scout${g.omen ? ' odd' : ''}" data-do="tonight" title="See what is coming tonight, and who is good against it">${icon('skull')}<b>${isBossNight(g.day) ? `${g.chapter.boss} and ${g.horde().total - 1}` : g.horde().total}</b><span>${g.omen ? OMENS[g.omen].name : `from the ${g.sides[0].map(s => EDGE[s]).join(' and ')}`}</span><i>▶</i></button>${g.canSleep ? ui.risk && ui.risk !== 'Safe' ? `<button class="risk ${ui.risk.toLowerCase()}${ui.why ? ' on' : ''}" data-do="why" title="Why?">${ui.risk}<i>?</i></button>` : `<span class="risk ${ui.risk?.toLowerCase() ?? ''}" title="How tonight would go if it started now">${ui.risk ?? 'Checking…'}</span>` : ''}</div>${ui.why && g.canSleep ? `<p class="reason">${whyText(g, ui.why)}</p>` : ''}`);
    next = `${busy}${wait ? `<button class="go" data-do="pass">${icon('clock')}<span>Let time pass<small>Until somebody is free</small></span></button>` : ''}${g.canSleep ? `<button class="go dusk" data-do="night">${icon('moon')}<span>Start night${g.free.length && g.hoursLeft > 0.4 ? `<small>${g.free.length} ${g.free.length > 1 ? 'people' : 'person'} still free</small>` : ''}</span></button>` : ''}`;
  }
  put('corner', `${g.dark ? '' : `<button data-do="weapons" title="Weapons">${icon('gun')}<small>Weapons</small></button>`}${g.dark ? `<button data-do="hold" class="${ui.paused ? 'on' : ''}" title="Pause">${ui.paused ? '▶' : '❚❚'}</button>${[1, 2, 4].filter(n => n === ui.speed).map(n => `<button data-speed="${n === 4 ? 1 : n * 2}" title="Speed">${n}×</button>`).join('')}` : ''}<button data-do="menu" title="Menu">${icon('menu')}<small>Menu</small></button>`);
  const goal = g.dark || ui.page ? '' : goalHtml(g); $('goal').hidden = !goal || !!ui.tab; put('goal', goal);
  const open = g.missions.filter(m => !m.total).length;
  const can = g.dark ? g.guard.filter(c => c.level >= POWER_LEVEL) : [], ready = can.filter(c => g.ready(c)).length;
  put('bl', g.dark ? can.length ? `<button class="big fire${ready ? ' some' : ''}" data-do="power" title="Use the next power that is ready">${icon('star')}<small>Power</small>${ready ? `<em>${ready}</em>` : ''}</button>` : '' : `<button class="big${ui.tab ? ' on' : ''}" data-do="build" title="Build (B)">${icon('hammer')}<small>Build</small></button>${ui.tab || ui.page ? '' : `<button class="plan" data-do="edit" title="Edit the whole base (E)">${icon('plan')}<small>Edit</small></button>`}`);
  put('br', g.dark ? `<div class="throw">${TOSS_KEYS.filter(k => g.tosses[k]).map(k => `<button class="${ui.toss === k ? 'on' : ''}" data-toss="${k}" title="${TOSSES[k].hint}"${g.waits[k] > 0 ? ' disabled' : ''}>${icon(k)}<small>${g.waits[k] > 0 ? `${Math.ceil(g.waits[k])}s` : `${g.tosses[k]}/10`}</small></button>`).join('')}</div>${g.wave < WAVES.length ? '<button class="go" data-do="call">Call wave</button>' : ''}<button class="auto${g.auto ? ' yes' : ''}" data-do="auto" role="switch" aria-checked="${g.auto}" title="Auto play moves people and uses powers for you (T)">Auto<i></i></button>`
    : `<div class="next${ui.picked || ui.wild || ui.who ? ' shy' : ''}">${ui.tab || ui.tool || ui.moving ? '' : next}</div><button class="big" data-do="missions" title="Missions (V)">${icon('list')}<small>Missions</small>${open ? `<em>${open}</em>` : ''}</button>`);
  $('crew').hidden = !!ui.tab || ui.moving || !!ui.tool; put('crew', cardsHtml(g, ui)); $('crew').classList.toggle('many', g.crew.length > 8); $('crew').classList.toggle('long', $('crew').scrollWidth > $('crew').clientWidth + 1);
  const panel = panelHtml(g, ui); $('panel').hidden = !panel; $('panel').className = ui.tab && !ui.tool && !ui.moving ? 'wide' : ''; put('panel', panel);
  const h = ui.hover, tip = $('tip'); tip.hidden = !h || h === ui.picked || !!ui.tool || !!ui.tab || ui.moving;
  if (h && !tip.hidden) { put('tip', `<h3>${BUILDINGS[h.kind].name}${h.level > 0 && topLevel(h.kind) > 1 ? ` ${h.level}` : ''}</h3><p>${g.dark ? `${Math.ceil(h.hp)} health` : g.status(h)}</p>`); tip.style.left = `${Math.min(ui.mx + 16, innerWidth - 266)}px`; tip.style.top = `${Math.min(ui.my + 16, innerHeight - 120)}px`; }
}

// ---------------------------------------------------------------- the edit mode

export interface EditUi { row: Building[]; held: { kind: Kind; level: number } | null; stowing: boolean }
/** The bars above and below the base while it is being rearranged. */
export function drawEdit(ed: Editor | null, ui: EditUi) {
  document.body.classList.toggle('editing', !!ed); $('edit').hidden = !ed;
  if (!ed) return;
  const n = ed.tray.length, one = ui.row[0], hint = ui.held ? isLine(ui.held.kind) ? 'Drag to draw a line.' : 'Tap where it goes.' : ui.stowing ? 'Tap or drag over things to put them away.' : one ? ui.row.length > 1 ? 'Drag to move all of it. Tap a corner again for the other row.' : 'Drag it anywhere. Drop it on another of its size to swap them.' : 'Drag anything to move it. Tap a fence to pick up the whole row.';
  put('editbar', `<button class="hot" data-do="editcancel">Cancel</button><button class="sq" data-do="undo" title="Undo (Z)"${ed.canUndo ? '' : ' disabled'}>${icon('undo')}</button><button class="sq" data-do="redo" title="Redo"${ed.canRedo ? '' : ' disabled'}>${icon('redo')}</button><p>${hint}</p><button class="go" data-do="editsave"${n ? ` aria-disabled="true" data-why="Put the last ${n} back first"` : ''}>${n ? `${n} to place` : 'Save'}</button>`);
  const can = ui.row.some(b => b.kind !== 'core');
  put('tray', `<div class="tools">${one && !ui.held ? `${ui.row.length > 1 ? tile('turn', 'Turn', 'data-do="editturn"') : ''}${can ? tile('box', 'Put away', 'data-do="stow"') : ''}` : `${tile('box', 'Put away', 'data-do="stowing"', ui.stowing ? 'on' : '')}${tile('bin', 'Clear all', 'data-do="stowall"', 'dull')}`}</div>${n ? `<div class="piles">${ed.piles.map(p => `<button data-held="${p.kind},${p.level}" class="${ui.held?.kind === p.kind && ui.held.level === p.level ? 'on' : ''}" title="${BUILDINGS[p.kind].name}">${housePic(p.kind, p.level)}<b>×${p.n}</b><small>${BUILDINGS[p.kind].name}${topLevel(p.kind) > 1 && p.level ? ` ${p.level}` : ''}</small></button>`).join('')}</div>` : ''}`);
}

// ---------------------------------------------------------------- pages

export function modal(html: string | null, cls = '') {
  const m = $('modal'); m.hidden = html === null;
  if (m.dataset.h === html && m.dataset.c === cls) return;
  // The same page keeps its place when it is redrawn, and a new one starts at the top.
  const name = m.querySelector('h2')?.textContent, was = m.querySelector('.scroll')?.scrollTop ?? 0; m.dataset.h = html ?? ''; m.dataset.c = m.className = cls; m.innerHTML = html ?? '';
  const s = m.querySelector('.scroll'); if (s) s.scrollTop = m.querySelector('h2')?.textContent === name ? was : 0; else m.scrollTop = 0;
  below();
}
/** Shows that there is more of a page than fits, until it has been scrolled to the end. */
export function below() { const m = $('modal'); m.classList.toggle('more', m.scrollHeight - m.clientHeight - m.scrollTop > 12); }
const MORE = '<p class="below">More below ▼</p>';
const board = (title: string, body: string, close = true, cls = '') => `<div class="board ${cls}"><h2>${title}</h2>${close ? closer : ''}<div class="scroll">${body}</div></div>`;
const TIPS = (): [string, string, string][] => [
  [face('marlow'), 'By day', 'Follow the card on the right. The clock waits while anybody is free, so take your time.'],
  [icon('people'), 'Your team', 'Eight are in the base. The rest heal and boost them. Tap the people count to swap.'],
  [housePic('shelter', 2), 'Edit', 'Move the whole base around for free. Nothing changes until you save.'],
  [icon('wood'), 'Supplies', 'Tap your supplies to see what each is for and where to get more. Gold finishes a job at once.'],
  [icon('food'), 'Food and ammo', 'Everyone eats in the morning, and uses ammo at night.'],
  [housePic('tower', 2), 'At night', 'Leave it on auto, or drag a face to a roof to move them. Drop it on the ground to aim there.'],
  [housePic('juke', 1), 'Traps', 'A jukebox draws zombies. Put it inside a gap in the fence, and fill the gap with traps.'],
  [housePic('core', 2), 'If you lose', 'You go back to the last checkpoint, and keep everything you have built.'],
];
const KEYS = '<p class="keys touch"><kbd>Drag</kbd> move the view <kbd>Pinch</kbd> zoom <kbd>Tap</kbd> choose <kbd>Double tap a roof</kbd> send them at once</p><p class="keys mouse"><kbd>Drag</kbd> move the view <kbd>Scroll</kbd> zoom <kbd>B</kbd> build <kbd>V</kbd> missions <kbd>1</kbd>–<kbd>0</kbd> powers <kbd>T</kbd> auto <kbd>Space</kbd> pause the night <kbd>M</kbd> sound <kbd>N</kbd> music</p>';
export const helpHtml = () => board('How to play', `<div class="tips">${TIPS().map(([pic, name, text]) => `<div class="parch"><span>${pic}</span><h3>${name}</h3><p>${text}</p></div>`).join('')}</div><div class="foot">${KEYS}<div class="end"><button class="go" data-do="close">Got it</button><button data-do="guide">Zombie guide</button></div></div>`, true, 'broad');
/** The people and zombies who stand on the front page. */
const cast = () => pics?.foes.boss ? `<div class="cast" aria-hidden="true">${(['brute', 'walker', 'spitter'] as const).map(k => `<img class="back" src="${pics!.foes[k]}" alt="">`).join('')}${(['marlow', 'jun', 'bea'] as const).map(k => `<img src="${pics!.whole[k]}" alt="">`).join('')}</div>` : '';
export const titleHtml = (day: number, install = false) => `${cast()}<div class="title"><h1>Scrapline</h1><p>Build by day. Survive the night.</p><div class="end">${day ? `<button class="go play" data-do="continue">Play<small>Day ${day}</small></button>` : '<button class="go play" data-do="new">Play</button>'}</div><div class="end less">${day ? '<button data-do="new">New base</button>' : '<button data-do="restore">Restore backup</button>'}<button data-do="help">How to play</button></div>${install ? '<p class="install">To install it, tap Share, then Add to Home Screen.</p>' : ''}</div>`;
const MOOD_FOE: Record<Mood, ZKind> = { calm: 'walker', tense: 'brute', grim: 'boss' };
const moods = (on: Mood) => `<div class="moods">${MOOD_KEYS.map(k => `<button data-mood="${k}" class="${k}${k === on ? ' on' : ''}" aria-pressed="${k === on}"><img src="${pics?.foes[MOOD_FOE[k]] ?? ''}" alt="" draggable="false"><span><b>${MOODS[k].name}</b><small>${MOODS[k].hint}</small></span></button>`).join('')}</div>`;
const flick = (pic: string, name: string, does: string, on: boolean) => `<button class="flick auto${on ? ' yes' : ''}" data-do="${does}" aria-pressed="${on}">${icon(pic)}${name}<i></i></button>`;
export const pauseHtml = (g: Game, on: { sound: boolean; music: boolean }) => board('Paused', `<div class="menu"><div class="quick"><button class="go" data-do="close">Keep playing</button>${flick('sound', 'Sound', 'sound', on.sound)}${flick('music', 'Music', 'music', on.music)}</div>
<div class="set"><h3>${g.dark ? 'Nights' : 'How rough are the nights?'}</h3>${g.dark ? `<p class="note"><b>${MOODS[g.mood].name}.</b> You can change that, copy a backup or start a new base in the morning.</p>` : moods(g.mood)}${perksHtml(g)}</div></div>
<div class="extras">${tile('list', 'How to play', 'data-do="help"')}${g.dark ? '' : `${tile('save', 'Copy backup', 'data-do="backup"')}${tile('load', 'Restore backup', 'data-do="restore"')}${tile('fresh', 'New base', 'data-do="new"')}`}</div>`, true, 'broad');
/** What each supply is for, and where more comes from. */
export const suppliesHtml = (g: Game) => board('Supplies', `<div class="stores">${ITEM_KEYS.map(k => { const need = k === 'food' ? g.appetite : k === 'ammo' ? g.needsAmmo : 0, low = need > g.stash[k]; return `<div class="parch"><span>${icon(k)}</span><h3>${ITEMS[k].name} <b class="${low ? 'bad' : ''}">${g.stash[k]}${need ? `/${g.storage}` : ''}</b></h3><p>${need ? `You need ${need} ${k === 'food' ? 'every morning' : 'tonight'}.` : SOURCES[k].use}</p><p><b>Get more:</b> ${SOURCES[k].get}</p></div>`; }).join('')}<div class="end"><button class="go" data-do="missions">See missions</button></div></div>`, true, 'broad');
/** The perks you have, as badges. */
const perksHtml = (g: Game) => { const l = Object.entries(g.perks) as [Perk, number][]; return l.length ? `<h3>Your perks</h3><div class="perks">${l.map(([p, n]) => `<span title="${PERKS[p].hint}">${icon(PERKS[p].icon)}${PERKS[p].name}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`).join('')}</div>` : ''; };
/** For when the browser will not let the game use the clipboard. */
export const backupHtml = (text: string) => board('Copy backup', `<p>Hold or click the text, select all of it and copy it. Keep it somewhere safe, like a note.</p><textarea readonly onfocus="this.select()">${text}</textarea><div class="end"><button class="go" data-do="close">Done</button></div>`);
export const restoreHtml = (found: SaveData | null, now: Game | null) => found
  ? board('Restore backup', `<p>This backup is on <b>day ${found.day}</b>, with ${found.crew.length} survivors.</p>${now ? `<p class="note">It will replace the base you have now, on day ${now.day}.</p>` : ''}<div class="end"><button class="${now ? 'hot' : 'go'}" data-do="swapin">${now ? 'Replace my base' : 'Restore it'}</button><button data-do="title">Back</button></div>`, false)
  : board('Restore backup', `<p>Paste a backup here.</p><textarea id="paste" spellcheck="false" autocomplete="off"></textarea><p class="note" id="wrong"></p><div class="end"><button class="go" data-do="check">Check it</button><button data-do="title">Back</button></div>`, false);
export const giftHtml = (g: Game) => `<div class="dawn"><h2 class="ribbon">Checkpoint</h2><div class="paper"><p>Choose one. It lasts for good.</p><div class="gifts">${g.gift.map(p => `<button data-perk="${p}"><em>${icon(PERKS[p].icon)}</em><b>${PERKS[p].name}</b><span>${PERKS[p].hint}</span><i class="pips" title="You have ${g.perk(p)} of ${PERK_MOST}">${Array.from({ length: PERK_MOST }, (_, i) => `<u class="${i < g.perk(p) ? 'had' : i === g.perk(p) ? 'due' : ''}"></u>`).join('')}</i></button>`).join('')}</div></div></div>`;
export const freshHtml = (old: boolean, on: Mood) => board('A new base', `${old ? '<p class="ask">Your current base will be replaced for good.</p>' : ''}<p class="ask"><b>How rough should the nights be?</b> You can change it later in the menu.</p>${moods(on)}<div class="end"><button class="${old ? 'hot' : 'go'}" data-do="really">${old ? 'Replace my base' : 'Start'}</button><button data-do="title">Back</button></div>`, false);

function cardHtml(c: Card, i: number) {
  const name = c.what === 'weapon' ? MODELS[c.model!].name : c.what in TOSSES ? TOSSES[c.what as Toss].name : ITEMS[c.what as Item].name;
  return `<div class="loot r${c.rarity}" style="animation-delay:${0.25 + i * 0.16}s"><small>${RARITY[c.rarity]}</small>${c.what === 'weapon' ? gunPic(c.model!) : icon(c.what)}<b>${c.what === 'weapon' ? name : `+${c.n}`}</b>${c.what === 'weapon' ? '' : `<span>${name}</span>`}</div>`;
}
/** Who fell in the night, and how long they need. */
const hurtNote = (g: Game) => {
  const who = g.report!.hurt.map(id => g.everyone.find(c => c.id === id)).filter(c => !!c), off = who.filter(c => c.hurt), names = (l: Survivor[]) => listing(l.map(c => PEOPLE[c.id].name)), n = Math.max(0, ...off.map(c => g.healing(c))), sick = g.buildings.some(b => b.kind === 'sickbay' && g.works(b));
  return !who.length ? '' : `<p class="note fell">${who.slice(0, 5).map(c => face(c.id)).join('')}<span>${off.length ? `${names(off)} ${off.length > 1 ? 'were' : 'was'} hurt, and ${off.length > 1 ? 'rest' : 'rests'} for ${n} day${n > 1 ? 's' : ''}.${sick ? ' The sickbay is helping.' : g.limit('sickbay') ? ' A sickbay would speed that up.' : ''}` : `${names(who)} ${who.length > 1 ? 'were' : 'was'} hurt, and the sickbay has them back on their feet.`}</span></p>`;
};
export function reportHtml(g: Game) {
  const r = g.report!;
  if (!r.held) return `<div class="dawn lost"><h2 class="ribbon">The main house fell</h2><div class="paper"><p>You held out until night ${r.day}. Everything you built is still yours.</p>
<div class="tally"><span>${icon('skull')}<b>${r.kills}</b><small>zombies</small></span><span>${icon('star')}<b>+${r.xp}</b><small>experience</small></span><div class="culprit"><div class="mug">${foePic(r.worst)}</div><p><b>They broke in from the ${EDGE[r.from]}.</b><br>The most damage came from the ${r.worst === 'boss' ? 'boss' : `${ZOMBIES[r.worst].name}s`}.</p></div></div>
<p class="tipbox"><b>Tip:</b> ${r.tip}</p>${hurtNote(g)}<div class="end"><button class="go" data-do="next">Back to day ${r.back}</button></div></div></div>`;
  return `<div class="dawn won"><h2 class="ribbon">Night ${r.day} survived</h2><div class="paper"><div class="tally"><span>${icon('skull')}<b>${r.kills}</b><small>zombies</small></span><span>${icon('star')}<b>+${r.xp}</b><small>experience</small></span><span>${icon('hammer')}<b>${r.lost}</b><small>wrecked</small></span><div class="rankup"><em>${r.rank}</em><div><b>${r.ranked ? 'You reached a new rank!' : 'Rank'}</b><span class="xp"><i style="width:${pct(g.xp / rankNeeds(g.rank))}"></i><u>${g.xp}/${rankNeeds(g.rank)}</u></span></div></div></div>
<div class="cards">${r.cards.map(cardHtml).join('')}</div>${r.crate ? `<p class="note">${icon('crate')} Checkpoint reached. The crate is in there too.</p>` : ''}${hurtNote(g)}${r.best.length && !r.hurt.length ? `<p class="note">${r.best.map(b => `${b.name} did ${Math.round(b.share * 100)}%`).join(', ')} of the damage.</p>` : ''}${r.lost ? `<p class="note bad">${r.lost} ${r.lost === 1 ? 'building was wrecked and needs' : 'buildings were wrecked and need'} rebuilding.</p>` : ''}
${r.day === LAST_NIGHT ? '<p class="note"><b>You survived all 50 nights.</b> The nights go on for as long as you do.</p>' : ''}<div class="end">${MORE}<button class="go" data-do="next">Continue</button></div></div></div>`;
}
/** The card before each day: the weather, the way to the next checkpoint, and breakfast. */
export function morningHtml(g: Game) {
  const w = WEATHER[g.weather], from = checkpointFor(g.day), to = Math.floor(g.day / CHECKPOINT) * CHECKPOINT + CHECKPOINT, h = g.horde(), fresh = ZKINDS.find(k => ZOMBIES[k].from === g.day && ZOMBIES[k].hint && !(k in SCOUTS)), enough = g.stash.food >= g.appetite;
  const dots = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return `<div class="dawn"><div class="paper day"><h2>Day ${g.day}</h2><p class="season">${['Spring', 'Summer', 'Autumn', 'Winter', 'Second spring'][chapterOf(g.day) - 1]}</p><p class="sky"><b>${w.name}.</b> ${w.hint}</p>
<div class="path">${dots.map(d => `<span class="${d < g.day ? 'past' : d === g.day ? 'now' : ''}">${d === to ? icon('crate') : ''}<u>${d}</u></span>`).join('')}</div><p class="note">Next checkpoint: day ${to}</p>
<p>${isBossNight(g.day) ? `<b class="bad">${g.chapter.boss} is coming tonight. ${g.chapter.bossHint}.</b> ` : g.omen ? `<b class="bad">${OMENS[g.omen].name}.</b> ${OMENS[g.omen].hint} It pays better too. ` : ''}${h.total} zombies tonight.${fresh ? ` ${ZOMBIES[fresh].hint}` : ''}</p>${seen(g)}
<div class="end"><button class="go" data-do="eat">Start the day <span class="cost"><span class="${enough ? '' : 'short'}">${g.appetite}${icon('food')}</span></span></button></div>${enough ? '' : '<p class="note bad">There is not enough food. Anyone who goes hungry works and fights badly today.</p>'}</div></div>`;
}
/** Who is coming because of how the base is built. */
const answers = (g: Game) => g.scouted.filter(k => g.horde()[k]).map(k => `<div class="seen">${foePic(k)}<p><b>They saw ${SCOUTS[k].saw}.</b> ${ZOMBIES[k].hint}</p></div>`).join('');
const seen = (g: Game) => { const a = answers(g); return a && `<div class="seens">${a}</div>`; };
const foePic = (k: ZKind, hide = false) => `<img class="foe${hide ? ' hide' : ''}" src="${pics?.foes[k] ?? ''}" alt="" draggable="false">`;
const foeName = (g: Game, k: ZKind) => k === 'boss' ? g.chapter.boss : ZOMBIES[k].name[0].toUpperCase() + ZOMBIES[k].name.slice(1);
const weakTo = (k: ZKind) => `<span class="weak" title="Weak to ${WEAK[k].map(c => CLASSES[c].name.toLowerCase()).join(' and ')}">${WEAK[k].map(c => `<span>${gunTag(c)}<small>${CLASSES[c].name}</small></span>`).join('')}</span>`;
const PLAIN = 'Slow and steady. They only get dangerous in a crowd.';
/** What is coming, and who has the right weapon for it. */
export function tonightHtml(g: Game) {
  const h = g.horde(), w = WEATHER[g.weather];
  return board('Tonight', `<p class="note lead"><b>${g.omen ? `${OMENS[g.omen].name}.</b> ${OMENS[g.omen].hint} It pays better too.` : `${h.total} zombies.</b> The first come from the ${g.sides[0].map(s => EDGE[s]).join(' and ')}.`}${g.weather === 'sun' ? '' : ` <b>${w.name}.</b> ${w.hint}`}</p>
<div class="foes">${ZKINDS.filter(k => h[k]).sort((a, b) => +(b === 'boss') - +(a === 'boss') || +(b in SCOUTS) - +(a in SCOUTS) || h[b] - h[a]).map(k => { const who = g.suited(k); return `<div class="parch"><div class="mug">${foePic(k)}<b>${k === 'boss' ? '!' : `×${h[k]}`}</b></div><div><h3>${foeName(g, k)}${k in SCOUTS ? `<small class="saw">Saw ${SCOUTS[k as Scout].saw}</small>` : ''}</h3><p>${k === 'boss' ? `${g.chapter.bossHint}.` : ZOMBIES[k].hint || PLAIN}</p></div><div class="best"><small>Weak to</small>${weakTo(k)}<div class="who">${who.length ? who.slice(0, 5).map(c => `<button data-person="${c.id}" title="${PEOPLE[c.id].name}">${face(c.id)}</button>`).join('') : '<small>Nobody has one</small>'}</div></div></div>`; }).join('')}</div>
<p class="note">The right weapon does 40% more damage. Tap somebody to change theirs.</p><div class="end"><button data-do="guide">Zombie guide</button></div>`, true, 'broad');
}
/** Every kind there is. The ones you have not met yet stay in the dark. */
export const guideHtml = (g: Game) => board('Zombie guide', `<div class="foes guide">${ZKINDS.map(k => { const met = g.record >= ZOMBIES[k].from; return `<div class="parch${met ? '' : ' unknown'}"><div class="mug">${foePic(k, !met)}</div><div><h3>${met ? k === 'boss' ? 'Bosses' : foeName(g, k) : '???'}</h3><p>${met ? k === 'boss' ? 'One comes every tenth night, and each has a trick of its own.' : `${ZOMBIES[k].hint || PLAIN}${k in SCOUTS ? ` They come after seeing ${SCOUTS[k as Scout].saw}.` : ''}` : `Nobody has seen this one before night ${ZOMBIES[k].from}.`}</p></div>${met ? `<div class="best"><small>Weak to</small>${weakTo(k)}</div>` : ''}</div>`; }).join('')}</div>
<h3 class="sub">Odd nights</h3>${(Object.keys(OMENS) as (keyof typeof OMENS)[]).map(o => `<p class="note"><b>${OMENS[o].name}.</b> ${OMENS[o].hint}</p>`).join('')}<h3 class="sub">Weather</h3>${(Object.keys(WEATHER) as (keyof typeof WEATHER)[]).map(k => `<p class="note"><b>${WEATHER[k].name}.</b> ${WEATHER[k].hint}</p>`).join('')}`, true, 'broad');
export const doorHtml = (g: Game) => board('A knock at the door', `<p class="ask">There is only time to let one in. The other will move on.</p><div class="door">${g.door.map(id => { const p = PEOPLE[id], top = [...STAT_KEYS].sort((a, b) => p.stats[STAT_KEYS.indexOf(b)] - p.stats[STAT_KEYS.indexOf(a)]).slice(0, 2); return `<div class="parch r${p.rarity}"><div class="stranger"><img src="${pics?.whole[id] ?? ''}" alt="" draggable="false"></div><div><h3>${p.name}<small>${RARITY[p.rarity]}</small>${gunTag(MODELS[p.gun].cls)}</h3><p class="was">${p.was}. ${p.job}.</p><p class="chips">${top.map(k => `<span>${STATS[k].name} <b>${p.stats[STAT_KEYS.indexOf(k)]}</b></span>`).join('')}<span title="Eaten every morning">${icon('food')}<b>${p.food}</b></span><span title="Used every night">${icon('ammo')}<b>${p.ammo}</b></span></p><p class="skill">${icon('star')}<span><b>${POWERS[p.power].name}.</b> ${POWERS[p.power].hint}</span></p><p class="bio">${p.bio}</p><button class="go" data-welcome="${id}">Let ${p.name} in</button></div></div>`; }).join('')}</div>`, false, 'broad');
/** What makes tonight risky, in one line. */
const whyText = (g: Game, w: Why) => `<b>${w.worst === 'boss' ? g.chapter.boss : `${ZOMBIES[w.worst].name[0].toUpperCase()}${ZOMBIES[w.worst].name.slice(1)}s`}, from the ${EDGE[w.side]}.</b> ${w.tip}`;
/** Where on the screen each side of the base is. */
const EDGE = ['bottom right', 'bottom left', 'top left', 'top right'];
export function resultHtml(g: Game) {
  const o = g.results[0], m = MISSIONS[o.kind];
  if (o.joined) { const p = PEOPLE[o.joined], c = g.everyone.find(c => c.id === o.joined)!; return `<div class="hero r${p.rarity}"><h2>A new survivor</h2>${personHtml(g, c, false)}${g.resting.includes(c) ? '<p class="note">The team is full today, so they are resting. Tap the people count to bring them in.</p>' : ''}<div class="end"><button class="go" data-do="next">Welcome</button></div></div>`; }
  return `<div class="dawn${o.good ? ' won' : ''}"><h2 class="ribbon ${o.good ? '' : 'red'}">${o.good ? 'Mission completed' : 'It went wrong'}</h2><div class="paper"><p><b>${m.name}.</b> ${o.good ? '' : o.kind === 'call' ? 'They could not get through. The voice is still there, so you can try again.' : 'They had to run for it, and only grabbed what they could.'}</p><div class="haul"><div class="went">${o.went.map(id => `<span><img src="${pics?.whole[id] ?? ''}" alt="" draggable="false"><b>${PEOPLE[id].name}</b><small>+${o.xp} XP</small></span>`).join('')}</div>${o.cards.length ? `<div class="got"><h3>They brought back</h3><div class="cards">${o.cards.map(cardHtml).join('')}</div></div>` : ''}</div><div class="end">${MORE}<button class="go" data-do="next">Continue</button></div></div></div>`;
}
function rewardPic(m: Mission) {
  const d = MISSIONS[m.kind];
  if (m.kind === 'call') return `<span class="pics">${icon('people')}</span>`;
  return `<span class="pics">${d.weapon ? icon('gun') : ''}${d.gives.length ? [...new Set(d.gives)].map(k => icon(k)).join('') : icon('bag')}</span>`;
}
/** Why nobody can go right now, in a few words. */
const noGo = (g: Game, m: Mission, best: Survivor | undefined) => { if (!best) return 'Everyone is busy'; const why = g.missionProblem(m, [best]); return !why ? '' : why.startsWith('They would not') ? 'No time left today' : why.startsWith('You need another bed') ? 'Needs a free bed' : why.startsWith('At least') ? 'Too few people' : why; };
/** The ones that can be done now come first, with what is running out at the front. */
export function missionsHtml(g: Game, want?: Item) {
  const best = g.goer, brings = (m: Mission) => !!want && !m.total && MISSIONS[m.kind].gives.includes(want), rank = (m: Mission) => m.total ? 4 : (noGo(g, m, best) ? 2 : 0) + (brings(m) ? 0 : 1);
  return board('Missions', `<div class="missions">${[...g.missions].sort((a, b) => rank(a) - rank(b)).map(m => { const no = m.total ? '' : noGo(g, m, best), ch = no || m.total || !best ? 0 : g.chance(m, [best]), d = MISSIONS[m.kind], night = m.kind === 'overnight', out = night && m.total, tag = out ? 'div' : 'button'; return `<${tag} class="mission${m.total ? ' gone' : ''}${night ? ' night' : ''}${no ? ' no' : brings(m) ? ' point' : ''}" ${out ? '' : `data-mission="${m.id}"`}${m.total && !night ? ' disabled' : ''}><h4>${m.who ? `Rescue ${PEOPLE[m.who].name}` : d.name}</h4><span class="meta">${d.cards[1] ? `${icon('bag')}${d.cards[0]} to ${d.cards[1]}` : ''} ${night ? `${icon('moon')}All night` : `${icon('clock')}${hours(d.hours)}`}</span>${rewardPic(m)}<span class="danger">${skulls(m.skulls)}${best && ch ? `<em class="odds ${ch > 0.6 ? 'good' : ch > 0.35 ? '' : 'bad'}" title="Chance of success if ${PEOPLE[best.id].name} goes">${Math.round(ch * 100)}%</em>` : ''}</span><small${no ? ' class="no"' : ''}>${no ? no : `${m.total ? night ? 'Back at dawn' : `Back in ${hours(m.left)}` : m.until === g.day ? 'Today only' : `${m.until - g.day + 1} days left`}`}</small>${out ? `<button class="hot" data-callback="${m.id}">Call them back</button>` : ''}</${tag}>`; }).join('')}</div>${g.hasRadio ? '' : '<p class="note">A radio mast would let you hear people calling for help, and find more places to go.</p>'}`, true, 'broad');
}
/** Somebody to pick, with the skill that matters for the job. */
const pickRow = (g: Game, stat: 'wits' | 'crafting', on: Survivor[]) => `<div class="pick">${[...g.crew].sort((a, b) => +!!g.workProblem(a) - +!!g.workProblem(b) || g.stat(b, stat) - g.stat(a, stat)).map(c => { const why = g.workProblem(c); return `<button data-pick="${c.id}" class="${on.includes(c) ? 'on' : ''}"${why ? ` disabled title="${why}"` : ''}>${face(c.id)}<b>${g.stat(c, stat)}</b><small>${PEOPLE[c.id].name}</small></button>`; }).join('')}</div>`;
export function missionHtml(g: Game, m: Mission, who: Survivor[]) {
  const d = MISSIONS[m.kind], ch = g.chance(m, who), need = who.length ? g.missionHours(m, who) : d.hours, why = g.missionProblem(m, who), night = m.kind === 'overnight', stay = g.guard.length - who.length;
  return board(m.who ? `Rescue ${PEOPLE[m.who].name}` : d.name, `<div class="task trip${night ? ' late' : ''}"><div class="parch"><div class="works"><div class="pad">${m.who ? face(m.who) : rewardPic(m)}</div><div><p>${d.text}</p>${skulls(m.skulls)}</div></div>
<div class="team">${[0, 1].map(i => who[i] ? `<button data-pick="${who[i].id}" title="Take ${PEOPLE[who[i].id].name} off">${face(who[i].id)}<small>${PEOPLE[who[i].id].name}</small></button>` : `<span><b>+</b><small>${i ? 'Optional' : 'Choose'}</small></span>`).join('')}<div class="chance"><b class="ring ${ch > 0.6 ? 'good' : ch > 0.35 ? '' : 'bad'}" style="--p:${pct(ch)}"><span>${Math.round(ch * 100)}%</span></b><small>Chance of success</small></div></div>
${why && who.length ? `<p class="bad">${why}</p>` : night ? `<p class="when">${icon('moon')}<span><b>${who.length ? `${who.length} fewer ${who.length > 1 ? 'defenders' : 'defender'} tonight.` : 'They miss tonight.'}</b> ${stay} of ${g.crew.length} stay to defend.</span></p>` : `<div class="day-bar"><small>Back before the night</small><span class="track"><i style="width:${pct(g.hour / DAY)}"></i><i class="job" style="left:${pct(g.hour / DAY)};width:${pct(Math.min(need, g.hoursLeft) / DAY)}"></i></span></div>`}
<div class="end"><button class="go" data-do="setoff"${why ? ' disabled' : ''}>${night ? `Send for the night ${icon('moon')}` : `Start ${icon('clock')}${hours(need)}`}</button></div></div>
<div class="helpers"><h3>Who goes? <small>One or two. The number is their intelligence.</small></h3>${pickRow(g, 'wits', who)}</div></div>`, true, 'broad');
}
export function clearHtml(g: Game, w: Wild, who: Survivor | null) {
  const got = g.wildGives(w);
  return board(`Clear: ${WILD[w.kind].name.toLowerCase()}`, `<div class="task"><div class="parch"><div class="works"><div class="pad">${icon((Object.keys(got)[0] ?? 'axe'))}</div><div><p>You keep ${costHtml(got, got)}</p><p>${icon('hammer')} Room to build</p></div></div>${who && g.clearHours(w, who) > g.hoursLeft ? '<p class="late">It will not be finished today. They carry on tomorrow.</p>' : ''}<div class="end"><button class="go" data-do="chop"${who ? '' : ' disabled'}>Clear it ${who ? `${icon('clock')}${hours(g.clearHours(w, who))}` : ''}</button></div></div>
<div class="helpers"><h3>Who does it? <small>The number is their crafting skill.</small></h3>${pickRow(g, 'crafting', who ? [who] : [])}</div></div>`, true, 'broad');
}
export interface Work { kind: Kind; b: Building | null; x: number; y: number }
export function workHtml(g: Game, w: Work, who: Survivor | null) {
  const b = w.b, fix = !!b && b.hp <= 0, to = b ? b.level + (fix ? 0 : 1) : 1, d = BUILDINGS[w.kind], cost = fix ? {} : b ? upgradeCost(w.kind, b.level) : d.cost, need = who ? g.takes(who, b, w.kind, to) : 0;
  const gains: string[] = [`${icon('heart')} Health ${b && !fix ? `${maxHp(w.kind, b.level)} <em>+${maxHp(w.kind, to) - maxHp(w.kind, b.level)}</em>` : maxHp(w.kind, to)}`];
  if (ROOFS[w.kind]) gains.push(`${icon('people')} Room for ${ROOFS[w.kind]} to stand`);
  if (w.kind === 'sickbay') gains.push(`${icon('plaster')} Looks after ${sickBeds(to)}`, `${icon('clock')} They heal ${nursing(to) + 1} times as fast`);
  if (BEDS[w.kind]) gains.push(`${icon('bed')} Beds for ${BEDS[w.kind]}`);
  return board(`${fix ? 'Rebuild' : b ? 'Upgrade' : 'Build'}: ${d.name}${b && !fix ? ` ${to}` : ''}`, `<div class="task"><div class="parch"><div class="works"><div class="pad">${housePic(w.kind, Math.max(1, to))}</div><div>${gains.map(t => `<p>${t}</p>`).join('')}</div></div><p>${d.hint}</p>${who && need > g.hoursLeft ? '<p class="late">It will not be finished today. They carry on tomorrow.</p>' : ''}<div class="end">${fix ? '' : costHtml(cost, g.stash)}<button class="go" data-do="work"${who && (fix || g.affordable(cost)) ? '' : ' disabled'}>${fix ? 'Rebuild' : b ? 'Upgrade' : 'Build'} ${who ? `${icon('clock')}${hours(need)}` : ''}</button></div></div>
<div class="helpers"><h3>Who does it? <small>The number is their crafting skill.</small></h3>${pickRow(g, 'crafting', who ? [who] : [])}</div></div>`, true, 'broad');
}
function personHtml(g: Game, c: Survivor, acts = true) {
  const p = PEOPLE[c.id], w = g.gun(c), m = MODELS[w.model], pow = POWERS[p.power], next = g.learns(c), up = g.canLevel(c), all = g.everyone, at = all.indexOf(c), by = (n: number) => all[(at + n + all.length) % all.length], rests = g.resting.includes(c);
  const flip = (n: number, mark: string, name: string) => acts && all.length > 1 ? `<button class="flip" data-person="${by(n).id}" title="${name}">${mark}</button>` : '';
  return `<div class="sheet"><div class="stand r${p.rarity}"><div class="turner">${flip(-1, '◀', 'Previous')}<img src="${pics?.whole[c.id] ?? ''}" alt="${p.name}" draggable="false">${flip(1, '▶', 'Next')}</div><h3>${p.name}</h3><p>${p.was}</p></div>
<div class="stats"><p class="job">${p.job}<span>${RARITY[p.rarity]}</span></p><div class="lvl"><em>${c.level}</em><span class="xp"><i style="width:${pct(c.level >= MAX_SKILL ? 1 : c.xp / xpNeeds(c.level))}"></i><u>${c.level >= MAX_SKILL ? 'Highest level' : `${c.xp}/${xpNeeds(c.level)}`}</u></span></div>
${STAT_KEYS.map(k => `<p class="stat" title="${STATS[k].hint}"><span>${STATS[k].name}</span><i><u style="width:${pct(g.stat(c, k) / 10)}"></u></i><b>${g.stat(c, k)}${up && next === k && acts ? '<em>+1</em>' : ''}</b></p>`).join('')}<p class="needs"><span title="Eaten every morning">${p.food}${icon('food')} a day</span><span title="Used every night">${p.ammo}${icon('ammo')} a night</span></p>${acts && up ? '<button class="go" data-do="level">Level up</button>' : ''}${acts && !up && !g.dark && !c.job && (rests || g.resting.length) ? `<button data-do="team" data-pickme="${c.id}">${icon('bed')} ${rests ? 'Resting. Bring in' : 'Swap for the day'}</button>` : ''}${acts && c.job && !g.dark && !g.away(c) ? `<button class="hot" data-rush="${c.id}">Finish now ${costHtml({ gold: g.rushCost(c) }, g.stash)}</button>` : ''}</div>
<div class="kit"><div class="parch"><h4>${icon(c.level < POWER_LEVEL ? 'lock' : 'star')}${pow.name}</h4><p>${pow.hint}${c.level < POWER_LEVEL ? ` <b>Learned at level ${POWER_LEVEL}.</b>` : ''}</p></div><div class="parch arm">${gunPic(w.model)}<div><h4>${m.name}</h4><small>${gunTag(m.cls)} ${CLASSES[m.cls].name}</small>${stars(w.stars)}${acts ? '<button data-do="swap">Change</button>' : ''}</div></div><p class="bio">${p.bio}</p></div></div>`;
}
/** Who is in the base today, and who is resting. Picking one from each side swaps them. */
export function teamHtml(g: Game, sel: Survivor | null) {
  const rests = !!sel && g.resting.includes(sel), why = sel && g.teamProblem(sel), full = g.crew.length >= g.spaces;
  const one = (c: Survivor) => `<button data-team="${c.id}" class="r${PEOPLE[c.id].rarity}${sel === c ? ' on' : ''}${c.job || c.hurt ? ' busy' : ''}${sel && sel !== c && g.crew.includes(c) === rests && !c.job && !sel.job ? ' swap' : ''}">${gunTag(g.classOf(c))}${face(c.id)}<em class="lv">${c.level}</em><b>${PEOPLE[c.id].name}</b><small>${c.job ? 'Busy' : c.hurt ? `Hurt, ${daysOff(g, c)}` : POWERS[PEOPLE[c.id].power].name}</small></button>`;
  const says = !sel ? `<p>${g.resting.length ? `<b>Everyone resting helps out:</b> +${Math.round((g.helped.fight - 1) * 100)}% damage and +${Math.round((g.helped.work - 1) * 100)}% building speed for the team. ` : ''}Tap one from each side to swap them.</p>` : `<p><b>${PEOPLE[sel.id].name}: ${POWERS[PEOPLE[sel.id].power].name}.</b> ${POWERS[PEOPLE[sel.id].power].hint}</p>`;
  return board('Team', `<div class="roster"><section><h3>In the base today <small>${g.crew.length} of ${g.spaces}</small></h3><div>${g.crew.map(one).join('')}</div></section><section class="abed"><h3>Resting <small>${g.everyone.length} of ${g.beds} beds used</small></h3><div>${g.resting.map(one).join('') || `<p class="note">Nobody. ${g.crew.length >= g.spaces ? 'Build a bunkhouse, and new people can rest here.' : 'Everyone is in the base.'}</p>`}</div></section></div>
<div class="says">${says}${sel ? `<button data-person="${sel.id}">Their page</button>${rests ? full && !why?.startsWith('Build') ? '<span class="tag">Tap who they replace</span>' : `<button class="go" data-do="callin"${why ? ` aria-disabled="true" data-why="${why}"` : ''}>Bring in</button>` : `<button data-do="rest"${why ? ` aria-disabled="true" data-why="${why}"` : ''}>${icon('bed')} Rest</button>`}` : g.resting.length ? '<button class="go" data-do="bestteam">Pick the best for tonight</button>' : ''}</div>`, true, 'broad');
}
export const survivorHtml = (g: Game, c: Survivor) => board('Survivors', personHtml(g, c), true, 'broad blue');
/** Every weapon you have. With `who`, choosing one gives it to them. */
export function weaponsHtml(g: Game, w: Weapon | null, who: Survivor | null) {
  const list = [...g.weapons].sort((a, b) => CLASS_KEYS.indexOf(MODELS[a.model].cls) - CLASS_KEYS.indexOf(MODELS[b.model].cls) || force(b) - force(a)), sel = w && g.weapons.includes(w) ? w : who ? g.gun(who) : list[0], m = MODELS[sel.model], c = CLASSES[m.cls], own = g.holder(sel), why = g.starProblem(sel);
  return board(who ? `A weapon for ${PEOPLE[who.id].name}` : 'Weapons', `<div class="armoury"><div class="racks">${who ? '' : `<button class="share" data-do="share">${icon('people')} Give the best ones to the best shots</button>`}${CLASS_KEYS.map(t => { const mine = list.filter(o => MODELS[o.model].cls === t); return mine.length ? `<h4>${gunTag(t)}${CLASSES[t].name}s</h4>${mine.map(o => { const h = g.holder(o), k = MODELS[o.model]; return `<button data-weapon="${o.id}" class="r${k.rarity}${o === sel ? ' on' : ''}">${gunPic(o.model)}${stars(o.stars)}<small>${k.name}</small>${h ? `<span>${face(h.id)}</span>` : ''}</button>`; }).join('')}` : ''; }).join('')}</div>
<div class="parch"><h3 title="${m.text}">${m.name}</h3><p class="was">${RARITY[m.rarity]} ${c.name.toLowerCase()}</p>${gunPic(sel.model)}${stars(sel.stars)}<p class="tale">${c.hint}</p><p class="nums"><span>Damage</span><b>${m.cls === 'flame' ? `${Math.round(punch(sel) / c.every)} a second` : `${Math.round(punch(sel) * 10) / 10}${m.cls === 'shotgun' ? ` × ${PELLETS.n}` : m.cls === 'assault' ? ` × ${BURST.shots}` : ''}`}</b><span>${m.cls === 'assault' ? 'Bursts' : 'Shots'} a minute</span><b>${m.cls === 'flame' ? 'Non-stop' : Math.round(60 / c.every)}</b><span>Range</span><b>${c.range}</b><span>Used by</span><b>${own ? PEOPLE[own.id].name : 'Nobody'}</b></p>
${who && own !== who ? `<button class="go" data-do="give">Give to ${PEOPLE[who.id].name}</button>` : ''}<button data-do="star"${off(why ? `${why}${why.startsWith('Needs') ? `. ${SOURCES.parts.get}` : ''}` : '')}>Add a star ${sel.stars < MAX_STARS ? costHtml({ parts: starCost(sel) }, g.stash) : ''}</button>${own ? '' : `<button data-do="dismantle">Take apart for ${scrapValue(sel)}${icon('parts')}</button>`}<p class="note">You have ${g.stash.parts} ${icon('parts')} weapon parts.</p></div></div>`, true, 'broad brown');
}
