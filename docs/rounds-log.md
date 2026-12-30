# Improvement rounds log

One entry per round, newest first. Read it before a round, so nothing is researched or built twice.

## Check round 10 (Dec 30 2026): V_136 a fifth of every frame back

Question: is everything still whole, and is the newest version really no heavier than V_125, the one before the check rounds?

**It was heavier.** `tools/measure.cjs`, three times in turn: 2.5 ms of our own code a frame in V_125, 3.2 ms in V_135. All of it came with V_130, the faster opening. Rounds 6 to 9 did not see it, because each compared only with the version right before it.

- **The cause:** the shader warm-up gave three.js `Object.create(thing)` for about 1,700 things of the city. An object that is another one's prototype is stored in a slow way by the browser, for good. Every later look at its place or its material took longer. Now the thing itself is lent its material for a moment.
- **Also:** a crayon picture that is painted later was asked for through a function in every frame. Once painted it is a plain value.

| `tools/pair.cjs`, laptop, in a car, median ms a frame | V_125 | V_135 | V_136 |
|---|---|---|---|
| one frame of our own code (each measured in turn with V_136) | 2.8 | 3.6 | 2.7 to 2.8 |

The opening kept its gain: `tools/opening.cjs`, about 2.5 s in V_125, 2.1 s in V_135 and in V_136. Both causes have a test that fails on V_135.

**A lost tap on the full map.** The guard against the iPhone's double-tap zoom takes away any second tap within 0.32 s and gives the click back to buttons only. The map is no button: four quick taps set one pin and nothing more. Now it gets its click, with the place, and a quick drag stays a drag. The old phone test failed on this when the machine was fast enough ("pin does not clear"). The new one gives its taps fixed times, so it does not depend on the machine.

**Run again on the whole:** 1157 unit tests, all browser parts, co-op three times, 912 pairs of activities (0 with trouble), hitches (216 actions on laptop and phone: 7 frames over 16 ms in V_125, 1 in V_136), garbage (driving, KB a frame: 382 in V_125, 372 in V_135, 362 in V_136), draws (2 to 6 fewer a picture on a laptop than V_125).

## Check round 9 (Dec 30 2026): V_135 every window on every screen

Question: does every window fit every screen, can every device reach every button, and what happens when the graphics chip or the tab goes away?

How: `tools/screens.cjs` (new) opens 48 windows and moments on 17 screens (laptops from 1280x720 to 4K, zoomed pages, half a window, phones and tablets both ways). It lists what is outside, covered, cut or too small, and takes a picture of each. The pictures of eight screens were looked at one by one, the others were checked by the list only.

**Bugs found and fixed, each with a test**

- **On a small laptop the guns in the armory lay on each other and hid the prices.** Rows in a grid with a fixed height shrink before they scroll. The same on tablets.
- **In the shop the big buttons squeezed until their words ran into each other**, on small phones, phones on their side and zoomed laptops. The same cause.
- **On a small phone on its side the buy button of the armory stood outside the screen.** One long line made its column wider than the screen.
- **On phones the letters and pictures in the key window ran into the next key**, and the words of the phone's six tabs were cut on a small phone on its side.
- **The place name lay on "Dính rồi!" and on the buttons of the fishing and ride bar.** While such a bar is open the name is not shown.
- **A lost graphics chip (sleep, new driver) took all simple shadows for good**, and until it was back the city played on unseen. Now the shadows are set up again. Alone the city waits, with a word about it. With friends it goes on.
- **Co-op: a pin set and cleared at once stayed on the friends' maps.** A friend drops a second pin within 0.3 s, so the last word was lost for good. Now the newest pin always arrives. A red co-op run led to it.
- **A controller could not open the fold-out lists** (challenges, the groups of the book, the album)**, stuck at the first closed one on the map page, **and could not close the prize video.**

**How it was checked that nothing else changed:** `tools/same.cjs`, V_134 against V_135: all 60 moments the same.

**Checked and fine:** Escape and B close every window, and the controller's cross reaches every button in it. On the caro board the cross moves on the squares first and leaves the board at its edge. A tab in the background: keys and trigger let go, the city stands still and goes on without a jump. A host in the background: after 1.2 s each friend's own game moves cars and people (read in the code, not played).

**Not checked:** Firefox and Safari (not installed here), real phones and real controllers.

**Left, on purpose:** at 4K without any scaling the phone and the windows keep their normal size, so they look small next to the signs over the city.

## Check round 8 (Dec 29 2026): V_134 one home for every helper

Question: what is written twice, what do strangers' words do to the game, and which notes no longer fit the code?

**Bugs found and fixed, each with a test that fails on V_133**

- **"Dùng mã này" on a full device lost half the progress.** The old save was deleted first, then the new one written. When it did not fit, the city stopped, nobody was told, and some of the old save was gone. Now the old save comes back whole, a message says so and the city goes on. Tried in a real browser with a full store.
- **A made-up save code could keep the city shut for good.** A field called `toString` or `valueOf` in it stopped the first sum made from the save, at every start. Such codes are refused. No friend's message can do this.
- **A friend who left and came back still had the old limit on knocked-over props.** Every limit now lies in one list per friend, so nothing can be forgotten.

**Written twice, now once:** the checks on numbers from saves and messages (10 files), "send if the line is open" (8 places), six lists of limits in co-op, pushing a round thing out of a box, boxes and cylinders with ink lines, stall boxes, the ink lines in a merge, page elements (8 files), the list of buildings by id (3), emptying a room, the camera's place on a ride. The game's code is about 90 lines shorter. `tests/world3d-v134.test.mjs` fails when a one-line helper stands in two files.

**How it was checked that nothing else changed**

- `tools/same.cjs`, V_133 against V_134: all 60 moments the same.
- About 171,000 lines of what the co-op part sends and reports, from the same odd messages in both versions: the same.
- `tools/strangers.cjs` (new) sends spoiled co-op messages into the running city. 26,000 messages into the finished version, as host and as guest: nothing threw, no broken number, no list that grew. Before that it found a mistake of this round that the unit tests and `same.cjs` had missed: `combat` still called a function that had moved, only when a player is knocked out in co-op. The test of imports now also reads `X.name`.

**Notes that no longer fitted the code:** four names in `docs/systems.md` that were gone, and the paragraph about V_133 below, which said more than was proven.

**Left, on purpose**

- The builders are very long (`buildBuilding3D` 795 lines, `buildActivitiesSystem3D` 765, `buildCity` 658). They run once, top to bottom, with no logic to get wrong: splitting them brings nothing.
- Found in files of the 2D game, not touched: `getRegionMusicTheme` (bgm-ac.js) is a copy of `getRegionTheme` (regions-logic), `tick` stands in entrance.js and game.js. When the device is full, `saveJSON` (storage.js) only writes to the console, so the player does not know that nothing is saved any more.

## Check round 7 (Dec 29 2026): V_132 every activity played to the end

Question: can every activity be played from start to end and left halfway, where does a player get stuck, and what does each thing pay for the time it takes?

How: a robot that only presses keys and follows the line on the map (`tools/jobs.cjs`, new) did every job at the wheel, many times. `tools/mixups.cjs` left every state in every way, now with 11 more keys (Escape, Enter, M, P ...) and by closing the page.

**Bugs found and fixed, each with a test that fails on V_131**

- **The way from an island went straight over the sea.** The piers and islands were not on the map of roads, so the line and the arrow led into the water, and a taxi fare from the south island could not be done in time by following them. Now there are ways over all of them: the fare that ran out at 165 s takes 66 s.
- **A lap took over the arrow.** Driving over a start line starts a lap by itself, and then the line led to its gates in place of the customer, for minutes. Now no lap starts during a job, and with a pin or a story it leads only after its first gate.
- **Police rams gave the player stars.** The police car backs off while it still touches you, and that counted as your crash. And one crash into a police car counted as 3 stars, the rule says 2. In 36 chases each, the stars went up to 3 or more in 4, before in 20.
- **A car pushed against the shore showed 75 km/h standing still**, and shot off when it turned. Now it stands or slides along, without a dent.
- **From the sea to the big wheel or a table by phone: you swam in the seat.** The tool had missed it: its "swimming" stood on dry land.
- **Knocked out at a table while taking a photo, you kept the chair** until you woke up.

**Checked and fine:** 912 pairs of states and starts, 1,000 starts in a row, 24 states left by closing the page; a save from an old version and 14 kinds of broken saves; 10 km on foot, 6.6 km by car and 188 doors without a place to get stuck; 35 minutes of street life. From a key press to the first picture that moved: 11.5 ms on foot, 13 ms in a car (worst 17; the game and the browser only, without screen and keyboard).

**What things pay, timed** (`node tools/income.mjs`; the seconds were guesses before). No price was changed. What looks wrong, for Khoi to decide:

| | A minute | Why it looks wrong | Proposal |
|---|---|---|---|
| Bank counter, two buttons | 552 | as much as the best fishing, by pressing two buttons | each button once a minute: 170 |
| Any shop counter, one button | 200 to 300 | as much as a bus or police shift | once a minute: 50 to 75 |
| Fishing | 390 to 550 | twice a normal job, standing still | 40 % less a fish: 230 to 330 |
| Fire engine | 570 (robot 590 to 980) | its calls are over much sooner than the ambulance's | 100 less for the shift, or longer ways |
| Board games | 6 to 36 | the only thing that takes thought pays the least | three times as much |

**A red run on main after the merge (V_133):** "police cars are back on their lanes" failed in CI twice after the merge, and before that on Dec 14 and 24. The test itself steals three moving cars earlier and left them in their lanes. **Proven** for the second red run: its log names the test's own ice cream van, parked in the lane at 15,108, with police car 2 stuck behind it. For the first red run and Dec 24 it is only **probable**. In a simulation 380 chases on a clean street all ended in 25 s, and with one car left there 14 of 30 took 30 to 90 s (the check allows 45). In the full browser test itself it could not be forced: without the fix it passed twice. The test now sends the cars home first. If it goes red again, there is a second cause.

**Left:** a parked car on 64,-116 stays pressed into a police car for over a minute at 4 stars (the same in V_131). The place name covers the bubble "Dính rồi!" while fishing (round 9). In December about a third of the present runs end at the first door when the start is bad; trying again costs nothing. The last piece of the line, from the road to the door, may cross a house corner.

## Check round 6 (Dec 29 2026): V_131 nothing hidden is painted

Question: what does the graphics chip draw, everywhere, day, night, rain and festivals, and what of it is waste?

**The count of draws is fine.** 236 looks over the whole map, laptop view, middle / 95 % / most:

| | Draws | Shadow draws | Triangles | See-through draws |
|---|---|---|---|---|
| Day | 114 / 162 / 172 | 23 / 39 / 48 | 107k / 159k / 188k | 35 / 66 / 73 |
| Night | 114 / 162 / 176 | 23 / 39 / 49 | 106k / 159k / 181k | 35 / 67 / 74 |
| Rain | 116 / 183 / 202 | 23 / 41 / 43 | 107k / 158k / 182k | 36 / 81 / 89 |
| Rain at night | 117 / 185 / 200 | 23 / 41 / 44 | 109k / 161k / 185k | 36 / 85 / 92 |
| Christmas | 115 / 186 / 209 | 23 / 42 / 47 | 106k / 160k / 184k | 35 / 84 / 110 |
| Tet | 114 / 182 / 198 | 23 / 41 / 49 | 106k / 159k / 180k | 35 / 84 / 90 |

**The pixels were not.** Every pixel was painted more than three times: the sky first and under everything, then the ground in up to three layers, then what stands on it. Now the ground goes after what stands on it, its top layer first, and the sky last.

| | V_130 | V_131 |
|---|---|---|
| Times a pixel is painted, laptop (`tools/overpaint.cjs`, new) | 3.22 | 1.59 |
| The same, phone | 3.06 | 1.47 |
| One picture on the software chip here, five places | 340 to 576 ms | 216 to 403 ms (30 to 46 % less) |
| The time of our own code per frame | 3.8 ms | 3.9 ms (no difference beyond luck) |

**Bugs found and fixed, each with a test**

- **A 4K or very wide screen never got fewer pixels.** A slow laptop steps down in sharpness, but its floor was a ratio, not a number of pixels: 4K at 100 % stayed at 2.5 million, a wide screen at 2.6. Now every screen can go down to about 1.2 million, and "light" keeps its budget of 1.5. A screen that keeps up sees no difference.
- **The far beach blinked with the waves:** the sea goes up to 0.01, the sand lay at -0.01. It is at 0.02 now.
- **One or two friends were 10 draws more each than they had to be** (a kind of paint with fewer than four pieces was left out of the batch). Now 1 and 2 more in all.
- **House details at 30 frames a second:** on a slow processor in a fast car 28 houses came into view before their details, the nearest at 74 m. A slice is now up to twice as long when frames are late: 2 houses, at 87 and 89 of the 90 m. At 60 frames a second there was no pop-in, up to 45 m/s and with the processor four times slower.

