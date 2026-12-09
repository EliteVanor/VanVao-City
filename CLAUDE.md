# Punch Face: notes for agents

Static browser game, no build step. Serve with `npm start`, open http://localhost:8080.

- Game rules live in `js/game-logic.js` and are unit tested (`npm test`). Keep them free of DOM and physics.
- Physics and rendering live in `js/game.js` (Matter.js from `vendor/`). Matter applies constraint damping even at 0 stiffness, so pose-spring damping is scaled with `poseStrength`.
- Default rewards: `js/defaults.js`. Visual rules: `docs/STYLE.md`.
- End-to-end check: `node tests/e2e.cjs` with the server running.
- Co-op over a real WebRTC link (two tabs, local PeerJS signaling): `npm i --no-save peer@1` once, then `node tests/coop-p2p.cjs` with the server running. The PeerJS cloud host is blocked in cloud sessions, so this is the way to test co-op there.
- No copyrighted audio or images in the repo. Sounds are synthesized in `js/audio.js`. Sound effects only: no voices.
- The game UI is Vietnamese. The entrance has no words: keep it that way.
- Everything is drawn with the helpers in `js/crayon.js` (Path2D + `crayon()`). New shapes should use them.
- Logo, favicon and social card are drawn by `tools/logo.js` (the game's own face warp and crayon helpers). The logo has no words. Redraw with `node tools/logo.cjs` while `npm start` runs. README screenshots live in `docs/img/`.
- The face is `assets/friend.jpg` with precomputed landmarks in `assets/friend-landmarks.json` (no model at runtime). Regenerate them with `node tools/landmarks.cjs <model.task>` if the photo changes.
- `js/morph.js` warps the face onto each head along a Delaunay mesh and recolors skin to fur on the animals. Hair, eyes, mouth and glasses stay natural. The game head is ONE warp (`renderHeadWithEars`): his face fills the head oval edge to edge (hairline on the top, since MediaPipe's outline stops below it), and his hair and ears poke out around it. Never draw a second copy of the ears: each ear must exist once. Animals keep only their animal ears.

- City layout (`js/world3d-city-logic.js`, pure): building data keeps the world footprint (w on x, d on z) plus a `facing` (S/N/E/W, set by `assignFacings` from the nearest road; the hotel stays S). Use `doorPoint`, `exitPose`, `localToWorld` and `buildingColliders` instead of assuming the door is on +z. Civic stations (`STATION_KINDS`) are open garages with bays; their fire trucks, ambulances and police cars are real `VEHICLE_SPECS` parked in the bays.
- Facade detail (`js/world3d-facade-logic.js` pure pieces → `js/world3d-kit.js` merged geometry): kits are built lazily by the LOD loop within 150 m and disposed past 230 m. Phones get a `lite` kit. Screenshot scripts in headless Chromium should call `_updateBuildingLod(true)` first, since swiftshader runs at a low fps.
- NPC jobs (`NPC_JOBS`) set uniform colors, hats, extras and Vietnamese lines. NPC and worker names stay pure names: no kinship words or titles.
- Prize 3 opens `js/cinema.js` (full-window video with sound, ✕/Esc closes it for that player only) via `prizeOpensCinema`, for the local pickup and for co-op remote unlocks. e2e and coop-p2p both check the video plays unmuted.
- Facade pieces on the L/R walls are sized in the face's own frame (w along the wall) and turned by the face rotation only; never swap the sizes too. A test keeps every piece within 3 m of its footprint.
- Touch screens (phones, iPad) hide the goal arrow chip. The vehicle camera snaps behind the car on entry (`vehicleCameraYaw`), and on touch only a moving finger pauses the follow camera (`cameraFollowPaused`).
- The game blocks text selection (CSS `user-select: none`, `selectstart`, right-click menu, Ctrl/Cmd+A) except in text fields.
- Parachute: Shift, or the ⚡ toggle on touch, dives at `parachuteDiveFallSpeed`; joystick auto-sprint does not.
- Every ground car with a route (`car.ai`) has an NPC driver, even ones flagged `parked` in their spec (`EXTRA_AI_ROUTES`). A land car left away from its starting spot (or former street traffic) for `ABANDONED_CAR_RULES.idleS` (2 min) while the player is 20+ m away gets an NPC who drives it to the nearest traffic loop.
- Roofs: `ROOF_PLATFORMS` (from `roofPlatform`, flat or villa pyramid) are part of `PLATFORMS`, looked up through a grid in `getGroundHeight`. Walking, parachute, cars, helicopters and planes all land on them. Code that loops `PLATFORMS` for other reasons (prop spots, stunt ramps) must skip `p.roof`.
- HUD (V_19): the active task, street event and prize hints live in one side dock (`#w3d-dock`), closed every time the world opens; the closed chip shows the timers. There is no separate 🗺️ hints button.
- Rendering (V_19): `renderProfile` sets MSAA, the pixel-ratio range (phones 1–2), the shadow box (phones 55 m half-size) and shadow bias. Ink outlines (`userData.ink`) are hidden past `DETAIL_CULL.*InkDist` by `_updateInkCull`. Canvas textures go through `canvasTexture()` for anisotropic filtering. Measure phone cost with `renderer.info` in iPhone emulation before adding per-object lines or shadow casters.
- Interiors (V_20): `js/world3d-interior-logic.js` (pure) picks a kind from the building's sign (`interiorKindFor`, ordered `KIND_RULES`, room theme as fallback) and furnishes it (`INTERIOR_KINDS[kind].build`) as merged-mesh pieces in the facade kit format, glow/glass pieces, animated parts and box colliders. `js/world3d-interior.js` draws it (about 4 draw calls per room); `buildInteriorRoom3D` only builds the shell and the worker (dressed in the kind's job). Furniture stays out of the aisle (|x| < 1.1 from the counter to the door), the door zone and the worker spot, and under the title banner; `tests/world3d-v20.test.mjs` checks all of that plus reachability. Phones get the `lite` layout (no `fine` pieces). `'cx'` pieces take [length, diameter, diameter].
- Traffic (V_21): Vietnam drives on the right. Lanes come from `trafficLane(loop, kind)` (`LANE_OFFSETS`: cars 4 m, bikes and scooters 6.2 m right of the road centre); a test checks every segment. Detail-cull items that move (NPC drivers) drop out of the static list (`detailItemMoved`).
- Rooms (V_21): `js/world3d-room-actions-logic.js` (pure) has the spots (sit, sleep, fun, stairs), the per-kind timing game and fun line, rest buffs, `spotHud`, and the visiting cat (`stepCatVisit`). In layouts, `chair`/`sofa` take the way the sitter faces (backrest behind) and `stool` takes what it serves; a test keeps seats facing into the room and towards their table. Seated bodies use `seatedRootY` and knees (`kneeBend`, applied in `_render`); beds carry a pillow point and `lyingRoot` lays the body head-first (80% size, legs flat) so it fits.
- Second floors (V_21): `UPPER_FLOORS` lists the buildings with a floor 2; `buildingFloorLayout` adds stairs (`placeStairs` finds clear side wall). Co-op and cooldowns use `_roomId()` (`${id}#2` upstairs). Rooms are built by `_buildRoom`.
- Touch controls (V_22): Gangstar-style, exempt from the crayon rule: see-through white circles, thick white rims, white SVG glyphs from `js/touch-icons.js` (`data-glyph`, `setGlyph` writes only on change). No emoji on the thumb buttons (the toy badge excepted), Vietnamese aria-labels. The joystick floats on the left half. Sizes scale with `--k`.
- Zoom guard (V_22): the viewport caps the scale, `html, body` use `touch-action: manipulation`, and `main.js` cancels a quick second touchend (timed by `e.timeStamp`) and re-sends one click. e2e checks it in iPhone emulation.
- Combat rounds V_23–V_25: every decision is in `docs/COMBAT_PLAN.md`. Read it before building combat.
- Cache bust is `?v=28` on every module import, index.html and tests: bump all of them together.

- Shipping: the owner gave standing approval to push, open the PR and merge it right away once the work is done and verified (tests, e2e, screenshots). Merge with `merge_method=rebase` so commits keep the EliteVanor noreply author.

- Auto-continue & subagent efficiency: when resuming an already-approved step after a token/quota limit reset or compaction, inspect `git status`/scratch outputs first and continue from the last checkpoint without redoing completed work or bypassing pending user approval/shipping gates; reuse idle subagents across sequential steps and batch Playwright checks into scratch scripts.

When compacting, keep the list of modified files, the test commands and open decisions.
