# Improvement rounds log

One entry per round, newest first. Read it before a round, so nothing is researched or built twice.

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
