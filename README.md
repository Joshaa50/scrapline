# Scrapline

An original cartoon zombie base builder, with its own characters, art, maps and music. By day survivors build the base, clear trees and rocks and go on missions, and each job takes hours out of a four-hour day. At night they hold the rooftops against three waves. 50 days in five seasons, a checkpoint every five days and a boss every ten.

## Play

    npm install
    npm run dev

Then open http://localhost:5199. `npm run build` also writes `dist/scrapline.html`, the whole game in one file.

- On a phone, hold it sideways. Drag to look around, pinch to zoom, and drag a new building into place before tapping Put it here.
- Tap a tree or rock to have it cleared. Gold finishes any job at once.
- Strangers knock on day 2 and after each checkpoint, if you have a spare bed. Choose one.
- Tap a powder keg at night to set it off. Time slows while you choose where to send somebody or what to throw.
- Zombies go for a jukebox before anything else, apart from bosses and looters. Leave a gap in the fence, put the jukebox just inside, and fill the gap with spikes and snares. A floodlight adds a quarter to all damage in its light.
- Tap the skull under the day bar to see tonight's zombies, what each is weak to and who has the right weapon. The right weapon does 40% more damage.
- At night pick somebody and tap the ground to have them shoot whatever comes there first. Double tap a roof to get them there at once.
- Days that end in 7, and from day 13 those that end in 3, are odd nights: rougher, with better loot.
- Edit (E) rearranges the whole base for free. Drag anything, drop one building on another of its size to swap them, tap a fence to pick up its row, or put things away and draw them back in. Undo and redo as you like. Nothing counts until you press Save, and Cancel puts everything back.
- Eight people at most are in the base each day. Everyone else rests: they heal, eat nothing, and each one gives the team 35% more damage and 20% more building speed. Tap the people count, or a bunkhouse, to swap them. Pick the best for tonight does it for you. Each of the 24 survivors has an ability nobody else has.
- Drag the ground or use WASD to move around. Scroll or pinch to zoom.
- The hammer (B) builds. Choose who does the work. The clipboard (V) opens missions.
- The day only moves while everyone is busy, or when you click Let time pass.
- Click a building to upgrade, move or remove it. Drag along a fence to pick a length of it, drag it to move it, R turns it.
- By day a survivor's card opens their page. At night drag it to a roof. 1 to 0 use powers, T switches auto play, Space pauses.
- Keep them busy uses up the day. It finds work for everyone who is free: mending that costs nothing first, then the nearest trees and rocks until dark. It never spends supplies.
- The word beside Start night (Safe, Close or Dangerous) is a guess at tonight, made by playing it out up to three times on a hidden copy and taking the middle result. Tap Close or Dangerous to read the main threat, the side it comes from and what would help.
- From night 4 one zombie in each wave carries a lantern. Tap it and everyone in range aims at it for 5 seconds. If you tapped it and stop it before it reaches a building, you get a little gold and everyone's power fills by a third.
- From day 12, every third day can have an overnight trip. The loot is better, but whoever goes misses the night. Call them back on the missions page brings them home before dark.
- Each checkpoint you choose one of two perks. They last for good.
- At night the Power button uses the next power that is ready.
- P menu, X remove, M sound, N music. The menu has Sound and Music buttons too and, by day, Copy backup, Restore backup and New base.

The game saves by itself in the browser during the day. A backup is a piece of text: keep it in a note, and paste it into Restore backup to get the base back.

## On a phone

The website can be installed. On an iPhone, open it in Safari, tap Share, then Add to Home Screen. It then opens full screen from its own icon, and works with no signal once it has been opened.

A base saved in one place does not show up in another, and that includes Safari and the installed app. Use Copy backup in the old one and Restore backup in the new one.

`npm run site` builds the website into `dist`. `.github/workflows/site.yml` tests every change on `main` and, when the repository is public, puts it on GitHub Pages. `public` holds the icons (drawn by `scripts/icons.py`) and `sw.js`, which keeps the offline copy.

## How it is put together

- `src/sim` is the rules, with no graphics in it. `crew.ts` holds the survivors, their skills, weapons and powers. `data.ts` holds every other balance number, so start there to make things easier or harder.
- `src/sim/forecast.ts` plays tonight on a copy for the risk word, a little each frame. `src/sim/backup.ts` turns a save into text and checks it on the way back.
- `src/view` draws the world with Three.js and makes the sounds.
- `src/hud.ts` is the panels and menus, `src/main.ts` is the controls and saving.
- `tests/sim.test.ts`, `tests/round1.test.ts` and `tests/round2.test.ts` check the rules. `tests/playthrough.test.ts` is an automatic player that (`tests/bot.ts`) must get through all 50 days, and must get stuck if it never upgrades.

`npm test` runs the tests.
