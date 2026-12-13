# Combat and mobile controls plan (V_22 to V_26)

The owner's decisions, so any later session (or a scheduled run) can continue without asking again.

## Rounds

| Round | Content |
|---|---|
| V_22 | Stop iPhone double-tap / pinch zoom of the page. Gangstar-style thumb controls (touch only). |
| V_23 | Core combat: player HP + armor bars beside the square minimap, punch, lightning rod, about 12 starter guns (one per fire mode), NPC fight / flee, death effect, wanted stars, the gun vendor, the player spawn point. |
| V_24 | The full arsenal: 6 categories x 10 guns = 60, each with its own model in the Pixel Gun 3D style (see "Gun design"), the armory shop with gun pictures and stat bars, rarity, attributes, scope mode, and the second (pier) gun vendor. |
| V_25 | Minecraft-style status HUD and hotbar (see "Status HUD"), stamina, and the armor seller with perks. |
| V_26 | Vehicles: dents, white then black smoke, fire, explosion, wreck respawn; small street props (vendor carts, chairs, stools, traffic lights, signs, bins, kiosks) knocked flying by a car and reset later; police shooting; co-op sync. |
| V_27 | Not combat content: controls and phone frame rate. Wheel zooms again, right-drag looks, the left+right stuck-trigger bug, empty hands, two-finger hotbar taps on phones, no ⚡ or camera buttons on touch, bigger right buttons, bottom hotbar in portrait, about a third fewer draw calls. |
| V_28 | Patch from the V_27 interface review: a weapon put away lights no hotbar slot, the attack button dims and reads "Không cầm vũ khí" with empty hands, and the desktop tip lists the right mouse button. |

Each round ships on its own branch `V_<x>-<desc>`, verified (npm test, e2e, coop-p2p, screenshots) and merged with `merge_method=rebase`.

## Mobile controls (V_22), from the owner's Gangstar Vegas screenshots

- Clear, sharp, flat shapes. Not crayon, not childish. Touch controls are exempt from the crayon rule.
- Buttons: see-through light circles (white about 20%), thick white rim (about 60%), white pictogram glyphs with a soft dark edge. Inline SVG icons, no emoji, no text on the buttons, Vietnamese aria-labels.
- Joystick: floating; it appears where the left thumb lands on the left half. See-through ring plus a bright white thumb ring.
- Right cluster: one big action button with smaller buttons in an arc around it. Counts sit in a corner badge.
- Driving: left / right arrow circles bottom left, gas and brake bottom right, nitro and drift near them.
- Scope: thumb controls only. HUD chips, side dock and minimap keep their look. No opacity slider for now.

## Combat (V_23 to V_26)

