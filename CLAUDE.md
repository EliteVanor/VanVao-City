# Punch Face: notes for agents

Static browser game, no build step. Serve with `npm start`, open http://localhost:8080.

- Game rules live in `js/game-logic.js` and are unit tested (`npm test`). Keep them free of DOM and physics.
- Physics and rendering live in `js/game.js` (Matter.js from `vendor/`). Matter applies constraint damping even at 0 stiffness, so pose-spring damping is scaled with `poseStrength`.
- Default rewards: `js/defaults.js`. Visual rules: `docs/STYLE.md`.
- End-to-end check: `node tests/e2e.cjs` with the server running. It has three independent parts, `city`, `combat` and `phone`: `E2E_PART=phone` runs one, CI runs each in its own job, and locally they run side by side in about 6 minutes.
- Co-op over a real WebRTC link (two tabs, local PeerJS signaling): `npm i --no-save peer@1` once, then `node tests/coop-p2p.cjs` with the server running. The PeerJS cloud host is blocked in cloud sessions, so this is the way to test co-op there.
- No copyrighted audio or images in the repo. Sounds are synthesized in `js/audio.js`. Sound effects only: no voices.
- The game UI is Vietnamese. The entrance has no words: keep it that way.
- Everything is drawn with the helpers in `js/crayon.js` (Path2D + `crayon()`). New shapes should use them.
- Logo, favicon and social card are drawn by `tools/logo.js` (the game's own face warp and crayon helpers). The logo has no words. Redraw with `node tools/logo.cjs` while `npm start` runs. README screenshots live in `docs/img/`.
- The face is `assets/friend.jpg` with precomputed landmarks in `assets/friend-landmarks.json` (no model at runtime). Regenerate them with `node tools/landmarks.cjs <model.task>` if the photo changes.
- `js/morph.js` warps the face onto each head along a Delaunay mesh and recolors skin to fur on the animals. Hair, eyes, mouth and glasses stay natural. The game head is ONE warp (`renderHeadWithEars`): his face fills the head oval edge to edge (hairline on the top, since MediaPipe's outline stops below it), and his hair and ears poke out around it. Never draw a second copy of the ears: each ear must exist once. Animals keep only their animal ears.

## Before you change a system

Each system has notes on how it works and on what broke before. They are in [`docs/systems.md`](docs/systems.md). Read the part you touch:

| You touch | Read there |
|---|---|
| buildings, facades, roofs, districts, cars that drive themselves, the bus, animals | City, roads and traffic |
| interiors, floors, seats, room jobs, the player's own home | Rooms and homes |
| buttons, keys, pad, camera, HUD, the guide, the map pin | Controls, touch and the screen |
| guns, aim, armor, health, police, burning cars | Combat, police and wrecks |
| rooms, friends, who owns which car and walker, trust | Co-op |
| drawing, merging, distance, shadows, memory, loading | Speed |
| prizes, goals, jobs, races, fishing, photos, songs, festivals, stories, table games | Things to do |

## Rules that hold everywhere

- Saves (V_68): all progress is localStorage under `punch-face:` (`js/storage.js`). `js/save-logic.js` (pure) turns it into one text code (`VVC1.<checksum>.<base64 JSON>`) and back; MeoOS > Cài đặt > Lưu tiến trình copies it and pastes it back (two presses, then a reload). The first tap or key asks `navigator.storage.persist()` once; Safari can otherwise delete a site's storage after about a week away. IndexedDB images and sounds are not in the code. Lost WebGL contexts already recover through three.js r170 (checked V_68 by losing and restoring the context in iPhone emulation): no extra handler needed.
- Deploy (V_34, V_35): a Cloudflare Worker with static assets (`wrangler.jsonc`, name `vanvaocity`, assets `./dist`, no script). `build.command` in wrangler.jsonc runs `sh tools/cf-build.sh` before every `wrangler deploy` / `versions upload`, so the dashboard build command can stay empty. PR branches build with `npx wrangler preview`, which fails without the `previews` block (seen in the owner's build log). The build script copies only index.html, `_headers`, css, js, assets and vendor. `_headers` caches versioned js/css and vendor for a year (immutable), assets for a day, never index.html. So ANY change to a js/ or css/ file must bump `?v=` everywhere, or phones keep the old file for a year. Cloudflare refuses asset files over 25 MiB: `tests/deploy.test.mjs` checks that, the copied folders and the cache rules (the prize video was re-encoded to 24.7 MB for it). The live site is https://vanvaocity.elitevanor.workers.dev/ (owner confirmed it works, V_36): README play links and `og:image` point there, and a test keeps github.io links out. GitHub Pages still runs as a fallback. The cloud session's network blocks workers.dev, so the owner checks the live site; every PR gets a Cloudflare preview link in a bot comment.
- README (V_34): full Vietnamese, English in `docs/README.en.md`. Its art is `tools/readme/art.html` rendered by `node tools/readme-art.cjs` into `docs/img/readme-*.jpg`; spec in docs/STYLE.md (README art).
- `_step` (V_47): a short list of calls in a fixed order: `_stepPlayer(dt, inp, curPal)`, `_stepStuntDetector`, `_stepTrafficLights` (returns `{ ewLight, nsLight }` for `_stepTraffic`), `_stepNpcs`, `friendFigures.step`, `_stepPrizes`, `_stepTask`, `streetEvents.step`, `football.step`, `toys.step`, `_stepActivities`, `_stepAmbient`, `_stepNetwork`, `_stepCamera`, `_stepHud`. Add new per-frame work as its own method in that list, not inside another part.
- Saved settings go through `loadJSON`/`saveJSON` (js/storage.js), which store under `punch-face:<key>`: a test reading or clearing localStorage directly must use that full key (V_50's e2e first read the bare key and saw nothing).
- V_92: fewer pauses. Code that runs for every car, person or box each frame makes no objects: a miss is one shared answer (`MISS`), pairs of cars go through `carAhead` (js/world3d-city-logic.js), traffic uses `moveVehicle` (only the changed fields) and never `stepVehicle` (copies the car). Check with `node tools/garbage.cjs <url> drive` (KB a frame, by function) and `node tools/hitch.cjs <url>` (the worst frame of 27 moments, new textures and shaders). `customDepthMaterial` is set for all meshes in js/world3d-batch.js, one material per kind of mesh: a material shared by a plain and an instanced mesh makes three look up its shader at every change. Nothing may replace the geometry or material of a mesh after `_batchCity()`: it silently leaves the batch and draws itself. A paint first used in play needs a stand-in in `WARM_STAND_INS`. Birds and steam past `LIVELY_M` rest.
- V_96: bits that fly together (confetti, drops of a splash) are one `InstancedMesh` (`flyingBits` in world3d-art.js), never a mesh each. A burst was 30 draws and up to ten may be in the air.
- V_108: city watch. `node tools/watch.cjs <url> [minutes] [seed] [stars]` plays the city alone and lists cars and walkers that stand too long, cars inside each other, people in walls, errors and lists that grow. Run it after any change to traffic, walkers or places. `givesWay` (`js/world3d-city-logic.js`): two that merge into one lane side by side, the one behind eases off. `buildSidewalkGraph` walks nearer to the road (`CROWD.dodgeM`) where a house stands on the usual line, before it gives the edge up. Two vehicles on one loop must not start at the same lane point (a test checks it).
- V_111 (tests): never put the player at a fixed offset from a moving car and expect them to stay there: the spot can be inside a wall, and the key takes the nearest car. `atDriversDoor(page, act)` in `tests/e2e.cjs` waits for a car whose door is free and runs `act` in the same frame. Merge only after the local e2e and co-op runs ended too, not on CI alone.
- V_115 (tests): a browser without a window must never hold a real mouse lock: it sends itself mouse moves without end and the page runs out of memory (`Target crashed`). `lockStandIn` in `tests/e2e.cjs` replaces the lock on every test page; a new browser script that goes to first person on a computer needs it too. When a page crashes, look at `dmesg` for the memory killer first.
- V_117: small things spread over the whole city are a `NearInstances` (`world3d-near.js`), not a plain `InstancedMesh`: only the copies near the camera go to the graphics chip. A copy keeps the number it was built with (`setMatrixAt`, `getMatrixAt`, `setColorAt`), so never read or write `instanceMatrix.array` yourself. `NearSet.step` looks at one mesh a frame. Place every copy before the first step. `node tools/measure.cjs` prints the triangles of six places: about 90,000 to 140,000 on a laptop.
- V_119: `tests/world3d-v119.test.mjs` checks the number of goals and steps in both READMEs.
- V_120: every `think` in `GAMES` takes (board, level, roll, moves), no private extras. A slow one also has `ponder`, a generator that hands over its best move so far: `Tables.step` gives it 8 ms a frame. The city is drawn half as often behind the windows in `COVERS` (main.js): add a new window there unless you look at the world through it.
- V_120: a word that friends check against my spot (`broadcastPrize`) goes out inside `mp.tick`, after the spot, never straight from the game code.
- V_120: call `w.getOff()` (ride, car, animal) before a trip to a place where the player stands or sits. `_teleportTo` alone takes the car along.
- V_121: `js/world3d.js` holds the world and the order of a step. A system of its own has a file and a class with `this.w = world`: `ToyBox` (toys), `Football`, `CityMap` (map), `PoliceCars` (police), `FriendFigures` (friend-figures), `StreetEvents` (street-events), and `buildCity(world)` (city-build). `body-pose` holds the poses. A new system gets a file like these, never 200 more lines in world3d.js (target: under 7,000). Tests that read source text read `worldSource()` (tests/world-source.mjs).
- V_121: before moving code, run `node tools/same.cjs <old url> <new url>`: it plays one fixed script in both and compares 60 moments. After it, nothing may differ.
- V_121: a figure built many times uses `pickGroups` / `compactGeometry`: they keep one shape per source (`deriveOnce`). Never make a new "shared" geometry per figure, nobody frees it.
- V_121: something the player can start asks `_handsFree()` first (stove, song, talk, stall, party, photo, knock-out), then gets them off what carries them. `node tools/mixups.cjs <url>` tries every start from every state, `--chain 400 7` plays 400 at random. Run it after adding a start or a state.
- V_121: a word in co-op that a friend waits for is said again until it is old (`TABLE.tellS`), never only once. Saying it twice must draw nothing.
- Cache bust is `?v=125` on every relative module import in js/ and tests/ (vendor/ excepted: those files never change and must load once), plus index.html: bump all of them together. `tests/world3d-v31.test.mjs` fails on any import without the version.
- V_122: drivers aim at a point 14 m ahead on their own lane line (`laneAim`), not at the far corner: that kept cars 1.5 m beside their line, toward the scooters.
- V_122: nothing that pops up may lie on a button. A bar with buttons sets `bar-on` on `#screen-3d`, an open phone `phone-open`, the needle game `timing-on`; the message (`.toast`) moves by these classes. A small button gets its 44 px from an invisible `::after` (end of css/style.css), not from a bigger picture.
- V_122: a sign made with `badgeSprite` never takes more than `BADGE` (world3d-talk-logic.js) of the screen, however near the camera is.
- V_122: `node tools/income.mjs` prints what every job pays a minute and what everything costs. Run it when you change a price or a reward.
- V_122: a frame never asks the page where something is (`clientHeight`, `offsetWidth`, `getBoundingClientRect`): after a HUD change the browser then lays out the whole page at once. `world.seen` holds the size of the view; the e2e phone part counts the reads. No `backdrop-filter` anywhere over the 3D view. A car that is out of sight or stands still turns no wheels.

## Shipping

- Shipping: the owner gave standing approval to push, open the PR and merge it right away once the work is done and verified (tests, e2e, screenshots). Merge with `merge_method=rebase` so commits keep the EliteVanor noreply author.

- Auto-continue & subagent efficiency: when resuming an already-approved step after a token/quota limit reset or compaction, inspect `git status`/scratch outputs first and continue from the last checkpoint without redoing completed work or bypassing pending user approval/shipping gates; reuse idle subagents across sequential steps and batch Playwright checks into scratch scripts.

When compacting, keep the list of modified files, the test commands and open decisions.
