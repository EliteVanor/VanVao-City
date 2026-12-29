# Check rounds (Dec 29 to 30 2026)

The owner, Dec 29: "Split the work to rounds until this time tmr, 2.5 hours per round", and "The ultimate goal for this round is as said: do a review, inspection, optimize the test and performance". So: no new features. A round that finds its area clean says so and ends early.

| Round | Starts (UTC) | Area |
|---|---|---|
| 1 | Dec 29 03:56 | Links, test speed, redundant code, joining a friend. Done: V_126 |
| 2 | 06:26 | Our own code per frame on a slow phone. Done: V_127 |
| 3 | 08:56 | Do the tests catch mistakes, and why is the phone part slow in CI. Done: V_128 |
| 4 | 11:26 | Co-op: messages said once, leaving and coming back, a full room. Done: V_129 |
| 5 | 13:56 | Opening time, and memory over a long session. Done: V_130 |
| 6 | 16:26 | What the graphics chip draws, everywhere, with the same picture. Fewer draws also help slow phones most (round 2). A friend close by is 47 draws (round 4), more than half of them shadows |
| 7 | 18:56 | Play every activity to the end and quit it halfway |
| 8 | 21:26 | Code review: logic written twice, untrusted input, stale docs |
| 9 | 23:56 | Screens, browsers, keyboard, touch and controller |
| 10 | Dec 30 02:26 to 03:56 | Everything once more against V_125, and the report |

# Plan for rounds 2 to 20

One plan for every round from Dec 21 2026 to **Dec 25 2026, 19:00 UTC (11 AM in Vancouver)**. A round starts every 5 hours. Each round builds on the ones before it.

**The owner's direction, Dec 22 (this comes before everything below):** "the game is getting too laggy. I want it to be extremely smooth, lightweight, best gameplay and feel." The lag shows most on a **laptop**. The **2D game is not touched**: every change stays in the 3D city (the one exception is the shared `?v=` number in imports).

What that changed in this plan:

- Every round now ends **as light as it began, or lighter**, measured on the laptop view first (`tools/measure.cjs`).
- Half of every round is speed or feel. A round adds one new thing, not two or three.
- Round 5 is about laptops and load weight. Round 6 is driving and walking feel, with a small garage. Round 8 is "no hitches" (rescue jobs moved to "If time is left"). Round 11 is laptop controls (plan review 2 moved it up from 17).
- All 2D work is out: the ladder, the new prize animation, the 2D files in the load work.

How to use this file in a round: read "Every round, in order", then your round's section, then "Limits". The section names the functions to change, the numbers to start from and the checks to pass. Where this file and a scheduled message differ, this file wins.

```
 SMOOTH AND LIGHT        FEEL                    ONE NEW THING                    TOGETHER
 ────────────────        ────                    ─────────────                    ────────
 V_86 laptop view ─────▶ R6 Drive and walk ────▶ R7 Kitchen ─dishes─▶ R12 Neighbours ─▶ R13 Stories
      │ budget                │ + small garage        │                   │
      ▼                       │                       ▼                   ▼
 R5 Light everywhere          │                  R10 Party games     R16 Home and friends
      │ far city, load        │                       │ lobby
      ▼                       │                       └──▶ R17 Table games
 R8 No hitches                │                  R9 Noel ─festival parts──▶ R15 Tet
      │ long frames, memory   ▼                  R14 Camera studio
      │                  R11 Laptop controls
      ▼
 R18 Code health ──▶ R19 Polish and balance ──▶ R20 Hand over
```

An arrow means "the next round uses this part". The left column comes first: it sets the budget that every round to its right must keep. R9 comes before R15 because Tet reuses the festival parts that Noel builds. R9 ships on Dec 23, before Christmas. Tet 2027 is on February 6.

## Status

| Round | Start (UTC) | Name | Main part | For whom first | Status |
|---|---|---|---|---|---|
| 1 | done | taxi | Taxi shift, call my car | adults, short sessions | PR #76 |
| 2 | Dec 21 22:25 | city book and more | V_72 book, V_73 album, V_74 fishing, V_75 night, V_76 arena feel, V_77 sky rings | all | merged, PRs #77 to #82 |
| 3 | Dec 22 03:10 | `easy-start` | First five minutes, comfort settings, controller, install | new players, 50+, kids | shipped, V_78 to V_81 |
| 4 | Dec 22 08:10 | `street-challenges` | Drift boost, 3-star driving | teens, drivers | shipped, V_82 to V_85, and V_86 smooth on a laptop |
| 5 | Dec 22 13:10 | `light-everywhere` | City in a few draws, no freeze at the start, lighter view for phones | laptops, then cheap phones | shipped, V_87 and V_88. Offline left out |
| 6 | Dec 22 18:10 | `drive-feel` | Driving, walking and camera feel, a small garage. **Plan review 1** | everyone | done: V_89, V_90 |
| 7 | Dec 22 23:10 | `street-kitchen` | Cook and deliver | adults, families, overseas Vietnamese | done: V_91, V_92 |
| 8 | Dec 23 04:10 | `no-hitches` | No long frame, steady memory, an hour of play | laptops, old phones | done: V_93, V_94, V_95 |
| 9 | Dec 23 09:10 | `noel` | Christmas in Saigon, festival parts | all | done: V_96, V_97 (rescue shifts). The choir was cut |
| 10 | Dec 23 14:10 | `party-games` | Co-op games with a lobby. **Plan review 2** | friends, teens, kids | done: V_98, V_99 (the cat choir). Football is on foot |
| 11 | Dec 23 19:10 | `laptop-controls` | Mouse, keyboard, trackpad and pad feel in the city | laptop players | done: V_100, V_101 (the shooting stall). Card on B, full screen on L |
| 12 | Dec 24 00:10 | `neighbours` | 12 residents, favours | cozy players, 30+ | done: V_102, V_103 (hobbies). Nothing cut |
| 13 | Dec 24 05:10 | `stories` | 4 short stories with choices | adults, overseas Vietnamese | done: V_104, V_105 (lighter frames). Nothing cut. Words in a strip, not a bubble |
| 14 | Dec 24 10:10 | `camera-studio` | Poses, clips, sharing. **Plan review 3** | teens, creators | done: V_106 (traffic goes around), V_107 (camera studio), V_108 (city watch), V_109 (slip around posts), V_110 (weekly photo theme). Clips have no sound: `js/audio.js` is shared with the 2D game |
| 15 | Dec 24 15:10 | `tet` | Tet flower street and games | all, overseas Vietnamese | done: V_112, V_113 (festival people), V_114 (no walking through houses), V_115 (first guest). Nothing cut |
| 16 | Dec 24 20:10 | `home` | Your home, visits, quick phrases | cozy players, friends | done: V_116, with the cat, and V_117 (half the triangles). Nothing cut |
| 17 | Dec 25 01:10 | `table-games` | Ô ăn quan, caro, cards on the sidewalk | 50+, puzzle players | done: V_118, V_119 (cards, not cut), V_120 (the city rests behind windows). Cards with friends left out |
| 18 | Dec 25 06:10 | `code-health` | Review, split `world3d.js`. **Plan review 4** | the owner | done: V_121. `world3d.js` 8,963 to 6,718 lines, 9 bugs, 2 tools |
| 19 | Dec 25 11:10 | `polish` | Full play-through, balance | all | done: V_122. Ten rough edges, pay for skill, drivers keep their lane, `CLAUDE.md` 84 to 12 KB |
| 20 | Dec 25 16:10 | `hand-over` | Short. Merge, summary, stop by 18:45 | the owner | done: summary at the top of `rounds-log.md`. No open PR, nothing scheduled |

