# Combat and mobile controls plan (V_22 to V_25)

The owner's decisions, so any later session (or a scheduled run) can continue without asking again.

## Rounds

| Round | Content |
|---|---|
| V_22 | Stop iPhone double-tap / pinch zoom of the page. Gangstar-style thumb controls (touch only). |
| V_23 | Core combat: player HP + armor bars beside the square minimap, punch, lightning rod, about 12 starter guns (one per fire mode), NPC fight / flee, death effect, wanted stars, the gun vendor, the player spawn point. |
| V_24 | The full arsenal: 6 categories x 10 guns = 60, scope mode, attributes, rarity, shop stats. |
| V_25 | Vehicles: dents, white then black smoke, fire, explosion, wreck respawn; small street props (vendor carts, chairs, stools, traffic lights, signs, bins, kiosks) knocked flying by a car and reset later; police shooting; co-op sync. |

Each round ships on its own branch `V_<x>-<desc>`, verified (npm test, e2e, coop-p2p, screenshots) and merged with `merge_method=rebase`.

## Mobile controls (V_22), from the owner's Gangstar Vegas screenshots

- Clear, sharp, flat shapes. Not crayon, not childish. Touch controls are exempt from the crayon rule.
- Buttons: see-through light circles (white about 20%), thick white rim (about 60%), white pictogram glyphs with a soft dark edge. Inline SVG icons, no emoji, no text on the buttons, Vietnamese aria-labels.
- Joystick: floating; it appears where the left thumb lands on the left half. See-through ring plus a bright white thumb ring.
- Right cluster: one big action button with smaller buttons in an arc around it. Counts sit in a corner badge.
- Driving: left / right arrow circles bottom left, gas and brake bottom right, nitro and drift near them.
- Scope: thumb controls only. HUD chips, side dock and minimap keep their look. No opacity slider for now.

## Combat (V_23 to V_25)

- Death (NPC and player): the body crumbles and squashes down while turning grey-black, then vanishes in a small puff of smoke. A dead NPC is replaced elsewhere after about 30 s. The player respawns at the spawn point, loses 10% cash (at most 100), wanted cleared.
- Bleeding is an attribute (damage over time). Below 30% HP the player gets an adrenaline speed boost.
- HP refills to 50% after 5 s without damage. Food from shops heals; an armor vest is sold at the police posts.
- Weapons: Pixel Gun 3D mechanics, our own names, models and sounds (blocky pixel-style guns). Categories Primary, Backup, Melee, Special, Sniper, Heavy, 10 each. Punch is Melee, the lightning rod is Special (bolt about 12 m, stuns 2 s, chains to 1 more target).
- Fire modes: automatic, single, burst, charge, shotgun spread, beam, rocket (area). Magazine, reload time, reserve ammo bought at the vendor; reload button on touch; auto-reload when empty.
- Attributes (1-2 per gun): area damage, piercing, burning, poison, bleeding, stun, slow, ricochet, homing, knockback, lifesteal.
- Shop: bars for damage, fire rate, capacity, mobility, range (0-100). Rarity Common to Mythical sets price and glow. No level locks.
- Scope: right click on desktop, a scope button on touch; zoom 2-8x with an overlay, steadier aim, slower movement.
- Loadout: six slots, one per category; keys 1-6 on desktop, tap the weapon chip on touch. Hit marker and floating damage numbers.
- Gun vendor: a mysterious character (hood, shades, lantern-lit kiosk at the edge of the playground park, whispered lines), dark skin tone. No stereotype caricature.
- NPC temperament: about 60% flee, 30% fight with fists, 10% armed; police always fight back, armed when wanted; job shifts the odds.
- Wanted: attacks add stars; 1 star: police on foot fight and police cars chase; 3 stars: police shoot.
- Vehicles (V_25): dents, smoke stages, fire, explosion 4 s after the engine reaches 0, blast about 6 m, the driver is hurt too, the wreck respawns at home after 30 s with nobody near.
- Smashable props (V_25): a car that hits a small prop knocks it away (impulse from the car's speed, tumbling, no explosion) and loses a little speed; the prop stops blocking, then returns to its spot after about 60 s with nobody near. Big things (buildings, walls, poles of power lines) stay solid.
- Bars: NPC and vehicle bars show for a few seconds after a hit only.
- Co-op: no PvP for now; friends see weapons, hits, explosions and deaths; each screen keeps its own NPCs.
- Rooms are safe zones (no attacking inside).
