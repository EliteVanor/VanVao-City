<p align="center"><a href="https://vanvaocity.elitevanor.workers.dev/"><img src="img/readme-hero.jpg" width="100%" alt="VanVao City: Mèowami 3D Sandbox. Play now in the browser"></a></p>

<p align="center"><a href="../README.md">🇻🇳 Tiếng Việt</a> · <a href="https://vanvaocity.elitevanor.workers.dev/"><b>▶ Play now</b></a> · <a href="https://elitevanor.github.io/VanVao-City/">fallback on GitHub Pages</a></p>

# VanVao City (English)

**VanVao City** is a hand-drawn crayon browser game with two worlds. No install, no account, phone or desktop. The game UI is in Vietnamese.

**The entrance has no words:** five dancing crayon animals wearing a friend's face, and two round buttons.

**🥊 2D arena (yellow button).** Punch, kick, swing a tube light, bonk with a squeaky hammer, or grab and toss the ragdoll (`1`–`5`). Keep pressing to wind up a hit worth up to 4x that sends them flying; hits in the air score ×1.5, and a tap with the hand is a slap. Headshots score ×1.5, combos reach ×2, crits deal ×2 damage in slow motion. Cartoon bruises, no gore. A K.O. sends the soul to heaven and a fresh "văn ngu" drops in, score kept. Five outfits, day and night arenas. Prizes unlock at **300** and **600** points (picture cards) and **1000** points (a video that plays **full screen with sound**). Edit the prizes in game with ⚙️; any prize with a video plays full screen, and picture cards fit a landscape phone.

**🌴 Mèowami City 3D (pink button).**
- **City:** 16 districts and 200 buildings facing their streets; 188 open through their doors (plus 12 walk-in shops), furnished as one of 34 kinds (clinic, nail spa, phở shop, classroom, police post…). Sit, nap, play each room's timing game; 6 buildings have a second floor.
- **54 vehicles:** cars, scooters, police cars, fire trucks, ambulances, taxi, bus, speedboats, yacht, swamp airboat, helicopter and plane, with nitro and drift (chain drifts through the corners to build a combo that pays cash). A **time trial** lap at the race district saves your best lap and races you against its ghost. Traffic keeps right like in Vietnam, every moving car has a driver, and you can land on any roof.
- **Getting around:** parachute out of anything that flies, swim in the sea, warp to 8 landmarks from the MeoOS phone (`P`). Tap the map to **pin a destination**: a purple route follows the streets on the minimap (now a radar around you), a purple beam stands at the pin, and the whole co-op room sees it. Open the game each day for a **daily gift** (💵100, rising to 300 for a streak).
- **Chill:** 8 fishing spots (20 fish, many only at night), 10 butterflies and fireflies, 5 pets that follow you, 4 scenic rides, 4 toys, fireworks, MeoGram photos with 4 filters, and 16 hidden lucky cats (+150💵 each, +3000💵 for all).
- **Taxi shift:** no unlock needed. Carsick, late or thrill-seeking passengers rate your driving 1–5★ (a 5★ ride tips 80% more), and `J` brings your car to the nearest road.
- **Fish that fight back:** pull while the fish is tired, let go while it surges, or the line snaps. Three rods, and a fish buyer on the beach who orders three fish a day.
- **The city at night:** after dark people drift to the lantern street, Saigon and Hanoi, and a night market opens with 14 stalls, one dish each. Taxi passengers change with the hour too: the sleepy one hates the horn.
- **Three-star challenges:** 4 ring courses in the sky for helicopters and planes, 4 buoy courses at sea for boats, one of them between the rocks of Hạ Long. Open MeoOS > Map and tap a course to pin its first gate.
- **City book:** 48 goals in 134 steps, from driving and fishing to making a mess. Every step pays cash, and finished goals give titles to wear, which also sign your MeoGram photos.
- **Photo album:** 24 pictures to take: 14 famous places and 10 moments (a rainbow, a lucky cat, a burning car). The viewfinder tells you when the angle is right, and each picture pays.
- **People with something to say:** passers-by talk about the weather, the hour, the district and you. When it rains, umbrellas open and everyone without one hurries.
- **Goals:** find 3 prizes (the third on the hotel roof plays a full-screen video) to unlock 5 endless mission types with streak bonuses.
- **Combat:** Minecraft-style hearts, armor and stamina over a 6-slot hotbar; 60 pixel-art guns in 6 categories and 6 rarities from two vendors; wearable armor with perks; wanted stars and police; cars that dent, burn and explode; props that fly when rammed. You wake at the respawn point for a 10% fee (at most 💵 100). Rooms, cars and rides are safe. A crosshair sits mid-screen whenever a weapon is in hand: shots follow it in 3D, from a roof down into the street too, and walls and roofs stop bullets. A crosshair on the head turns gold: a headshot does 1.5x damage.
- **Music and weather:** 4 synthesized radio stations (the default Animal Crossing-style station follows day, sunset, night and rain), 5 weather modes, and a rainbow after the rain. All sound is generated in WebAudio: no audio files, no voices.
- **P2P co-op:** up to 6 players with a 6-letter room code; invite links ask before joining. Friends see each other drive, ride along, glide, swim, shoot and fall. Prizes count for the whole room, and claims are checked against where the player stands. Far apart? Tap **🚀 a friend's name** in Co-Op to land beside them. The host can switch on **⚔️ PvP** so friends can shoot each other (no wanted stars).

**Controls:** `WASD` move / drive / fly · `Shift` sprint, nitro, descend · `Space` jump, drift, climb · `F` interact · `G` passenger seat · `H` horn · `J` call my car · left mouse attack · right drag look, right click scope · `1`–`6` hotbar · `R` reload · wheel zoom (all the way in = first person) · `C` camera · `Q`/`E` toys · `K` photo · `P` MeoOS · `Esc` close. Touch screens get a floating joystick (full push sprints), pinch zoom and context buttons.

**Developers:** see the 🛠️ section of the [Vietnamese README](../README.md#dev). Deploys go to a Cloudflare Worker: build `sh tools/cf-build.sh`, deploy `npx wrangler deploy` (`wrangler.jsonc` serves `dist/`). `npm start`, `npm test`, `node tests/e2e.cjs`, `node tests/coop-p2p.cjs`. Add `?perf=bench` to the URL to run the 60-second frame-rate bench on a real phone. Built with Matter.js, three.js, PeerJS and the Pangolin font. MIT License.