- Death (NPC and player): the body crumbles and squashes down while turning grey-black, then vanishes in a small puff of smoke. A dead NPC is replaced elsewhere after about 30 s. The player respawns at the spawn point, loses 10% cash (at most 100), wanted cleared.
- Bleeding is an attribute (damage over time). Below 30% HP the player gets an adrenaline speed boost.
- HP refills to 50% after 5 s without damage. Shop items with the heal effect heal; an armor vest is sold at the police posts. There is no food or hunger system (the owner removed it).
- Weapons: Pixel Gun 3D mechanics, our own names, models and sounds. Categories Primary, Backup, Melee, Special, Sniper, Heavy, 10 each. Punch is Melee, the lightning rod is Special (bolt about 12 m, stuns 2 s, chains to 1 more target).
- Fire modes: automatic, single, burst, charge, shotgun spread, beam, rocket (area). Magazine, reload time, reserve ammo bought at the vendor; reload button on touch; auto-reload when empty.
- Attributes (1-2 per gun): area damage, piercing, burning, poison, bleeding, stun, slow, ricochet, homing, knockback, lifesteal.
- Shop: bars for damage, fire rate, capacity, mobility, range (0-100). Rarity Common to Mythical sets price and glow. No level locks.
- Scope: right click on desktop, a scope button on touch; zoom 2-8x with an overlay, steadier aim, slower movement.
- Loadout: six slots, one per category; keys 1-6 on desktop, tap the weapon chip on touch (V_25 replaces the chip with the hotbar). Hit marker and floating damage numbers.
- Gun vendor: a mysterious character (hood, shades, lantern-lit kiosk at the edge of the playground park, whispered lines), dark skin tone. No stereotype caricature.
- NPC temperament: about 60% flee, 30% fight with fists, 10% armed; police always fight back, armed when wanted; job shifts the odds.
- Wanted: attacks add stars (one star the first time you hit a person, one more for a kill; hitting the same person again adds nothing); 1 star: police on foot fight and police cars chase; 3 stars: police shoot.
- Vehicles (V_26): dents, smoke stages, fire, explosion 4 s after the engine reaches 0, blast about 6 m, the driver is hurt too, the wreck respawns at home after 30 s with nobody near.
- Smashable props (V_26): a car that hits a small prop knocks it away (impulse from the car's speed, tumbling, no explosion) and loses a little speed; the prop stops blocking, then returns to its spot after about 60 s with nobody near. Big things (buildings, walls, poles of power lines) stay solid.
- Bars: NPC and vehicle bars show for a few seconds after a hit only.
- Co-op: friends see weapons, hits, explosions and deaths; each screen keeps its own NPCs. V_51: PvP when the host switches it on (see "What V_51 shipped").
- Rooms are safe zones (no attacking inside).

## Gun design (V_24)

- Style: reverse-engineer the Pixel Gun 3D look (the owner's armory screenshot), not its models. Copy the style only: voxel guns, as if pixel art were extruded into 3D (visible square pixel steps on the edges, small pixel details painted on the faces); chunky oversized barrels, magazines, drums and scopes; short stubby proportions; very saturated neon colors (magenta, cyan, lime, gold, red) with 2-3 tone pixel shading; thick black outlines; glowing energy parts (cores, coils, tips, liquid tanks). Mythical guns have extra trim (gold, gems, bubbles, goo). Not crayon. Every gun is our own design: never trace or rebuild a specific Pixel Gun 3D weapon (their art is copyrighted; repo rule: no copyrighted images).
- Each of the 60 guns gets its own recipe built from shared parts (body, barrel, stock, magazine, scope, grip, muzzle, decoration) with its own colors and a theme that matches its name (the shark cannon has a shark mouth, the candy SMG has candy stripes). Rarity adds a glow and trim: Common none, Uncommon green, Rare blue, Epic purple, Legendary gold, Mythical a pulsing rainbow edge.
- One model is used everywhere: held in the hand, turning in the shop detail panel, and drawn once to a small icon (offscreen render, cached) for shop cards, the weapon chip and the V_25 hotbar.
- Tune the look in screenshots: guns read clearly at hotbar size and in the hand from the default camera. Keep the triangle count low on phones (measure with `renderer.info`).

## Armory shop (V_24)

Style spec, reverse-engineered from the owner's Pixel Gun 3D armory screenshot ("copy this style: I like it"). Copy the layout and look, with our own icons, names and text:

- Layout (landscape and desktop): a top row of 6 category tabs, each a square tile showing a gun icon of that category with its name under it in white bold text with a dark outline; the active tab is lime green with a lighter rim. A grid of square cards fills the left two thirds (5 columns on desktop, scrolls). The right third shows the player model holding the selected gun (slowly turning, on the plain blurred world behind), with the info panel under it and a big Equip / Buy button at the bottom right.
- Cards: dark teal-to-navy gradient fill, a thin light-blue border, the gun icon large and tilted about 30 degrees, overflowing the card a little. A bottom strip in a purple gradient with the price in bold white (we have no levels). Selected card: bright green fill and a gold border. Owned cards show a small check badge; rarity shows as a coloured corner triangle.
- Info panel: dark brown, about 80% opaque, rounded corners, a light rim. Gun name in gold bold, the rarity name under it in its rarity colour (Mythical purple), then stat rows: a small white pictogram, the stat name, and the number right-aligned (damage, fire rate, capacity, mobility, range); the first row highlighted in green with an up arrow when the gun beats the equipped one. Attribute icons with tiny two-line captions under the stats.
- Button: orange gradient with a dark outline and bold white text ("Trang bị" / "Mua 💵 X" / "Đạn").
- Type: rounded heavy sans (the game's font), white with a dark outline on coloured tiles. Wallet top right (💵 cash).
- Phones in portrait: tabs scroll sideways at the top, 3 columns of cards, the player preview and info panel open as a bottom sheet when a card is tapped.
- Both gun vendors use it. Vietnamese labels.

## Second gun vendor (V_24)

- At the amusement pier (Bến Tàu Giải Trí), a striped carnival tent between the Arcade and the coaster. Mysterious like the first: carnival half-mask, long coat, whispered lines, dark skin tone. No caricature. A pure name, no titles.
- Stock split: the park vendor sells Common to Rare; the pier vendor sells Epic and above plus the Heavy category. Both sell ammo for everything you own.

## Status HUD and hotbar (V_25)

- Minecraft-style layout, the game's own art (clean icons, not crayon): a row of 10 hearts (HP, half hearts), a row of armor vests (armor), and a row of 10 stamina icons (lightning bolts) on the right. No food bar.
- Hotbar: 6 slots, one per weapon category, the active slot outlined, the gun icon in each slot and the ammo count in its corner. Desktop: bottom centre, the bars just above it (move the controls tip and the goal chip out of the way). Phones: bars under the minimap, the hotbar in a row above the thumb area; check in iPhone 13, SE and landscape emulation that nothing overlaps.
- Keys 1-6 and the mouse wheel pick a slot; tap a slot on touch.

## Stamina (V_25)

- Sprinting, jumping and melee swings drain stamina. It refills by itself after about 1 s without draining (full in about 6 s).
- At 0 you cannot sprint until it is back to 30%. Parachute dive and driving cost nothing. Adrenaline (below 30% HP) still speeds you up.
- No food, no hunger, no eating.

## Armor seller (V_25)

- A third seller, a kiosk outside the Phòng Gym Neon downtown (`neon-gym-dt`). A pure name, no titles.
- Sells armor pieces, one worn at a time, each with an armor value and one or two perks: more max HP, more defense (armor soaks a larger share), more speed, a higher jump, faster HP regen, more stamina, faster stamina refill. Rarity sets the price and the strength of the perks, like the guns.
- The worn armor shows in the armor row and on the player model (a vest in its colours). The police post vest stays as the basic piece.

## What V_23 shipped

- `js/world3d-combat-logic.js` (pure, tested in `tests/world3d-combat.test.mjs`): weapons, fighter state, damage, aim, rays, bolt chain, temperament, wanted stars, shop rows. `js/world3d-combat.js`: the `Combat` runtime on `world.combat`.
- 13 weapons: punch, lightning rod, and one gun per fire mode (pocket pistol is free; the rest at the vendor). V_24 grows each category to 10.
- Slots follow category order: 1 primary, 2 backup, 3 melee, 4 special, 5 sniper, 6 heavy. Left mouse attacks; R reloads; on touch the big bottom-right button attacks, the small one reloads, and tapping the weapon chip cycles.
- Wanted stars per victim, not per hit (a regression test pins it). The armor vest is added to every police post interaction after all branches (`withPostItems`).
- Spawn point at (0, 14). Vendor "Bóng Đêm" at the first clear spot in `VENDOR_SPOTS`.
- Not yet: scope, rarity, stat bars, the full 60 guns (V_24); vehicle damage, props, police cars shooting, co-op sync of hits (V_26). Friends in co-op do not see combat yet.

## What V_24 shipped

- `js/world3d-arsenal-logic.js` (pure): the 60 weapons with rarity, attributes, scope, price (rarity x category, rounded to 50) and a `look` (palette, body, barrel, stock, magazine, scope, decorations). `vendorFor`: free guns nowhere, heavy and Epic+ at the pier, the rest in the park. The 13 V_23 ids are kept, so saved loadouts still load.
- `js/world3d-gun-sprite.js` (pure): paints each gun as a 32x16 pixel sprite from its look (28 bodies, about 50 decorations), with 2-3 tone shading, a black outline, and a glowing part on every gun and on melee above Common. Tests keep every silhouette unique.
- `js/world3d-guns.js`: the sprite becomes the card icon (canvas) and the voxel model in the hand (exposed faces only, baked shading, a separate glow mesh). Grip at the origin, barrel along +z.
- `js/world3d-armory.js` + `#w3d-armory`: the shop from the owner's screenshot (lime active tab, teal cards, purple price strip, green selected card with a gold border, check on owned, rarity corner, turning preview, brown info panel, orange button). Phones: 3 columns and a bottom sheet.
- New combat rules: poison, lifesteal, ricochet, homing rockets, melee area swings, weapon mobility, scope (FOV / zoom, player hidden, slower walk). Right mouse or the touch scope button.
- Pier vendor "Mặt Nạ" in a striped tent at the first clear spot in `PIER_VENDOR_SPOTS` (each 6+ m from the coaster track, tested).
- Fixed: the dead player's ash came back after the puff (e2e regression check).
- Not yet: hotbar, stamina, armor seller (V_25); vehicles, props, police shooting, co-op sync (V_26).

## What V_25 shipped

- `js/world3d-gear-logic.js` (pure, tested in `tests/world3d-v25.test.mjs`): stamina (`stepStamina`: sprint 14/s, jump 8, melee swing 6, refill after 1 s, full in about 6 s, locked at 0 until 30%), the armor pieces with rarity, armor value and perks (max HP, defense, speed, jump, HP regen, stamina, stamina refill), the seller's rows (buy, wear one you own, patch the worn one), and the 10-icon rows (`heartRow`, `vestRow`, `boltRow`). No food, hunger or eating anywhere.
- HUD: armor vests above the hearts on the left, stamina bolts on the right, own 8x8 pixel icons with a black outline (half hearts, half bolts). Desktop: bottom centre above the 6-slot hotbar, with the weapon name and ammo between them; the controls tip got shorter so it clears the minimap. Touch: the rows sat under the minimap until V_26 moved them above the hotbar as on desktop; the hotbar drops into the gap above the thumb buttons (checked in iPhone 13, SE and landscape emulation). The V_23 bars and weapon chip are gone.
- Hotbar: one slot per category (keys 1-6, a tap or click, the mouse wheel on foot). Alt + wheel still zooms the camera (wheel zoom in cars, rides and photo mode is unchanged).
- Armor seller "Khang" at a neon kiosk beside the Phòng Gym Neon door (`ARMOR_SELLER_SPOTS`). One piece worn at a time, shown as a vest in its colours on the player. The police post vest is the basic piece (50 armor, no perk). Armor drops to 0 on death, the worn piece and its perks stay; the seller patches it.
- Not yet: V_26 (vehicles, props, police shooting, co-op sync).


## What V_26 shipped

- `js/world3d-wreck-logic.js` (pure, tested in `tests/world3d-v26.test.mjs`): vehicle engine HP by kind (police, fire trucks and ambulances are tougher), stages (dents below 75%, white smoke below 50%, black smoke below 25%, fire at 0), the 4 s fuse, the 6 m blast with falloff, crash damage (only speed lost above 7 m/s in one hit), the 30 s wreck respawn with nobody within 35 m; smashable props (`SMASHABLE`), `knockProp` / `stepProp` (fly, land on a side, settle, home after 60 s with nobody within 25 m); police car fire (`POLICE_FIRE`: 3 stars, 30 m, at most 2 cars at once); co-op effect packets (`cleanFx`, `fxAllow` token bucket).
- `js/world3d-wreck.js` (runtime): bullets, rockets, crashes and blasts damage vehicles; a bar shows for 3 s after a hit; dents squash and tilt the body; smoke from the hood; flames; the explosion (flash, shock ring, smoke, debris, `blast` sound) hurts people, the driver, other cars (chain reactions) and knocks props over. The NPC driver jumps out when the fire starts. Wrecks turn charcoal; lights and sirens keep their own materials and are hidden (the world recolours them every frame, so a shared material would be repainted: e2e checks the colour). Burning cars and wrecks cannot be driven or taken over.
- Smashable props: food kiosks, café patios, benches, hydrants, traffic lights (new `signal` collider), the street-life scooters and plastic-stool cafés (instanced: their instance matrices move). A knocked prop stops blocking (`src.down` in the prop grid). Power-line poles, lamps and palms stay solid. Signs and bins are in `SMASHABLE` but the city has none yet.
- Police cars with a driver shoot at 3 stars; NPC and police shots at a player in a car hit the car (80%).
- Co-op: the state packet carries the weapon in hand and `dead`; `fx` packets carry shots, hits, explosions, car blasts (the same car becomes a wreck on the friend's screen) and deaths. No PvP; each screen keeps its NPCs.
- Mobile fixes (owner's iPhone report): the joystick zone lay over hotbar slots (taps only worked on part of a button); the hotbar row is now above it, and e2e checks every button face in iPhone landscape. The page is pinned against iOS toolbar scroll. The armory in phone landscape keeps clear of the camera cutout (safe-area padding), stops iOS text inflation, keeps the vendor line to one line and fits all 10 cards. Hearts, vests and stamina moved from under the minimap to just above the hotbar, as on desktop.
- Not yet: shooting from a moving car, fire spreading, damage on aircraft and boats beyond the engine bar.

## What V_27 shipped

- Owner decisions: the mouse wheel controls the view, not the hotbar. Right-drag looks around. An empty slot (or picking the held weapon again) means empty hands with no attack. Phones: no ⚡ sprint button (a full joystick push sprints and dives the parachute), no camera-mode buttons, right thumb buttons 25% bigger in landscape and the old size in portrait, the hotbar on the bottom edge in portrait. Smooth frames on phones come first.
- Measured in iPhone 13 emulation (draw calls per frame): idle 2,134 → 1,332, six burning cars 2,425 → about 1,680, a six-car blast chain 2,450 → about 1,710. Fire and blasts themselves add only about 50 to 70; the cars and the city are the cost. Same pixels before and after.
- Next for frame rate (not built): about 400 single-material meshes per building set and about 740 unnamed props and street objects still draw one by one; merging them across buildings by area would need its own LOD and culling plan.

## What V_29 shipped

- Owner decisions: merge by area; pixel parity is the bar; building walls stay per building (their near/far swap is per building and their materials barely repeat); car wheels keep their own shadows (front wheels steer). Empty hands keep blocking attacks.
- Shadow stand-ins: each 64 m cell's static shadow casters (298 meshes) feed 83 shadow-only meshes, and each car body casts through one stand-in. They live on layer 1, which only the shadow pass sees (`enableShadowLayer`).
- Merge by area: 148 static single-material meshes that share a material inside a cell became 58 draws. Most of the 708 candidates have a material no neighbour in their cell shares, so the visible pass gained little; 128 m and 256 m cells helped at one spot and cost at another, so 64 m stays.
- Measured in iPhone 13 emulation, live, draw calls per render (visible pass / frame with a shadow update), before → after: spawn 740 / 1,118 → 731 / 889; (0, -150) 389 / 608 → 386 / 530; (110, 0) 547 / 793 → 543 / 647; (250, 0) 367 / 537 → 367 / 477. Phones update shadows every other frame, so the average at spawn drops from about 929 to about 810 (-13%). The shadow pass itself at spawn: 378 → 158.
- Pixel parity: 16 frozen shots (4 spots, day and night, iPhone and desktop). At most 61 changed pixels out of a million per shot, all single pixels along ink lines and shadow edges where depth ties break differently. See-through meshes were taken out of the area merge because merging them changed blend order on two glow pieces.
- Memory: about 1 MB for the stand-ins (positions and index only); GPU geometries at spawn 722 → 692.
- Not verified: real phone frame rate (swiftshader frame times are not phone frame times). The owner checks on their phone.

## What V_30 shipped

- Scope from third person: scoping switches the view to first person (free look, pitch ±1.25, mouse lock on desktop) and leaving the scope puts the old view, zoom and pitch back. The rule is `scopeViewStep` (world3d-logic.js), run every frame by `_syncScopeView`, since the scope also drops on reload, a weapon swap or a car. Changing the view while scoped (wheel out, camera cycle) drops the scope.
- Two fingers on a phone: a slow drag (1 px moves, as on 120 Hz screens) did not count as moving, so the foot follow camera kept turning the view under it while the joystick was held. Now any move counts, and a finger that has dragged 4 px (`FOLLOW_PAUSE_TRAVEL_PX`) keeps the follow paused until it lifts. A resting finger still lets the camera follow (V_17 iPad rule). Measured in iPhone 13 emulation: the joystick case went from a 16 rad spin against the drag to the same turn as a solo drag (0.202 vs 0.208 rad).
- Cars: paint panels merge into one mesh and each light pair into one (`mergeMeshList`, world3d-batch.js), in place, so `repaintVehicle3D`, the per-frame light colour and the wreck hide still work. Car view draws at spawn 120 to 94 (all draws 731 to 705), pixel-identical day and night.

## Handoff: V_31 (frame rate, next)

- Building walls by cell were built and measured in V_30, then taken out: each facade has its own texture, so a cell only shares roofs, and a merged cell loses per-building frustum culling. View draws with 64 m cells: spawn 700 to 727, (110,0) 534 to 594, (0,-150) 376 to 413; with 32 m cells about the same as none. Do not retry without a texture atlas.
- Car halos and see-through car parts stay separate: merging them changed the blend order (about 1,000 px at spawn by day).
- Options not built: folding car wheels into the body stand-in (about 48 fewer shadow draws, front-wheel shadows stop turning); a crayon texture atlas (colours are baked into each canvas texture and use repeat wrapping, so it needs a shader change).
- Ruled out: sharing one material through vertex colours (colour is in the texture), `BatchedMesh` (iOS multi-draw support unconfirmed; without it there is no saving), bigger cells (no net gain), walls by cell (above).

## What V_31 shipped (full code and gameplay review)

- Death and safe places: a dead player could press F and board a car, then respawned still sitting in it (fee charged, no teleport). A player who was bleeding or burning could die inside a car, room or ride, which CLAUDE.md calls safe. Now a dead player boards nothing, respawn leaves every place first (`leaveAllPlaces`), and safe places clear bleed, burn and poison (`stepFighter` `safe`). Decision: damage over time stops in a safe place (it does not pause and resume afterwards), so a player who escapes into a shop is really safe.
- Prize video: the world releases the mouse, drops held keys and keeps the player safe while it plays.
- Co-op: only a peer who really holds seat 0 drives a car on your screen. Other co-op trust items (prize proof, room code length, state rate limit, peer cap) are written up in the V_31 review report and not built: co-op is between friends.
- Phones: hidden NPCs move at 5 Hz, puffs and tracers are pooled, health bars redraw on change, the closed dock skips hint rebuilds. Draw calls unchanged (hidden meshes do not draw).

## Handoff: V_32 (from the V_31 review)

- Not built, ranked: CI runs only unit tests (add an e2e smoke job); `World3D._step` is about 1,470 lines (split into on-foot, vehicles, NPCs, pickups, following the `world.combat` pattern); freeze static matrices after `_mergeByArea` (reuse `_moverSkip`); per-frame allocations (palette 3× a frame, critter and toy state copies); `backdrop-filter` on the touch buttons (measure on a real iPhone first); facade kit LRU; co-op trust items above.

## What V_32 shipped (co-op trust + a phone frame-rate meter)

- Co-op trust, rules pure in `js/world3d-mp-logic.js`, run by `js/world3d-mp.js` on one injectable clock (`new WorldMultiplayer(hooks, { now })`, seconds):
  - Prizes: a remote claim counts only if that player's last state (the car's spot when driving) is within pickup reach + 7.5 m of the prize, outdoors (no `interiorId`), at most one every 2 s. The game sends a pickup before that frame's state, so a claim that fails waits up to 1 s for the next state (`_prizeHeld`). The host relays only claims it accepted, under the name from the claimer's state. The world gives the spots through `getPrizeSpot`; no hook means every claim is refused. Decision: 2 s, not 10 s, because a rejected real claim never comes back (no retry), and no player reaches two prizes in 2 s.
  - Room codes: 6 letters from `crypto.getRandomValues` (32 letters, low 5 bits of a byte: no bias). Typed codes still normalise to 6 or fewer, so old 4-letter rooms can be joined; a custom host code counts only at 6.
  - Room size: 6 players with the host. The host answers a 6th guest `{ t: 'full' }` and hangs up, and ignores its packets; the guest leaves with "Phòng … đã đủ người". A guest draws at most 5 others; one silent for 6 s makes room.
  - States: about 30 a second per player (token bucket, burst 15; players send 18). Names change at most once every 2 s; the roster redraws only on a real change.
  - Invite links ask first (`#w3d-invite`, Vietnamese, in the world: the entrance stays wordless). Esc or "Chơi một mình" stays solo. `?room=` is removed from the URL so a reload does not ask again.
  - Not built: a meta CSP (SEC-06). Little gain for a static game with no user HTML, real risk to PeerJS and the video.
- Phone frame rate (B), measurement only: `?perf=1` adds a readout (fps from the median frame, p50/p95 ms, JS ms per frame, draw calls, triangles, pixel ratio, JS heap, which is n/a on Safari) and a "▶ Đo 60s" button. `?perf=bench` starts the bench at once. Pure numbers and the route in `js/perf-logic.js`, overlay in `js/world3d-perf.js` (plain HTML, a developer tool, exempt from the crayon rule). The world calls `perf.beforeStep(dt, frameMs)` and `perf.afterFrame(frameMs, cpuMs)` only when `world.perf` is set.
  - The bench: the same 60 s every run, on wall-clock time (not the clamped dt): 12 s at the spawn turning the camera a full circle, 30 s at car speed round the hotel loop roads, 18 s walking past the park fountain. It locks the pixel ratio at the profile's top for the run so runs compare, and unlocks after. A test keeps every route point on dry, flat ground outside buildings.
  - The bar (owner): a steady 30 fps on an iPhone 15 Pro Max = 95% of frames take 33.3 ms or less (`PERF_BAR`). The card shows the verdict, each part's fps / p95 / 1% low / JS ms / draw calls, a frame-time line with the 33 ms bar, the device line, and a Copy button for the same text. It fits one landscape screenshot.
  - Swiftshader in iPhone 15 Pro Max emulation reads 2.5 fps, 1,210 draw calls on average (1,054 on the street, 1,447 in the park), 194k triangles, JS 24 ms per frame. Only the draw calls, triangles and JS ms carry over to a phone; the fps does not.
- The lucky-cat radar no longer plays its "ting" (`luckyChime` removed; owner request). The HUD still shows the distance.
- Test notes: coop-p2p pauses both worlds during a join (two swiftshader tabs starved the WebRTC handshake past the 9 s join timer, on main too: 51 ms when paused) and cuts the car fuse short (game time runs at 0.1× wall time at 2 fps).

## What V_33 shipped (video prize full screen, prize card on phones, README)

- Any prize with a video (`videoSrc` or `videoKey`) plays in the full-window cinema, in 2D and 3D: `rewardOpensCinema` in `game-logic.js` decides it, and `prizeOpensCinema` uses it. Picture prizes (300, 600) keep their card (owner).
- The reward card fits a landscape phone: under `max-height: 520px` it turns into a two-column grid (picture left, text and Okay right). e2e checks the card and its Okay button stay on screen on iPhone SE and 15 Pro Max landscape, and that the 1000 prize video plays unmuted on top.
- README rewritten from the real counts (Vietnamese first, short English section). Cache bust `?v=37`.

## What V_34 shipped (Cloudflare Pages setup, README redesign)

- Cloudflare Pages: `tools/cf-build.sh` (build), `_headers` (cache rules), `tests/deploy.test.mjs` (25 MiB limit, copied folders, cache rules). Prize video re-encoded 52 MB → 24.7 MB (1080p, 3 Mbps, SSIM 0.974). e2e passed against `dist/`. The owner connects the repo in the Cloudflare dashboard (project `vanvaocity`); links move from github.io once it is live.
- README redesigned as a trailer page (sunset poster + rarity cards, owner's pick C), full Vietnamese, English moved to `docs/README.en.md`. Art is generated from `tools/readme/art.html`.

## What V_35 shipped (Workers config)

- The owner's dashboard created a Worker, not a Pages project, so `wrangler.jsonc` now serves `dist/` as static assets (`vanvaocity`). `npx wrangler deploy --dry-run` read the 81 files fine. Live URL: vanvaocity.elitevanor.workers.dev (blocked from cloud sessions; the owner checks it).

## What V_36 shipped (live links)

- The owner confirmed vanvaocity.elitevanor.workers.dev plays (entrance, 3D city, 1000 prize video with sound). README play links, the English README and `og:image` moved there; a deploy test keeps github.io links out. GitHub Pages still runs until the owner turns it off.

## Baseline bench card (owner, 2026-12-10, live site, v37)

`VanVao bench v37 · iPhone iOS 18.7 Safari · 430×932 @3x · ×1.5 645×1102` (portrait). **ĐẠT.**

| | fps | p95 ms | draw calls |
| :--- | ---: | ---: | ---: |
| Whole run | 50.0 | 26.0 (p50 20.0, 1% low 29.4 fps) | 1259 (max 1902) |
| Standing, looking around | 50.0 | 28.0 | 1012 |
| Main street | 52.6 | 25.0 | 1174 |
| Park | 43.5 | 28.0 | 1604 |

CPU p50 14 ms, p95 17 ms; 196k triangles. Frame p50 (20 ms) is about 6 ms above CPU p50 (14 ms), so part of each frame is spent outside JS (GPU or waiting on the display); that split is an inference, not measured. The park is the weakest segment and has the most draw calls. Headroom to the bar: p95 26.0 vs 33.3 ms.

### Landscape card (owner, same day, live site, v37)

`iPhone iOS 18.7 Safari · 430×932 @3x · ×1.5 1221×511 · v37 · 3225 frames` (landscape, by the canvas). **ĐẠT.** The address bar shows Brave (iOS browsers all run WebKit, so the card reads "Safari").

| | fps | p95 ms | 1% low fps | CPU ms | draw calls |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Whole run | 55.6 | 23.0 | 38.5 | 12.0 | 1371 |
| Standing, looking around | 52.6 | 24.0 | 35.7 | 12.0 | 1460 |
| Main street | 58.8 | 23.0 | 40.0 | 11.0 | 1188 |
| Park | 52.6 | 24.0 | 37.0 | 12.0 | 1647 |

Landscape beats portrait (p95 23.0 vs 26.0 ms) even with more draw calls: the canvas has fewer pixels (1221×511 ≈ 0.62 MP vs 645×1102 ≈ 0.71 MP), which points at pixel cost more than draw calls (inference). One spike above 120 ms at the very start of the run (loading or shader compile, not measured).

## What V_38 shipped (fallback link, bench orientation)

- GitHub Pages stays up as the fallback (owner): one labelled link under the README nav ("bản dự phòng") and in the English README. A deploy test allows github.io only on that labelled line.
- The bench card ends its device line with `dọc` (portrait) or `ngang` (landscape), from the canvas size: iPhones report `screen` in portrait whatever the orientation, and the owner's second card was a portrait copy of the first.
- Cache bust `?v=38`. CLAUDE.md now says any js/css change must bump it, because `_headers` caches js/css as immutable for a year.

## What V_39 shipped (feel: input, driving, combat, co-op; first-use hitches)

Owner's answers: gameplay = combat feel, driving, co-op; smoothness = input feel first, then hitches, then frame rate; phone first (landscape, iPhone 15 Pro Max); code = CI e2e now, the `_step` split in V_40.

- Input (touch stick): before, any push past 5% walked at full speed, so the stick was an on/off switch. Now `stickThrottle` (world3d-logic.js, `STICK_RESPONSE`): a 12% dead zone (a resting thumb stays still), then 30% walk speed rising to full at 60% push; the walk animation slows with it. Keys still give 1. The knob travel follows the drawn ring (41% of its width, read on each touch-down), not a fixed 44 px.
- Driving: `smoothSteer` eases the wheel (full lock in about 0.15 s, back to centre faster), so a tap on an arrow or a key no longer snaps to full lock in one frame. `steerGrip` keeps full turning from 6 m/s to half the top speed, then eases to 70% at top speed (and on nitro); drifting still multiplies on top. Every car starts with the wheel centred.
- Camera shake (`CAMERA_SHAKE`, `SHAKE_KICK`, trauma model, pure): shots by fire mode (sniper 0.34, shotgun 0.28, pistol 0.1, automatic 0.08, beam 0; half when scoped), melee hits, getting hurt, blasts by distance (`blastShake`, none past 22 m), crashes by the speed lost (`crashShake`, none under 3 m/s). The offset is laid on for the draw only (`_render` restores the camera), so the follow lerp never sees it. Reduced motion turns it off. Photo mode has none.
- Hit feedback: a dry tick per frame with hits (`hitTick`, one per frame however many pellets landed) and a two-note ding on a knock-out (`killDing`), synthesized in audio.js. Every hit shoves the target (`flinchPush`: knockback 0.7 m with the hop, melee 0.35, heavy and shotgun 0.22, bullets 0.1) and rocks it back for 0.18 s (`flinchLean`).
- Co-op: remote players and cars now move with their own velocity between states (`trackRemote`, `stepRemote` in world3d-mp-logic.js; cars use their sent speed and heading, people the last two states). A plain chase trailed a car at 30 m/s by about 2.5 m and moved in 18 Hz steps; the unit test now measures under 0.6 m. A jump over 15 m (respawn, fast travel) carries no velocity, and a friend who stops sending stops after 0.2 s of lead.
- Hitches: `warmShaders` (world3d-batch.js) compiles every program once in `start()` with hidden objects shown for the call. Measured in iPhone 15 Pro Max landscape emulation: 6 programs used to link mid-play (driving east and north, first shot); now 36 are linked up front and 0 mid-play (driving, shooting, a car, night). Cost about 150 ms once at the open (swiftshader). Facade kits now stop at `BUILDING_LOD.*.buildBudgetMs` (3 ms phone, 4 ms desktop; one always builds) as well as 4 a frame. Measured kit builds: about 1.2 ms each, at most 2.1 ms (swiftshader CPU).
- Frame rate (PERF-09): no backdrop blur on controls over the 3D view (touch buttons, joystick, steering wheel and stick); fills are a little denser instead. Only the open toy wheel keeps its blur. A test checks.
- CI: an `e2e` job runs `node tests/e2e.cjs` on every PR (Playwright 1.63.0, Chromium installed in the job).
- Not verified: how any of this feels on the owner's phone (feel is taste: owner checks), the real-phone cost of the warm-up and of the blur removal (bench card on the preview link), co-op over a real link with two phones (the unit simulation and coop-p2p cover the code path only).

### Bench card (owner, 2026-12-10, PR preview, v39, landscape)

`iPhone iOS 18.7 Safari · 430×932 @3x · ×1.5 1221×555 · ngang`. **ĐẠT.**

| | fps | p95 ms | draw calls |
| :--- | ---: | ---: | ---: |
| Whole run | 50.0 | 26.0 (p50 20.0, 1% low 33.3 fps) | 1390 (max 2003) |
| Standing, looking around | 47.6 | 27.0 | 1462 |
| Main street | 55.6 | 24.0 | 1186 |
| Park | 45.5 | 27.0 | 1749 |

CPU p50 13 ms, p95 17 ms; 201k triangles. Against the v37 landscape card: p95 26.0 vs 23.0 ms, fps 50.0 vs 55.6, CPU p50 13 vs 12 ms. The canvas was 1221×555 this time vs 1221×511 (about 9% more pixels, the Safari bar was smaller), and it is one run each, so the gap is not pinned on V_39 (inference). Still passes with 7 ms headroom. Worth a second card on the live site after the merge.

### V_39 fix after the owner's play test: look drags while running

Owner: "sometimes I can't drag to move the view when running with the joystick", suspecting the auto-correct. Reproduced in iPhone 15 Pro Max landscape emulation, joystick pushed sideways:
- A second finger that started on a thumb button or inside the joystick's zone (left 42%, bottom half) was dropped: only the canvas started a look. The foot follow camera then spun the view (−4.5 rad during the drag).
- A drag from the canvas worked, but the follow camera resumed the frame the finger lifted and undid most of it (−0.28 of +0.36 rad in 0.7 s).

Fix: a touch that lands on `#w3d-touch` or the hotbar and is not taken by a control (the free joystick, hold buttons and the steering wheel stop its pointerdown) becomes the look drag after `LOOK_ADOPT_PX` (10 px); main.js then fires no tap for it (`isLookPointer`). After a touch drag that moved, the follow camera waits `FOLLOW_RESUME_S` (2 s) before turning the view back. Measured after: drags from the canvas, a button and the joystick zone turn 0.33–0.63 rad, drift after lift ≤ 0.03 rad. e2e checks all three and that the button's tap did not fire. Not verified on the real phone (owner).

### V_39 fix: CI counted 5 clicks for 4 quick taps

The new CI e2e job failed "iphone: 4 quick taps = 4 clicks (5)". Reproduced locally by making every frame take 1 s: the browser's own click for the first tap reached the page 1.26 s after pointerup ran, past the 700 ms window that drops it, so the button counted it as a second click. CPU throttling alone did not reproduce it. The click's `e.timeStamp` equals the pointerup's input time, so trusted clicks are now timed by input time (`tapWindow`, `inputUntil`); clicks sent from code (the zoom guard) still use handler time, since their timeStamp is "now". e2e repeats the 4 taps during 1 s frames. On a phone this only matters after a hitch over 700 ms.

### V_39 fix 2 (owner: "still laggy, especially when the screen starts correcting then the drag is ignored")

Root cause: the stick moves the player relative to the camera, and the foot follow camera turned toward "behind the player" at a fixed 1.4 rad/s for any gap under 2 rad. A stick held off forward keeps that gap open, so the view spun for as long as the stick was held (about 0.5 rad/s measured, running diagonally) and fought every drag: a drag that began on a button turned the wrong way (-0.16 rad for a 120 px drag). Fix: follow only within 0.6 rad of straight ahead, at 2x the gap per second (capped at 1.4): a slight tilt still steers, a sideways push strafes. A finger that just landed off the canvas pauses the follow before it becomes a look drag. Measured after (same repro): no spin between drags, canvas drag +0.78, button drag +0.70. e2e holds a sideways push for 3 s and checks the view stays put. Not verified on the real phone (owner).

### V_39: the first CI e2e runs found four old waits that only held on fast machines

CI is a 2-core runner with swiftshader, far slower than this session. Besides the tap clicks above: (1) the dock wait timed out at 5 s with the card already visible: all 5 s UI waits are now 20 s; (2) the parachute, lucky cat and pole checks slept fixed wall-clock times: they wait on game time (`w.elapsed`) now; (3) the `?perf=1` overlay stayed blank for 30 s: it dropped every frame over 1 s and painted only from kept frames, and the desktop world kept rendering beside the phone pages. The overlay now repaints on every frame (slow frames still stay out of the stats), and e2e stops the desktop world during the phone and iPad section. (4) Stamina recovery (about 2.8 s of game time) missed a 60 s wall-clock cap: the runner fell below 1 fps. Every wait on game progress now has a 180 s cap. The exact starvation did not reproduce here (frames stayed under 1 s), so (3) is inferred from the code and the log.

## What V_43 shipped (map pin, GPS route, radar minimap)

Research: GTA-style sandbox players lean on a custom waypoint plus a GPS line; phones hide the goal chip (V_17), and the phone minimap (68-82 px) drew the whole 720 m city, so the player's arrow and any goal were a few pixels.
- Tap the MeoOS map to pin a destination (tap the pin to remove it; it clears itself within 12 m). A purple route follows the road centre lines (Dijkstra over crossings from `roadSegments`), straight for short hops, boats, aircraft and the parachute. A purple beam and ring stand at the pin. The pin is the HUD goal (desktop chip) ahead of tasks and prizes.
- The minimap is now a radar: 2.6x zoom (about 280 m across), centred on the player, north up; prizes, tasks, street events, friends and the pin stay on the rim when they are off it. The full map is 520 px (was 260) so it is sharp on phones.
- Co-op: a pin is shared with the room (`t: 'pin'`, numbers cleaned and clamped, rate-limited, relayed by the host).
- Tests: `tests/world3d-v43.test.mjs` (frame round-trip, tap/clear, graph connected, route on roads and shortest, radar centre and rim, packet cleaning); e2e taps the map in iPhone landscape; coop-p2p shares and clears a pin.
- Not verified: feel on the owner's phone (radar zoom level is taste: `RADAR.zoom`), the bench cost of the larger map canvases (small: one cached base image, 15 Hz).

## What V_44 shipped (speed feel)

- Driving: the view widens (up to +7°) and the camera pulls back (up to +1.8 m) as a land car or boat nears its top speed, starting at 40% of it with a smoothstep, so city driving looks the same as before. Nitro adds +6° on top (before: a flat +8° jump), capped at +14°. Reduced motion damps it to 35%. Measured in a desktop drive: FOV 58° at 11 m/s, 59.8° at 22 m/s and still rising. Knobs: `SPEED_FEEL`.
- Smoothness (PERF-02, done for buildings): the scene holds 16,456 objects; `updateMatrixWorld` took about 3.3 ms a frame in iPhone emulation, about half composing local matrices. Over 14 s of play none of the 7,929 objects inside the 180 building groups moved, so they are frozen (`freezeStatic`; facade kits too when built). Same session A/B: 3.27 ms before, 2.42 ms after. e2e checks with `frozenAudit()` after driving the whole map. The other ~8,000 objects (cars, NPCs, props, rides) still update: they move or can be knocked.
- Not verified: feel on the phone (taste), the bench gain on the iPhone (expected well under 1 ms).

## What V_45 shipped (warp to a co-op friend)

- Co-op in a 720 m city: a friend who joined spawned far away and had to travel. MeoOS → Co-Op now lists a 🚀 chip per friend; one tap lands you 2.5 m beside them (outside the door if they are in a room, on the ground under them if they fly; never inside a building), with a car you drive coming along unless they are on a roof. The landmark teleport and the warp share `_teleportTo`; both refuse while dead (V_31 rule; the landmark one did not check before).
- Tests: `tests/world3d-v45.test.mjs`; coop-p2p moves the host 85 m away, the guest taps the chip and lands within 4 m.
- Not verified: a real two-phone session.

## What V_46 shipped (daily gift)

- The first open of the 3D world on a new calendar day (the phone's time zone) pays 💵100, then 150, 200, 250 and 300 a day for a streak; a missed day restarts at 100. Confetti and a toast a beat after the world opens. Pure rules in world3d-logic.js (`claimDailyGift`); tests cover month and year ends, DST, a clock moved back and broken saves. e2e checks the first open claims and a second claim pays 0.
- Why: cozy sandboxes keep players coming back with small daily rewards; cash buys guns and armor here.
- Not verified: owner's taste on the amounts (`DAILY_GIFT`).

## What V_47 shipped (`_step` split, agreed in the V_40 handoff)

- `World3D._step` was one 1,500-line method. It is now its 39-line preamble plus 16 calls, one method per numbered part, in the same order. A script did the move (no hand edits inside the parts): the parts share only `inp` and `curPal` (player) and the two light colours (traffic), and `_step` had no early returns, so behaviour is the same. Checks: ESLint `no-undef` clean, unit tests, the same driving trace as before the split (speed and FOV at every sample), full e2e.
- Still long: `_stepPlayer` (341 lines) and `_stepTraffic` (196). Split those next only when a change needs it.

## What V_48 shipped (GPS to any goal)

- Tasks run on a timer, but only the pin had a route. Now the radar always routes to the current goal: the pin, else the active task's target (cyan, like its beam), else the nearest open prize (gold). It replans when the goal changes or the player moves 6 m. e2e checks the route falls back to a task or prize once the pin is cleared.

## What V_50 shipped (time trial with a ghost)

- Task checkpoint races pick random gates, so a time there means nothing next time. V_50 adds one fixed lap on the road square around Sân Đua (start line at (-196, -112), three gates on the other sides, about 450 m, four corners that suit the drift combo). Drive a ground car through the 🏁 line to start; laps run back to back. A finish pays 60, a record 200 more, with confetti. The best lap is saved with its path, and a see-through ghost car replays it on the next lap (Trackmania-style). The next gate is the HUD and radar goal (orange). Leaving the car or the course box aborts.
- Rejected: a countdown standing start (the start line sits on live traffic), an online leaderboard (no server), ghosts in co-op (each player's own record only).
- Owner tuning knobs: `TRIAL_RULES` (cash, gate radius) and `TRIAL_COURSE` in world3d-trial-logic.js.

## What V_49 shipped (drift combo)

- Drift already refilled nitro, but it paid nothing you could see. Now a drift that also turns scores speed x steer x multiplier; the multiplier climbs every 1.5 s (max x4), drifts within 0.7 s chain, and the combo banks as cash (0.4 per point, max 400) on the stunt banner. A crash mid-slide loses it; a crash in the 0.7 s gap after it banks it (coasting into a wall after a good drift felt unfair in the playtest). A live chip shows the multiplier and points. Rejected: scoring the drift angle from the car's slide (the car has no slip model, only a turn boost) and a separate leaderboard (no server).
- Owner tuning knobs: `DRIFT_COMBO` in world3d-logic.js.

## Handoff: V_40

- Owner: play the PR preview on the phone (stick, steering, shooting, a crash, co-op if a friend is around) and run `?perf=bench` in landscape; compare with the V_37 landscape card (p95 23.0 ms, a 120+ ms spike at the start).
- Tuning knobs if something feels off: `STICK_RESPONSE`, `STEER_FEEL`, `CAMERA_SHAKE` / `SHAKE_KICK` (world3d-logic.js), `COMBAT_RULES.flinch*`, `REMOTE_SMOOTH` (world3d-mp-logic.js).
- Next (agreed): split `World3D._step` (about 1,500 lines) into on-foot, vehicles, NPCs and pickups, following the `world.combat` pattern; pin it first with the e2e that now runs in CI.
- Still open: PERF-02 (freeze static matrices), PERF-08 (per-frame allocations), PERF-10 (facade kit LRU), PERF-07, a meta CSP (SEC-06), the real-iPhone check of joystick + drag (V_30).

## Older handoff: V_39 (kept for reference)

Goal: the owner asked for one round on three things: optimize the code, gameplay, and smoothness. Plan it with `product-rounds`; ask the owner first (how-i-work section 2), in one numbered list:
1. Gameplay: what feels missing or annoying when they play (missions, combat feel, driving, progression, co-op)? Ask for 2 to 5 games or moments they like.
2. "Optimize code": cleaner code for future rounds (an `improve` audit, then fixes), or only code that makes the game faster? Mark the audit as the bigger cost.
3. Smoothness: frame rate (the bench already passes), or feel (input lag, camera, stutter on loads, hitches when entering buildings or cars)? Ask where they notice it.
4. Phone or desktop first.

Facts for the plan:
- Bench baseline (portrait) passes: p95 26.0 ms vs 33.3 ms; park is the weakest segment (43.5 fps, 1604 draw calls). Landscape card received (above): p95 23.0 ms, passes. One 120+ ms spike at the start of the run is worth a look for smoothness (first-use hitch).
- Perf candidates, one at a time with a bench card after each: drop `backdrop-filter` on touch buttons (PERF-09); freeze static matrices after `_mergeByArea` (`matrixAutoUpdate = false`, reuse `_moverSkip`) (PERF-02); cut per-frame allocations (palette 3× a frame, critter and toy copies, the `mp.tick` literal) (PERF-08); facade kit LRU + one build per tick (PERF-10); read the canvas size once per frame (PERF-07). Frame p50 is ~6 ms above CPU p50, so look at GPU cost (pixel ratio, shadows, overdraw) before JS.
- Code health leads: `_step` in world3d.js is long (split it); CI runs only unit tests (add e2e to CI); a meta CSP (SEC-06).
- Still open from earlier: the real-iPhone check of joystick + drag (V_30).
- Every PR gets a Cloudflare preview link (bot comment): the owner can bench a PR before merge.

## Older handoff: V_37 (kept for reference)

- The first card (above) passes in portrait. Still wanted: a landscape card, since the game is played that way and a wider view shows more of the city. Perf work is optional while cards pass; if a card fails, start with the park (most draw calls).
- Then one candidate at a time, each re-measured with the bench on the phone: drop `backdrop-filter` on the touch buttons (PERF-09); freeze static matrices after `_mergeByArea` (`matrixAutoUpdate = false`, reuse `_moverSkip`) (PERF-02); cut per-frame allocations (palette 3× a frame, critter and toy copies, the `mp.tick` literal) (PERF-08); facade kit LRU + one build per tick (PERF-10); read the canvas size once per frame (PERF-07). If the card says JS ms is well under 33 while fps misses, the cost is on the GPU: look at pixel ratio, shadows and overdraw first, not JS.
- Still open: the real-iPhone check of the joystick + drag (V_30). A meta CSP (SEC-06). The V_31 handoff's A items (CI e2e, `_step` split).

## What V_51 shipped

- Owner decisions: PvP is the host's switch for the whole room (Co-Op pane, saved as the host's choice). The victim's screen confirms a hit, the same way the shooter finds an NPC hit. Walls and roofs block bullets everywhere (NPC shots too). A PvP hit gives no wanted stars; the victim pays the normal respawn fee and both get a knock-out toast. Player HP doubled to 200, still 10 hearts.
- Owner report: from a roof, a scoped shot at an NPC below never went down (bullets flew flat and skipped anything more than 3 m above or below). Now shots follow the camera's centre ray in 3D (`js/world3d-aim-logic.js`), with a small crosshair at the centre whenever a weapon is in hand.
- Aim order: the body under the crosshair (past the player, in range, in sight), else the soft lock-on (any height up to about 70 degrees, in sight), else the crosshair point. In third person on level ground an empty shot stays flat, as before.
- Kept: heals (+60 at the clinic) and regen scale with the bigger pool; armor perks still add their listed HP. Cars a friend drives are not PvP targets (each screen keeps its cars).
- Not built: damaging a friend's car on their screen, NPCs climbing to roofs, PvP scores.

## What V_52 shipped

- Owner report (screenshot): the lock ring sat on an NPC far from the crosshair and the shot still hit them. The V_23 soft lock-on looked about 29 degrees either side of the camera's facing. Ranged weapons now lock only onto a body within 45 px of the crosshair (80 px on touch), measured on screen so a scope narrows it; anything else gets no ring and the shot goes where the crosshair points. Melee keeps its short close-range lock, and anyone within 3 m in front still locks (in third person they sit below the crosshair).

## What V_53 shipped

- Owner: the V_52 lock radius was still too loose. It is now 20 px with a mouse (about the crosshair's own size) and 40 px on touch.
- Owner: let the third-person view look up to the top of a building. On foot the camera may tilt up to about 49 degrees above level; as it tilts up it slides in toward the player so it never goes under the road or roof they stand on. Vehicle cameras keep the old limit (snapped back on boarding).

- Owner bug: releasing nitro dented the engine. While boosting the speed cap is 1.45x top speed; on release it snapped back to 1x in one frame (about 11.7 m/s lost), and the crash check, which ran on every ground-car frame, read any drop over 7 m/s as a hit. Two fixes: crash damage now needs a real hit (a wall or a prop bump), and above the cap the speed eases down at `NITRO_TAIL_DECEL` (9 m/s²), so the boost tails off over about a second. The general rule: damage comes from collisions, never from a speed change alone.

## What V_54 shipped

- Owner: aiming anywhere from head to toe should show the lock ring. The NPC models stand 2.2 to 2.7 m tall (big heads, hats), but the hit body stopped at 1.9 m, so the top of the head found no one. Each NPC now carries its measured model height (`npc.h`, from its bounding box at setup, 1.9 to 3 m); friends in PvP use the player model's height.
- Owner: a crosshair on the head is a headshot for 1.5x (`HEADSHOT_MUL`). The head is the band from 1.5 m above the feet (`HEAD_Y`, the bottom of the head box) to the top, hat included. It is judged where the camera ray passes closest to the body's axis (`rayAxisY`), so a steep shot from a roof aimed at the chest is not a headshot just because it enters through the top. Only the crosshair itself counts: a lock from beside the body (assist, point blank) or a melee swing is never a headshot. The shot flies to the middle of the head (`aimPointOf`); bullets, pellets, bolts (first link) and beams take the 1.5x on that target only; blasts do not.
- The crosshair turns gold on a head and the damage number shows gold. PvP's damage cap allows the 1.5x.