**Same picture, same play:** `tools/same.cjs` with the beach put back: every place, word and map of the 60 moments the same. In 18 pictures at most 0.26 % of the pixels differ, nearly all by less than anybody can see. 108 pictures over the map, from the ground, 60 m and 180 m, day and night: no difference beyond what one version shows against itself, but for the beach.

**Looked at and left:** the details of the nearest nine houses are 27 draws, and up to 14 car shadows are a draw each: about 0.2 ms by estimate, not worth a second kind of batch. Far scenery is drawn with parts outside the view (50,000 triangles, nothing for any chip). Two lights and one shadow for a pixel is as little as the look allows.

**Not checked:** a real graphics chip. Chips in iPhones already skip most hidden pixels by themselves, so they gain least; laptops and most Android phones should gain most.

## Check round 5 (Dec 29 2026): V_130 opens faster, gives everything back

Question: where does the time go when the city opens, and does anything grow in a long session?

**Opening** (`tools/opening.cjs`, new; three runs of each version in turn, first and second visit)

| | V_129 | V_130 |
|---|---|---|
| Wait, this machine | 2.7 s | 2.2 s |
| Wait, processor four times slower | 11.7 s | 9.2 s |
| Longest freeze, four times slower | 1.2 s | 0.6 s |
| Memory of the page in the city | 550 MB | 473 MB |

- The code is not the wait: it is fetched ahead, and takes about 20 ms on a press (0.2 s on a slow processor). The second visit opens like the first, because the city is built anew each time. That building is three quarters of the wait.
- **Pictures nobody saw.** Each crayon colour painted a picture of its own, about 890 of them. The city batch uses the colour and a shared pattern instead, so 112 are needed. The rest are not painted any more.
- **Shaders.** three.js looked up the shader of 15,200 objects one by one; 1,750 cases are enough, in slices. Six shaders (shadows and guns) were linked at the first picture while everything stood still. Now all 56 are linked before it, and none during 27 moments of play.
- **Copying shapes** without an object for each corner, equal to the last bit.

**Memory**

- **A leak, since V_98:** every time a player figure changed (a friend comes or goes, a skin, back to the city) one or more small tables stayed on the graphics chip. A room that filled and emptied five times left 25. Now none.
- Two hours of play in ten places: 146 MB after ten minutes, 147 MB after two hours. 50 rooms, all events, festivals, homes, parties, 20 times out of the city and back: level. No listener is added twice. What still counts up are name and price tags, kept for reuse and never more than 96.
- `tools/rooms.cjs` has two more trips (friends, ten minutes of play), takes one kind of trip by name, and no longer counts the tables of the live figure as left behind.

**Same picture, same play:** `tools/same.cjs`, 60 moments the same, but for one hidden gun that is there to link its shader. Eight places pixel by pixel: no difference beyond what one version shows against itself.

**Looked at and left:** the pictures of signs and walls stay in memory after they are sent (63 MB), because a lost graphics chip needs them again. They could be painted again instead; more risk than it is worth now. The first picture itself is the longest stop that is left.

**Not checked:** a real phone.

## Check round 4 (Dec 29 2026): V_129 co-op that holds

Question: what happens in a room when something goes wrong, and what does a full room cost?

**Bugs found and fixed, each with a test that fails on V_128**

1. A friend who closed the tab stood in the city for about a minute (64 s measured), and guests of a host who closed the tab were still in the dead room after two minutes. The browser sends nothing by itself. Now it takes 3 to 5 ms (12 of 12 tries). After a crash or a lost network, a cut line is given up after about 36 s.
2. Join with a wrong code, then with the right one within 9 seconds: the first try ran out and closed the room you were in.
3. Two quick taps on "join" left a second connection open that nobody closed.
4. In a full room a friend whose line broke could not come back: their own ghost had the seat.
5. A friend on a slow line got every old place in order, so they saw the room further and further in the past. Now they skip to the present.
6. A third player never saw the fire of a car that another guest drives.
7. After the host left, "Copy link" stayed and copied a link without a room.

**What a full room costs the host** (`tools/room.cjs`, new: five friends, three stand still, two walk)

| | V_128 | V_129 |
|---|---|---|
| Sent | 235 KB/s | 113 KB/s |
| Heard | 24 KB/s | 5 KB/s |
| Letters in one place message | 465 | 184 |
| Place messages a second | 388 | 191 |

With one friend: 30 to 19 KB/s. Our own code takes about 2 ms a step alone and 2.0 to 3.0 with five friends, before and after: no claim there.

**Every message that is said once** is listed in docs/systems.md (Co-op). None is lost in play. Two things a late friend is not told: a pin set before they came, and which street props lie down. Not changed, both are small.

**For round 6:** a friend close by is 47 draws (207 without friends, 442 with five in view).

A V_128 game and a V_129 game understand each other in one room, as host and as guest (tried over a real link).

## Check round 3 (Dec 29 2026): V_128 tests that catch mistakes

Question: when somebody breaks the game, does a test fail? A new tool, `tools/mutate.mjs`, breaks the rules one small thing at a time and runs the tests. About one break in three went unnoticed, and in the co-op code more than half.

- **Three real bugs came out of it:** buying ammo with a full stock took the money and gave nothing. Choosing a weapon with empty hands left the hands empty. A car that landed after a jump was not felt in 27% of the landings at 60 pictures a second and in 60% at 144, because the last picture before the ground was closer than 8 cm.
- **New unit tests** (`tests/rules-*.test.mjs`) for fighting, police, driving, walking, the camera, walls, seats, homes, fishing, saves and co-op. One plays a whole room with a pretend network, a changed game included.
- **Breaks noticed, before and after:** fighting 62 to 88%, police 58 to 86%, wrecks 56 to 86%, co-op rules 70 to 94%, the co-op room 35 to 69%, saves 72 to 91%, frame rest 55 to 91%, driving and walls 65 to 80% (a sample of 300), homes 38 to 59%, seats 16 to 66%, fishing and pets 45 to 77%.
- **Wiring:** twelve breaks by hand in the code that only runs in a browser. Seven went unnoticed: stars that never cool, a crash that costs the car nothing, weapons that are not saved, cars that drive through red, the book on leaving, a hit from a player who is not there, and a guest's hit that never reaches the host. One new check at the end of the `combat` part sees the first six, the pretend room sees the last.
- **Phone part in CI:** the 12 to 20 minutes were before V_126. It takes about 5 now. The longest was `city` (9.5 minutes), so its second half is a part of its own, `jobs`: 5.0 and 5.4 minutes, side by side.
- **Tests that only read source text:** kept. The scan found 65. Most are true rules about text (one cache version, no forbidden names, no unused exports). None was removed.
- **Left open:** what is still unnoticed is mostly where furniture stands, the exact edge of a limit, and lines that load PeerJS. Table games, arsenal and party rules were measured (82%, 79%, 59%) and not improved.

## Check round 2 (Dec 29 2026): V_127 what a frame costs on a slow phone

Question: can our own code get from 9 to 11 ms a frame down to 8 on a phone four times slower than this server? Answer: the world step already is at 4 to 5 ms. The whole frame, drawing included, is at 13.5 to 15 ms here, and there is no big waste left in it.

- **Where the time goes** (phone size, drive): three.js drawing about 100 pieces 35%, the city batch 14%, traffic 12%, camera and distance checks 9%, the rest in slices under 3%.
- **What each part could save at most.** Switched off one at a time, in turn on one page: hidden pieces of the batch 0.02 of 2.75 ms, paints 0.09, walkers 0.02, the shadow pass 0.05, half the far cars 0.13, all traffic 0.42.
- **Tried and thrown away:** skipping hidden pieces, one frustum for all batch meshes, a flat list of calm paints, a shorter walk over the roots. The profiler pointed at them, but the frame did not get faster. The time is the processor waiting for memory, and it moves to whoever comes first.
- **Kept:** meshes with room for many and none in them are not drawn (3 to 4 draws a frame for nothing). The rainbow is one draw, not six. Lights, drivers and sirens of cars that do not show are left alone. The check of the outlines is spread over three frames.
- **Measured:** 2 to 5 fewer draws a frame in all six places, at most 140 instead of 145 in one look. In time it cannot be told apart: 3,600 frames each, in turn on two pages, gave 4% faster in two runs and 2% slower or 4% faster in the next two, and one version against itself differs by 5%.
- **Same picture:** `tools/same.cjs`, 60 moments: same state, same words, every compared picture the same to the pixel. Only drivers in hidden cars and the five rainbow meshes differ.
- **Tests:** the co-op test opened the spare copy through 200 slow requests and ran out of its 90 s on a CI machine. It reads the files from disk now.
- **Next for phones:** fewer draws (round 6). Each one costs about 0.007 ms here, four times that on a slow phone.

## Check round (Dec 29 2026): V_126 one address, joins that hold, faster tests

The owner: a co-op link led to GitHub while the game's main home is elsewhere. Check every link, tailor the tests, run them all, find what is slow or redundant.

- **Invite link:** it copied the address the host was playing on, and the spare copy on GitHub Pages works like the real one. Now a link made there leads to the main address. The settings on the copy say what it is and link to the main one. Every other link was checked: the game itself loads nothing from another address.
- **Joining a friend, a real bug:** in 3 of 60 joins the browser lost the host's first message, on a link that was open and reliable (the guest's own counter: 0 received). It was said once. That guest saw no game tables and no party for the whole visit, and not the prizes already found. This is the failure round 17 could not explain. The guest now asks until it is answered.
- **Laptop:** without input the picture rests after five minutes, not one. The bench (`?perf=bench`) measured every device against 30 fps, so a laptop at 40 passed. A computer now has to hold 60.
- **Tests:** pages are drawn at half the sharpness: a frame takes 123 ms, not 313. The faster frames are also what brought the join bug out. City, combat and phone took 857 s here one after the other, now 519. The co-op test runs in CI now. At these frames the test friend ran from prize to prize faster than the host believes (2 s), so it waits like a person. Two slow unit tests play fewer games (15 s to 10 s for all).
- **Removed:** 17 functions the game no longer used, 11 of them still tested, 5 idle imports and 2 pictures nobody showed (290 KB). The real homing rocket and the real ray had fewer tests than the dead ones, so they got theirs. `tests/tidy.test.mjs` keeps it that way.
- **Not changed:** unused functions in the 2D game's files (`renderBruisedFace`, `setCustomHitSounds`, `getRegionThemeId`, `putBlob`, `deleteBlob`, three setters in `game.js`): the owner wants those files left alone. Fishing still pays most by the minute: that is an estimate, and nobody has timed it.
- **Frame cost, before and after:** the same. 138 draws at the start, about 3.2 ms of our own code a frame on a drive (a 60 Hz screen leaves 16.7).
- **Not checked:** a real phone or laptop, and a join over the real internet (here both tabs run on one machine).

## After the rounds (Dec 26 2026): V_125 no more lag with the phone open

The owner, on a laptop: the frame rate was fine, dropped a lot when the in-game phone opened, and came back when it closed.

- **Cause:** the game did it on purpose. V_72 drew at most 33 pictures a second while a window was open, to keep phones cool. It did not ask whether it ran on a phone. V_120 spread the same rule to the shop, garage, wardrobe, armory, game tables and invite window.
- **Fix:** on a computer no open window slows the game. On a touch device it still rests, but only while you stand still.
- **Measured** (no real graphics chip, picture left out): phone open 30 before, 60 now, the same as closed. The six tabs themselves add 0 to 1 ms a frame, the map tab most.
- **Lesson:** a saving that lowers the frame rate must check the device and whether the player sees it. The automatic tests had this one down as wanted, so they could not find it. Only a player did.

## After the rounds (Dec 26 2026): V_124 clips with sound

The owner said yes to changing `js/audio.js`, which the 2D game shares, on one condition: the 2D game keeps its own behaviour and sound.

