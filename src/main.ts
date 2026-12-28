import { BUILDINGS, TABS, ZOMBIES, byTab, isBossNight, isLine, isQuick } from './sim/data.ts';
import type { Kind, Mood, Perk, Tab, Toss } from './sim/data.ts';
import { packSave, readSave } from './sim/backup.ts';
import { Editor } from './sim/edit.ts';
import { Forecast, outlook } from './sim/forecast.ts';
import { Game } from './sim/game.ts';
import type { Building, Mission, SaveData, Spot, Wild, Look } from './sim/game.ts';
import { PEOPLE, ROOFS } from './sim/crew.ts';
import type { Survivor, Weapon, Who } from './sim/crew.ts';
import { DX, DY } from './sim/grid.ts';
import { pictures } from './view/models.ts';
import { dress } from './textures.ts';
import { View } from './view/view.ts';
import type { BuildCursor } from './view/view.ts';
import { hearing, music, play, pop, startSound, toggleMusic, toggleMute } from './view/sound.ts';
import { backupHtml, banner, below, clearHtml, doorHtml, drawEdit, drawHud, freshHtml, gain, giftHtml, guideHtml, helpHtml, missionHtml, missionsHtml, modal, morningHtml, pauseHtml, reportHtml, restoreHtml, resultHtml, setPictures, shout, suppliesHtml, survivorHtml, teamHtml, titleHtml, toast, tonightHtml, weaponsHtml, workHtml } from './hud.ts';
import type { Work } from './hud.ts';
import { nextStep } from './sim/next.ts';

const KEY = 'scrapline.city', STEP = 1 / 60;
const canvas = document.getElementById('view') as HTMLCanvasElement, held = document.getElementById('held')!;
const view = new View(canvas);
const keys = new Set<string>();
const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
/** Every page that can cover the base. */
type Page = { at: 'title' | 'pause' | 'missions' | 'tonight' | 'supplies' } | { at: 'guide'; back: Page | null } | { at: 'help'; back: 'title' | 'pause' } | { at: 'fresh'; back: boolean } | { at: 'backup'; text: string } | { at: 'restore'; back: boolean; found: SaveData | null } | { at: 'mission'; m: Mission; who: Survivor[] } | { at: 'person'; c: Survivor; back?: 'tonight' | 'team' } | { at: 'team'; sel: Survivor | null } | { at: 'weapons'; w: Weapon | null; who: Survivor | null } | { at: 'work'; work: Work; who: Survivor | null } | { at: 'clear'; w: Wild; who: Survivor | null };
let game = new Game(Date.now() % 1e9);
let page: Page | null = { at: 'title' };
let tab: Tab | null = null, tool: Kind | null = null, picked: Building | null = null, toss: Toss | null = null;
let wild: Wild | null = null;
/** Fingers cover what they point at, so on a touch screen things are placed at `spot` and dragged from anywhere. */
let touch = matchMedia('(pointer:coarse)').matches, spot = { x: 0, y: 0 };
addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, true);
/** Everything selected: one building, or a length of fence with `picked` in it. */
let row: Building[] = [];
/** What is being moved, and where each piece sits from the one under the mouse. */
let moving: { list: Building[]; off: Spot[] } | null = null;
/** The survivor being sent somewhere. */
let who: Survivor | null = null;
/** A survivor's card being dragged. */
let drag: { c: Survivor; x: number; y: number; far: boolean } | null = null;
/** Rearranging the whole base. `held` is what is being put back from the tray, and `stowing` puts away whatever is touched. */
let edit: Editor | null = null, carry: { kind: Kind; level: number } | null = null, stowing = false;
/** One finger at work in the edit mode. */
let grip: { how: 'pan' | 'drag' | 'lay' | 'set' | 'stow'; b: Building | null; list: Building[]; off: Spot[]; from: Spot; cell: Spot; mark: number; moved: number; x: number; y: number } | null = null;
let mood: Mood = 'tense', speed = 1, paused = false, saveIn = 4;
/** What a held mouse button is doing: panning, dragging what is selected, laying a fence, or picking a length of it. */
let press: { how: 'pan' | 'place' | 'drag' | 'lay' | 'reach' | 'toss'; laid: Building[]; from: { x: number; y: number }; moved: number; x: number; y: number; cell: { x: number; y: number } | null } | null = null;
/** Fingers on the screen, for pinching. */
const fingers = new Map<number, { x: number; y: number }>();

const saved = (): SaveData | null => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s?.v === 6 || s?.v === 5 ? s : null; } catch { return null; } };
let warned = false;
const store = () => {
  // Half way through rearranging, things may be put away, so the last whole base stays the saved one.
  if (edit || game.dark || page?.at === 'title' || page?.at === 'fresh' || page?.at === 'restore' || page?.at === 'help' || page?.at === 'guide') return;
  try { localStorage.setItem(KEY, JSON.stringify(game.save())); } catch { if (!warned) { warned = true; toast('Your game could not be saved here. Open the menu and use Copy backup to keep it safe.', true); } }
};

