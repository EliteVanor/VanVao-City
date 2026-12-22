# Improvement rounds log

One entry per round, newest first. Read it before a round, so nothing is researched or built twice.

## Round 2, second part (Dec 21 to 22 2026): V_73 to V_77

**Built**

- V_73 (PR #78): photo album with 24 pictures to take. People talk about what is going on and carry umbrellas in the rain.
- V_74 (PR #79): 20 kinds of fish, some only at night. Big ones fight back. Three rods and a fish buyer on the beach.
- V_75 (PR #80): a night market with 14 dishes, a crowd that follows the hour, three night moods for taxi passengers.
- V_76 (PR #81): the 2D arena. A tap slaps, holding winds up to 4 times the damage, hits in the air pay more, a short stop on big hits, records.
- V_77 (PR #82): 8 star courses, rings in the sky and buoys at sea. New plan for rounds 3 to 20, with player types, similar games and tools.

**Measured**

- `_step` 1.65 ms on average with the night market open (V_75). The 2D frame draws in 0.19 ms (V_76).
- Star courses: 2 to 3 draw calls. Hạ Long as a whole: 654 to 753, the heaviest spot seen so far.
- An autopilot with the real vehicle physics finishes all 8 courses with no wall hit, at the same time at 30 and 60 fps.

**How much fits:** six versions fit in round 2, then the owner's 5-hour usage limit ran out at 23:19 UTC. The limit is shared with two other sessions.

**Learned**

- Counts written into tests (14 fish) broke two later versions. Tests now read the number from the table.
- One course gate stood inside a rock, and the autopilot did not notice, because rocks do not stop boats. A picture showed it. The test now checks the map too.

**Not checked**

- A real phone and the live site, for all five versions.
- The co-op test ran on V_72 and V_76, not on V_73 to V_75 one by one.

## Round 2 (Dec 21 2026): V_72, the city book and phone speed

**Built**

- City book (MeoOS > Sổ Tay): 44 goals in 121 steps. Each step pays cash, a finished goal gives a title. The title signs your photos.
- One draw for crayon fills: 32 scribble layers in one texture array, the colour sits in the vertices, so parts of any colour merge.
- People, street props and small scenery merge into fewer meshes.
- Half the frame rate while MeoOS is open, or after 60 s without input.
- The picture gets sharp again when fewer pixels do not help (a phone held at 30 fps by Low Power Mode).
- A finger that iOS loses without a word is let go as soon as another finger moves.
- The end-to-end test runs in three parts side by side. README cards redrawn (200 buildings, 54 vehicles, 5 stars).

**Measured** (phone profile, average draw calls per bench segment, before and after)

| Segment | Before | After |
|---|---|---|
| Spawn | 615 | 409 |
| Street | 595 | 435 |
| Park | 773 | 515 |

Pictures from the same spots: 0.12% of pixels or fewer differ clearly. The end-to-end parts took 381 s, 363 s and about 6 minutes side by side on 4 cores (the one job took 28 to 60 minutes in CI).

**Not checked**

- A real phone. Draw calls are not frame time: only a `?perf=bench` card shows what this gives. The lost-finger fix is proven with made-up touch events, not with the real iOS fault.
- The live site.

**Ruled out**

- One texture layer per colour: 256 layers filled up and merges were lost.
- Merging the night glow boxes further: only 1 to 3 per building are left, in different colours.

## Round 1 (Dec 21 2026): V_70, PR #76

**Research** (search summaries, not read in full; player counts and quotes not verified)

- Taxi side jobs are a favourite in open-world games: [PC Gamer on Watch Dogs 2](https://www.pcgamer.com/au/why-i-love-being-a-san-francisco-taxi-driver-in-watch-dogs-2/), [Motor Town reviews](https://vaporlens.app/app/1369670/motor_town_behind_the_wheel.md).
- Jobs work better when passengers have a personality: [Cloudpunk review](https://uk.finance.yahoo.com/news/cloudpunk-review-delivers-goods-120055727.html).
- Phone players complain most about lag, heat and touch controls: [Warzone Mobile](https://charlieintel.com/call-of-duty/warzone-mobile-play-store-rating-suffers-major-drop-after-android-performance-issues-313208), [GTA San Andreas on Netflix](https://gamebrain.co/game/gta-san-andreas-netflix).

**Built**

- Taxi shift: works before the 3 prizes. Passengers have moods, rate the ride 1 to 5 stars and tip.
- Call my car (J, or MeoOS > Map).
- The entrance fetches the 3D world's modules in the background.
- Fixes: the MeoOS tab row on landscape phones, and a stale map frame in the co-op test.

**Measured**

- Loading the world's modules with 150 ms added per file: 716 to 765 ms before, 16 to 29 ms after.

**Not checked**

- A real phone, and the live site (the cloud session cannot open it).
- `docs/img/readme-cards.jpg` still shows old numbers (180 buildings, 32 vehicles).

**Ideas for next time**

- Redraw the README cards (`node tools/readme-art.cjs`).
- Known open issue: touch input can freeze on iPhone. `?touch=1` shows each finger and its role.
