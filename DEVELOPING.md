# Building Jago World

Use Windows x64 and Microsoft Edge WebView2 Runtime. Install Node.js for the browser build and the .NET Framework C# compiler for the Windows host.

From this repository, run **Build.ps1** in PowerShell. The wrapper uses the included WebView2 SDK. Edit the files under **Source**, then rebuild; generated HTML is build output.

Keep licence notices with redistributed code and binaries.

## Refinement checks

With Playwright and Microsoft Edge available, run `node Source/Tests/world-refresher.cjs` after building. It checks preview/cancel, Undo, grouping, surface validation, world findings, seeded directions and project reopening.

`node Source/Tests/geography-refresher.cjs` creates three harbour fixtures and a continental world, validates projects and writes PNG proofs. `node Source/Tests/seed-sweep.cjs` exercises additional layouts and harbours. Output locations are defined in the scripts.

`node Source/Tests/world-integration.cjs` expects Jago-Repeat-Studio and Jago-Material-Studio beside this checkout. It uses their real adapters and checks texture scales/pixels, outgoing original data and middle-mouse navigation.

For Windows checks, copy Source/Native-probes/world-refresher.js into a new isolated folder as probe.js. Launch Jago-World.exe with `--test` followed by that folder. The native harness writes result.json and closes. Keep test profiles separate from your working profile. These checks do not exercise installer maintenance or every Workscape route.

## Interface (0.26)

`Source/Web/shell.html` holds the bar, the World menu, the rail and the page area. The desks still draw their own pages; `shell.js` runs last, groups the pages into areas, gathers the map tools, and handles Find and appearances. `SHELL_AREAS` and `SHELL_PAGES` decide where a new page appears.

`features.css` holds the layouts of individual desks and dialogs. `world.css` holds this studio's colours, its ten own appearances, and shared parts such as cards, fields and the map desk.

`look.css`, `look.js` and `fonts` are copies of the look shared by every studio. Edit them in `Jago-Suite/Suite/Look` and run `sync.cjs` there. Run `node Source/Tests/shell-browser.cjs` after interface changes.

## Height, measuring and names

`height-lines.js` adds contour, number and colour settings for maps with terrain (`map.contours`, absent until changed). `map-measure.js` is the Measure tool: distance, travel time and Find a way, which avoids water, prefers roads and slows down on hills, woods and rivers. `name-sounds.js` makes names from example names or invented syllable patterns, and can name every free place on a map at once. Older maps and names with the same seed stay the same.

Run `node Source/Tests/heights-measure-names.cjs [an earlier index.html]`; the second part compares old maps.

## Maps (0.27)

- **Generate a map** (`generate-desk.js`) opens on pictured starters, a live preview, a seed, a destination and *Name the places*. All older controls are moved, never rebuilt, into **All settings**, so other modules can keep finding them by id. A preview slower than 2.5 seconds turns live updates into a *Show preview* button.
- Starter pictures live in `starter-thumbs.js`. Regenerate them when the drawing styles change: open each starter with seed `alpha`, call `previewGeneration()`, and draw it at 320 × 200.
- `map-names.js` names new places, land and seas, gives painted styles real mountain relief, holds the genre treatments (gilded, copper, dust, neon) and builds the first map of each starter world. Names that are hard to say are used last.
- `stamp-art.js` draws every stamp once in named materials. The artwork set (`STAMP_SETS`) picks palette and character, the map style (`STAMP_TINT`) picks how much colour shows. A new stamp belongs in `STAMP_ART`; doors and bridges on maps stay in `cartography-render.js`.
- `room-furnish.js` furnishes floor plans from `ROOM_RECIPES` (matched on the room's name) using the real footprints in `ROOM_PIECES`: backs to the walls, doorways, stairs, passages and names kept clear. Dungeon, mine and crypt chambers keep their own set pieces (`SET_ROOMS`).
- `map-legible.js` sizes places on new land maps, opens the ground around them and their names, and strengthens lettering. It never touches anything that was already on the map. `Tests/map-stamps-rooms.cjs` checks stamps and rooms.
- Starters marked `hidden` (`station`, `spacecraft`) duplicate the ring station and cruiser. They stay defined so saved presets keep working.
- `onLand` keeps each coast's extent only until the current task ends, because coasts can be dragged.

`height-relief.js` adds Rain-worn hills (`map.contours.hills`, absent until used), a 16-bit height map and a printable solid. It refines the map's own height grid, lowers it along `terrain.riverNetwork` and drawn rivers, and wears it with `land-carve.js`, a copy of the one in Pulse. Check: height-relief-browser.cjs.

## World book for e-readers

`book-epub.js` turns the finished `waBook` page into an EPUB 3, so a new chapter in book-design.js travels by itself. Pictures are drawn once and shared, scenes get a file each, and links whose target was left out become plain words. `writingOnly` makes a book of the writing alone. Check: `book-epub.cjs aster` (or `wayfarer`), then `book-epub-check.py <folder>`, which reads the files as strictly as a reader would.