/** What the hint card is pointing at in the build menu. */
let point: Kind | null = null;
function idle() { point = null; tab = tool = moving = picked = who = toss = wild = null; row = []; }
/** Running as the website, and on an iPhone or iPad that has not installed it yet. */
const site = !!document.querySelector('link[rel=manifest]'), installable = site && /iPhone|iPad/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
function show(p: Page | null) { page = p; keys.clear(); press = null; }
function select(b: Building | null, list = b ? [b] : []) { idle(); picked = b; row = list; }
/** Picks up everything selected, held by the piece at `b`. */
function lift(b: Building) { spot = game.center(b); moving = { list: row, off: row.map(o => ({ x: o.x - b.x, y: o.y - b.y })) }; }
function turn() {
  if (!picked || row.length < 2 || game.dark) return;
  if (!moving) lift(row[row.length >> 1]);
  moving!.off = moving!.off.map(o => ({ x: -o.y || 0, y: o.x }));
}
function spots(): Spot[] { const p = cornerAt(moving!.list[0].kind); return moving!.off.map(o => ({ x: p.x + o.x, y: p.y + o.y })); }
/** The whole row; asking again on a corner gives the row that crosses it. */
function wholeRow(b: Building) {
  const a = game.row(b, true), c = game.row(b, false), now = row.length > 1 && row[0].y === row[1].y;
  const other = row.length > 1 ? (now ? c : a) : a.length >= c.length ? a : c, same = now ? a : c;
  select(b, row.length > 1 && (row.length < same.length || other.length < 2) ? same : other);
}
function home(zoom: number) { const c = game.center(game.core); Object.assign(view.focus, { x: c.x, y: c.y, zoom }); }
function begin(g: Game) { edit = null; game = g; idle(); view.settle(g.day); home(1.15); show(null); }
const handy = () => [...game.free].sort((a, b) => game.stat(b, 'crafting') - game.stat(a, 'crafting'))[0] ?? null;
/** Tries to put a backup on the clipboard. If the browser says no, it is shown to be copied by hand. */
async function backup() {
  const text = packSave(game.save());
  try { await navigator.clipboard.writeText(text); toast('Backup copied. Paste it somewhere safe, like a note.'); show(null); } catch { show({ at: 'backup', text }); }
}
/** Tonight's risk, worked out a little at a time while Start night is showing. */
let ahead: { of: string; wait: number; job: Forecast | null } | null = null, look = 0, asked = false;
function foresee(dt: number) {
  if (!game.canSleep || game.waiting) { ahead = null; asked = false; return; }
  if ((look -= dt) <= 0) { look = 0.25; const of = outlook(game); if (ahead?.of !== of) { ahead = { of, wait: 0.5, job: null }; asked = false; } }
  if (!ahead || ahead.job?.risk || (ahead.wait -= dt) > 0) return;
  if (!ahead.job) { ahead.job = new Forecast(game.save()); return; }
  // Less at a time on a device that is already struggling.
  for (const end = performance.now() + (dt > 0.024 ? 2 : 7); performance.now() < end;) if (ahead.job.work(2)) break;
}
/** The next survivor whose power is ready uses it. */
function firePower() {
  const c = game.guard.find(c => game.ready(c));
  if (!c) toast('No power is ready yet', true); else if (!game.use(c)) toast('Wait until the zombies are here', true);
}
/** Opens the page for choosing who does a job, with the best person already picked. */
function hire(work: Work) { const best = handy(); show({ at: 'work', work, who: best }); if (!best) toast('Everyone is busy', true); }