- **Built:** a clip carries what the player hears, music and effects. `tapSound()` adds a second way out beside the speakers while it records and takes it away after. mp4 with AAC where the browser has it. The clip card plays it once with sound, and the city's music rests meanwhile.
- **Without sound** when the game's sound is off, or when the device's recorder refuses it. The card says which one it is.
- **Checked:** four real recordings, decoded: sound on (loud from start to end), sound off, a recorder that refuses sound, and muted halfway (quiet from there). On a made-up audio device all 61 effects and all five radio settings make exactly the same calls as before.
- **Not checked:** a real phone, above all an iPhone (which kind of file Safari picks, and whether the game's sound goes on after watching a clip). How exactly sound and picture line up.

## All 20 rounds (Dec 21 to 25 2026): V_70 to V_123

49 pull requests (#76 to #124), all merged with green tests. Nothing is open. Unit tests went from 571 to 984.

```
 lighter ──────────▶ easier ──────────▶ more to do ──────────▶ with friends ─────▶ kept clean
 V_72, V_86 to V_88   V_78, V_100        V_70 to V_85, V_91     V_98 party games    V_121 code split
 V_92 to V_95         V_122              V_96 to V_104          V_116 visits        V_122 notes
 V_105, V_117, V_120                     V_112 to V_119         V_118 board games
```

**The game is much lighter.** Measured on the same machine in the same hour, twice each, no real graphics chip:

| | Before round 1 (V_69) | Now (V_122) |
|---|---|---|
| Laptop, draws at spawn / street / park | 2538 / 2259 / 2507 | 138 / 137 / 139 |
| Laptop, most draws in any direction | 3646 | 176 |
| Laptop, processor time a frame in the drive, median / worst 1% | 21 to 23 / 38 to 57 ms | 3.4 to 3.6 / 6 ms |
| Phone size, draws at spawn / street / park | 812 / 729 / 830 | 111 / 114 / 115 |
| Phone size, processor time a frame, median / worst 1% | 10.5 to 10.8 / 19 ms | 3.4 / 6 ms |
| Pictures on the graphics chip, laptop | 1331 | 256 |

Part of it is a choice: on a laptop with a sharp screen the city is painted with half the pixels (2.6 instead of 5.2 million). The setting "Hình ảnh" brings the old sharpness back.

**What is new**

- **Work and money:** taxi shifts with moods, a bus line, a street kitchen, fire, ambulance and police shifts, a small garage, call my car.
- **Play:** 16 star challenges and 30 smash boards, star courses in the sky and at sea, karaoke and a cat choir, a shooting stall, fishing with a fight, party games, ô ăn quan, caro and tiến lên.
- **A city that lives:** 12 neighbours, 4 stories with choices, storms, the city at night, ducks, buffalo and a hat monkey. Traffic goes around a car that is in the way.
- **Festivals:** Noel at Notre-Dame and a Tết flower street. Both open by the date, or by hand in the settings.
- **Yours:** three homes to buy and furnish, a cat, visits by friends, a photo studio with clips and an album, a city book with 117 goals.
- **Easy to use:** a first guide, controllers, keys you can change, bigger words and buttons, calm mode, captions, a save code.

**Try these first**

1. Open the 3D world on the laptop and drive. That is where the lag was.
2. The Noel square at Notre-Dame, today.
3. A shift in the kitchen of Phở Béo, or a taxi shift.
4. Sit at a sidewalk table with a friend and play caro.
5. Buy Nhà Hồng (💵 1200) and move the furniture.

**Open**

- ~~Clips have no sound.~~ They do since V_124, after the owner said yes to the change in `js/audio.js`.
- On a phone four times slower than this server our own code takes 9 to 11 ms a frame. The goal was 8.
- Things small and far away on the street may pop in at 80 to 130 m on a fast drive.
- One co-op run in round 17 failed when a friend opened a table. The likely cause is fixed, but it never came back to prove it.
- Fishing pays most by the minute. All pay is balanced on estimates.
- Left out on purpose: playing offline, tiến lên with friends (the host would see all cards), the update of three.js.

**Never tested**

- On a real phone: everything since V_70. Touch, heat, battery, the lost-finger fix for iPhone, vibration, clips and the share sheet, the QR camera.
- On a real laptop with a graphics chip, a real touchpad, Mac or controller. `?perf=bench` on the live site gives the numbers.
- With people: how hard the games are, how the pay feels, how the carols and drums sound, 5 or 6 friends in one room over a real network.

**The 2D game.** On Dec 22 the owner asked to leave it alone. Its own files did not change after that, but one shared file did: V_84 (karaoke) moved the radio tunes from `js/audio.js` to `js/songs.js`, seven minutes later. Checked in round 20: over 30 seconds each, the three stations make exactly the same sound calls as before. Before that request V_76 made the 2D arena feel heavier, as planned.

## Round 19 (Dec 25 2026): V_122 polish and balance

Played every activity on five screens (360x740, 390x844, 844x390, 1440x900, and the largest words and buttons), from an empty save and from a save of V_120: 26 situations, 6 tabs, 9 windows. A script put the player in each one, looked for covered, small, cut and off-screen things, and I looked at the pictures.

**The worst ten, fixed**

1. **A bubble could fill the whole view** when someone near the camera spoke to you in a car. A sign or bubble now takes at most 42% of the width and 17% of the height.
2. **Messages lay on the buttons** you needed at that moment: fishing, photo bar, the round buttons on the right, the open phone. They now move out of the way.
3. A goal notice covered the needle of the room jobs.
4. The arrival card filled a third of a phone. It is now the name alone.
5. **Small buttons** (corner, map chip, slots, horn, phone chips) were 21 to 38 px high to a finger. They look the same, but the place a finger may land is now 44 px for most and 36 px for the weapon slots of a phone on its side.
6. Names of districts were cut on phones, and long notices broke into three lines.
7. **The phone's tabs** ran over two uneven rows, and all settings hid behind the tab "Đài" (radio). Now three and three, and the tab is called "Cài đặt".
8. Escape did not close the phone while you were in the name field.
9. The 13th card of tiến lên lay alone in a row of its own.
10. The toy wheel blurred the whole 3D picture behind it, which the browser pays for in every frame. No blur any more.

**Also for smoothness**

- With a gun out, every frame asked the page how high the picture is. That one question forces the browser to lay out the whole page again whenever the HUD changed. It now asks once per resize. A test counts it: 40 questions in 40 frames before, 0 now.
- Cars out of sight or standing still no longer turn their wheels, rotors and drivers' arms (setting angles in the traffic code went from 2.9% to 1.2% of a step).

**From round 18's "Not solved"**

- **Car and scooter inside each other: explained.** They stood side by side at a red light, 1.6 m apart, and the tool counted 1.7 m as "inside". The real flaw behind it: drivers aimed at the far corner, so cars sat up to 1.5 m beside their lane line, toward the scooters. They now aim at a point 14 m ahead on their own line (`laneAim`), and the tool knows how wide each one is. In 3 runs of 20 minutes without police, V_120 had overlaps of two cars in every one (up to 7 seconds), V_122 had none. In a fourth run, with 3 stars, V_121 had 16 (up to 63 seconds) and V_122 had 3 (up to 2 seconds).
- The three fixes of round 18 without a test have one now.

**Balance** (`node tools/income.mjs`, new: what each job pays a minute, what everything costs)

Fishing paid 480 to 552 a minute, everything that needs skill 3 to 96. Nobody earns less now; these pay more:

| Job | Before, a minute | Now, a minute |
|---|---|---|
| Kitchen, three stars | 96 | 231 |
| Rescue call, two stars | 86 | 146 |
| Party game, first / last | 53 / 14 | 106 / 28 |
| Karaoke, a song you know, hard | 24 | 72 |
| Board game, hard | 18 | 36 |

The seconds behind these numbers are estimates, not measured play. Fishing still pays most.

**Notes.** `CLAUDE.md` went from 84 KB to 12 KB: it holds the rules for everything. What concerns one system moved, word for word, to `docs/systems.md`, by topic. The README has four new pictures.

**2D game:** nothing changed there but the version string.

**Measured** (this server's CPU, V_121 against V_122, 1,800 and 1,200 frames)

| | V_121 | V_122 |
|---|---|---|
| Laptop: frame, mean / p99 | 7.67 / 14.8 ms | 7.68 / 15.1 ms |
| Laptop: our own code (`_step`), mean | 2.41 ms | 2.47 ms |
| Phone size: frame, mean / p99 | 6.66 / 11.6 ms | 6.87 / 13.0 ms |
| Phone with the CPU slowed 4x: `_step` walking / driving / chase | 8.3 / 8.9 / 9.6 ms | 9.5 / 8.5 / 10.6 ms |

These are from before the two smoothness changes above. The merged version, measured again: laptop 8.33 and 8.41 ms, phone size 6.93 and 6.79 ms, slowed phone (five runs each, in mixed order) 9.9 / 9.5 / 11.6 ms for V_121 and 9.2 / 8.6 / 10.6 ms for V_122. Two runs of one version differ by about 10%, so: no slower, and not measurably faster. The goal of 8 ms on the slowed phone is still missed; the cost is spread over many small things.

**Checked:** 648 pairs of "in this state, start that" without trouble; police cars leaving a jam: 2 of 24 starts take over 90 seconds, as before; the rows of the player check: keyboard only and pad only (walk, phone, photo, car in, drive, out), one thumb on the right half (walk), calm mode (no police, no endless animation), small Android and iPhone sizes in every state.

**Not checked:** a real phone, real players, whether the new pay feels right.

## Round 18 (Dec 25 2026): V_121 code health

**Plan review 4.** Rounds 14 to 17 fit their five hours. Each shipped extra versions. Only cards with friends were left out. No bench card, no play report and no new words from the owner: lag on the laptop, "best gameplay and feel", and do not touch the 2D game still lead.

- **Kept:** round 19 (polish) and round 20 (hand over), in this order. No player type of the table is without something, so no new feature takes their place.
- **Changed, round 18:** one more check. The two bugs round 17 found late had one cause: something started while the player was still in a car or on a ride. A tool now tries every start from every state.
- **Changed, round 19:** it opens with the unsolved co-op message, before the ten rough edges.
- **Dropped:** nothing. "If time is left" is empty and stays empty: the last ten hours are for what is there.

**The split**

`js/world3d.js` went from 8,963 to 6,718 lines (target: under 7,000). Each system that moved has a file of its own:

| File | What | Lines |
|---|---|---|
| `world3d-city-build.js` | builds the city at the start | 743 |
| `world3d-map.js` | the small and the full map | 492 |
| `world3d-friend-figures.js` | friends: body, name, place in a car | 303 |
| `world3d-police.js` | who chases, from where, the helicopters | 210 |
| `world3d-toys.js` | the toy wheel, confetti, fireworks | 293 |
| `world3d-street-events.js` | food truck, golden cat, dance ring | 199 |
| `world3d-football.js` | the ball in the park | 121 |
| `world3d-body-pose.js` | arms and legs, for you and for friends | 44 |

Nothing the player sees may change in a split, so a new tool checks that: `tools/same.cjs` plays one fixed script in the old and the new version (same dice, same clock) and compares the whole world and the picture at 60 moments. All 60 are the same.

**Bugs found and fixed** (each has a test since V_122; the last part of 6, and 8, had none when this was written)

1. **A friend could not join any more** after the host's phone was locked for a moment. The host lost the line to the meeting server and never went back to it. Now it does, after 2 seconds and then slower. Friends already in the room never notice.
2. **A lost word about a board game** left a friend waiting for a table or a move for good. The host now says it again every 4 seconds. This is the best explanation for the co-op failure round 17 could not solve, not a proof: that failure never came back.
3. Tables of a room you left were still there in the next room.
4. **You could fish or ride the big wheel while something else held you:** from a buffalo, in the middle of a song, a talk or a round at the stove, while falling, knocked out.
5. A song went on after a knock-out.
6. A race that started in the air kept the parachute open in the car. A taxi shift could start in the middle of a race.
7. **A small leak:** every new figure of a friend or of yourself left one or two shapes on the graphics chip until you closed the page. In the city since V_72.
8. Two odd words from a changed game on the other side: a toy that is not a word threw an error, a skin named "constructor" was drawn without colours.

9. **Police cars could stand for good after a chase.** Four of them packed up behind an empty car in the lane: the first waited for the second to go before it drove around, the second waited for the first. A car that stands behind you no longer counts as "coming", and only one at a time drives around the same car. In 24 such scenes, 9 were stuck for good before, none now. Found by the test run that failed 1 time in 10.

**Checked and found fine**

- **Every start from every state** (`tools/mixups.cjs`, new): 24 states, 27 starts, 648 pairs. 20 had trouble before, none that matters now. Then 2,800 starts in a row at random: no trouble.
- **Damaged co-op messages:** 36,000, made from real ones, into a running host and a running guest. The world stays whole. Only the toy above threw an error.
- **Damaged saves:** 168,000 into 21 readers, and 28 starts of the whole game with broken saves in every place. It always starts. Only a save edited by hand (`{"toString":null}`) can still stop a reader; the game never writes that, so it stays.
- **Leaks:** out of the city and back 20 times, every festival, home, party, table, photo and skin twice (`tools/rooms.cjs`): no leak. Shaders stay at 57, page nodes and lamps do not move, memory ends at 136 MB (128 at the start). Shapes still grow by a few per trip: these are parts of the city that are drawn for the first time. Checked after six rounds of party games: every shape on the graphics chip is in the scene but two, and it is the same two every time. Never a new picture from a new figure or from leaving the city.
- Text from friends never goes into the page as HTML.

**Measured** (`tools/measure.cjs`, `tools/pair.cjs`)

| | After round 5 | V_120 | V_121 |
|---|---|---|---|
| Laptop, draws at spawn / street / park / beach | 158 / 159 / 164 / 145 | 138 / 135 / 139 / 120 | 138 / 135 / 140 / 120 |
| Phone, draws at spawn / street / park | 131 / 134 / 141 | 111 / 114 / 116 | 113 / 113 / 116 |
| Laptop, CPU a frame in the drive, median (95%) | 4.5 ms (7.4) | 4.3 ms (6.6) | 4.5 ms (6.9) |
| Side by side, 1,800 frames: step, median (99%) | | 2.2 ms (5.4) | 2.2 ms (4.9) |
| Side by side, 1,800 frames: whole frame, median (99%) | | 7.3 ms (13.2) | 7.5 ms (13.0) |

Thirteen rounds of new things cost nothing against round 5, so nothing had to be undone. V_120 and V_121 differ by less than two runs of one version do. Times of round 5 come from another day, so compare its draws, not its times.

**Not solved** (first in line for round 19)

- A car and a scooter drive inside each other for up to 8 seconds on the east road (x 107, z -70 to -25), and two scooters for up to 4 (x 105, z 40 to 80). `tools/watch.cjs` shows it in about half of the 20-minute runs. V_120 does it as often, so it is old.
- The co-op failure of round 17: likely gone with bug 2, not proven.

**Not checked:** a real phone, a real laptop's graphics chip.


## Round 17 (Dec 25 2026): V_118 board games, V_119 tiến lên, V_120 the city rests behind windows

**Built**

- **Games at every café table on the sidewalk** (65 tables, 195 stools). F on a stool opens the board, walking gets you up. MeoOS > Bản đồ > 🎲 Bàn cờ sits you down at the nearest one.
- **Ô ăn quan:** the stones are sown one by one, a tap skips to the end. **Caro:** five in a row on 15×15. On a phone a finger picks a square and "Đặt" plays it, with a zoom to nine squares. **Tiến lên:** southern cards for four, with a hint button.
- **Three computer players:** Bé Tí, Cô Bảy, Cụ Phước. No timer, undo, an unfinished game is kept, the rules are pictures.
- **With a friend** (the two boards): one opens a table, the other sits down from the list. The host of the room checks every move, so a changed game on the other side cannot cheat.
- 8 goals.

**Speed**

- The city behind an open window (shop, garage, armory, wardrobe, tables, prize film) is drawn half as often. Until now that happened only behind MeoOS, or after a minute without input.
- Our own code was profiled while driving through town: about 2.5 ms a step, and no single function takes more than 0.27 ms a frame. There is nothing big left to cut there. What still lags on a laptop is the graphics chip, and only a bench card from that laptop can show where.

**Measured** (computer players)

| | Hard beats three easy ones or one | Slowest move, processor slowed 4 times |
|---|---|---|
| Ô ăn quan | 197 of 200, 3 draws | 15 ms |
| Caro | 199 of 200 | 86 ms |
| Tiến lên, first of four (luck gives 50) | 162 of 200 | 25 ms a piece, spread over frames |

**Found on the way**

- Adding a fourth value to every computer player landed in a private setting of the caro player: it hardly looked ahead, and still beat the easy one, so no test noticed. Now all take the same values, and a test holds them to it.
- In co-op, a prize could be lost for the friend when the game stuttered: the claim went out before the spot that proves it, and the friend's game waits one second for that spot. The claim now follows the spot. The co-op run failed on it once, and a replay of 3 rounds on the old code lost at least one prize in two of them.
- A game opened from the phone while driving did nothing (live for a few hours in V_118): the trip took the car along and nobody can sit down in a car. One `getOff()` now serves tables, home, party games, doors and respawn.
- The English README was three rounds behind with its number of goals. A test compares both with the book.

**Not solved:** one co-op run failed at the new table step: the host opened a table and the guest did not see it within 30 seconds. The same step then passed 102 times (17 whole runs, 85 quick repeats, also straight out of a house and from random places). Nobody was knocked off a stool at any of the 65 tables in 25 seconds each. The co-op test now prints who got up and why, on both sides, when that wait runs out.

**Left out:** cards with friends (the host would see every hand).

**Speed, added in round 18** (V_117 against V_120, same machine): laptop frame 6.9 ms for both in the middle, 12.3 and 11.8 ms for the slowest in a hundred. Phone 5.9 for both, 10.8 and 10.1 ms. Draws on the laptop: 138 at the start, 135 in the street, 140 in the park, 159 at most in any direction.

**Not checked:** a real phone, a real laptop.

## Round 16 (Dec 24 2026): V_116 a home of your own, V_117 half the triangles

**Built**

- **Three houses to buy** at their own counter: the pink house in town (1,200), the beach villa (4,500, two floors), the hilltop mansion (9,000, two floors). Until you buy one it is the room it always was.
- **24 things to put in**, 12 spots a floor. The window is a plan of the room: tap a spot, tap a thing. Turn, move, put away (nothing is lost), six colours for the walls. The camera looks down at the spot you work on, and the room changes in front of you.
- **Your own things on show:** the fish you caught, the cups for your challenge stars, pictures from the album on easels, and gifts from the neighbours' stories.
- **Friends visit.** In a room, a friend's door leads to the friend's home, with the same furniture. They see it change while you move things. Only the owner can.
- **A cat** moves in with its little house. It walks about, naps and likes to be petted.
- **Quick phrases:** a ring of 12 with a picture each (T, the 💬 button when you have company, up on a pad). Words from a friend far away also come up as a line on the screen.
- "Go home" in the phone, except in a police chase or a party game. 6 goals.

**Speed and feel**

- **Every room in the city takes a third fewer draws:** 61 before, 40 now (bakery, mansion, same place and view). Walls, skirting, beams and lamps were 24 pieces, now 7. A pet is 7 instead of 13. Both look the same.
- **The last spot where you got stuck on foot is gone** (100, 37). It was not a post, as the log said, but a house corner: flat against the wall, an arm's length from the way past, you stood still. Now you walk round any corner like that. The robot walks all 10 km of sidewalk without a stop.

**Speed, V_117 (near only)**

- Half of what the graphics chip drew each frame was too small or too far to see: the parked scooters, stools, cups, birds and wire tangles of the whole city. One wire tangle, 80 cm wide, came to 55,000 triangles. Now only the ones near the camera are drawn (scooters and stools to about 130 m on a laptop, birds and cups to 80 m).

| Laptop | Before (V_115) | After (V_117) |
|---|---|---|
| Spawn | 270,000 triangles | 142,000 |
| Street | 266,000 | 134,000 |
| Park | 272,000 | 139,000 |
| Hà Nội | 245,000 | 107,000 |
| Hạ Long | 230,000 | 88,000 |
| Beach | 243,000 | 104,000 |

- Frame time on this machine, in turn, median, slowest 1%, worst: laptop 8.1, 15.3, 40.7 ms before and 7.9, 14.2, 21.9 after. Phone 5.9, 11.2, 14.0 and 6.0, 11.4, 15.8: the same. A real graphics chip has not measured it.

**Cut:** nothing.

**Cost:** a full floor of furniture with the cat is 16 more draws (limit 20). No new shader. Building a room takes as long as before.

## Round 15 (Dec 24 2026): V_112 Tết, V_113 festival people, V_114 the way back, V_115 first guest

**Built**

- **The flower street** in front of the Bitexco, by itself from two weeks before to two weeks after New Year's Day (2027: Jan 23 to Feb 20), or any day from MeoOS. Yellow mai, kumquat pots, flower beds, lanterns, four cây nêu, the animal of the year at the gate (goat, monkey, rooster, dog: 2027 to 2030). Pink peach blossom stands at the turtle's lake in Hà Nội.
- **Lion dance.** Six posts, three drum tunes of our own, two levels. The lane of a note is the post to hop to, so the picture alone is enough. **Two players share one lion** in co-op: one is the head, one the tail, and both get 150 for a dance with a star.
- **Bánh chưng, bánh tét, bánh chưng gấc**, wrapped in the real order (leaf, rice, mung bean, pork, mung bean, rice, string), with the kitchen's rules.
- **12 red envelopes** in the city, each with a riddle in the phone. No pin on the map.
- **Five customs**, each with one line that says what it is for: sweep the leaves, wish three neighbours a good year (three wishes to pick from, one fits the person), wrap a cake, ask the word master for a word, take a picture with others.
- **Midnight:** a count from ten and twelve salvos over the water, at the same time for everyone in a room.
- 8 goals (103 in 273 steps), 4 photo themes for the weeks of Tết, Tết talk on the street.

**Built, V_113 (festival people)**

- The flower street and the Christmas square were pretty and empty. Now 14 people (8 on a phone) stroll there: áo dài and nón lá, a branch of peach blossom, children with balloons, and coats and red hats at Noel.
- **They come to watch** when you dance the lion or conduct the choir, look at it, sway, and hop when it earned a star.
- They step out of your way, a car's way and the camera's way, and run from a shot. Each player sees their own; nothing is sent.
- **Cost:** 4 draws, no new shader, 0.02 to 0.04 ms a frame on this machine. Off or far away: nothing.
- **The test that walks them for ten minutes found that the gate of the flower street was shut** by the goat and two flower beds. A path is open now.
- The choir, like the lion, now stays whole above the panel on a phone held sideways. Before, the heads were cut off.

**Built, V_114 (the way back)**

- **Found by city watch with two stars:** officers inside houses, 14 places in 20 minutes. Whoever had left the sidewalk, to chase you or in a fright, walked straight back to the point where they left it, through any house in between.
- Now they walk to the nearest sidewalk that they can reach without a wall. City watch finds none any more with two and with three stars.
- Left alone: with stars, cars queue for a minute or more behind the police cars around a player who stands in the road. That is a road block.

**Built, V_115 (the first guest of the year)**

- The plan's first cut is in after all: **xông đất**, the sixth custom. After the last rocket a neighbour asks for you, another one each year, with a pin on the map that goes where they go. You have until that evening (about 90 seconds) to get there with the first wish. It pays 268 and counts once a year.
- The game says only what the sources agree on: the first person who enters after midnight is thought to bring the house its luck for the year ([VietnamPlus](https://www.vietnamplus.vn/xong-dat-ngay-tet-co-truyen-phong-tuc-y-nghia-va-nhung-luu-y-post1007150.vnp), [VTC](https://vtcnews.vn/nguon-goc-va-y-nghia-tuc-xong-dat-dau-nam-ar592843.html)). It leaves out the rules on who should not come: they differ by region and family, and they exclude people.

- **A freeze fixed on the way:** the secret letter job waited in a loop for police stars. In a party game no star comes, so the page would have hung for good.

**Cut:** nothing.

**Different from the plan:** there is no river in the city, so the fireworks go up over the sea, east of the street.

**Checked facts**

- Days: [2027](https://vtcnews.vn/tet-nguyen-dan-2027-la-ngay-nao-duong-lich-ar1053523.html), [2030](https://www.vietnamtourism.com/en/calendar), and a unit test that works out the new moon on the clock of Hà Nội for all four years. In 2030 Vietnam has Feb 2 and China Feb 3: the new moon is at 23:07 in Hà Nội.
- Sweep before New Year's Eve and not on the first day: [Luật Minh Khuê](https://luatminhkhue.vn/dieu-kieng-ki-khong-nen-lam-vao-mung-1-tet.aspx), [Znews](https://znews.vn/7-dieu-kieng-ky-vao-mung-1-tet-post1628214.html).
- Peach in the north, mai in the south: [SGGP](https://www.sggp.org.vn/tet-dau-chi-mai-nam-dao-bac-post676092.html) (which adds that today both are sold everywhere), [Văn Hóa](https://baovanhoa.vn/nhung-cay-hoa-tet-nao-la-xu-huong-nam-binh-ngo-2026-199583.html).
- Asking for a word: [VnExpress](https://vnexpress.net/nhung-phong-tuc-dep-ngay-tet-2944688.html). One source only.
- Bánh chưng square in dong leaves and northern, bánh tét round in banana leaves and southern: [VTC](https://vtcnews.vn/banh-chung-mien-nam-mien-trung-khac-banh-chung-mien-bac-the-nao-ar594533.html), [Vietnam Tourism](https://www.vietnamtourism.com/vi/banh-tet-mon-banh-mien-nam-an-the-nao-va-thu-o-au). The order of the layers: [Green SM](https://www.greensm.com/vn-vi/news/cach-goi-banh-chung).
- The riddles: [Chùa Cầu on 20,000 đ and Khuê Văn Các on 100,000 đ](https://vtcnews.vn/nhung-dia-danh-nao-duoc-in-tren-tien-viet-nam-ar911878.html), [Ngọ Môn, the main south gate](https://en.wikipedia.org/wiki/Meridian_Gate_(Hu%E1%BA%BF)), [Landmark 81](https://www.skyscrapercenter.com/building/vincom-landmark-81/18192). Taller towers are planned: change that riddle when one opens.
- The cây nêu stands as decoration. The game says nothing about its meaning, since no second source was found.

**Speed, V_111 against V_113** (60 frames each in turn, median, slowest 1%, worst): laptop 8.5, 16.1, 34.3 ms before and 8.4, 15.0, 25.4 after. Phone 6.8, 12.7, 18.0 and 6.9, 12.5, 15.1. Nothing got slower.

**Speed, V_111 against V_112** (this machine draws in software, so only the difference counts)

- Tết off, or you far away: the same draws (laptop at the street, phone at all six places), 57 shaders before and after. Median frame: laptop 6.4 and 6.5 ms, phone 4.9 and 5.0 ms. Worst frame: laptop 20.1 and 17.5, phone 14.2 and 13.0.
- Standing in the flower street, laptop, eight directions, day and night: at most 181 draws with shadows (173 without Tết, limit 300). Nothing new to link for the graphics chip while you play.

**Checked:** 919 unit tests, e2e in three parts with a new Tết step, co-op with two browsers dancing in one lion, screenshots on 1440 × 900, 390 × 844, 844 × 390 and 360 × 740. The screenshots found three things that are fixed: an envelope on a road, a kumquat pot in front of the camera, and a lion hidden behind the panel on a phone held sideways.

**Not checked:** a real phone, a real laptop with a graphics chip, the drums by ear, and a person from overseas reading the customs.

## Round 14 (Dec 24 2026): V_106 traffic goes around, V_107 camera studio, V_108 city watch, V_109 slip around, V_110 weekly photo theme

**Plan review 3.** Rounds 11 to 13 fit their five hours, each with one extra version, and nothing was cut. No bench card and no play report has come. The owner's last words: lag on the laptop, "best gameplay and feel", and do not touch the 2D game.

- **Kept:** Tet, home, table games, code health, polish and the hand over, in this order.
- **Changed:** clips are silent. Their sound sits in `js/audio.js`, which the 2D game uses too. One new function there would do it, if the owner says yes.
- **Changed:** after a merge, main's own CI run gets a look. It was red for five hours and nobody saw it.
- **New in "If time is left"** (the list was empty): a city watch that plays by itself and reports jams, and a photo theme every week.
- **Dropped:** nothing.

**Built, V_106 (traffic goes around)**

- **Found by a red test on main.** The police test failed twice in CI, and round 13 blamed a red light. That was wrong. The test had left a stolen car in the lane, and the whole street stood behind it. In the game it was the same: get out in the middle of the road and nobody passes for two minutes, or never while you stay within 20 m.
- **Now a driver waits 2.5 seconds, checks that the middle of the road is free, goes around and moves back in.** Also around a wreck, and around you when you sit still in your car.
- **Dancers block no zebra.** People near a boombox or a flash mob stopped to dance in the middle of a crossing, and the cars waited for the whole song. They finish crossing first.
- **Measured** (a car left at 9 places in the lane, 100 seconds each): the longest wait of any car was 99 to 100 seconds before, the whole test. Now 8 to 10 at 8 of them, which is a red light. The ninth had the test's own player standing in the road.
- **CI found one more case:** a driver bumper to bumper behind the stopped car clipped its corner (1.6 m, middle to middle). It now swings out slowly and sharply. Cars pass 3 m away.

**Built, V_107 (camera studio)**

- **8 poses** (wave, cheer, jump, hero, dab, sit, bow, kung fu), look at the camera, distance and height sliders, a self timer (3 or 10 s). Up to 4 calm people near you join in and wave.
- **Wide or tall.** A tall 9:16 picture for stories carries the city's name, your title and the game's address. The bright part of the screen is exactly the picture.
- **Frames** drawn in crayon: Tet, Noel, Saigon, Hanoi, beach. No image files.
- **Clips of 10 seconds**, up to 1280 × 720 (or tall), without buttons, with your frame. You can leave photo mode and play on while it records. When it is done, a small button waits; nothing covers the road.
- **Send or save:** the phone's own share sheet for the picture or the clip, else a download. The game uploads nothing.
- **Together:** a friend sees your pose. 6 goals (94 in 253 steps).
- **Keys:** 1 to 8 poses, C people, Space picture, V clip. Controller: A picture, Y clip, X people, left and right poses, B out.
- **Measured:** a 10 s clip in Chromium here is an mp4 of 0.3 MB (at most about 6 MB by its bit rate). Copying one picture for a clip takes 15 ms on this machine, which has no graphics chip and has to read the view back. The plan asked for 3 ms, and that cannot be measured here. So the recorder measures itself: over 6 ms it takes 15 pictures a second and not 30. Off, it costs one check a frame.
- **Cut:** sound in clips (plan review 3) and stickers. The frames carry the drawings.
- **Not checked:** iPhone and Android (recording, the share sheet), how fast it records on a real graphics chip.

**Built, V_108 (city watch)**

- `tools/watch.cjs` plays the city by itself and lists what no player would accept.
- **Its first run found two cars that drove one inside the other for minutes.** Two that turn into one lane side by side saw nobody in front. Now the one behind eases off. Two cars also started on the very same spot.
- **It found people walking through a noodle kiosk.** The cause was bigger: 13 sidewalks downtown were missing, because a house front stood on the usual line. Walkers now step nearer to the road at 12 of them. The one past the fire station stays closed. Downtown has more people on foot.

**Built, V_109 (slip around)**

- `tools/routes.cjs`: a robot walks every sidewalk (10 km) and drives every lane (6.6 km) as the player. **Driving: not one bump.** Walking: 4 spots where a post stood dead ahead and you stopped for good. Doors: all 188 can be reached, open the right room and let you out again.
- **You slip around posts, trees and bins now**, instead of standing still in front of them. One spot is left, at 100, 37: there you have to steer (fixed in V_116).

**Speed, V_105 against V_109** (this machine draws in software, so only the difference counts)

- Draw calls the same (laptop at most 167, limit 300), 57 shaders before and after.
- Median frame: laptop 8.5 to 8.8 ms, phone 6.5 to 6.8 ms. Worst frame: laptop 28.8 to 27.2, phone 25.4 to 14.3.
- One step of the game: 1.15 to 1.19 ms (limit 2.5). The 0.05 ms is cars looking beside them.
- Not measured: a clip on a real graphics chip.

**Built, V_110 (weekly photo theme)**

- One theme a week, the same for everyone, from the date alone: "Tháp Rùa • dáng Nhảy lên". 15 themes, two of them for Noel. It pays 500 once, keeps the picture, and counts in the city book (95 goals, 256 steps).
- The viewfinder says what is still missing ("Còn thiếu: khung Biển"). A card on top of the feed shows the theme and the way there.
- **A robot took all 15**, on a laptop and on an upright phone. Three first ideas asked for people or cars in the picture. With the city running there was about one person near enough, so nobody could have done them. They ask for a pose now.
- For round 15: add Tet themes with `season: 'tet'` next to the festival row.

**After the merge, V_111 (test only)**

- **V_110 was merged on a green CI while one local run was still going, and that run then failed:** "in the car after pulling the driver out". From now on a merge waits for the local runs too.
- **Cause: the test, not the game.** The test put the player at the driver's door of the first driven car it found. That car was on its way home from an earlier chase check, right beside a house, so the door was inside the wall. The game moved the player out by more than 0.9 m, which counts as walking away. A replay with the car at random places off its lane: 11 of 534 were cancelled this way, all by the wall. An instant cancel gives exactly the numbers of the failed run (1.05 s, driver still in).
- Now the test waits for a car whose door is free and that is the nearest one (`atDriversDoor` in `tests/e2e.cjs`). The same replay with that check: 0 of more than 1,900.

## Round 13 (Dec 24 2026): V_104 the stories

**Built**

- **Four stories**, told by Bích Liên (mum's pho), Minh Khang (the house in an old photo), Diễm Quỳnh (the song on the bus) and Thảo My (the cat with six names). 5 to 8 steps each, two endings. They offer them after your first favour in the city.
- **Every step is something the city already had**: talk, fetch a dish, take a picture, cook, sing, fish, give a lift, find a cat. At most 3 lines before you do something.
- **An ending stays in the city for good**: a pho stall, a recipe board, a small yellow house, a memory corner under the star fruit tree, a stage, a bench at the bus stop, a cat statue, a house with six doors. F does something at each one. At the stage (evening) and the bench (afternoon) Diễm Quỳnh sings when you come close.
- **Play again for the other ending**: both places stay. First ending 💵 800 and 5 points of friendship, the other one 💵 400.
- **MeoOS > Sổ Tay > Chuyện Trong Phố:** where each story is, the last talk to read again, put off, go on, play again, a pin.
- 2 goals (88 in 240 steps).

**Different from the plan**

- The words are in a strip at the bottom, not in a bubble over the head. A bubble is too small on a phone, does not follow the text size setting, and a screen reader cannot read it.
- **Together:** a story is each player's own. Nothing goes over the network, and each player sees only the places they earned.
- Nothing was cut.

**Found on the way**

- After a lift the neighbour got out in the middle of the road. They now walk to the sidewalk.
- The purple light of the ring stood between you and the person you talked to. It is off while they speak.
- **On a slow phone one tap could count twice.** The game answers a touch at once and drops the browser's own late click, but only when it lands on the same button. A tap that changes the button (or closes the panel) let the second click through. CI found it at one frame a second. Now a click at the spot of an answered tap is that same tap. This helps every button of the city, not only the stories.
- The neighbour whose story you are in asked for a favour in the middle of it. They wait now.

**Tests:** every path of every story from an empty save, with a save and load after each single thing. The city test plays all four through the real F key, car, kitchen and fish. The phone test does an offer by thumb and goes on after a reload. The co-op test checks that a story stays with its player.

**Measured** (V_103 against V_104, in turn on one machine, no real GPU)

| | V_103 | V_104 |
|---|---|---|
| Laptop, CPU ms a frame: middle, worst 1% | 5.2, 10.4 | 5.3, 9.7 |
| Phone, the same (two runs, order swapped) | 4.6 and 5.4, 8.3 and 10.3 | 4.8 and 5.1, 8.5 and 9.7 |
| World step with all eight places earned | 1.15 | 1.22 |
| Draws at the start, four directions | 132, 126, 149, 162 | 132, 129, 149, 162 |
| Shader programs | 57 | 57 |

The page that runs second in a pair is a little slower, so the two versions cost the same.

**Not checked:** a real laptop or phone, a person playing a story (10 to 15 minutes is an estimate from the steps), and the live site.

**Built, V_105 (lighter frames)**

- A CPU profile showed the biggest single item was working out where everything stands: 1,670 positions a frame, also for people and cars behind the camera. Those now get a turn every third frame. 1,670 became 1,040.
- They are right again on the frame they come into view, or when they jump. A test turns the camera fast for 720 frames and compares every visible one.
- **Measured** (V_104 against V_105, four runs, order swapped): middle frame 6.7 and 7.0 → 6.2 and 6.6 ms on the laptop view, 6.1 and 5.6 → 5.8 and 5.3 on the phone view. That is 4 to 7% of the frame, 6 to 9% of the draw part.
- **Same picture:** in 432 frames at 9 places, with the camera turning fast, the rule rested something 9,432 times. Not once was any part of it in view.
- **The police test** failed once in CI: it looked at one moment, and a car on its way home stood in a queue at a red light. 128 replays of the chase: 4 of 896 cars were still on the way after 25 seconds, all home 5 seconds later. The test now looks again after one light. A car that is really stuck still fails it. (Round 14 found this explanation wrong, see V_106.)

## Round 12 (Dec 24 2026): V_102 the neighbours, V_103 their hobbies

**Built**

- **Twelve people** with a name, a job, a hobby, a favourite dish and four places a day. They took the place of 12 walkers, so the crowd is as big as before. Each lives on one block and never crosses a road.
- **Where they stand is worked out from the hour**, not sent. In a room both players see the same person at the same place, and no message was added.
- **Talk with F** (or the action button). First press says hello, the second takes the favour. At least 13 lines each: weather, night, what you did last time, and warmer lines from 2 hearts on. No line twice in ten talks.
- **Favours**, up to 3 a day, one for each person: a lost cat, a dish, a lift, a photo, a fish. The first one ever is always the cat, 35 to 60 m away. "Để sau nha" in the phone puts it off for free.
- **Hearts** never fall and days away cost nothing. 3 hearts: a keepsake and 💵 300. 5 hearts: flowers at their home, and a new album picture together.
- **MeoOS > Sổ Tay > Hàng Xóm:** who they are, where they are now, a pin to find them.
- 2 goals (86 in 234 steps), album 26 pictures.

**Found on the way**

- Someone invited into your car never got out again before the car was gone. `unseatNpc` lets the neighbours out. Other walkers still stay in, as before.
- **The view snapped up when the mouse was caught again** (leave the view, click back into it). The browser sends one jump there and back, two or three times, and V_100's filter let the second through: 7 times out of 8 here. A jump that repeats to the pixel is now dropped: 0 out of 8. The city test had failed on it once, which looked like chance.
- Three of the lifts I had picked went 14 to 23 m. A test now asks for 45 m or more.

**Measured** (V_101 against V_102, in turn on one machine, no real GPU)

| | V_101 | V_102 |
|---|---|---|
| Laptop, CPU ms a frame: middle, worst 1% | 4.9, 9.4 | 4.9, 10.0 |
| Phone, the same | 4.3, 8.3 | 4.4, 8.0 |
| World step alone, average (laptop, phone) | 1.49, 1.41 | 1.56, 1.48 |
| Draws at the start, four directions | 131, 127, 147, 161 | 132, 126, 148, 162 |
| Shader programs | 57 | 57 |

The neighbours cost about 0.07 ms a frame.

A new player finishes the first favour in 22 seconds of game time when walking straight to everything (script). The goal was under 5 minutes.

**Not checked:** a real laptop or phone, a person playing it, and the live site.

**Built, V_103**

- Each neighbour does something at their place: a banh mi cart, a sewing machine, a pot of pho, an easel, a chess table with an empty stool, a microphone. Hands move, the chess player sits. They stop and turn to you when you come close.
- Four places moved a few metres: they stood at a lamp, a power pole or in a row of parked scooters.
- On a phone held sideways the message box covered the prompt that says what to press. It now sits above it.
- Cost: 0 to 1 more draw at the start, still 57 shaders. Laptop frame 5.0 and 4.9 ms (V_101 against V_103, 3,600 frames each), worst 1% 10.4 and 10.1. A few single frames over 16 ms (3 and 6) come at no fixed place and match nothing new.

**For round 13 (stories):** Bích Liên, Minh Khang, Diễm Quỳnh and Thảo My already speak about their story in their lines.

## Round 11 (Dec 23 2026): V_100 laptop controls, V_101 the shooting stall

**Built, V_100**

- **Keys:** one table for every key (`js/keys-logic.js`). Every key can be changed, two actions never share one, changed keys survive a reload. B opens the card: a keyboard picture, what a key does on foot, driving, flying and swimming, the mouse and touchpad row, the settings.
- **Mouse and touchpad:** a mouse speed setting, no jump when the pointer is caught, a two-finger zoom with a speed limit (a flick stops at first person), slower look through a scope, arrow keys can turn the view.
- **Shots:** the picture kicks and the crosshair opens, the aim never moves. The crosshair marks a hit. Target help on a controller only.
- **Screen:** full screen on L, HUD sizes for 1440p and 4K. A 4K screen at 100% drew 4.7 million pixels, now 2.5.
- The browser's own shortcuts press no game keys. A Vietnamese typing tool that eats W gets one hint.

**Built, V_101**

- A fair stall 28 m from the start: 40 seconds, a cork gun, three shelves. Cans 10, sliding fish 20, a gold star 40, a kitten that costs 20. Five hits in a row count double, ten triple.
- The same trigger for mouse, touch and controller. Targets are wider for thumbs. 3 stars (75 in the city now), 2 goals (84 in 228 steps).
- Star goals come from played games: 41 games each for a slow, a normal and a quick hand give 1, 2 and 3 stars.

**Found on the way: a phone button that did nothing.** The action button showed for Santa (V_96), the cat choir (V_99) and the buffalo (V_81), but a tap did nothing: how it looked and what it did were two lists. Now one call (`showAct`) sets both, a unit test keeps it so, and e2e taps it with a thumb.

**A failed CI run found two more:** the stall test needed six cans in 15 seconds and lost by bad luck in 7% of runs, now luck plays no part. Behind it, in 1 game of 800 fish took all three shelves and nothing else came for 15 to 25 seconds. One shelf now stays free of fish.

**Two old checks failed by chance, and are steady now.** Neither came from this round, V_99 gives the same counts:

- The shot at a parked car: 1 in 40 hits a scooter or car that drives by. The test now shoots until it hits.
- "Cars keep to their lane": two vehicles can be slow in a corner at the same time, 1 run in 90 (it failed on main on Dec 22 too). The test now looks four times. All 629 swings we saw ended within 8 seconds.

**Not from the plan:** the plan said H for the key card and F for full screen. H is the horn and F the action key, so they are B and L.

**Measured** (V_99 against V_101, in turn on one machine, no real GPU): the same, within noise.

| | V_99 | V_101 |
|---|---|---|
| Laptop, CPU ms a frame: middle, worst 1% | 11.2, 22.2 | 10.6, 20.4 |
| Phone, the same | 9.3, 15.9 | 9.3, 15.8 |
| Draws at the start, four directions | 131, 126, 147, 161 | 131, 127, 147, 161 |
| Draws beside the stall, four directions | 136, 133, 136, 162 | 138, 135, 138, 164 |
| Shader programs | 57 | 57 |

**Not checked:** a real laptop, touchpad, Mac or controller, a real Vietnamese typing tool, a person playing the stall.

## Round 10, second half (Dec 23 2026): V_99, the cat choir

Round 10 ended early, so it took the last open item of "If time is left", while it is still Christmas.

- Nine cats in three groups stand in front of the left door of Notre-Dame. Press F and conduct: a blue, yellow or red note makes that group jump and sing.
- Three carols with our own words about a Saigon alley. The tunes are from 1557, 1839 and 1857, so they belong to everybody. Two levels each, 18 stars, one goal (now 82 in 222 steps).
- The camera hangs over the conductor, so the cats stay visible above the panel on a laptop, an upright phone and a phone on its side.
- It reuses the karaoke panel, so it works with keys, touch and a controller. No new shader. The shared audio file and the 2D game did not change.
- **Cost:** 9 more draws within 70 m of the square during Noel, none elsewhere and none out of season.
- **Not checked:** how the carols sound to a person. The notes are tested, nobody has listened.

## Round 10 (Dec 23 2026): V_98, party games

**Plan review 2.** Rounds 6 to 9 fit their five hours with room for one extra version each. No bench card and no play report has come. The owner plays on a laptop and asked for "best gameplay and feel".

- **Changed:** laptop controls move from round 17 to round 11, right after this one. Nothing waits for that round, and it is the part the owner touches every second. Neighbours are now round 12, stories round 13, table games round 17. Neighbours still come before stories and Tet.
- **Kept:** camera studio, Tet, the home, code health, polish and the hand over stay in their places.
- **Smaller:** football is played on foot, two against two. The pitch is 32 × 20 m, too small for six cars.
- **Dropped:** nothing.

**Built**

- MeoOS > Co-Op > Chơi chung một trò: race, football, tag, hide as a street thing. The host picks, everyone gets a 10 second call (Y or N, A or B on a controller), a countdown, the game, a podium with pay.
- Race and football also work alone, against three computer players. Tag and hide need two people.
- A race lends each player the same kind of car from the traffic. Traffic clears the middle of the road, the cars take no damage, and a racer who is wedged or lost is put back.
- Who leaves never blocks a game: tested for every game, every phase, host and guest.
- A QR code of the room link, drawn in the game (`js/qr.js`, checked with a scanner library: 424 links of 1 to 106 letters read back).
- 3 goals (now 81 in 219 steps).

**Found on the way: friends in the north stood in the wrong place.** Co-op messages cut positions off at z = 420, but the city now reaches z = 560. A friend at Hồ Gươm was drawn up to 60 m away. All messages now share one box (`SYNC_BOX`).

**Found on the way: a friend cost 31 draws.** Five friends beside you cost as much as the whole street. Players now share a batch with the city's paints.

| Draws in one picture, shadows included (laptop view) | V_97 | V_98 |
|---|---|---|
| Alone, three places, busiest direction | 179, 160, 168 | 157, 138, 142 |
| With 3 friends beside you, the same | 277, 258, 267 | 158, 139, 144 |
| Shader programs | 57 | 57 |

**Measured** (no real GPU here): outside a game the time per frame is the same. In a game our part is 0.1 to 0.2 ms. The worst frame when a game starts is 25 ms (the warp across town). A steering robot that drives the real car ends mostly 1st or 2nd of 4, a few seconds or one gate apart.

**Not checked:** real people playing, a real laptop or phone, a real camera on the QR code, a room over a real network, 5 or 6 people at once.

## Round 9 (Dec 23 2026): V_96, Noel in Saigon

**Built**

- The square of Notre-Dame from Dec 15 to Jan 1: a 15 m tree, a nativity cave of paper, four stalls, star lanterns, soap-foam snow, Santa. MeoOS > Đài > Dễ chịu > Lễ hội turns it on all year, or off.
- 16 presents on roofs, one in each district. Santa lets you go over the nearest one with a parachute. 💵 100 each, 50 more straight out of the parachute, 1,000 for all.
- A timed run: 8 presents, 8 doors, two wheels pay half more. Snowballs, Santa hats on people, Noel lines, fireworks at midnight. 5 goals (now 76 in 206 steps).
- For Tet (round 15): one row in `FESTIVALS`, one builder in `FESTIVAL_BUILDERS`. The presents, Santa and the run are Noel's own.
- **Together:** each player has their own festival setting. A snowball needs no new message (it is the balloon toy). Midnight follows the host's clock, so a room sees one show.

**Found on the way: whole places vanished.** three.js starts every batch piece at the map's origin. A shape built in world places never "moved" from there, so it got no size, and it was not drawn when the origin was out of view. That hid all of Hoàn Kiếm lake, the walls of Notre-Dame and more, 61 pieces, on phones first and on laptops when you turned. It was there since V_87. A unit test and an e2e check now fail on any piece without a size.

**Found on the way: confetti cost 30 draws a burst.** Each sheet was its own draw, and up to ten bursts can be in the air: a win could add 300 draws. Now one draw a burst, and a water splash two (was 19). The picture is the same.

**Found on the way: drawn twice.** 89 see-through two-sided sheets (beams, rings, glows) were drawn back then front, and three.js worked out their shaders again both times, every frame. Now one pass.

**Measured** (no real GPU here)

| | V_95 | V_96 |
|---|---|---|
| Laptop drive, two versions in turn, CPU per frame: median / p99 | 4.4 / 8.4 ms | 4.1 / 7.6 ms |
| Phone drive, the same | 4.9 / 8.9 ms | 4.8 / 8.5 ms |
| Draws at spawn, street, park (laptop) | 156, 158, 161 | 156, 157, 160 |
| Shader programs | 61 | 57 |

- Noel on against off, on the square at night: 11 more draws on a laptop (limit 25), 11 on a phone (limit 12), CPU the same to 0.1 ms. At spawn the presents are 1 draw. Off: nothing in the scene.
- The square is built in slices; the worst frame of that was 5.2 ms of our code. No new shader is linked when you walk up.

**Not checked:** a real laptop or phone, a real parachute landing by a person, how hard the run's clock feels.

**Moved:** the choir you conduct goes to "If time is left".

### V_97, rescue shifts (the first item of "If time is left")

- Take a fire truck, an ambulance or a police car from its station and press the horn. It is the siren now, and the first press takes three calls: put out fires, bring patients in, chase a bag thief. No new button.
- Up to 3 stars a call: done, in time, no bump. The time comes from the metres by road, at half the speed of the slowest truck. Nothing can be lost. A shift pays 380 to 950.
- The siren makes the cars ahead pull to the right and crawl for 8 seconds.
- Taking a police car still costs 2 stars, unless you press the siren within 12 seconds: then you are on duty.
- With friends, the calls belong to the driver. The others see the car and its lights, not the fire or the thief.
- The co-op test failed about one time in four at the step where a guest hits a pedestrian (V_57). The test moved the guest and hit at once, so the host still saw them 175 m away and the pedestrian let go of them. The game was right. The test now waits until the host sees the guest there.

## Round 8 (Dec 23 2026): V_93, no hitches

**What the long frames were.** The game now names them itself: `?perf=1` keeps the 20 worst frames of a visit with what ran in them, and "Copy" on the result card sends the list. A frame that came late although the game was quick says "máy bận" (the graphics chip, the browser or another program).

| Found | Now |
|---|---|
| three.js looked through 3,645 objects twice a frame; under 300 drew something | it gets a short list: 445 at spawn |
| 950 pieces of rides, lucky cats and landmarks moved every frame, also 400 m from anybody | far things move every 2nd to 12th frame, parked cars are looked at every 4th |
| 780 KB of tables went to the graphics chip every frame for a few changed numbers | only the changed rows: 210 to 240 KB |
| A house's details were built in one go when you came near, 2 to 5 ms | slices of 1 ms (phone 1.5), from 25 m before they show |
| The outline check read 3,900 places from all over memory, up to 5 ms | places that never change are read once |
| The HUD wrote the same words again 8 times a second, and the page did its layout again | standing still: 0 layouts a second (was 7.8) |

**Measured** (V_92 and V_93 in turn in one browser, `tools/pair.cjs`, CPU per frame, no real GPU)

| | V_92 | V_93 |
|---|---|---|
| Laptop view, median / p99 | 7.4 / 13.9 ms | 6.3 / 11.2 ms |
| of that the draw, median | 5.7 ms | 4.5 ms |
| Phone view, median / p99 | 5.7 / 10.5 ms | 4.7 / 8.9 ms |

- The 40 s drive of `tools/measure.cjs`, one after the other: median 5.1 to 3.8 ms, p99 9.8 to 5.9 ms, frames over 8 ms 28 to 2, worst 11.3 to 10.1 ms. Draws are the same in all six places (156, 158, 161, 138, 122, 145).
- 7 minutes of driving in the real loop, 25,169 frames: 22 took over 16 ms, 3 a minute. V_92 had 13 to 17 a minute. The worst was 28.7 ms.
- 50 rooms and three rounds of every street event: nothing is left behind on the graphics chip, memory 125 to 127 MB. The counts still rise by about 15%, because cars and stalls are seen for the first time.

**The plan was wrong about one thing.** It said to free 10,000 sleeping objects first, because a full memory clean-up takes 60 to 70 ms. That was a forced one. In a 60 s trace of normal play there was no full clean-up at all, and the small ones took 1 ms (median), so that work was not done.

**The goals of the round:** no frame over 16 ms in that drive is met, and rooms leave nothing behind. In long play a few frames over 16 ms are left (3 a minute here), spread over all parts of the frame. Opening a shop still takes 8 to 11 ms, nearly all in the browser's own `showModal`. Saves are small and were in none of the worst frames, so they stay as they are.

**Not checked:** a real laptop or phone. `?perf=bench` on the owner's laptop now says what is slow there.

### V_94: less to paint

Everything before was about the processor. This one is about the graphics chip, which on a thin laptop is often the slower half.

- **Found:** three.js reads the shadow map 17 times for every pixel of the city, in full sun and in full shade too. Only the edge of a shadow needs that.
- **Now:** 5 reads first (the middle and four corners). When they agree, that is the answer.
- **Same picture:** on the same frozen frame in five places 0.01 to 0.28% of the pixels change, nearly all by less than anybody can see.
- **Measured** in the software renderer, two versions in turn: one picture takes 236 instead of 275 ms at spawn, 226 instead of 259 on the street, 162 instead of 188 in Hanoi, 259 instead of 271 in the park. A real chip will show another number. It does the same 12 reads less for each lit pixel.
- **Tried and dropped:** painting the ground after the houses (276 against 280 ms, nothing). Edge smoothing (MSAA) costs about a quarter of the picture time here, but the ink lines need it.

### V_95: name the slow half

- The result card of `?perf=bench` now names the graphics chip, how long it works on one picture, and which half is slow: the chip, our code, or neither. Firefox and Safari may hide the time, the card then shows "?".
- Some laptops play with "graphics acceleration" switched off in the browser. Then the processor paints every pixel, and no version of the game can be smooth. The game now sees that, says it once, and keeps the way to fix it in 📱 > Đài > Hình ảnh.
- The co-op test failed twice on its own rules, not on the game: it looked at a bobbing swimmer a second time, and it counted cash while a new district paid the host. It now reads what the wait saw, and counts paid events.

**Not checked:** the chip time on a real chip. The software renderer here has no such clock, so only the code around it is tested.

## Round 7, second part (Dec 23 2026): V_92, fewer pauses

The kitchen took under one of its five hours, so the first part of round 8 (no hitches) was built here.

**What was wrong**

- The game made 632 KB of throwaway memory every frame while driving. The browser stops the game to clean that up, and those stops were among the longest frames (36 to 49 ms here).
- three.js used one shadow material for plain, instanced and batched meshes. It needs another shader for each, so it looked the shader up again 2 to 3 times in every shadow picture.
- 20 objects (the 18 landmark guards and 2 more) had left the city batch: their shape was compacted after the batch copied it. They drew themselves and sent their pictures to the graphics chip on first sight.
- The first burnt car linked its shader in the middle of play, 35 ms.

**Measured** (V_91 and V_92, two pairs in turn, laptop view)

| | V_91 | V_92 |
|---|---|---|
| Throwaway memory a frame, driving / walking | 632 / 611 KB | 305 / 287 KB |
| CPU per frame, median | 6.9 and 6.6 ms | 5.8 and 5.6 ms |
| Our own step, median | 1.9 and 1.8 ms | 1.4 and 1.3 ms |
| Frames over 8 ms in the drive | 270 and 179 | 107 and 98 |
| Draws at spawn / street / park | 158 / 159 / 165 | 156 / 157 / 162 |
| Shaders linked during play (27 moments) | 1 | 0 |

- The new collision, seat, traffic and driving code gives the same answers as the old on 200,000 random inputs.
- New tools: `tools/garbage.cjs` (who makes the memory) and `tools/hitch.cjs` (the worst frame of 27 moments).

**Not better yet:** the worst single frame. One V_92 run still had a 34 ms frame (V_91: 19.5 and 18.6), and `tools/hitch.cjs` still finds a few of 40 to 70 ms in both versions. Its count of long frames swings too much between runs to compare. A full clean-up takes 60 to 70 ms here, because the scene keeps about 12,800 objects alive, and 10,200 of them are only sources of the city batch. That is the main job left for round 8.

**Not checked:** a real laptop or phone.

## Round 7 (Dec 22 2026): V_91, street kitchen

- **Three kitchens** in places that already stand in the city: Phở Béo, the Nắng Mai bakery (bánh mì) and Cà phê Văn Ngu. "Vào bếp nấu, giao món" is in each shop's window.
- **A shift** is 3 minutes. The guest's dish shows its steps as pictures. Tap them in order, then stop a mark in the green to pour. From the 4th guest on, some want a part left out or added. A wrong tap costs 2 seconds, a late dish pays less, nobody shouts and no shift is lost.
- **9 dishes**, and a tenth, bún cá, once you have caught a fish.
- **Delivery:** three doors within about 250 m, near first. The bowl follows the taxi's comfort rule (`stepFare`), so a crash spills it. A cold bowl loses one star. Your car waits outside when you take the round.
- **Growth:** 3 stars and 3 tools for each place, 5 new goals in the book.
- **Two cooks:** a friend who stands in the same shop sees "Phụ bếp". The cook who opened the shift owns the orders, one order has one cook, guests come 1.7 times as fast, and both are paid in full.
- **The way there:** MeoOS > Nhiệm vụ > "Nấu ăn" pins the nearest kitchen.

**Tuning, from 60 simulated shifts for each cook and place:** a perfect script always gets 3 stars, an average player 2 to 3, a slow first try 0 to 1. The longest wait with no guest is under 1.5 seconds.

**Measured** (V_90 and V_91, four pairs in turn on the laptop view): draws are the same in all six places, median CPU per frame 5.9 ms on both, p95 between 8 and 10 on both.

**Found by playing it, each now has a test or a rule:**

- A touch counted twice, once as a press and once as the click after it. Every second tap was "wrong".
- The last tap of a shift landed on the menu that replaced the tray, and bought a knife.
- A friend's kitchen "closed" on a slow machine, because the owner repeated the state on the game's clock. It uses real time now.
- Toasts lay on the tray in landscape. For the kitchen and the karaoke they now sit at the top on phones.

**Not checked:** a real phone, laptop or controller, and how the pay feels over an evening. One average shift pays about 💵 260 to 310 in the simulation, before new stars.

## Round 6 (Dec 22 2026): V_89, V_90

**Plan review 1.** Rounds 2 to 5 fit their five hours, round 5 took under two. The owner's last words are about lag on a laptop, and no bench card has come yet.

- **Changed:** "no hitches" moves from round 11 to round 8, and the neighbours take its place. The slowest frames matter more to the owner than new content, and the content rounds after it then start from a clean base. Stories (round 12) still come after the neighbours.
- **Kept:** the kitchen next, Noel before Christmas, everything after round 11.
- **Smaller:** round 17 loses the look lag, which is fixed here.
- **Dropped:** nothing.

### V_89: moving answers at once

- **The view turns in the same frame.** The whole camera used to glide after its goal, turns too, so a turn of the mouse was 90% done after 16 frames, a quarter of a second. Now only the point it hangs on runs after the player.
- **No camera in a wall.** The old check looked at 8 points, and the glide went through corners after it. Now it looks every 0.6 m and closes in on the wall. With a wall at your back it looks ahead over your head.
- **Walls.** Any touch used to throw the car back at a quarter of its speed. Now a slant slides along and turns the nose, a hard slant is one crash, straight in still bounces. Posts, coasts and other cars follow the same rule. Traffic and police keep the plain stop, because their "am I stuck" rule reads it.
- **Handbrake turn:** slide and brake at once swings the car half round within about a second, and it never starts to reverse.
- **Body:** it squats, dives, leans, lands and points into a slide, and the front wheels turn. Bikes lean in with their rider. Friends' cars do it too, from what is already sent.
- **Steering** by class: sport, normal, heavy, bike.
- **Walking:** legs reach full speed in a tenth of a second, steps match the ground speed, and a jump counts 0.1 s after an edge and 0.13 s before landing.

**Measured** with the new `tools/feel.cjs` (frames at 60 a second):

| | V_88: first / 90% | V_89: first / 90% |
|---|---|---|
| Look, the view turns | 1 / 16 | 1 / 1 |
| Steer, the car or its wheels turn | 2 / 28 | 1 / 28 |
| Steer, the view follows | 6 / 29 | 3 / 28 |
| Brake, the body dives | never | 1 / 10 |
| Walk, jump, gas | 1 | 1 |
| View behind the car in a full turn | 28° | 15° |

Ten minutes of scripted driving and running, 36,000 frames: camera inside a wall in 44 frames before and 1 after. Draws are the same as V_88.

The target was two frames for every row. The view behind a steering car takes three, on purpose: the wheels answer in the first frame, and a view nailed to the car makes people queasy.

**Learned:** a car that runs exactly along a wall is pushed out by a rounding error, and the direction of that error means nothing. Ask how long a push is before asking where it points.

**Not checked:** a real laptop, phone or controller.

### V_90: the small garage

- **12 cars for sale**, 300 to 5000 cash, at the two garages and the other two places that paint (the race paddock, the plane hangar). The bought car is the one that already stands or drives in the city, so there is no new model and no new draw.
- **Yours means:** it leaves the traffic and waits by the garage, nobody takes it, it comes first when you call a car, and it keeps its paint and tuning after a wreck, a reload and a save code.
- **Paint:** 8 colours, and 3 rare ones for 10, 20 and 30 smash boards. That was owed since V_83.
- **One tuning step for each car:** engine (faster), tires (sharper) or a bigger nitro tank.
- **Book:** one new goal, 1, 4 and 12 cars.
- **In a room:** friends see your paint while you drive. Before you drive it they see the plain car.

**Measured** against V_88, two runs each, back to back: at most one more draw, the same textures and shaders, and the middle frame of the drive is as quick (5.2 to 5.3 ms on the laptop view, 4.6 to 4.8 ms on the phone view).

**Learned:** the unit tests did not see an import of a name that does not exist, only the browser did, for the third time. A test now checks every imported name in `js/`.

## Round 5 (Dec 22 2026): V_87, V_88

### V_87: light everywhere

Goal: the city is light to draw, on a laptop first, and opens without a freeze. No new content, on purpose.

- **City batch** (`js/world3d-city-batch.js`, before: crayon batch). It now takes almost everything with a plain look: house walls, signs, night glow, car glass, faces, toon parts with a picture. Three ideas make that work:
  - a small table with the colour, opacity and shine of every material. Code that fades or tints a material works as before;
  - pictures of one size are layers of one texture (`js/world3d-paint.js`);
  - a house knows its far and near walls as two looks of one mesh.
- **three.js walks less.** Things that sleep and are wholly in the batch are left out of the list it goes through twice a frame.
- **Opening screen.** The city is built in slices (`js/world3d-slices.js`) behind a small road with a car on it. Shaders are linked and pictures are sent to the graphics chip there too, and the screen lifts after the first pictures.
- **Faster build.** Every matrix of the city was worked out again for each map cell, and the page asked the graphics chip for errors after every picture. Both are gone.
- **A lighter view for phones.** A phone that stays slow for 4 s at its lowest sharpness draws less city, and remembers it. The setting "Hình ảnh" now shows on phones too (Tự động, Nhẹ). A phone held at 30 a second by its battery saver is left alone.

**Measured** (`tools/measure.cjs`, back to back, no real graphics chip):

| | V_86 | V_87 |
|---|---|---|
| Laptop, draws at spawn / street / park / beach | 517 / 482 / 502 / 423 | 158 / 159 / 164 / 145 |
| Laptop, most draws in any direction | 800 | under 230 |
| Phone, draws at spawn / street / park | 314 / 303 / 319 | 131 / 134 / 141 |
| Laptop, CPU a frame in the drive, median (95%) | 6.9 ms (11.3) | 4.5 ms (7.4) |
| Textures on the graphics chip / shapes, laptop | 555 / 1572 | 256 / 327 |
| Longest freeze while the city is built | 2.0 s | 0.4 s, behind the moving opening screen |

The first picture itself takes 2 s more here, because the processor paints it. It is behind the opening screen too. A real graphics chip should need far less, but nobody has timed one.

This machine changes speed during the day, so only numbers from the same run may be compared. A later, slower run gave 11.0 and 8.3 ms.

Pictures by day and night from four places: at most 0.27% of the pixels differ clearly, most of them people who stand elsewhere.

**The first load:** 3.65 MB in 119 files before packing, no video. three.js is 0.69 MB of it, `world3d.js` 0.38 MB. Nothing there is worth a round: the wait was the build, not the download.

**Left out**

- Offline (`sw.js`). Scripts and styles are already kept for good by the browser after the first visit, so it would not make the game smoother. A service worker also changes how the 2D game loads, and that part must stay as it is.
- The three.js update (r170 to r188). The batch reads private fields of `BatchedMesh`, so an update needs its own test round. No reason for it today.
- Painting far walls into shared pictures (the plan's first idea): the walls use only 14 pictures, tinted. A layer each was simpler and looks the same.

**Learned**

- three.js r170 works out the shader of every `BatchedMesh` again each frame, because it reads `colorTexture` and never sets it. Our mesh sets it to null.
- `BatchedMesh` checks every piece against the camera by rebuilding its matrix. `CityMesh` keeps a sphere per piece instead.

**Not checked:** a real laptop or phone, and the live site.

### V_88: steady frames

After V_87 the slow frames of a drive all fell on the distance check, five times a second: house details, hiding, outlines and the batch in one frame.

- The check does one part a frame. A house that waits for its details gets them on the next frames, not at the next check.
- House details are put together with plain numbers instead of a vector per corner, and in one walk instead of three.
- The list of outlines is made anew a tenth at a time. Before, one frame every 2 s looked through all 13,000 objects.
- Shaders are asked for their inputs behind the opening screen. three.js did that at the first use, which could be in the middle of a drive.

**Measured** on the hotel loop, three pairs, V_87 against V_88: frames more than 1.9 times as long as the usual one, 18 / 26 / 43 of 900 before and 5 / 11 / 8 after. The slowest 1% start at 9.2 / 9.5 / 10.3 ms before and 7.4 / 7.8 / 10.7 ms after (this machine slowed down in the last run).

**Not checked:** a real laptop or phone.

## Round 4 (Dec 22 2026): V_82 to V_86

### V_82: drift boost and stars on the road

- Drift boost: a slide charges at 0.9 s and 2.2 s, letting go gives +18% for 1.2 s or +30% for 2 s. Blue and orange smoke, a coloured edge on the combo chip, a sound and a buzz show the level. A crash loses it.
- 16 challenges on the road, 72 stars in all: 5 speed traps, 4 long jumps, 4 drift zones (10 s in a ring), 3 laps with a ghost (the V_50 lap counts as one, and an old best time gets its stars).
- MeoOS > Map folds the 24 challenges by kind.
- Speed lines above 80% of top speed, and a tip of the picture of at most 2° on a hard landing. Both follow the camera shake setting.
- 3 new goals, and a fourth step for the star goal (72).

**How the goals were set:** a test drives every challenge with stock cars and real walls. A small car always gets a star. In 10 of 16, the fastest vehicle without boost or nitro misses the third star. Real players also meet traffic, so the goals keep 15% or more of slack on the laps.

**In a room:** a friend sees the push as a nitro flame. Stars and zones are personal.

**Measured:** draw calls 410 / 335 / 551 (spawn / street / park), 5 more than V_81.

**Changed from the plan:** traps and jumps pay half of a flown course per star. A pass of five seconds paid 💵 1,050 at first.

**Learned:** unit tests did not see a missing import in `js/world3d.js`, and three drift zones had lamp posts and umbrellas inside. Only the running world showed both.

### V_83: 30 smash boards

- Boards with a cat face: 22 in alleys and gates, 7 on roofs, 1 on the pier, in 15 of 16 districts. Walk or drive through one: it breaks, once. 💵 50 each, 💵 300 more for every tenth.
- The full map marks the boards of districts you have been to: hollow is still there, crossed is broken.
- A new goal with 4 steps. Every tenth board owes a paint colour, which round 6 (garage) hands out.

**How places were checked:** a unit test walks the city from the start on a 2 m grid and reaches every ground board. The browser test looks down on every roof board to see that the drawn roof does not hide it.

**In a room:** boards are personal.

**Measured, both versions together:** draw calls 411 / 336 / 552 (spawn / street / park), 6 more than V_81. `_step` median of 5 runs 1.41 ms, V_81 on the same machine 1.33 ms.

**Learned:** five of the first seven roofs hid their board inside a raised block. Of 185 flat roofs, 69 are drawn within 0.25 m of the height the code uses (five points per roof).

### V_84: karaoke (from "If time is left")

- The mic in every karaoke room opens a list: 3 songs, easy and hard, 18 stars. Notes fall on three lanes, tapped with a thumb, A S D, the arrows or a controller. The words are our own.
- The radio's songs moved to one table (`js/songs.js`). The notes on the screen come from it, so they always match the music. The band plays on, and the melody is a meowing cat that sounds only when the player hits a note.
- Each lane has its own shape and place, not only a colour. It works without sound. Late taps from a Bluetooth speaker: after each song the game moves halfway toward the player's own delay.
- 2 new goals with 5 steps.

**How the stars were set:** tests sing every song. In time gives 3 stars, always a bit late gives 1, drumming on all three lanes gives none.

**In a room:** friends see the 🎶 bubble. Stars are personal.

**Not checked:** how it feels on a real phone, and the delay of a real Bluetooth speaker.

### V_85: three goals a week (from "If time is left")

- Every Monday three new goals, one for the road, one for work, one for fun. The week number picks them, so everybody has the same three and no server is needed. 20 goals in the pool, and a row shows its whole list before one comes back.
- 💵 300 each, 💵 700 more for all three. A new goal in the book counts finished weeks (1, 4, 12).
- They sit at the top of the city book with the days left.
- They differ from the daily tasks: those are errands on the map, these are things the player already does.

**In a room:** the same goals for all, each player counts their own.

**Not checked:** whether the numbers fit a normal week of play. They are set from the steps in the city book, not from real players.

### V_86: smooth on a laptop

The owner, on Dec 22: the game is too laggy, most of all on a laptop. All past tuning went to phones: a laptop drew four times a phone's pieces, 5.2 million pixels a frame on a 2x screen, and every shadow again each frame over 300 m. The rule that lowers sharpness only woke up under about 38 frames a second.

- **One table of views** (`js/world3d-view-logic.js`): phone, light, smooth, nice. A laptop starts on smooth: half the pixels, the far city in the haze from 690 m, small things and outlines fade sooner.
- **It keeps itself smooth.** Frames late for 1.5 s: fewer pixels if the picture is the slow part, less city if our own code is. The choice is remembered for next time. A new setting, "Hình ảnh", can fix it to light or nice.
- **Shadows** every second frame, from things near you only.
- **Crayon batch** (`js/world3d-crayon-batch.js`): hundreds of loose crayon parts and their outlines (cars, street people, stalls, rides, boats) go to the graphics chip in a few draws.
- **Things that never move sleep:** their positions are no longer worked out again each frame (about 13,000 objects before).
- `tools/measure.cjs` counts all of this for a laptop and a phone, on any version.

**Measured** (1440×900 at 2x, this machine, no real graphics chip):

| | V_85 | V_86 |
|---|---|---|
| Pixels a frame | 5.2 million | 2.6 million |
| Draws at spawn / street / park / beach | 1443 / 1381 / 1444 / 1220 | 517 / 482 / 502 / 423 |
| Shadow draws at spawn | 399, every frame | 54, every second frame |
| CPU time a frame in the drive, median / 95% / worst | 22.6 / 32.2 / 39.7 ms | 9.2 / 14.6 / 42.2 ms |

One run each, back to back on a quiet machine. Without the crayon batch (`?batch=0`) V_86 takes 11.5 / 19.9 / 38.0 ms and 922 draws at spawn. The single worst frame did not get better: that is round 11.

**Changed from the plan:** the plan had ruled out `BatchedMesh`. It is used here for separate moving parts, not in place of merged buildings. The rest of the plan now puts smooth and light first (see the top of `rounds-plan.md`).

**Not checked:** a real laptop's graphics chip, so there is no number for frames per second. The old look is one setting away.

## Round 3, extra versions (Dec 22 2026)

These come from the "If time is left" list of the plan.

### V_79: storm, captions, map shapes

- Storm: a sixth weather with lightning, thunder that follows by distance, wind that leans the rain and the umbrellas, and rocking boats. With camera shake off the screen does not flash, and with it low the flash is dimmer.
- Captions for sounds (MeoOS > Đài > Dễ chịu, off by default): a shot, a blast, a siren, thunder, a bite or an event shows a word and an arrow.
- Every marker on the map has its own shape, so nobody needs the colours.
- New goal: minutes outside in a storm. New album picture: a lightning bolt.

**Measured:** draw calls 397 / 310 / 546 (spawn / street / park), the same as V_78. `_step` median of 5 runs 1.58 ms, V_78 on the same machine 1.63 ms. That machine is slower today than in the table below, so compare only numbers from one run.

**Learned**

- Bolts were hidden behind houses. The code now looks for a spot the player can see.
- Four end-to-end runs side by side on 4 cores make waits of 8 to 10 s fail. Every wait in the page is now 20 s.

### V_80: a bus line you can ride or drive

- The Mèowami bus runs a line of 10 stops with shelters. It stops by itself. F gets on for free. At a stop, G (🪑 on a phone) asks for the wheel: no police star.
- At the wheel: stop inside the blue ring, people get on and off, each one pays 💵 25, a drive without a knock adds a tip, a full loop adds 💵 200.
- A player who waits does not wait long: when nobody can see the bus, it takes a short cut.
- Drivers brake for a person in their lane, not for one on the sidewalk. Before, one person at a stop held up the whole lane.
- 2 new goals: ride past all stops, passengers dropped off.

**Measured:** draw calls 405 / 330 / 547 (V_79: 397 / 310 / 546). `_step` median 1.45 ms. On the phone profile a waiting player had the bus after 15.5 s. A scripted shift over 11 stops paid 💵 1,040 and the loop bonus once.

**Co-op:** the bus belongs to the host like all traffic, and a guest may ride or drive it. The five passengers show only on the driver's screen. The two-browser run passes, but it has no bus step.

**Learned:** four of the first ten stops lay in reach of a shop door, and the door won the F key. A test now keeps every stop clear of doors, shops and junctions. A waiting taxi job also blocked the bus shift without a word. The end-to-end check failed only when the game drew that job, so it now always sets it.

### V_81: the countryside

- West of the university bus stop: a rice field, two buffalo, a monkey, and two lines of ducks (the second one crosses the beach road).
- F gets on a buffalo and off again. It walks a bit faster than you do.
- Every driver brakes for the ducks. Wait for them without scaring them and they pay 💵 60.
- The monkey takes the hat you wear and runs. A sprint gets it back, with 💵 80. After 32 s it gives up and gives the hat back. In calm mode it leaves you alone. Only the look goes: the saved hat stays yours.
- 3 new goals (58 goals, 157 steps).

**Measured:** 5 more draw calls next to the field, none at the three usual spots. `_step` median 1.41 ms, V_78 on the same machine 1.63 ms.

**Co-op:** the ducks follow the shared clock, so everyone sees the same line. The buffalo and the monkey are personal: a friend sees you walk. The two-browser run passes, but it has no animal step.

**Learned:** the co-op test timed out twice on the invite link. The third world needed 88 s to open beside two running ones (89 s on V_80, so not new), and the limit was 90 s. The test now pauses the other two first.

## Round 3 (Dec 22 2026): V_78, easy start

**Built**

- First five minutes: walk, get in the pink car, drive to the ring, buy a snack, open the phone. A chip, a moving hand on the real button and the purple ring show the way. Pays 💵 180 in total. Only an empty save sees it. It leaves after 90 s without progress.
- Comfort settings (MeoOS > Đài > Dễ chịu): words and buttons at 100, 115 or 130%, left-handed layout, camera shake, calm mode, auto gas, phone vibration. The save code carries them.
- Controller: walk, drive, fly, shoot, and move through MeoOS. Prompts show the button names of the device in use.
- Phone manners: the screen stays on while you play, a knock or a bite buzzes on Android, the game has its own icon on the home screen.
- 4 new goals (52 goals, 144 steps): a long drive without a knock, call your car, street snacks, scenic rides.

**Measured** (iPhone profile, four directions averaged, `main` and then V_78)

| | Before | After |
|---|---|---|
| Draw calls, spawn / street / park | 397 / 310 / 546 | 397 / 310 / 546 |
| `_step` | 0.80 ms | 0.89 ms |

These draw call numbers come from standing still and looking four ways. Do not compare them with the bench numbers in round 2. With the CPU slowed 4 times, `_step` takes 5.5 ms on average and 10.1 ms at the 95th percentile. A script finishes the guide in 23 game seconds.

**Co-op:** the guide and the settings are personal. A player in calm mode neither hits friends nor gets hit in PvP.

**Not checked**

- A real phone, a real controller, a real vibration, and the wake lock on a device. The controller test uses a made-up pad.
- The live site.
- That an iPhone home-screen app keeps its own storage. The hint about the save code rests on that.

**Learned**

- At 130% the thumb buttons ran off the screen in the helicopter. Every new HUD size needs the 360×740 check on foot, in a car and in the helicopter.
- The V_26 test fired one shot from behind the pink car, where a bike lane runs. A passing scooter took it. It now shoots from the front.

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
