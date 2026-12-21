# Plan for rounds 2 to 9

One plan for all the rounds left (Dec 21 22:25 UTC to Dec 23 16:00 UTC). The owner asked for round 2 to start early and for bigger rounds, so every round moved up one slot and round 8 is new. Each round builds on the one before it. Read this file and `docs/rounds-log.md` before a round. After a round, update the status table and write down what changed.

```
 V_72 City book ──stats, goals──▶ R3 Driving ──stars──▶ R4 Garage ──your car──▶ R5 Kitchen
 + phone speed                     challenges              + upgrades               + delivery
      │                                │                       │                        │
      │                                └───── courses ─────────┤                        │ dishes
      │                                                        │                        ▼
      │                                                        │                 R6 Neighbours
      │                                                        ▼                  + your home
      ├──every later round adds its own goals──────▶ R7 Co-op party                   │
      │                                                        │ games                  │ residents
      │                                                        ▼                        │
      └───────────────────────────────────────────▶ R8 Tet festival ◀─────────────────┘
                                                      and stories
                                                               │
                                                               ▼
                                                    R9 Polish and balance
```

The arrows mean "the next round uses this". V_72 comes first because every later round writes to the city book and spends the frame time it frees. R7 comes late because it turns finished solo systems into group games. R8 is the show that puts all of it in one event. R9 adds nothing big.

## Status

| Round | Start (UTC) | Branch | Main part | Status |
|---|---|---|---|---|
| 1 | done | `V_70-taxi-moods-call-car` | Taxi shift, call my car | merged Dec 21, PR #76 |
| 2 | Dec 21 22:25 | `V_72-city-book` | City book, phone speed, touch freeze, faster CI | PR #77 |
| 2, extra | | `V_73-photo-album` | Photo album, street talk, umbrellas | building |
| 2, extra | | `V_74-fishing-night` | Fish fights, rods, fish buyer, night fish | building |
| 2, extra | | `V_75-night-life` | Night market, crowd by the hour, night passengers | building |
| 2, extra | | `V_76-punch-feel` | 2D arena: slap, wind-up, air hits, hit stop, records | building |
| 3 | Dec 22 03:10 | `V_x-street-challenges` | Drift boost, 3-star driving challenges | planned |
| 4 | Dec 22 08:10 | `V_x-my-garage` | Own, upgrade and paint cars | planned |
| 5 | Dec 22 13:10 | `V_x-street-kitchen` | Cook and deliver Vietnamese food | planned |
| 6 | Dec 22 18:10 | `V_x-neighbours` | Residents, favours, a home | planned |
| 7 | Dec 22 23:10 | `V_x-party-games` | Co-op group games | planned |
| 8 | Dec 23 04:10 | `V_x-tet-festival` | Tet festival and short stories | planned |
| 9 | Dec 23 09:10 | `V_x-polish` | Fixes, balance, docs | planned |

A round takes the next free version number when it starts. That is why later rounds are named R3 to R9 here: a round that finishes early ships an extra version.

## How much fits in a round

Measured in round 1 (V_70): one feature with its rules, screen, sounds, unit tests and e2e checks took about 45 minutes to build. CI's e2e job takes 28 to 60 minutes.

- A round has 5 hours. CI, local e2e, co-op and one repair take about 1.5 hours of it.
- That leaves about 3.5 hours, so about 4 pieces the size of V_70. This is an estimate from one round. Correct it in the log after round 2.
- Each round below has a main part (2 to 3 pieces), a second part (1 piece) and a speed or repair part (half a piece).
- **Early? Keep going.** Take the next item from "If time is left" below until 90 minutes before the next round. The owner wants the rounds to use most of the usage limit, and an idle slot wastes it.
- Late? Cut from the bottom of the round's list, and move the cut item to the next round's list. Never cut tests.
- Nobody can read the usage limit from inside a session. The owner said 45% on Dec 21 22:23 UTC. If a round is refused for usage, the next one starts from the log.
- Stop building 90 minutes before the next round starts. That time is for CI and the merge.

## What the plan is based on

What the game has: 16 districts, 200 buildings, 54 vehicles, 60 guns, 5 task types, 3 street events, one time trial, and co-op for 6. What it lacks:

1. **No thread.** Each activity pays cash and ends. Nothing shows what you have done or what is close.
2. **Cash has little use.** The 60 guns cost 102,550 in total. After them there is almost nothing to buy. Paint costs 80. You cannot own or improve a car.
3. **Driving has one course.** The drift combo pays cash, but it does not make the car faster.
4. **People have no memory.** Workers and residents say lines, but they do not know you.
5. **Co-op shares the city, not a goal.** Friends can meet, but there is no game to start together.

What other games do (code read in their public repos, ideas only):

| Source | What it does | What we take |
|---|---|---|
| [folio-2025](https://github.com/brunosimon/folio-2025) (MIT) | 35+ short, funny goals in steps (1, 10, 100, 1000). 30 speed lines. A small camera roll spring (damping 4, pull 100) | The shape of the city book. The lines and the roll |
| [SuperTuxKart](https://github.com/supertuxkart/stk-code) (GPL: no code copied) | A skid charges for 1.0 s, then 3.0 s. Letting go gives a boost of 4.5 or 6.5 m/s for 3 or 4 s | Two charge levels. Our own numbers |
| [racing-game](https://github.com/pmndrs/racing-game) (MIT) | A boost bar that changes color as it empties | The bar |
| three.js [`BatchedMesh` report](https://github.com/mrdoob/three.js/issues/28776) | 30 to 50% slower than merged meshes in that test | Keep our merged meshes. Do not switch |

From search summaries only (the pages were blocked here, so not verified): 3-star speed traps and danger signs in Forza Horizon 4 ([walkthrough](https://www.trueachievements.com/game/Forza-Horizon-4/walkthrough/3)), the praise for a Vietnamese pho shop game ([VietNamNet](https://vietnamnet.vn/en/internet-goes-wild-for-virtual-pho-shop-that-doesn-t-exist-2459261.html)), visible patience timers in order games ([paper](https://www.kmjn.org/publications/OrderFulfillment_FDG19-abstract.html)), daily-chore fatigue in Animal Crossing and Stardew ([PC Gamer](https://www.pcgamer.com/au/ooblets-counters-the-daily-grind-fatigue-found-in-stardew-valley-and-animal-crossing/)), and friends joining by link without an account ([GameBrief](https://www.gamebrief.net/blog/browser-games-to-play-with-friends-2026)).

## Shared parts

These keep the rounds compatible. The round that builds a part owns its shape. A later round may add to it, but does not change it.

| Part | Built in | Shape | Used by |
|---|---|---|---|
| Stats and goals: `js/world3d-progress-logic.js` | V_72 | `world.note(stat, n)`, tables `STATS` and `GOALS`, saved as `w3d-progress` | all |
| Challenges and stars: `js/world3d-challenge-logic.js` | R3 | `{ id, kind, x, z, goals: [1★, 2★, 3★] }`, `starsFor(challenge, result)`, saved as `w3d-stars` | R4, R7 |
| Your cars: `js/world3d-garage-logic.js` | R4 | `{ carId: { paint, engine, grip, nitro } }`, `tunedSpec(spec, owned)`, saved as `w3d-garage` | R5, R7 |
| Orders: `js/world3d-kitchen-logic.js` | R5 | `{ dish, steps, patience }`, `stepOrder`, `rateOrder` | R6, R7 |
| Friendship: `js/world3d-neighbour-logic.js` | R6 | `{ residentId: { hearts, lastDay } }`, saved as `w3d-neighbours` | R8 |

Rules for every part:

- The rules are pure and unit tested. The runtime is its own file, like `js/world3d-combat.js`. `js/world3d.js` has 8,399 lines: add one call to the `_step` list and hooks, not the system itself.
- New world files go in `WORLD_MODULES`. Saved data is checked by type on load, and tables fed by a save have no prototype.
- Each round adds 5 to 10 goals to `GOALS` for what it ships.
- Each round adds one co-op answer: what a friend sees, and who owns the state.
- Money always goes through `earnCash` and `spendCash`.

## Limits every round keeps

- iPhone 15 Pro Max: 95% of frames at or under 33.3 ms. The last bench cards show 23 to 27 ms. Only the owner's phone can confirm this.
- Draw calls in iPhone emulation: no more than round 2's measured number, plus 20 for each round.
- No new shader linked during play, no idle fetches, no new asset over 300 KB, no voices.
- Phones get no new permanent button. New actions use the existing action button, the dock or MeoOS.
- Every new screen is checked in phone portrait, phone landscape and PC.

## Round 2: V_72, city book and phone speed

Goal: the game remembers what you did, and phones get spare frame time for the rounds after it.

1. **Stats and city book.** `world.note()` counts: meters driven, walked and flown, drifts, stunts, fares, fish, cats, rooms visited, districts seen, props smashed, friends met. MeoOS > Sổ (the Dex tab grows, no new tab) shows about 40 goals in steps with a progress bar and the three closest goals first. Some are jokes. Rewards: cash and titles.
2. **Phone speed.** Measure draw calls and `_step` time per bench segment. The park is the weakest one, so start there. Then rest the frame rate when nothing moves and nobody touches (menu open, page idle), and check the adaptive resolution steps. Keep a change only if the numbers improve.
3. **Touch freeze on iPhone.** Go through every path that can leave a finger owned: pointer capture lost, `pointerleave` with no buttons, a dialog opening, the app switcher. Write a test for each. It cannot be proven here without a phone, so the log says so.
4. **Faster checks.** Split `tests/e2e.cjs` (2,539 lines, one job) so CI runs its independent parts side by side. Every check still runs. Every later round gets this time back.
5. Redraw the README cards.

Done when: goals survive a reload and a save code, the draw calls in the park go down, and CI's e2e takes less time than V_70's run.

## Round 3: street challenges

Goal: driving across the city is a game, not travel. Needs: the city book.

1. **Drift boost.** A drift charges in two levels, shown by spark color and a tick. Letting go pays an instant push that fades out. A crash loses it. The V_49 combo stays and still pays cash. The top speed cap and nitro rules stay the same.
2. **Challenges, 3 stars each.** Speed traps, danger signs (jump distance), drift zones, and 2 more time trial courses with ghosts. About 24 in total, at least one in each district. Best results stay on the map, and the GPS can lead to one.
3. **Smash boards.** 30 boards in odd places (roofs, alleys, the pier). Each pays once. Every 5 make beacon travel or call-my-car better.
4. **Feel.** Speed lines near top speed (one instanced mesh) and a small camera roll on hard landings. Off with reduced motion.

Done when: every challenge can be finished with a stock car (a test drives or computes each one), and the boost feels the same at 30 and 60 fps.

## Round 4: my garage

Goal: cash and stars have a use. Needs: stars from round 3.

1. **Own cars.** Gara Độ Xe and Gara Turbo sell about 12 models. A bought car is yours, is saved, and is the one that call-my-car brings.
2. **Upgrades.** Engine, grip and nitro, 3 levels each. Level 3 needs stars, not only cash. Handling changes stay small (up to about 15%), so challenge goals stay fair.
3. **Paint and extras.** Paint is saved per car (80 as today). Add stripes, a roof sign, underglow and a horn. Friends see them in co-op.
4. **Prices.** First check real income per 10 minutes for tasks, taxi and challenges with a script. Then set prices so the first car takes about 20 minutes and a full garage many hours.

Done when: a bought, painted, upgraded car survives a reload, a wreck and a co-op session, and all challenge goals still hold.

## Round 5: street kitchen

Goal: a job that feels Vietnamese and is good for a 3-minute phone session. Needs: your car, the city book.

1. **Cook and serve.** A shift at a pho shop, a banh mi stall or a cafe that already exists (10 restaurants, 17 bakeries, 14 cafes). Guests show an order and a patience ring. You tap the steps in order: noodles, meat, herbs, broth. 3 minutes a shift, orders come faster, no empty waiting.
2. **Delivery.** Some orders go out. Drive the food in your own car. Smooth driving keeps the soup in: this reuses the taxi ride rules.
3. **Tips and growth.** Stars per shift, better tools and new dishes for cash. About 9 dishes.
4. **Two cooks.** In co-op a friend can join the same kitchen. The host owns the orders.

Done when: a shift works with one thumb in phone portrait and with a mouse, and a wrong step costs time but never blocks the shift.

## Round 6: neighbours

Goal: a reason to come back tomorrow. Needs: dishes, fares, challenges, the garage.

1. **12 residents** with a home, a daily place, a taste and lines that change with friendship (5 hearts). Pure names, as the NPC rule says.
2. **Favours.** Up to 3 a day, made from what exists: bring a dish, a ride home, win a challenge, find a cat, a photo. A missed day costs nothing.
3. **Your home.** Buy one of 3 existing homes. Place about 20 pieces of furniture on fixed spots, park your cars outside, show your trophies. Friends can visit.

Done when: a new player finishes a first favour in under 5 minutes, and a changed clock gives no extra favours.

## Round 7: party games

Goal: friends press one button and play together. Needs: courses, cars, the kitchen.

1. **Party board.** The host picks a game in the Co-Op pane, everyone gets a 10 s call, then a warp and a countdown. Rules run on the host, like the street events.
2. **Games.** Race on a round 3 course, car football in the stadium, tag, and the kitchen rush as a team. 2 to 6 players, 2 to 4 minutes, a podium at the end.
3. **Alone too.** Races can use ghosts or traffic drivers, so the round also helps solo players.

A player who leaves, joins late or loses the link never blocks a game. Done when `tests/coop-p2p.cjs` plays one full round of each game with two tabs.

## Round 8: Tet festival and stories

Goal: one big event that uses every system. Needs: residents, party games, the kitchen.

1. **Tet on Đường Hoa.** A flower street with kumquat and peach trees, banners, lion dance and market stalls, built from merged meshes and drawn only near it. On from MeoOS any day, and by itself around Lunar New Year.
2. **Festival games.** Lion dance rhythm, li xi hunt, banh chung wrapping (the kitchen rules), a boat race. Fireworks at the end, shared in co-op.
3. **Stories.** 4 residents get a short story of 4 to 5 steps made from existing jobs, with choices in the talk bubble and a small lasting change in the city.

Done when: the festival costs nothing when it is off or far away, and every story can be finished from an empty save.

## If time is left

In this order. Any round may take the first one still open, and marks it here.

1. ~~Day and night that change who is out and what the taxi passengers want.~~ Done in V_75, plus a night market with 14 dishes (round 5's kitchen can deliver to it).
2. ~~A photo album.~~ Done in V_73: 24 pictures, places and moments.
3. Boats and planes get their own challenges (rings in the sky, buoys at sea).
4. ~~More fish and night fish, a bigger rod, and a fish buyer at the pier.~~ Done in V_74, plus a fight with every fish that is not common.
5. ~~More lines and habits for the 160 people on the street.~~ Done in V_73: talk about now, umbrellas in the rain.
6. ~~A second look at the 2D game.~~ Feel done in V_76 (slap, wind-up, air hits, hit stop, records). Still open: one new prize animation.
7. Move finished systems out of `js/world3d.js`, one at a time, behavior pinned by tests.

## Round 9: polish

Goal: main is steady when the owner comes back. Starts nothing after 11:00 UTC. Everything is merged or handed over by 16:00 UTC.

1. A review of all the code from V_70 to R8, and fixes for what it finds.
2. One full play-through from an empty save and one from an old save, on phone and PC sizes.
3. Prices and goals, checked together with the income script from round 4.
4. Phone numbers against round 2. Undo what cost too much.
5. README, screenshots, `CLAUDE.md`, and a summary: what is new, what to try first, what is open.

## Risks

- **Too much on the screen.** Eight rounds can bury the city. Each round reuses the dock, MeoOS and the action button. R9 removes what nobody needs.
- **Nobody has played it on a phone.** Tests here cannot judge fun, heat or touch. A bench card and 10 minutes of play from the owner after V_72 or R3 would change this plan more than any research.
- **A late round.** Rounds 3 to 8 each work without the next one. If one slips, merge what is done and move the rest.
- **Another session on this repo.** Check open PRs and recent branches first.

## Not doing, and why

- `BatchedMesh`, WebGPU or a new engine: big risk, and the numbers above do not support it.
- An online leaderboard or accounts: the game has no server, and it would need one.
- More districts or guns: the city needs more to do in each place, not more places.