/** Goes straight to whatever the hint card is about. */
function step() {
  const go = nextStep(game)?.go; if (!go) return;
  idle();
  const see = (x: number, y: number) => Object.assign(view.focus, { x, y, zoom: Math.min(1.15, view.focus.zoom) });
  if (go.to === 'build') { tab = BUILDINGS[go.kind].tab ?? null; point = go.kind; requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.item.point')?.scrollIntoView({ inline: 'center', block: 'nearest' }))); }
  if (go.to === 'missions') show({ at: 'missions' });
  if (go.to === 'wild') { wild = go.w; see(go.w.x, go.w.y); }
  if (go.to === 'house') { select(go.b); const c = game.center(go.b); see(c.x, c.y); }
  if (go.to === 'level') { game.levelAll(); store(); }
  if (go.to === 'mend') { game.mendAll(); store(); }
  if (go.to === 'night') { if (game.canSleep) act('night'); else game.passing = true; }
}
function endEdit() { edit = null; carry = null; stowing = false; grip = null; idle(); }
/** The buttons of the edit mode. */
function actEdit(what: string) {
  const ed = edit!, turned = () => { const m = row[row.length >> 1]; return row.map(o => ({ x: m.x - (o.y - m.y), y: m.y + (o.x - m.x) })); };
  if (what === 'editcancel') { ed.cancel(); endEdit(); }
  if (what === 'editsave' && ed.whole) { endEdit(); store(); toast('Base saved'); play('build'); }
  if (what === 'undo' || what === 'redo') { ed[what](); select(null); if (carry && !ed.next(carry.kind, carry.level)) carry = null; }
  if (what === 'stowing') { stowing = !stowing; carry = null; select(null); }
  if (what === 'stowall') { ed.stowAll(); stowing = false; select(null); }
  if (what === 'stow') { ed.stow(row); select(null); }
  if (what === 'editturn' && row.length > 1 && !ed.drop(row, turned())) { toast('No room to turn it here', true); play('deny'); }
}
function act(what: string) {
  if (edit) { actEdit(what); return; }
  const b = picked, p = page;
  if (what === 'edit' && !game.dark && !p) { store(); idle(); edit = new Editor(game); view.focus.zoom = Math.max(1.5, view.focus.zoom); return; }
  if (what === 'new') { store(); show({ at: 'fresh', back: p?.at === 'pause' }); }
  if (what === 'really') { const g = new Game(Date.now() % 1e9); g.mood = mood; begin(g); }
  if (what === 'title') show({ at: p?.at === 'fresh' && p.back || p?.at === 'restore' && p.back ? 'pause' : 'title' });
  if (what === 'sound') toggleMute();
  if (what === 'music') toggleMusic();
  if (what === 'backup' && !game.dark) void backup();
  if (what === 'restore' && !game.dark) { store(); show({ at: 'restore', back: p?.at === 'pause', found: null }); }
  if (what === 'check' && p?.at === 'restore') {
    const found = readSave((document.getElementById('paste') as HTMLTextAreaElement).value);
    if (found) p.found = found; else document.getElementById('wrong')!.textContent = 'That is not a whole Scrapline backup. Nothing has changed. Copy all of it and try again.';
  }
  if (what === 'swapin' && p?.at === 'restore' && p.found) { begin(Game.load(p.found)); store(); toast('Backup restored'); }
  if (what === 'step') step();
  if (what === 'supplies' && !game.dark) { idle(); show({ at: 'supplies' }); }
  if (what === 'share' && p?.at === 'weapons') { toast(game.shareGuns() ? 'Your best shots have your best weapons' : 'They already have the best ones'); play('build'); store(); }
  if (what === 'power') firePower();
  if (what === 'why') asked = !asked;
  if (what === 'busy') { if (game.busying) game.rest(); else game.keepBusy(); }
  if (what === 'team' && !game.dark) { const c = p?.at === 'person' ? p.c : null; idle(); show({ at: 'team', sel: c }); return; }
  if (p?.at === 'team') {
    if (what === 'rest' && p.sel && game.standDown(p.sel)) { p.sel = null; store(); }
    if (what === 'callin' && p.sel && game.callIn(p.sel)) { p.sel = null; store(); }
    if (what === 'bestteam') { toast(game.pickTeam() ? 'The best team for tonight is in' : 'This is already the best team for tonight'); store(); }
  }
  if (what === 'leave' && wild) { game.leave(wild); store(); }
  if (what === 'continue') { const s = saved(); if (s) begin(Game.load(s)); }
  if (what === 'help') show({ at: 'help', back: p?.at === 'title' ? 'title' : 'pause' });
  if (what === 'tonight' && !game.dark) { idle(); show({ at: 'tonight' }); }
  if (what === 'guide') show({ at: 'guide', back: p });
  if (what === 'close') { if (p?.at === 'guide') show(p.back); else if (p?.at === 'help') show({ at: p.back }); else if (p?.at === 'mission') show({ at: 'missions' }); else if (p?.at === 'person' && p.back) show(p.back === 'team' ? { at: 'team', sel: p.c } : { at: 'tonight' }); else if (p?.at === 'weapons' && p.who) show({ at: 'person', c: p.who }); else show(null); }
  if (what === 'menu') show({ at: 'pause' });
  if (what === 'next') { if (game.report) game.report = null; else game.results.shift(); store(); }
  if (what === 'eat') { game.startDay(); store(); }
  if (what === 'cancel') { moving = tool = toss = null; }
  if (what === 'put') { if (moving) { if (game.moveAll(moving.list, spots())) moving = null; } else if (tool) set(tool); }
  if (what === 'clear' && wild) { const best = handy(); show({ at: 'clear', w: wild, who: best }); if (!best) toast('Everyone is busy', true); }
  if (what === 'chop' && p?.at === 'clear' && p.who && game.clear(p.w, p.who)) { store(); idle(); show(null); }
  if (what === 'pass') game.passing = true;
  if (what === 'hold') paused = !paused;
  if (what === 'call') game.callWave();
  if (what === 'auto') { game.auto = !game.auto; for (const c of game.crew) c.told = false; }
  if (what === 'night' && game.canSleep) { store(); idle(); paused = false; if (game.day === 1 && game.auto) toast('Auto is on, so your people fight by themselves. Just watch.'); game.startNight(); home(Math.max(1.3, view.focus.zoom)); }
  if (what === 'build' && !game.dark) { const on = tab; idle(); if (!on) tab = 'Housing'; }
  if (what === 'missions' && !game.dark) { idle(); show({ at: 'missions' }); }
  if (what === 'weapons' && !game.dark) { idle(); show({ at: 'weapons', w: null, who: null }); }
  if (what === 'setoff' && p?.at === 'mission' && game.setOff(p.m, p.who)) { store(); show(game.free.length ? { at: 'missions' } : null); }
  if (what === 'work' && p?.at === 'work' && p.who) {
    const w = p.work, ok = !w.b ? game.build(w.kind, w.x, w.y, p.who) : w.b.hp <= 0 ? game.fix(w.b, p.who) : game.upgrade(w.b, p.who);
    if (ok) { store(); select(null); show(null); }
  }
  if (p?.at === 'person') { if (what === 'level') { game.levelUp(p.c); store(); } if (what === 'swap') show({ at: 'weapons', w: null, who: p.c }); }
  if (p?.at === 'weapons') {
    const w = p.w ?? (p.who ? game.gun(p.who) : null) ?? [...game.weapons].find(w => String(w.id) === document.querySelector<HTMLElement>('.racks button.on')?.dataset.weapon) ?? null;
    if (w && what === 'star') { game.star(w); p.w = w; store(); }
    if (w && what === 'dismantle' && game.dismantle(w)) { p.w = null; store(); }
    if (w && what === 'give' && p.who) { game.arm(p.who, w); store(); show({ at: 'person', c: p.who }); }
  }
  if (!b || p) return;
  if (what === 'upgrade') { if (row.length > 1) game.upgradeRow(row); else if (isQuick(b.kind)) game.upgrade(b); else hire({ kind: b.kind, b, x: b.x, y: b.y }); }
  if (what === 'fix') hire({ kind: b.kind, b, x: b.x, y: b.y });
  if (what === 'stop') { game.cancel(b); if (!game.buildings.includes(b)) select(null); }
  if (what === 'upgradeall') game.upgradeAll(b);
  if (what === 'move' && !game.dark) lift(row[row.length >> 1]);
  if (what === 'row' && !game.dark) wholeRow(b);
  if (what === 'turn') turn();
  if (what === 'remove') { let ok = true; for (const o of row) ok = ok && game.remove(o); if (ok) select(null); }
}

const person = (id: string) => game.everyone.find(c => c.id === id) ?? null;
function pressed(b: HTMLButtonElement, e: MouseEvent) {
  if (b.disabled) return;
  startSound();
  const d = b.dataset;
  if (d.why) { toast(d.why, true); play('deny'); return; }
  play('tap');
  if (d.do) act(d.do);
  if (d.held && edit) { const [kind, level] = d.held.split(','), on = carry?.kind === kind && carry.level === +level; select(null); stowing = false; carry = on ? null : { kind: kind as Kind, level: +level }; }
  if (d.tab) { if (!tab) idle(); tab = d.tab as Tab; tool = null; }
  if (d.build) { tool = d.build as Kind; spot = space(tool); }
  if (d.welcome && game.welcome(d.welcome as Who)) store();
  if (d.perk && game.choose(d.perk as Perk)) store();
  if (d.callback) { const m = game.missions.find(m => m.id === +d.callback!); if (m && game.callBack(m)) store(); }
  if (d.mood) { if (page?.at === 'fresh') mood = d.mood as Mood; else if (!game.dark) { game.mood = d.mood as Mood; store(); } }
  if (d.rush) { const c = person(d.rush); if (c && game.rush(c)) { play('loot'); store(); if (page?.at === 'person') show(null); } }
  if (d.speed) speed = +d.speed;
  if (d.toss) { const on = toss === d.toss; idle(); if (!on) toss = d.toss as Toss; }
  if (d.power) { const c = person(d.power); if (c) game.use(c); }
  if (d.person) { const c = person(d.person); if (c) { const back = page?.at === 'tonight' || page?.at === 'team' ? page.at : page?.at === 'person' ? page.back : undefined; idle(); show({ at: 'person', c, back }); } }
  if (d.team && page?.at === 'team') { const c = person(d.team), s = page.sel; if (c) { if (s && s !== c && game.crew.includes(s) !== game.crew.includes(c) && !s.job && !c.job) { if (game.swap(...(game.crew.includes(s) ? [s, c] : [c, s]) as [Survivor, Survivor])) { toast(`${PEOPLE[(game.crew.includes(c) ? c : s).id].name} is in for today`); page.sel = null; store(); } } else page.sel = s === c ? null : c; } }
  if (d.mission) { const m = game.missions.find(m => m.id === +d.mission!); if (m) { const best = [...game.free].sort((a, b) => game.stat(b, 'wits') - game.stat(a, 'wits'))[0]; show({ at: 'mission', m, who: best ? [best] : [] }); } }
  if (d.weapon && page?.at === 'weapons') page.w = game.weapons.find(w => w.id === +d.weapon!) ?? null;
  if (d.pick) {
    const c = person(d.pick);
    if (c && (page?.at === 'work' || page?.at === 'clear')) page.who = c;
    if (c && page?.at === 'mission') page.who = page.who.includes(c) ? page.who.filter(o => o !== c) : [...page.who, c].slice(-2);
  }
  if (d.card) { const c = person(d.card); if (c && (e as PointerEvent).pointerId !== undefined && e.type === 'pointerdown') drag = { c, x: e.clientX, y: e.clientY, far: false }; else if (c) tapCard(c); }
}
/** By day a card opens that person's page. At night it picks them, ready to be sent somewhere. */
/** The last person sent to a roof at night. Tapping that roof again straight away gets them there at once. */
let sent: { c: Survivor; b: Building; at: number } | null = null;
/** Sends somebody to the roof under the pointer, or at night has them aim at the ground there. */
function order(c: Survivor, x: number, y: number) {
  const b = roofAt(x, y);
  if (b && (!game.dark || ROOFS[b.kind])) { const ok = game.send(c, b); if (ok && game.dark) sent = { c, b, at: performance.now() }; return ok; }
  if (!game.dark) return true;
  const q = view.pick(x, y); return game.watchOver(c, q.x, q.y);
}
function tapCard(c: Survivor) { if (!game.dark) { idle(); show({ at: 'person', c }); } else { const same = who === c; idle(); who = same ? null : c; } }
// Panels redraw often, so buttons act on press rather than waiting for a full click.
const button = (e: Event) => (e.target as HTMLElement).closest<HTMLButtonElement>('button');
/** A page that has only just appeared ignores presses, so a double tap never skips one. Its X always works. */
let coverIs = '', coverAt = 0;
const tooSoon = (b: Element) => !b.matches('.x') && !!b.closest('#modal') && performance.now() - coverAt < 300;
/** A finger on a button in something that scrolls. It only counts once it is lifted without having moved. */
let tap: { id: number; what: string; x: number; y: number } | null = null;
/** Lists are redrawn all the time, so a button is known by what it does. */
const does = (b: HTMLElement) => Object.entries(b.dataset).filter(([k]) => k !== 'why').join();
addEventListener('pointerdown', e => {
  const b = button(e);
  tap = null;
  if (!b || e.button !== 0 || tooSoon(b)) return;
  if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && !b.dataset.card && b.closest('#modal,.shop,#crew,#tray')) tap = { id: e.pointerId, what: does(b), x: e.clientX, y: e.clientY }; else pressed(b, e);
});
addEventListener('pointermove', e => { if (tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null; });
addEventListener('pointercancel', () => { tap = null; });
addEventListener('pointerup', e => {
  if (tap?.id !== e.pointerId) return;
  const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('button'), what = tap.what;
  tap = null;
  if (b && does(b) === what && !tooSoon(b)) pressed(b, e);
});
addEventListener('click', e => { const b = button(e); if (b && e.detail === 0 && !tooSoon(b)) pressed(b, e); });

const cellAt = (x: number, y: number) => { const q = view.pick(x, y); return { x: Math.floor(q.x), y: Math.floor(q.y) }; };
/** Where a building's corner goes when the mouse is over its middle. */
function cornerAt(kind: Kind) { const q = touch && !(tool && isLine(tool)) ? spot : view.pick(mouse.x, mouse.y), s = BUILDINGS[kind].size; return { x: Math.round(q.x - s / 2), y: Math.round(q.y - s / 2) }; }
/** The roof under the pointer, counting how tall buildings look from this angle. */
function roofAt(x: number, y: number, full = false) {
  const c = cellAt(x, y), under = game.at(c.x, c.y);
  if (under && (game.hasRoom(under) || full && game.works(under) && !isLine(under.kind))) return under;
  let best = under && !isLine(under.kind) ? under : null, near = 70;
  for (const b of game.buildings) if (game.hasRoom(b) || full && b === sent?.b) { const m = game.center(b), p = view.project(m.x, b.kind === 'tower' ? 2.4 : 1.5, m.y), d = Math.hypot(p.x - x, p.y - y); if (d < near) { near = d; best = b; } }
  return best;
}

/** The building under the pointer, counting how tall it looks. */
function touched(x: number, y: number) {
  const c = cellAt(x, y), under = game.at(c.x, c.y); if (under) return under;
  let best: Building | null = null, near = touch ? 26 : 16;
  for (const b of game.buildings) { const m = game.center(b), p = view.project(m.x, isLine(b.kind) ? 0.4 : 1, m.y), d = Math.hypot(p.x - x, p.y - y) / BUILDINGS[b.kind].size; if (d < near) { near = d; best = b; } }
  return best;
}
/** Every tile from one to another, so a quick finger leaves no holes. */
function steps(a: Spot, b: Spot, f: (x: number, y: number) => void) {
  let { x, y } = a;
  for (let n = 0; n < 90 && (x !== b.x || y !== b.y); n++) { const dx = b.x - x, dy = b.y - y; if (Math.abs(dx) >= Math.abs(dy)) x += Math.sign(dx); else y += Math.sign(dy); f(x, y); }
}
const heldAt = (x: number, y: number): Spot => { const q = view.pick(x, y), s = BUILDINGS[carry!.kind].size; return { x: Math.round(q.x - s / 2), y: Math.round(q.y - s / 2) }; };
/** Where what is being dragged is right now. */
const gripSpots = (): Spot[] => { const q = view.pick(grip!.x, grip!.y), dx = Math.round(q.x - grip!.from.x), dy = Math.round(q.y - grip!.from.y); return grip!.off.map(o => ({ x: o.x + dx, y: o.y + dy })); };
function layOne(x: number, y: number) { if (edit && carry && edit.place(carry.kind, carry.level, x, y, true)) { play('build'); if (!edit.next(carry.kind, carry.level)) carry = null; } }
function editDown(e: PointerEvent) {
  const ed = edit!, q = view.pick(e.clientX, e.clientY), cell = cellAt(e.clientX, e.clientY), at = { b: null, list: [], off: [], from: q, cell, mark: ed.mark, moved: 0, x: e.clientX, y: e.clientY };
  if (e.button !== 0) { grip = { how: 'pan', ...at }; return; }
  if (carry) { grip = { how: isLine(carry.kind) ? 'lay' : 'set', ...at }; return; }
  const b = touched(e.clientX, e.clientY);
  if (stowing) { grip = { how: 'stow', ...at, b }; return; }
  if (!b) { grip = { how: 'pan', ...at }; return; }
  const list = row.includes(b) ? row : [b];
  grip = { how: 'drag', ...at, b, list, off: list.map(o => ({ x: o.x, y: o.y })) };
}
function editMove(e: PointerEvent) {
  const g = grip!; g.moved += Math.hypot(e.clientX - g.x, e.clientY - g.y);
  if (g.how === 'pan' && g.moved > 5) { const a = view.pick(g.x, g.y), b = view.pick(e.clientX, e.clientY); view.focus.x += a.x - b.x; view.focus.y += a.y - b.y; }
  g.x = e.clientX; g.y = e.clientY;
  if (g.moved <= 8) return;
  const c = cellAt(e.clientX, e.clientY);
  // The first tile is only touched once it is plain that this is not a pinch.
  if (g.how === 'lay' && carry) { if (edit!.mark === g.mark) layOne(g.cell.x, g.cell.y); steps(g.cell, c, layOne); g.cell = c; }
  if (g.how === 'stow') { if (g.b) { edit!.stow([g.b]); g.b = null; } steps(g.cell, c, (x, y) => { const b = game.at(x, y); if (b && edit!.stow([b])) play('tap'); }); g.cell = c; }
  if (g.how === 'drag' && !row.includes(g.b!)) select(g.b, g.list);
}
function editUp(e: PointerEvent) {
  const g = grip!, ed = edit!; grip = null; g.x = e.clientX; g.y = e.clientY;
  const still = g.moved <= (touch ? 10 : 5);
  if (g.how === 'lay' && still) layOne(g.cell.x, g.cell.y);
  if (g.how === 'set' && carry) { const p = heldAt(g.x, g.y); if (ed.place(carry.kind, carry.level, p.x, p.y)) { play('build'); if (!ed.next(carry.kind, carry.level)) carry = null; } else { toast('No room there', true); play('deny'); } }
  if (g.how === 'stow' && still && g.b && ed.stow([g.b])) play('tap');
  if (g.how === 'drag') {
    if (still) { const b = g.b!; if (isLine(b.kind)) { if (row.includes(b)) wholeRow(b); else { select(b); wholeRow(b); } } else select(row.includes(b) ? null : b); play('tap'); }
    else { grip = g; const to = gripSpots(); grip = null; if (ed.drop(g.list, to)) play('build'); else { toast('No room there', true); play('deny'); } }
  }
  if (g.how === 'pan' && still) select(null);
  ed.join(g.mark);
}

canvas.addEventListener('pointerdown', e => {
  startSound();
  if (page) return;
  if (edit) {
    Object.assign(mouse, { x: e.clientX, y: e.clientY }); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId);
    // A second finger means a pinch, so a stroke that had just begun is taken back.
    if (fingers.size > 1) { if (grip && edit.mark > grip.mark) { edit.join(grip.mark); edit.undo(); } grip = null; } else editDown(e);
    return;
  }
  Object.assign(mouse, { x: e.clientX, y: e.clientY }); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
  if (fingers.size > 1) {
    // A second finger means a pinch, so whatever the first one had just laid comes up again.
    if (press && press.laid.length < 4) for (const b of press.laid) game.remove(b);
    press = null; return;
  }
  const q = view.pick(e.clientX, e.clientY), c = cellAt(e.clientX, e.clientY), at = { moved: 0, x: e.clientX, y: e.clientY, laid: [], from: { x: e.clientX, y: e.clientY } };
  // On a touch screen nothing is thrown or laid until it is plain that this is not a pinch.
  if (touch && toss) { press = { how: 'toss', ...at, cell: null }; return; }
  if (e.button === 0 && toss) { if (game.toss(toss, q.x, q.y)) toss = null; return; }
  if (touch && (moving || tool && !isLine(tool))) { press = { how: 'place', ...at, cell: null }; return; }
  if (e.button === 0 && moving) { if (game.moveAll(moving.list, spots())) moving = null; return; }
  if (e.button === 0 && tool) { press = { how: 'lay', ...at, cell: null }; if (!touch) lay(); return; }
  const b = e.button === 0 && !game.dark && !who ? game.at(c.x, c.y) : null;
  press = { how: b && row.includes(b) ? 'drag' : b && isLine(b.kind) ? 'reach' : 'pan', ...at, cell: c };
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (f && fingers.size === 2) {
    const [a, b] = [...fingers.values()], was = Math.hypot(a.x - b.x, a.y - b.y), p = view.pick((a.x + b.x) / 2, (a.y + b.y) / 2); f.x = e.clientX; f.y = e.clientY;
    const q = view.pick((a.x + b.x) / 2, (a.y + b.y) / 2); view.focus.x += p.x - q.x; view.focus.y += p.y - q.y;
    view.focus.zoom *= was / (Math.hypot(a.x - b.x, a.y - b.y) || 1); return;
  }
  if (f) { f.x = e.clientX; f.y = e.clientY; }
  if (edit) { Object.assign(mouse, { x: e.clientX, y: e.clientY }); if (grip) editMove(e); return; }
  if (press) press.moved += Math.hypot(e.clientX - press.x, e.clientY - press.y);
  if (press?.how === 'place') { const a = view.pick(press.x, press.y), b = view.pick(e.clientX, e.clientY); spot = { x: spot.x + b.x - a.x, y: spot.y + b.y - a.y }; }
  if (press?.how === 'pan') {
    const a = view.pick(press.x, press.y), b = view.pick(e.clientX, e.clientY);
    if (press.moved > 5) { view.focus.x += a.x - b.x; view.focus.y += a.y - b.y; canvas.classList.add('drag'); }
  }
  if (press) { press.x = e.clientX; press.y = e.clientY; }
  Object.assign(mouse, { x: e.clientX, y: e.clientY });
  if (press?.how === 'drag' && press.moved > 5 && !moving) lift(game.at(press.cell!.x, press.cell!.y)!);
  if (press?.how === 'drag') spot = view.pick(e.clientX, e.clientY);
  if (press?.how === 'reach' && press.moved > 5) { const b = game.at(press.cell!.x, press.cell!.y), c = cellAt(e.clientX, e.clientY); if (b) select(b, game.line(b, c.x, c.y)); }
  // On a touch screen the line starts where the finger went down, once it is plain that it is a line.
  if (press?.how === 'lay' && touch && !press.cell && press.moved > 8) { const to = { ...mouse }; Object.assign(mouse, press.from); lay(); Object.assign(mouse, to); }
  if (press?.how === 'lay' && (!touch || press.cell)) lay();
});
addEventListener('pointermove', e => {
  Object.assign(mouse, { x: e.clientX, y: e.clientY });
  if (!drag || page) return;
  const over = Math.abs(e.clientX - drag.x), up = Math.abs(e.clientY - drag.y);
  // Sideways scrolls the row, when there is more of it than fits. Up picks the survivor up.
  if (!drag.far && touch && over > 10 && over > up) { const row = document.getElementById('crew')!; if (row.scrollWidth > row.clientWidth + 1) { drag = null; return; } }
  if (!drag.far && Math.hypot(over, up) > 10) {
    drag.far = true;
    if (!drag.c.job || game.dark) { idle(); who = drag.c; held.innerHTML = document.querySelector(`[data-card="${drag.c.id}"] img:not(.gun)`)?.outerHTML ?? ''; held.hidden = false; }
  }
  held.style.left = `${e.clientX}px`; held.style.top = `${e.clientY}px`;
});
const drop = (e: PointerEvent) => {
  fingers.delete(e.pointerId);
  if (!drag) return;
  const { c, far } = drag; drag = null; held.hidden = true;
  if (!far) { if (e.type === 'pointerup') tapCard(c); return; }
  if (who === c && e.type === 'pointerup') order(c, e.clientX, e.clientY);
  who = null;
};
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
canvas.addEventListener('pointerup', e => {
  if (edit) { fingers.delete(e.pointerId); if (grip) editUp(e); return; }
  if (press?.how === 'drag' && moving) { const to = spots(); if (to.some((p, i) => p.x !== moving!.list[i].x || p.y !== moving!.list[i].y)) game.moveAll(moving.list, to); moving = null; }
  else if (press?.how === 'toss') { const q = view.pick(e.clientX, e.clientY); if (toss && game.toss(toss, q.x, q.y)) toss = null; }
  else if (press?.how === 'lay') { if (!press.cell) { Object.assign(mouse, { x: e.clientX, y: e.clientY }); lay(); } }
  else if (press?.how === 'place') { if (press.moved <= 8) spot = view.pick(e.clientX, e.clientY); }
  else if (press && press.moved <= (touch ? 10 : 5) && press.cell) {
    const near = !who ? (game.dark ? game.guard : game.crew).find(c => { const h = view.headOf(c); return (game.dark || !c.job) && Math.hypot(h.x - e.clientX, h.y - e.clientY) < (touch ? 34 : 20); }) : null;
    const keg = game.dark && !who && e.button === 0 ? game.buildings.filter(b => b.kind === 'keg' && b.hp > 0).map(b => { const q = view.project(b.x + 0.5, 0.4, b.y + 0.5); return { b, d: Math.hypot(q.x - e.clientX, q.y - e.clientY) }; }).sort((a, b) => a.d - b.d)[0] : null;
    const lamp = game.dark && !who && e.button === 0 ? game.zombies.filter(z => z.lamp && z.hp > 0).map(z => { const q = view.project(z.x, 0.8, z.y); return { z, d: Math.hypot(q.x - e.clientX, q.y - e.clientY) }; }).sort((a, b) => a.d - b.d)[0] : null;
    const hop = game.dark && !who && sent && performance.now() - sent.at < 450 && roofAt(e.clientX, e.clientY, true) === sent.b ? sent.c : null; sent = null;
    if (e.button === 2) idle(); else if (hop) game.hop(hop); else if (lamp && lamp.d < (touch ? 40 : 26)) { if (game.tapLantern(lamp.z)) play('power'); } else if (keg && keg.d < (touch ? 30 : 20)) game.light(keg.b); else if (near && game.dark) { tapCard(near); play('tap'); }
    else if (who) { if (order(who, e.clientX, e.clientY)) who = null; }
    else { const b = game.at(press.cell.x, press.cell.y), w = b || game.dark ? null : game.wildAt(press.cell.x, press.cell.y) ?? view.wildNear(e.clientX, e.clientY); select(b); wild = w; if (b || w) play('tap'); }
  }
  press = null; canvas.classList.remove('drag');
});
canvas.addEventListener('pointercancel', () => { grip = null; press = null; moving = null; canvas.classList.remove('drag'); });
addEventListener('contextmenu', e => { if (!(e.target as HTMLElement).closest('textarea')) e.preventDefault(); });
addEventListener('wheel', e => { if (!page && !(e.target as HTMLElement).closest('#panel')) view.focus.zoom *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0028); }, { passive: true });
addEventListener('blur', () => { keys.clear(); press = null; fingers.clear(); });
addEventListener('resize', () => { view.resize(); below(); });
document.getElementById('modal')!.addEventListener('scroll', below);

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return;
  const k = e.code;
  if (page || game.waiting) { if (k === 'Escape' && page && page.at !== 'title') act(page.at === 'fresh' || page.at === 'restore' ? 'title' : 'close'); return; }
  if (k.startsWith('Arrow') || k === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (edit) { if (k === 'Escape') { if (carry || stowing || picked) { carry = null; stowing = false; select(null); } else act('editcancel'); } if (k === 'KeyZ') act(e.shiftKey ? 'redo' : 'undo'); if (k === 'KeyX' && row.length) act('stow'); if (k === 'KeyR') act('editturn'); return; }
  if (k === 'KeyE' && !game.dark) act('edit');
  if (k === 'Escape') { if (moving) moving = null; else if (toss) toss = null; else if (tool) tool = null; else if (tab || picked || who) idle(); else show({ at: 'pause' }); }
  if (k === 'KeyP') show({ at: 'pause' });
  if (k === 'Space' && game.dark) act('hold');
  if (k === 'KeyM') toast(toggleMute() ? 'Sound off' : 'Sound on');
  if (k === 'KeyN') toast(toggleMusic() ? 'Music off' : 'Music on');
  if (k === 'KeyB') act('build');
  if (k === 'KeyV') act('missions');
  if (k === 'KeyX') act('remove');
  if (k === 'KeyR') turn();
  if (k === 'KeyT' && game.dark) act('auto');
  if (k === 'Tab' && tab) { e.preventDefault(); tab = TABS[(TABS.indexOf(tab) + 1) % TABS.length]; }
  if (k.startsWith('Digit') && game.dark) { const c = game.guard[(+k.slice(5) + 9) % 10]; if (c) game.use(c); }
  if (k.startsWith('Digit') && tab) { const o = byTab(tab)[+k.slice(5) - 1]; if (o && !game.buildProblem(o)) tool = o; }
});
addEventListener('keyup', e => keys.delete(e.code));