Branches are `V_<next free number>-<name>`. A round that finishes early ships an extra version, so numbers are not fixed here.

## Every round, in order

1. **Leftovers.** Merge this session's open PRs that are green. Fix red ones. Look at open PRs and new branches, and leave other people's work alone (the branch `V_67-region-themes`, always; its PR #73 was merged on Dec 20).
2. **Read.** `CLAUDE.md`, this file, the last entry of `docs/rounds-log.md`.
3. **Check the ground.** `grep` the functions named in the section. If one moved, use the new place and correct this file.
4. **Write the checks first.** Turn "Done when" into tests before the feature.
5. **Build from the top of the list.** Rules go in a pure `*-logic.js` file with unit tests. The runtime gets its own file. `js/world3d.js` only gets a call in `_step`, a hook, and an entry in `_moverSkip` if it moves.
6. **Look at it.** Screenshots on a laptop (1440×900) and before and after side by side, phone portrait (390×844), phone landscape, small Android (360×740) and PC. Open them.
7. **Player check** (table below). Do the rows that the round touches.
8. **Measure.** `node tools/measure.cjs <url> laptop phone`, on this round's start and on its end, one after the other on a quiet machine. That gives the draws. For CPU time use `node tools/pair.cjs <start url> <end url>`, which takes turns and shows a difference of 3%. Both go in the log. Over the budget: take something out before shipping.
9. **Ship.** `?v=` everywhere, README (VI and EN) if a number changed, a line in `CLAUDE.md`, PR, and merge when unit, e2e, co-op and CI pass. **After the merge, look at main's own CI run too.** Main was red for five hours before round 14 saw it, and the cause was a real traffic jam.
10. **Log.** Built, measured, not checked, real time spent. Update the status table. Move cut items to the next round.

Rounds 6, 10, 14 and 18 start with a **plan review** of at most 20 minutes, before step 4:

- Compare the last rounds with this plan: what took longer, what was cut, what the owner said, any bench card.
- Ask of each round left: does it still serve a player type that has nothing yet? Is there something better? Is it too big?
- Change this file, and write "Plan review N: kept, changed, dropped, why" in the log.
- Update the scheduled messages if a round moved.

### How much fits

- A round has 5 hours. CI, local e2e, co-op and one repair take about 1.5 hours.
- Size: one speed or feel part (2 pieces) and one new thing (1 to 2 pieces). A piece is a feature with rules, screen, sound, tests, like the taxi shift.
- Measured: one piece took about 45 minutes in round 1. Round 2 fit six versions, then the owner's 5-hour usage limit ran out at 23:19 UTC. The limit is shared by three sessions, so do not make rounds bigger than this.
- Early: take the next item from "If time is left". Late: cut from the bottom, never the tests.
- Stop building 90 minutes before the next round.
- If the usage limit stops a round, the next one starts from the log and the open PR.

## Who plays, and what each group needs

The groups are our own way to sort players. The numbers come from search summaries: the network here blocks the report sites, so nobody read the full reports. Treat them as direction.

What the numbers say:

- Vietnam has about 54 million mobile players, about 2.5 hours a day, 57% on Android and 43% on iOS ([PocketGamer.biz](https://www.pocketgamer.biz/vietnams-mobile-games-market-reached-825m-in-revenue-in-2025)). One agency says 70% are 18 to 34 and 37% are women ([MAF](https://maf.ad/en/blog/mobile-games-in-vietnam/)). Other sources put women near half.
- A mobile session in Vietnam is close to 33 minutes ([Tuổi Trẻ, Adjust data](https://tuoitre.vn/voi-1-29-ti-luot-tai-nguoi-dung-viet-choi-game-di-dong-nhieu-va-lau-hang-dau-khu-vuc-20260528141837525.htm)).
- Phones near 5 million VND now often have 8 GB of memory. Before, 4 GB was normal ([VietNamNet](https://vietnamnet.vn/en/six-smartphones-under-200-as-vietnam-s-budget-market-heats-up-2562198.html)). Chrome has about 62% and Safari 30% of phone and tablet browsing ([StatCounter](https://gs.statcounter.com/browser-market-share/mobile-tablet-/viet-nam)).
- Asia-Pacific has 1.94 of 3.70 billion players. The Middle East and Africa grow fastest ([Newzoo summary](https://godisageek.com/2026/08/global-games-market-2026/)).
- People pick browser games because they are free (58%), easy to reach (56%) and quick to start (52%). This is a US and UK survey ([Poki 2026](https://poki.com/blog/state-of-web-gaming-report-2026)).
- Interest in competition falls the most with age. Interest in completing things hardly changes ([Quantic Foundry](https://quanticfoundry.com/evolution-of-play/)).
- In the US, 49% of people over 50 play. They like puzzle and logic games (73%) and card and tile games (69%). They complain about controls that are too sensitive, unclear directions and hard-to-read text ([AARP 2023](https://www.aarp.org/pri/topics/social-leisure/activities-interests/2023-gamers-50-plus/), [AARP accessibility 2024](https://www.aarp.org/pri/topics/technology/internet-media-devices/gamer-accessibility-preferences-older-adults/)).
- On Roblox, 29% of age-checked daily players are over 18, so most are younger ([GGRecon](https://www.ggrecon.com/articles/roblox-daily-players-fall-q3-2026/)).

| # | Player | Wants | What blocks them today | Rounds |
|---|---|---|---|---|
| P1 | Vietnam, 18 to 34, mid-range Android | Fun in the first minute, progress, jokes they know | No guide. No vibration. Never tested on real Android | 3, 5, 7 |
| P2 | Vietnam, iPhone | Smooth, no heat, no lost touch | Touch freeze (fix not proven on a phone) | 3, 5, 19 |
| P3 | Teens 13 to 17 | Speed, skill, friends, clips to post | Driving has little skill reward. No clips | 4, 6, 10, 14 |
| P4 | Kids under 13 | Instant play, vehicles, animals, no reading | Long lines of text. Police come fast | 3, 9, 10, 11 |
| P5 | Adults 30 to 49, little time | A complete round of fun in 5 minutes, memories | Few jobs with a clear end | 7, 8, 12 |
| P6 | Players over 50 | Calm, big text, puzzles and cards | Small text, two-thumb controls, no puzzle | 3, 13, 15 |
| P7 | Vietnamese living abroad, second generation | Food, Tet, places, a link to family | Everything is in Vietnamese only | 7, 9, 12, 15 |
| P8 | People who read no Vietnamese | Pictures and icons that explain | Same | 3 (icons), see "Open question" |
| P9 | PC players, keyboard or controller | Controller, sharp picture, depth | No controller support at all | 3, 4, 17 |
| P10 | Motion sickness, one hand, color blind, hard of hearing | Options | Only system reduced motion works | 3 |
| P11 | Old phone, slow or costly data | Small download, plays offline, low heat | No offline copy, one quality path | 5 |

**Player check** (step 7). Use Playwright profiles. Each row is a script or a short manual run:

| Check | Setup | Pass |
|---|---|---|
| Small Android | 360×740, touch, CPU slowed 4 times | New screens fit, buttons at least 44 px, `_step` average under 8 ms |
| iPhone | 430×932, touch | Same, plus nothing under the notch or home bar |
| One thumb | Only the right half gets touches | The new activity can be finished |
| No Vietnamese | Hide the text of the new screen, keep icons | You can still tell what to press |
| PC and pad | Keyboard only, then a fake gamepad | Every new action has a key and a pad button |
| Calm | Reduced motion and calm mode on | No shake, no roll, no police |

**English option:** not planned. The UI stays Vietnamese unless the owner asks, and then only for the 3D city.

## Similar games: what works, what does not

From search summaries and reviews, plus the four repositories marked "code read".

| Game | What players praise | What they complain about | What we do |
|---|---|---|---|
| [Payback 2](https://apps.apple.com/au/app/payback-2/id570426586) (phone GTA-like) | Small download, simple controls, many modes | Ads, few updates, people who only walk around | Give street people things to do with you (R10, R12, R17) |
| GTA San Andreas on phones | The city and the freedom | Touch controls ([Netflix reviews](https://gamebrain.co/game/gta-san-andreas-netflix)) | R3 controls first |
| [Wobbly Life](https://www.cubed3.com/games/reviews/nintendo-switch-2/wobbly-life) (co-op jobs) | Honest jobs with silly physics, secrets everywhere, friends | Repeats when alone, slow early money, strict timers, bugs | Jobs change each time. First car in about 20 minutes. Timers are soft |
| [Brookhaven](https://www.lootbar.com/blog/en/roblox-roleplay-games-2026-brookhaven.html) (Roblox) | Pick a house and a car and play in seconds | Little to aim for | No gate in front of the fun. The city book gives the aim |
| [Play Together](https://gamota.com/en_GB/?p=1067%2F) (big in Vietnam in 2021) | Fishing, parties, players make their own TikToks | Paid gems, slow devices | R10, R14, R16. No paid money |
| [Sneaky Sasquatch](https://www.destructoid.com/reviews/review-sneaky-sasquatch/) | Calm, own pace, jobs, places that open up | Wants more content | Many small places, no pressure |
| [Crazy Taxi](https://www.gamereactor.eu/crazy-taxi-review/) | Simple loop, "one more ride" | Little content, tires fast | Short shifts with a clear end screen |
| [Forza Horizon 6](https://kotaku.com/forza-horizon-6-the-kotaku-review-japan-xbox-pc-is-it-good-size-length-cars-open-world-2000695780) | The place, events that feel different | Dull story missions, familiar | Each challenge type has its own trick. Stories stay short |
| [Simpsons Hit & Run](https://www.gamesradar.com/20-years-on-the-simpsons-hit-and-run-designer-reflects-on-the-enduring-legacy-of-the-beloved-gta-for-kids) | The town is the star, driving plus walking | Empty in places | Density before size: no new districts |
| [Neverness to Everness](https://mobalytics.gg/gamebase/reviews/neverness-to-everness-review), [Ananta](https://www.gamesradar.com/games/open-world/ananta-is-riding-high-off-free-anime-gta-comparisons-but-its-mess-of-ideas-barely-hold-together/) | City life, freedom | Ideas that do not hold together | Every round reuses parts of an earlier one |
| [A Short Hike](https://www.gamespot.com/reviews/a-short-hike-review/1900-6417553/) | A small world where moving is fun and looking around pays | Short | Rewards for going off the road (R4 boards) |
| [Slow Roads](https://aftermath.site/slow-roads-impressions-review/) (browser) | No pressure, no fail, instant start | No goals | Calm mode (R3) |
| [Messenger](https://aftermath.site/messenger-browser-game-abeto.md) (browser, three.js) | Tiny, light, works well on phones, hundreds online for months | Short | Small download (R5), short talks (R13) |
| [Untitled Goose Game](https://inverse.com/gaming/games-like-untitled-goose-game) | Slapstick from a to-do list | Short | Joke goals in the book |
| [Brother Hai's Pho](https://store.steampowered.com/app/3330840), [The Hust Banhmi](https://www.gamedeveloper.com/press-release/the-hust-banhmi-b-nh-m-b-ch-khoa-is-now-serving-on-steam) (Vietnam) | A real Vietnamese place, cooking, humor | Mostly horror, PC only | R7: the calm, funny one on a phone |
| [Dave the Diver](https://www.pcgamer.com/dave-the-diver-review/) | Fish by day, serve by night: one loop feeds the other | Frantic service | Fish from V_74 become dishes in R7 |
| [Stardew, Animal Crossing](https://www.pcgamer.com/playing-animal-crossing-has-helped-me-see-what-i-love-about-stardew-valley) | Friendship, decorating, own pace | People repeat lines ([thread](https://steamcommunity.com/app/413150/discussions/0/1779387743940908979)), daily chores | Lines change with time, weather and hearts. A missed day costs nothing (R8) |
| [Palia, Guild Wars 2](https://wiki.guildwars2.com/wiki/Lunar_New_Year) new-year events | Fireworks, red envelopes, small games in one place | Gone after two weeks | R9 and R15 can be switched on any day |
| [folio-2025](https://github.com/brunosimon/folio-2025) (code read, MIT) | Funny goals in steps, speed lines, camera roll | | Used in V_72, R4 |
| [SuperTuxKart](https://github.com/supertuxkart/stk-code) (code read, GPL: copy no code) | Drift charge in two levels | | R4, our own numbers |

What this adds up to: a small dense city, a start in seconds, jobs that change, soft timers, friends without accounts, and no ads or paid money. The gap nobody fills well is a light, funny, truly Vietnamese city on a phone browser.

## Tools and browser features

Checked on Dec 22: the game uses none of the browser features in the first group.

| Feature | Use | Where it works | Round |
|---|---|---|---|
| Gamepad API | Controller for PC, Android, iPhone | All. No rumble on iPhone ([caniuse](https://caniuse.com/mdn-api_gamepad_vibrationactuator)) | 3 |
| Screen Wake Lock | The screen stays on while flying or fishing | iPhone from 18.4 ([caniuse](https://caniuse.com/wake-lock)) | 3 |
| Vibration | Crash, bite, drift level | Android only ([caniuse](https://caniuse.com/vibration)). Needs an off switch | 3 |
| Web app manifest | Own icon, full screen from the home screen | All. iPhone opens any saved site as an app since iOS 26 ([firt.dev](https://firt.dev/notes/pwa-ios/)) | 3 |
| Service worker | Second visit starts from the phone, plays offline | All | 5 |
| `navigator.storage.persist()` | Asks the browser not to delete saves | Most. The result is never certain | 5 |
| Web Share with files | Send a photo or clip to Zalo, TikTok, Messenger | Phones. PC falls back to download | 14 |
| `canvas.captureStream` and MediaRecorder | 10 s clips | iPhone records mp4, Chrome webm or mp4: test `isTypeSupported` | 14 |
| `Intl` Chinese calendar | **Do not use.** Node here puts Tet 2027 on Feb 7. The right day is [Feb 6](https://vtcnews.vn/tet-nguyen-dan-2027-la-ngay-nao-duong-lich-ar1053523.html) | | 15 uses a table |

Tools and libraries. Versions are from npm on Dec 22:

| Tool | Decision |
|---|---|
| three.js r170 is in `vendor/`, r188 is current (MIT) | Not now: the city batch (V_87) reads private fields of `BatchedMesh`, so an update needs its own test. No WebGPU |
| meshoptimizer, glTF-Transform, KTX2 | No. The city is built in code, there are no model files to pack |
| three-mesh-bvh | No. Collisions are 2D boxes in a grid and take little time |
| three.quarks, postprocessing | No. Our particles are pooled. A post pass costs phones a full screen |
| Rapier | No. 15 MB unpacked, and the car model is tuned by hand |
| Trystero | Not now. PeerJS works. Look again only if joining fails for real players |
| nipplejs, howler, zzfx | No. Our own touch and sound code is smaller |
| Lighthouse in the pre-installed Chromium | R5, for load size and time |
| Playwright CPU slow-down (CDP `Emulation.setCPUThrottlingRate`) | From R3 on, in the player check |

## Shared parts

The round that builds a part owns its shape. A later round may add to it, but does not change it.

| Part | Built in | Shape | Used by |
|---|---|---|---|
| Stats and goals: `js/world3d-progress-logic.js` | V_72 | `world.note(stat, n)`, `STATS`, `GOALS`, saved as `w3d-progress` | all |
| Challenges and stars: `js/world3d-challenge-logic.js` | V_77 | `KINDS`, `CHALLENGES` `{ id, kind, gates, goals: [1★,2★,3★] }`, `starsFor`, `settle`, saved as `w3d-stars` | R4, R6, R10 |
| Comfort settings: `js/settings-logic.js` | R3 | `{ text, buttons, side, shake, calm, buzz }`, `cleanSettings`, `world.setComfort(s)`, saved as `comfort` | all |
| Controller: `js/gamepad-logic.js` | R3 | `readPad(pad, prev)` gives `{ move, look, gas, brake, pressed }` | all |
| How much city to draw: `js/world3d-view-logic.js`, `js/world3d-view.js` | V_86 | `VIEWS` (phone, light, smooth, nice), `world.view.v`, `stepKeeper`, setting `quality` | all |
| Your cars: `js/world3d-garage-logic.js` | R6 | `{ carId: { paint, engine, grip, nitro } }`, `tunedSpec(spec, owned)`, saved as `w3d-garage` | R7, R10 |
| Orders: `js/world3d-kitchen-logic.js` | R7 | `{ dish, steps, patience }`, `stepOrder`, `rateOrder` | R12, R15 |
| Friendship: `js/world3d-neighbour-logic.js` | R12 | `{ residentId: { hearts, lastDay } }`, saved as `w3d-neighbours` | R13, R15, R16 |
| Festival: `js/world3d-festival-logic.js` | R9 | `FESTIVALS` `{ id, from, to, area, props, games }`, `festivalOn(date, choice)` | R15 |
| Party: `js/world3d-party-logic.js` | R10 | `{ game, phase, players }`, `openParty`, `stepParty`, `packParty`, `cleanParty`; the host owns it. The world side is `world.party` | R15, R17 |

Rules for every part:

- Rules are pure and unit tested. New world files go in `WORLD_MODULES`. Saves are checked by type on load. Tables fed by a save have no prototype.
- Each round adds 4 to 8 goals to `GOALS` for what it ships, and one co-op answer: what a friend sees, and who owns the state.
- Money goes through `earnCash` and `spendCash`.
- From R3 on, a new screen uses the comfort text size, and a new action has a key, a touch button and a pad button.

## Limits every round keeps

Budget, measured with `tools/measure.cjs`. It counts what the graphics chip gets and times our own code. It cannot tell frames per second: this machine has no real graphics chip.

| Laptop, 1440×900 at 2x | V_85 | V_86 | V_87 | No round goes over |
|---|---|---|---|---|
| Pixels a frame | 5.2 million | 2.6 million | 2.6 million | 2.6 million |
| Draws at spawn, street, park | 1443, 1381, 1444 | 517, 482, 502 | 158, 159, 164 | 200 |
| Most draws in any direction | 2099 | 800 | 227 | 300 (e2e fails above it) |
| Shadow draws | about 400, every frame | about 50, every second frame | the same | 60 |
| CPU time a frame in the drive, median (95%) | 22.6 ms (32.2) | 9.2 ms (14.6) | about 30% less than V_86 in the same run | not more than the start of the round, in the same run. This machine changes speed during the day |

- A new thing that adds draws takes as many out. Anything with a plain toon or basic material joins the city batch (`js/world3d-city-batch.js`), what stands still sleeps (`putToSleep`).
- iPhone 15 Pro Max: 95% of frames at or under 33.3 ms. Only the owner's phone can confirm this.
- `_step` average ceiling 2.5 ms. No single frame over 33 ms caused by our code in the drive.
- The 2D game's files do not change. A change to a shared file needs a reason in the log.
- No new shader linked during play, no idle fetches, no new asset over 300 KB, no voices, no new real light.
- Phones get no new permanent button. New actions use the action button, the dock or MeoOS.
- No accounts, no typed chat, no ads, no paid money, no tracking. This also keeps kids safe.

---

## Round 3: easy start

**Goal:** a person who has never seen the game has fun within 60 seconds, in any hand, on any controller. **For:** P1, P4, P6, P8, P9, P10.

1. **First five minutes** (main). Today the hint dock is closed at the start and nothing tells a new player what to do.
   - `js/world3d-guide-logic.js`: five steps, each a picture and an arrow, no sentence needed: move, get in a car, drive to a ring, get out at a snack stall, open the phone. `GUIDE_STEPS = [{ id, icon, done(world) }]`, `stepGuide(state, facts)`.
   - Runtime: one HUD chip with an animated hand icon over the real button. It uses `_navGoal` for the arrow. Each step pays 💵 20, the last one 💵 100 and confetti.
   - It never blocks play. It ends by itself when the player does something else for 90 s. It is off for saves that already have progress (`p.nums.drive > 1000` or any prize).
   - The first car stands close to the spawn, facing an open road.
2. **Comfort settings** (main). `js/settings-logic.js` and a "Dễ chịu" block at the top of the settings tab (`#pane-radio`).
   - Text size: 100, 115, 130% (a CSS variable `--ui-text` on `:root`). Smallest HUD text at 100% is 12 px.
   - Button size: 100, 115, 130% (extends `--k`). Left-handed layout: mirrors the thumb buttons and the stick.
   - Camera shake: full, low, off (in `shake()` and FOV kicks). Starts at off when the system asks for reduced motion.
   - Calm mode: no police (`_triggerWanted` and theft stars do nothing), people do not fight back, damage to the player is off. For kids and for people who want to look around.
   - Auto gas: on touch, holding only the steering drives the car. One thumb is enough.
3. **Controller** (second). `js/gamepad-logic.js`, read once per frame in `_readInput` and only when a pad is connected. Left stick moves or steers, right stick looks, RT gas or fire, LT brake or aim, A jump, X action (F), Y car (E), B back or close, Start phone, D-pad radio and weapon. Dead zone 0.15. In MeoOS the D-pad moves focus. Labels follow the last device through `_ctl`.
4. **Phone manners** (half). Wake lock while playing, released in the menu and after 60 s without input. Vibration on Android: crash 40 ms, bite 30 ms, drift level 15 ms, with a switch. `manifest.webmanifest` with icons made from the logo, `display: standalone`, theme color.

**Done when**
- A script plays the five steps from an empty save on a phone profile in under 90 s, and an old save never sees them.
- Every setting survives a reload and a save code, and bad values fall back.
- 130% text and 130% buttons fit at 360×740 with nothing cut off, left-handed too.
- With a fake pad (`navigator.getGamepads` replaced) you can walk, drive, shoot, open and close the phone.
- Calm mode: stealing a police car gives 0 stars.

**Cut first:** D-pad focus in MeoOS, then left-handed layout.

## Round 4: street challenges

**Goal:** driving across the city is a game of skill. **For:** P3, P9, and P5 in short bites. **Needs:** V_77 stars.

1. **Drift boost** (main). In `_stepDriftCombo`: a drift charges in two levels, at 0.9 s and 2.2 s. Spark color, a tick and a buzz show each level. Letting go gives +18% or +30% speed for 1.2 or 2.0 s, fading out. A crash loses it. The V_49 combo and its cash stay. The top speed cap and nitro stay. Rules in `js/world3d-drift-logic.js`, stepped with `dt`.
2. **Challenges on the road** (main). Add kinds to `KINDS`: `speed` (speed at a gate), `jump` (distance after a ramp), `drift` (combo points in a zone), `course` (2 more time trials with ghosts through `world3d-trial-logic.js`). 16 in total: at least one in each district that has none from V_77. Goals come from a computed drive with a stock car, 1★ easy, 3★ needs the boost.
3. **Smash boards** (second). 30 boards on roofs, in alleys, on the pier. Each pays 💵 50 once and shows as found on the map after a first visit to the district. Every 10: a paint color for R6.
4. **Feel** (half). Speed lines above 80% of top speed (one instanced mesh, hidden at 0). Camera roll of at most 2° on hard landings. Both follow the shake setting.

**Done when**
- A test finishes or computes every challenge with a stock car, and 3★ needs the boost in at least 6 of them.
- The boost gives the same distance at 30 and 60 fps (difference under 2%).
- A loop over all boards shows each one can be reached (walk, roof landing or car).
- `starTotal` and the `stars` goal use the new maximum, and an old `w3d-stars` save still loads.

**Cut first:** 10 of the 30 boards, then one course.

## Round 5: light everywhere

**Goal:** the city is light to draw far away, light to load, and starts at once the second time. **For:** laptops first, then P1, P2, P11. No new content, on purpose.

1. **Far city** (main). Past the kit distance a building still costs 2 to 5 draws: its walls (own texture), its signs, its glow boxes. Paint the far walls and signs of all 202 buildings into a few shared pictures at start (2048 px, 128 to 256 px a wall) and draw far buildings through one more batch. `setNear` swaps a building between its near and far look. The glow boxes share a few brightness groups. Target: 517 draws at spawn become 350.
2. **Smaller first load** (main). A table in the log first: bytes, requests and long tasks until the first control. Then the biggest three. The prize video (24.7 MB) must never load before the prize. Three.js and the world modules are the suspects for long tasks: build the city in slices so the start screen never freezes. The 2D game's files stay as they are.
3. **Low view for phones** (second). The `light` view of V_86 for phones too, chosen by the same keeper, with the same setting. Nothing that a friend in co-op depends on may change.
4. **Offline** (half). `sw.js`: files with `?v=` from the cache, `index.html` from the network with the cache as fallback, old versions deleted, the video never cached. Test that a broken service worker cannot lock a player in: an unregister path in `index.html`.

**Done when**
- The budget table has new, lower numbers, and side by side pictures look the same at 100 m and more.
- No task over 200 ms after the first picture, on this machine.
- With the network off, a second visit reaches the city. Version A, then B, gives B on the next load.

**Cut first:** offline, then the low view for phones.

**Risk:** a service worker bug can keep players on an old version. If the update test is not solid, ship without it.

## Round 6: drive and walk feel

**Goal:** moving is fun by itself. **For:** everyone. **Starts with plan review 1.**

1. **Measure the feel** (half). Frames from a key or a stick to the first visible move, for walking, jumping, steering, braking and the camera. Write them down. Two frames is the target.
2. **Driving** (main). Weight shift in the body (lean, squat, dive), a steering curve per car class, a handbrake turn that is easy to start and easy to catch, a softer edge when you scrape a wall instead of a dead stop. Rules in `js/world3d-logic.js` (`stepVehicle`, `smoothSteer`, `steerGrip`). The challenge times of R4 must still be possible: its tests run.
3. **Walking and camera** (main). Quick start and stop, a jump that forgives (a press just before landing counts, and just after a ledge), a camera that never cuts through a wall and never lags behind a turn.
4. **Small garage** (second). Own up to 12 cars, one tuning step each (`tunedSpec`), paint with the colours from the smash boards (`boardPaints` in `js/world3d-boards-logic.js`, owed since V_83). No new model, no new draw.

**Done when**
- The input table is at two frames or less for every row.
- 10 minutes of scripted driving has no dead stop on a scrape and no camera inside a wall.
- A bought, painted car survives a reload, a save code, a wreck and a co-op session.

**Cut first:** tuning, then paint.

## Round 7: street kitchen

**Goal:** a three-minute job that smells like Vietnam. **For:** P1, P5, P7. **Needs:** your car (R6), the night market dishes (V_75), fish (V_74).

1. **Cook and serve** (main). Work a shift at a pho shop, a banh mi stall or a coffee cart that already exists. A guest shows a dish with pictures of its parts and a patience ring. Tap the parts in the right order: noodles, meat, herbs, broth. 3 minutes a shift, guests come faster, no empty waiting. A wrong tap costs 2 s, never the shift. Patience is soft: a late dish pays less, nobody shouts. `stepOrder`, `rateOrder` are pure.
   - The screen is a 2D panel over the 3D room, so it costs no draw calls. Big targets (at least 56 px), one thumb.
   - 9 dishes: 3 for each place. Dish names keep their Vietnamese spelling with a small picture, so P7 and P8 learn them.
2. **Delivery** (main). Some orders go out with your car. The soup level is the taxi comfort rule (`stepFare`) with a bowl icon. Spill nothing: a tip.
3. **Growth** (second). Stars per shift, 3 tools for each place (faster broth, second tray, better knife), your own fish as the dish of the day.
4. **Two cooks** (half). In co-op a friend can join the shift. The host owns the orders. New message `kitchen`, rate limited like the others in `RATE_RULES`.

**Done when**
- A script plays a shift with one thumb at 360×740 and with a mouse.
- 200 simulated guests never ask for a dish that cannot be made, and a perfect cook gets 3★.
- The co-op test cooks one dish together.

**Cut first:** two cooks, then tools.

## Round 8: no hitches

**Goal:** an hour of play is as smooth as the first minute. **For:** laptops, P2, P11.

0. **Known already** (V_88): the slowest single frame of the drive is still 17 to 22 ms here. House details are made and sent to the graphics chip when you come near, and that is the first suspect.
   **Done in V_92:** half the throwaway memory a frame, one shadow material per kind of mesh, no shader linked in play. `tools/hitch.cjs` finds the long frames.
   **Corrected in round 8:** a full clean-up of memory did not happen in a minute of normal play, so the 10,000 sleeping objects may stay. The long frames were many small jobs in one frame (docs/rounds-log.md, round 8).
1. **Find every long frame** (main). A recorder in `?perf=1` keeps the worst 20 frames with what ran in them (kit builds, first sight of a texture, a shop opening, a save, a garbage collection). Drive, fly, enter ten rooms, open every MeoOS tab.
2. **Take them out** (main). Textures go to the graphics chip ahead of time, a few a frame. Kits are built in idle time before you arrive. Saves are written in idle time. No new objects in the per-frame code (`_step`, HUD, minimap).
3. **Memory** (second). Enter and leave 50 rooms, spawn and drop every event: `renderer.info` and the heap come back to the same numbers.
4. **HUD cost** (half). The minimap and HUD only touch the page when something changed.

**Done when**
- The 40 s drive in `tools/measure.cjs` has no frame over 16 ms from our code on this machine (V_86: worst 42 ms).
- After 50 rooms the texture and geometry counts are back within 2%.

**Cut first:** HUD cost.

## Round 9: Noel in Saigon

**Goal:** the city celebrates Christmas while players do. Must be merged by Dec 23 13:00 UTC. **For:** everyone. It also builds the festival parts that Tet needs.

1. **Festival parts** (main). `js/world3d-festival-logic.js`: `FESTIVALS`, `festivalOn(date, choice)`. On by itself from Dec 15 to Jan 1, or any day from MeoOS (Tự động, Noel, Tắt). Things load only within 160 m, are merged into one or two meshes, and are removed when off.
2. **Cathedral square** (main). The square in front of `nha-tho-duc-ba` (church at 140, 392, square and pigeons near 140, 420) gets a big tree with lights (emissive, no real light), stars and lanterns between the houses (the lantern strings in `world3d-vietnam.js`), a nativity cave of paper as in Vietnam, stalls, snow made of soap foam (the petals weather, in white).
3. **Things to do** (second). Presents on 16 roofs, one in each district, found by a hint and a parachute landing. Deliver 8 presents in a cyclo or on a scooter with a Santa hat. A choir you conduct with the timing game. People wear hats and say Noel lines.
4. **Together** (half). A snowball for everyone (the toy system, `selectToy`), and fireworks at midnight in co-op.

**Done when**
- Off or far away: 0 extra draw calls and 0 ms (measured).
- At the square: at most 25 extra draw calls on high, 12 on low.
- The date test covers Dec 14, 15, Jan 1, 2 and a player's own choice.

**Cut first:** the choir.

## Round 10: party games

**Goal:** friends press one button and play together, from 2 to 6 people, in 2 to 4 minutes. **For:** P3, P4. **Starts with plan review 2.** **Needs:** courses (V_77, R4), kitchen (R7).

1. **Lobby** (main). In the Co-Op pane the host picks a game. Everyone gets a 10 s call with yes or no, a warp and a countdown. `stepParty` runs on the host. Message `party`, validated and rate limited like the street events. Someone who leaves, joins late or loses the link never blocks a game.
2. **Four games** (main). Race on a star course. Football on foot in the stadium, two against two (the pitch is 32 × 20 m, too small for six cars). Tag: the one who is "it" glows and runs 5% faster. Prop hunt light: hide as one of 8 street props, 60 s. A podium with confetti at the end.
3. **Alone too** (second). Race and football with 3 computer drivers that follow the course, with small mistakes. So a player without friends gets this round too.
4. **Join by link** (half). A room link opens the game in the room directly, with a QR code drawn on a canvas for the friend next to you. No account.

**Done when**
- `tests/coop-p2p.cjs` plays one full round of each game with two tabs, and one where the guest leaves in the middle.
- A race against computer drivers can be won and lost (20 simulated races).

**Cut first:** prop hunt, then the QR code.

## Round 11: laptop controls

**Goal:** the city feels made for a laptop, not a phone game on a big screen. **For:** P9, and the owner.

1. **Mouse and trackpad** (main). Look speed with its own setting (the smoothing lag is gone since V_89), no jump when the pointer lock starts, a two-finger scroll for the zoom that does not race. Drag to look still works without the lock.
2. **Keyboard** (main). Steering with keys ramps like a stick. Every key can be changed. A key card on one press (B: H is the horn), icons first.
3. **Aim and hits in the city** (second). The feel numbers of round 6, now for shooting: recoil, hit tick, target help for the pad only.
4. **Windows** (half). Full screen on L (F is the action key), a clean picture at 1280×720 up to 3840×2160, a pause when the tab is hidden.

**Done when**
- Every action has a key, no key does two things in one place, and changed keys survive a reload.
- A scripted 180 degree turn lands within 2 degrees with mouse and trackpad steps.

**Cut first:** changing keys.

## Round 12: neighbours

**Goal:** the city knows you. A reason to come back that never feels like a chore. **For:** P5, P6, P7.

1. **12 residents** (main). Each has a home (existing buildings), a morning, afternoon and evening place, a favorite dish, a hobby and a look (hat and color through the NPC parts that exist). Names stay pure names. They replace 12 walkers, so the crowd does not grow.
2. **Hearts** (main). 5 hearts. Lines come from `talkTopics` and `pickLine` with hearts, time, weather and the last thing you did together. At least 12 lines for each person, and no line repeats within 10 talks (a test counts).
3. **Favours** (second). Up to 3 a day, built from what exists: a dish, a ride home, a photo of a place, a lost cat, a fish. A missed day costs nothing and hearts never fall. A changed clock gives nothing extra (`lastDay` only moves forward).
4. **Thank-yous** (half). 3 hearts: a gift. 5 hearts: a photo together in the album and a small change in the city (a painted wall, a planted tree).

**Done when**
- A new player finishes a first favour in under 5 minutes (script).
- All 12 people reach each of their places on the sidewalk graph.
- In co-op both players see the same person at the same place.

**Cut first:** the small changes in the city.

Note: the home you can buy moved to R16, so this round is about people only.

## Round 13: stories

**Goal:** four short stories that people tell friends about. **For:** P5, P7. **Needs:** residents (R12).

1. **Story player** (main). `js/world3d-story-logic.js`: a story is data, `{ id, resident, steps: [{ do, say, choice }] }`. Steps reuse jobs that exist (ride, dish, photo, fish, challenge, find). Talks use the speech bubble with 2 or 3 big choices. At most 3 bubbles before the player does something: reviews of Forza call long story missions dull.
2. **Four stories** (main), 10 to 15 minutes each, 4 to 5 steps, two endings:
   - A grandmother's lost pho recipe, rebuilt from three people's memories.
   - Someone back from abroad looks for the house in an old photo.
   - The street singer who has stage fright.
   - The cat that owns six homes under six names.
3. **What stays** (second). Each ending changes the city for good: a new dish at the stall, a painted house, a weekly song, a cat statue.
4. **Story log** (half) in the city book, with a replay of the last talk.

**Done when**
- A test walks every path of every story from an empty save. No dead end, no step that needs something locked.
- A reload in the middle of any step continues there.
- Read all lines once more for warmth, humor and respect. No jokes about accents or poverty.

**Cut first:** one of the four stories.

## Round 14: camera studio

**Goal:** a picture or a clip that people want to send. **For:** P3, P7. **Starts with plan review 3.** **Needs:** photo mode and album (V_73).

1. **Poses and friends** (main). 8 poses for you, 2 for people near you, look at the camera, a height and zoom slider, a self timer. Extends `enterPhotoMode` and `capturePhoto`.
2. **Clips** (main). Record the last or next 10 s from the canvas (`captureStream(30)`, MediaRecorder, **silent**, see plan review 3). Pick the type with `isTypeSupported`. Only while recording: no cost when off. Hide the button where it is not supported.
3. **Share** (second). `navigator.canShare({ files })`, else download. Portrait 9:16 frame for stories, with a small title and the game's address. No upload by the game, no tracking.
4. **Frames and stickers** (half). 6 crayon frames (Tet, Noel, Saigon, Hanoi, beach, none).

**Done when**
- A 10 s clip in Chromium plays and is under 12 MB. iPhone cannot be tested here: the log says so.
- Recording costs nothing when off. On a slow device it takes half the pictures, so the game stays smooth. (Its cost on a real graphics chip cannot be measured here: this machine has none.)
- Without Web Share the button downloads.

**Cut first:** stickers, then sound in clips.

## Round 15: Tet

**Goal:** the best Tet in a browser. **For:** everyone, P6 and P7 most. **Needs:** festival parts (R9), kitchen rules (R7), residents (R12).

1. **Flower street** (main). Kumquat trees, peach blossom in the north, yellow apricot in the south, banners, a calligraphy master, all merged and only near it. On from MeoOS any day, and by itself from Jan 23 to Feb 20 2027. Tet is on Feb 6 2027. The days come from a table: 2027-02-06, 2028-01-26, 2029-02-13, 2030-02-02. Check it once more against a Vietnamese calendar. The browser's own Chinese calendar is wrong for 2027.
2. **Festival games** (main). Lion dance (rhythm, two players in one lion in co-op), banh chung wrapping (kitchen rules), red envelopes hidden in the city.
3. **Customs** (second). Clean the house, visit three residents with a wish, the first guest of the year, a family photo. Wishes are chosen, never typed. Each custom has one line that explains it, for P7.
4. **Midnight** (half). A countdown and fireworks over the river, shared in co-op.

**Done when**
- Off or far away: 0 extra cost (as in R9).
- The date test covers 2027 to 2029.
- The lion dance works without sound, by picture alone.
- Facts about customs are checked against two sources and noted in the log.

**Cut first:** the first guest.

## Round 16: home and friends

**Goal:** a place of your own, and friends in it. **For:** P5, P3, P4.

1. **A home** (main). Buy one of 3 existing houses. 24 pieces on fixed spots (a grid of 12 per floor), rotate, put away, no overlap. Trophies, fish, album pictures and the story gifts can be shown. Rules in `js/world3d-home-logic.js`, saved as `w3d-home`. Rooms already come from `buildInteriorRoom3D`.
2. **Visits** (main). Friends in the room see your home (the layout is sent once, at most 2 KB, cleaned on arrival).
3. **Quick phrases** (second). A ring of 12 picture phrases for co-op: follow me, get in, wait, photo, thanks, sorry, help, race. Works in any language. Replaces nothing: emotes stay.
4. **Cat at home** (half). The cat that visits (`stepCatVisit`) can move in.

**Done when**
- A furnished home survives a reload, a save code and a visit in co-op.
- A bad layout from a peer is dropped piece by piece and never crashes the room.
- The room keeps within 20 extra draw calls with 24 pieces.

**Cut first:** the cat.

## Round 17: table games on the sidewalk

**Goal:** sit on a plastic stool and play what people really play. **For:** P6 first, then P5 and P7. Reports say people over 50 like puzzles and cards most.

1. **Ô ăn quan** (main). The old Vietnamese board game: 10 small squares, 2 big ones, 50 stones and 2 quan. Rules in `js/world3d-oanquan-logic.js`, with a computer player (look ahead 1, 3 or 5 moves).
2. **Cờ caro** (main). Five in a row on 15×15, with 3 levels.
3. **Tiến lên** (second). The southern card game, 4 seats, computer players, no bets.
4. **At the table** (half). Play at the outdoor stools that exist (`world3d-seats-logic.js`), the board as a 2D panel over the scene. In co-op against a friend: the host checks each move.

Big pieces, no timer, undo of the last move against the computer, a rules page made of pictures.

**Done when**
- 1,000 computer games of each end in a legal result, and the stones always add up to the start.
- The hard player beats the easy one in at least 80% of 200 games.
- The panel works at 130% text on 360×740.
- A computer move takes under 100 ms with the CPU slowed 4 times.

**Cut first:** tiến lên. It becomes the first item in "If time is left".

## Round 18: code health

**Goal:** the next person can change this game safely. **Starts with plan review 4.** No new feature.

1. **Review** of everything from V_70 on (the `review-code` skill): saves, co-op messages, timers and listeners that stay behind, disposal of 3D parts. Fix what matters, with a test for each bug.
2. **Split `js/world3d.js`** (about 8,900 lines). One system at a time, behavior fixed by tests first: toys (`_stepToys`, `_executeToyEffect`), football (`_stepSoccer`), ~~photo mode~~ (done in V_107), the map (`_drawMap`, `_getStaticMapBase`), police cars (`_stepPoliceResponse` to `_stepPoliceHeli`). Target: under 7,000 lines. Pictures and `_step` time stay the same.
3. **Measure** with `tools/measure.cjs` against R5. Undo or repair what cost too much.
4. **Leaks.** Enter and leave the city 10 times, and every festival, home and party once. `renderer.info` returns to the same numbers.
5. **Every start from every state** (plan review 4). Both bugs that round 17 found late had one cause: something started while the player was still in a car, on a ride or in a seat. A tool tries every start (door, table, home, party, taxi, photo, ride, car) from every state and checks that the player ends in one state only.

**Done when** the tests pass without changes to what they expect, and the numbers are in the log.

## Round 19: polish and balance

**Goal:** everything works together. No new feature.

0. Read the "Not solved" lines of rounds 17 and 18 in the log first: a lost message in co-op is worth more than a tenth rough edge (plan review 4).
1. Play from an empty save and from an old one, on phone and PC sizes, through one item of every round. Write down each rough edge, fix the worst ten.
2. Prices and goals together, with `tools/income.mjs`. Too much on screen: remove what nobody needs.
3. The player check table, all rows, on the whole game.
4. README in both languages, cards, screenshots, `CLAUDE.md` shortened where notes are old.
5. Nothing new starts after 15:00 UTC.

**Done when** the ten fixes are merged and CI is green on main.

## Round 20: hand over (short)

1. Merge or hand over each open PR by **18:30 UTC**. Never merge something red to be on time.
2. `docs/rounds-log.md`: a summary of all rounds. What is new, what to try first, what is open, what was never tested on a phone.
3. Stop this session's test servers, delete its scratch clones.
4. A final message to the owner by 18:45 UTC. Schedule nothing more.

---

## If time is left

In this order. Any round may take the first open one, and marks it here.

1. ~~Rescue jobs: fire, ambulance and police shifts.~~ Done in round 9 (V_97).
2. ~~Bầu trời: a storm.~~ Done in round 3 (V_79). No boat drives itself, so boats rock instead of going home.
3. ~~A bus line with stops that you can ride or drive.~~ Done in round 3 (V_80).
4. ~~A karaoke room: rhythm with the radio songs.~~ Done in round 4 (V_84).
5. ~~Animals on the edge of the city: buffalo, ducks in a row, a monkey that steals hats.~~ Done in round 3 (V_81).
6. ~~A weekly list of 3 challenges, the same for everyone, from the date.~~ Done in round 4 (V_85).
7. ~~Shapes on the map.~~ Done in round 3 (V_79).
8. ~~Subtitles for sounds.~~ Done in round 3 (V_79).
9. ~~A choir at Notre-Dame that you conduct.~~ Done in round 10 (V_99).

10. ~~**City watch** (plan review 3).~~ Done in round 14 (V_108, `tools/watch.cjs`). A tool that plays the city by itself for a long time and reports what no player would accept: a car or a person that stands too long, somebody inside a wall or under the ground, two cars in one place, memory or draws that grow. Fix what it finds. Round 14 found a two-minute jam by luck. This finds the next one on purpose.
11. ~~**A photo theme every week** (plan review 3).~~ Done in round 14 (V_110). Like the three weekly goals: one theme from the date ("three people and a boat", "Landmark 81 in the rain"), told by the viewfinder, paid once.

Done early in round 2: day and night, photo album, sky rings and sea buoys (V_77), fish, street talk, the 2D feel.

## Risks

- **Too much on the screen.** 20 rounds can bury the city. Each round reuses the dock, MeoOS and the action button. The plan reviews ask what to remove.
- **Nobody has played it on a phone.** Tests here cannot judge fun, heat or touch. Ten minutes of play and one bench card from the owner would change this plan more than any research.
- **Research is second hand.** The report sites are blocked here, so numbers come from search summaries. No round depends on one number.
- **Usage.** Three sessions share one limit. A round can stop in the middle: push often, keep the PR open, write the log early.
- **A late round.** Rounds do not need the round just before them, except where the picture shows an arrow. If one slips, merge what is done and move on.

## Not doing, and why

- WebGPU or a new engine: big risk. (`BatchedMesh` was on this list because one [report](https://github.com/mrdoob/three.js/issues/28776) found it 30 to 50% slower than merged meshes. V_86 uses it for hundreds of separate moving parts, not in place of merged ones. No real graphics chip has measured it yet.)
- An online leaderboard, accounts, typed chat: the game has no server, and chat is a risk for kids.
- More districts or guns: the city needs more to do in each place, not more places.
- Real gambling games or paid money.
