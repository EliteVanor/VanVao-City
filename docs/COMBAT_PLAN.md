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
- Co-op: no PvP for now; friends see weapons, hits, explosions and deaths; each screen keeps its own NPCs.
- Rooms are safe zones (no attacking inside).

## Gun design (V_24)

- Style: reverse-engineer the Pixel Gun 3D look, not its models. Copy the style only: chunky low-poly blocks, oversized barrels, magazines and scopes, short stubby proportions, glossy saturated colors with flat shading, glowing energy parts (cores, coils, tips), clean dark outlines. Not crayon. Every gun is our own design: never trace or rebuild a specific Pixel Gun 3D weapon (their art is copyrighted; repo rule: no copyrighted images).
- Each of the 60 guns gets its own recipe built from shared parts (body, barrel, stock, magazine, scope, grip, muzzle, decoration) with its own colors and a theme that matches its name (the shark cannon has a shark mouth, the candy SMG has candy stripes). Rarity adds a glow and trim: Common none, Uncommon green, Rare blue, Epic purple, Legendary gold, Mythical a pulsing rainbow edge.
- One model is used everywhere: held in the hand, turning in the shop detail panel, and drawn once to a small icon (offscreen render, cached) for shop cards, the weapon chip and the V_25 hotbar.
- Tune the look in screenshots: guns read clearly at hotbar size and in the hand from the default camera. Keep the triangle count low on phones (measure with `renderer.info`).

## Armory shop (V_24)

- Replaces the text list. Pixel Gun 3D armory layout: 6 category tabs; a grid of cards (gun icon, name, rarity color, price, owned / equipped mark); a detail panel with the gun turning slowly, 5 stat bars (damage, fire rate, capacity, mobility, range, 0-100), its attributes, and Buy / Equip / Ammo buttons. On phones the detail panel is a bottom sheet.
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