/** The middle of the nearest free space to the middle of the screen. */
function space(kind: Kind): Spot {
  const s = BUILDINGS[kind].size / 2, f = view.focus; let best = { x: f.x, y: f.y }, near = 1e9;
  for (let y = 0; y < 45; y++) for (let x = 0; x < 45; x++) { const d = Math.hypot(x + s - f.x, y + s - f.y); if (d < near && game.fits(kind, x, y)) { near = d; best = { x: x + s, y: y + s }; } }
  return best;
}
/** Puts the current tool down at `spot`, for touch screens. */
function set(kind: Kind) {
  const c = cornerAt(kind);
  if (!game.fits(kind, c.x, c.y)) { toast('No room there', true); play('deny'); return; }
  if (!isQuick(kind)) hire({ kind, b: null, x: c.x, y: c.y }); else if (game.build(kind, c.x, c.y) && game.buildProblem(kind)) tool = null;
}
/** Places the current tool. Fences and traps keep going while the mouse is held. */
function lay() {
  if (!tool || !press) return;
  const c = cornerAt(tool), put = (x: number, y: number) => { const b = game.build(tool!, x, y); if (b) press!.laid.push(b); return b; };
  if (!press.cell) {
    press.cell = c;
    if (!isQuick(tool)) { if (game.fits(tool, c.x, c.y)) hire({ kind: tool, b: null, x: c.x, y: c.y }); else { toast('No room there', true); play('deny'); } return; }
    if (put(c.x, c.y) && !isLine(tool) && game.buildProblem(tool)) tool = null;
    return;
  }
  if (!isLine(tool)) return;
  // One tile at a time, so a quick drag leaves no holes.
  for (let n = 0; n < 60 && (press.cell.x !== c.x || press.cell.y !== c.y); n++) {
    const from: { x: number; y: number } = press.cell, dx: number = c.x - from.x, dy: number = c.y - from.y;
    const d: number = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
    press.cell = { x: from.x + DX[d], y: from.y + DY[d] };
    if (game.fits(tool, press.cell.x, press.cell.y) && !put(press.cell.x, press.cell.y)) { press = null; return; }
  }
}

/** Most shots have a sound with the same name. */
const SHOTS: Partial<Record<Look, string>> = { heavy: 'crew', fire: '', spit: '' };
const CALLS = ['', 'Here they come', 'Another wave', 'Final wave'];
function events() {
  for (const e of game.events) {
    if (e.t === 'toast') toast(e.text, e.bad);
    else if (e.t === 'shot') play(SHOTS[e.look] ?? e.look);
    else if (e.t === 'power') { const c = game.crew.find(c => c.id === e.who)!, p = view.headOf(c); shout(e.who, p.x, p.y - 26); play('power'); }
    else if (e.t === 'gold') { const p = view.project(e.x, 1.4, e.y); gain(e.n, p.x, p.y); play('loot'); }
    else if (e.t === 'wave') { banner(CALLS[e.n], e.n === 3 ? 'red' : ''); play('wave'); }
    else if (e.t === 'day') { banner(`Day ${e.n}`, 'gold'); play('heal'); }
    else if (e.t === 'die') { if (e.kind) pop(ZOMBIES[e.kind].hp > 80); } else play(e.t);
    if (e.t === 'night') banner(`Night ${game.day}`);
  }
  view.handle(game.events);
  game.events.length = 0;
}

/** What covers the screen right now, most pressing first. */
function pages(): [string, string] | null {
  const p = page;
  if (p?.at === 'title') return [titleHtml(saved()?.day ?? 0, installable), 'front'];
  if (p?.at === 'fresh') return [freshHtml(p.back || !!saved(), mood), ''];
  if (p?.at === 'pause') return [pauseHtml(game, hearing()), ''];
  if (p?.at === 'help') return [helpHtml(), ''];
  if (p?.at === 'guide') return [guideHtml(game), ''];
  if (p?.at === 'backup') return [backupHtml(p.text), ''];
  if (p?.at === 'restore') return [restoreHtml(p.found, p.back ? game : null), ''];
  if (game.report) return [reportHtml(game), 'sunrise'];
  if (game.results.length) return [resultHtml(game), 'loud'];
  if (game.gift.length) return [giftHtml(game), 'sunrise'];
  if (game.morning) return [morningHtml(game), 'sunrise'];
  if (game.door.length) return [doorHtml(game), ''];
  if (!p) return null;
  if (p.at === 'tonight') return [tonightHtml(game), ''];
  if (p.at === 'supplies') return [suppliesHtml(game), ''];
  if (p.at === 'team') return [teamHtml(game, p.sel), ''];
  if (p.at === 'missions') return [missionsHtml(game), ''];
  if (p.at === 'mission') return [missionHtml(game, p.m, p.who), ''];
  if (p.at === 'person') return [survivorHtml(game, p.c), ''];
  if (p.at === 'weapons') return [weaponsHtml(game, p.w, p.who), ''];
  if (p.at === 'clear') return [clearHtml(game, p.w, p.who), ''];
  if (p.at === 'work') return [workHtml(game, p.work, p.who), ''];
  return null;
}

const tall = matchMedia('(orientation:portrait) and (max-width:560px)');
/** The page asking for the phone to be turned is showing, so nothing moves on behind it. */
const turned = () => tall.matches && !document.body.classList.contains('upright');
let last = performance.now(), owed = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const front = page?.at === 'title' || page?.at === 'help' && page.back === 'title' || page?.at === 'guide' && page.back?.at === 'help' && page.back.back === 'title' || (page?.at === 'fresh' || page?.at === 'restore') && !page.back, cover = pages();
  { const is = cover ? `${page?.at},${!!game.report},${game.results.length},${game.gift.length},${game.morning},${game.door.length}` : ''; if (is !== coverIs) { coverIs = is; coverAt = now; } }
  document.getElementById('hud')!.hidden = front;
  modal(cover?.[0] ?? null, cover?.[1] ?? '');
  if (!cover) {
    const on = (...k: string[]) => k.some(c => keys.has(c)) ? 1 : 0, pan = dt * 13 * view.focus.zoom;
    // The view is turned an eighth, so across the screen is along the diagonal of the grid.
    const right = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), down = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
    view.focus.x += (right + down) * pan; view.focus.y += (down - right) * pan;
    if (!edit && !turned() && !(paused && game.dark)) for (owed += dt * (game.dark ? who || toss ? 0.15 : speed : 1); owed >= STEP; owed -= STEP) { const was = game.dark; game.tick(STEP); if (was && !game.dark) { idle(); store(); break; } }
    if (wild && !game.wild.includes(wild)) wild = null;
    if (picked && !row.every(b => game.buildings.includes(b))) select(null);
    if (game.dark) { tab = tool = moving = null; row = picked ? [picked] : []; } else toss = null;
  }
  if (!front && !edit) { foresee(dt); if ((saveIn -= dt) <= 0) { saveIn = 4; store(); } }
  if (front) { const c = game.center(game.core); Object.assign(view.focus, { x: c.x - 3.2, y: c.y + 3.2, zoom: 1.15 }); }
  if (!front) events();
  music(page?.at === 'pause' ? null : game.dark ? isBossNight(game.day) ? 'boss' : 'night' : 'day');
  canvas.classList.toggle('tool', !!(tool || moving || toss || carry || stowing));
  view.planning = !!edit;
  const to = moving && !cover ? spots() : null, at = tool && !cover ? cornerAt(tool) : page?.at === 'work' && !page.work.b ? page.work : null, kind = tool ?? (page?.at === 'work' ? page.work.kind : null), q = toss ? view.pick(mouse.x, mouse.y) : null;
  let plan: BuildCursor | null = null;
  if (edit && grip?.how === 'drag' && grip.moved > 8) { const want = gripSpots(), l = edit.land(grip.list, want); plan = { spots: (l?.spots ?? want).map((p, i) => ({ ...p, kind: grip!.list[i].kind, level: grip!.list[i].level })), moving: grip.list, ok: !!l }; }
  else if (edit && carry && (grip?.how === 'set' || !touch && !grip)) { const p = heldAt(mouse.x, mouse.y); plan = { spots: [{ ...p, ...carry }], moving: [], ok: !!edit.land([edit.next(carry.kind, carry.level)!], [p]) }; }
  view.render(game, dt, plan ?? (to ? { spots: to.map((p, i) => ({ ...p, kind: moving!.list[i].kind, level: moving!.list[i].level })), moving: moving!.list, ok: game.fitsAll(moving!.list, to) }
    : at && kind ? { spots: [{ x: at.x, y: at.y, kind, level: 1 }], moving: [], ok: game.fits(kind, at.x, at.y) } : null), null, plan ? [] : row, who, toss && q ? { what: toss, x: q.x, y: q.y } : null);
  if (!front) {
    const c = cellAt(mouse.x, mouse.y), over = document.querySelector('#view:hover') && !cover && !press && matchMedia('(hover:hover)').matches ? game.at(c.x, c.y) : null;
    drawHud(game, { tab, point, tool, moving: !!moving, who, picked, wild, touch, row, hover: over, speed, paused, toss, risk: ahead?.job?.risk ?? null, why: asked ? ahead?.job?.why ?? null : null, mx: mouse.x, my: mouse.y, page: !!cover });
    drawEdit(edit, { row, held: carry, stowing });
  }
  requestAnimationFrame(frame);
}
document.getElementById('sideways')!.addEventListener('click', () => { document.body.classList.add('upright'); });
addEventListener('visibilitychange', () => { if (document.hidden) store(); });
{ const s = saved(); if (s) game = Game.load(s); view.settle(game.day); home(1.15); }
dress(); pictures(setPictures).catch(() => { /* the pictures are only for show */ });
requestAnimationFrame(frame);
// The website can be installed and opened with no signal. The single file cannot.
if (site && import.meta.env.PROD) { navigator.serviceWorker?.register('./sw.js').catch(() => { /* it still plays, with a connection */ }); navigator.storage?.persist?.().catch(() => {}); }
// Handy in the browser console while developing.
Object.assign(window, { scrapline: { get game() { return game; }, view, begin, Game } });
