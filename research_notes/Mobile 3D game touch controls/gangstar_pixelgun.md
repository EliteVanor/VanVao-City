# Touch control schemes: Gangstar Vegas (Gameloft) and Pixel Gun 3D (Cubic Games) on iPhone

Method note (read first): this cloud session's network blocks page fetches for every source tried (gameloft.helpshift.com, gangstar-vegas.com, supercheats.com, pixelgun.fandom.com, third-party blogs). All findings below come from **web search result summaries/snippets**, not full page reads. Anything quoted is as reported in search snippets. Reddit and YouTube results never came up in search. Many Pixel Gun 3D "best settings" pages in results looked like spam or AI filler, and they are flagged where used. Research date: 2026-12-10.

## 1. Camera look zone, and whether a drag that starts on a button also turns the camera

### Takeaway
Gangstar Vegas officially supports "drag the Shoot button to aim" (an optional control scheme added in the 2020 "A Landmark 2020" update): a finger on the fire button both shoots and adjusts aim/camera. For Pixel Gun 3D, sources only confirm "virtual stick to move, swipe to aim, tap to fire" plus a fixed/floating fire button mode. I found no written source on the exact look-zone boundary for either game.

### Cited Findings
- Gangstar Vegas, "A Landmark 2020" update: new control options let players "shoot in any direction the camera is aimed, and even adjust their aim simply by moving the Shoot button" (useful when running from police or chasing a target). Page undated, but titled 2020. — [Gangstar Vegas official news: A Landmark 2020](https://gangstar-vegas.com/news/landmark-update-2020)
- Gangstar Vegas at launch (June 2013) had no free aim: "you look where you want to aim, and tap on a person or object to target". — [TouchArcade review, 2013](https://toucharcade.com/2013/06/12/gangstar-vegas-review/)
- Gangstar Vegas 2013-era gunplay: you pick a target by touching the screen, and the game switches to the most present danger. If no target is selected it locks onto the closest one. — [AppSpy review](https://www.appspy.com/gangstar-vegas/review/); [Capsule Computers review, June 2013](https://www.capsulecomputers.com.au/2013/06/gangstar-vegas-review/)
- Gangstar Vegas "Streets Glow-Up" update (undated): grenade aiming reworked. A crosshair appears, and moving the camera up/down sets throw distance. — [Gangstar Vegas official news: Streets Glow-Up](https://gangstar-vegas.com/news/streets-glow-up-update-has-released)
- Predecessor Gangstar: West Coast Hustle (2009): "swipe anywhere on the screen to change the camera angle", no zoom out. Older game in the same series, not Vegas. — [148Apps review](https://www.148apps.com/gangstar-west-coast-hustle/gangstar-west-coast-hustle/)
- Gangstar Vegas on iPad (launch review): "a dead zone reserved for movement controls". — [Capsule Computers review, 2013](https://capsulecomputers.com.au/gangstar-vegas-review)
- Pixel Gun 3D mobile scheme described as "virtual stick to move, swipe to aim, tap to fire" (third-party game page, low authority). — [shellshockers.co.uk Pixel Gun 3D page](https://shellshockers.co.uk/game/pixel-gun-3d/)
- Pixel Gun 3D "typically offers different fire button options, such as fixed or floating" (2023 settings blog, low authority). — [brainmindsociety.com settings guide](https://brainmindsociety.com/blog/pixel-gun-3d-top-settings)
- Pixel Gun 3D: holding the fire button makes automatic weapons fire continuously. Some semi-auto snipers and miniguns fire after a slight delay (fan wiki). — [Pixel Gun 3D Wiki (wiki.gg) updates](https://pg3d.wiki.gg/wiki/Pixel_Gun_3D_Updates)

### Inferences
- GUESS: a "floating" fire button in Pixel Gun 3D most likely means the button follows or re-centres under the thumb and the same finger keeps steering the look while it fires, the way other mobile FPS games do it. No source in this pass confirms the drag behaviour.
- Pattern worth copying from Gangstar Vegas: an opt-in scheme where the fire button is also a look drag (fire plus aim with one thumb), next to the classic "tap a target / auto lock" scheme.

### Gaps
- Exact look-zone geometry (right half vs whole screen minus controls) for both games: no source found.
- Whether jump/crouch buttons in either game hand a drag over to the camera: no source found.

## 2. Joystick: fixed or floating, dead zone, sprint past the ring, analog walk

### Takeaway
There is no hard data on dead zones or sprint-by-push for either game. Gangstar Vegas's on-foot stick was widely criticised at launch as twitchy and slippery. One low-authority Pixel Gun 3D guide mentions a "joystick mode" toggle.

### Cited Findings
- Gangstar Vegas: the virtual stick was "unreliable and twitchy" (2013). — [AppSpy review](https://www.appspy.com/gangstar-vegas/review/)
- Gangstar Vegas: on-foot movement "akin to roller-blading on an ice rink" (2013). — [Impulse Gamer review](https://www.impulsegamer.com/iphonegangstervegas.html)
- Gangstar Vegas: driving and flying controls good, foot and boat controls clumsy (2013). — [Capsule Computers review](https://www.capsulecomputers.com.au/2013/06/gangstar-vegas-review/)
- Pixel Gun 3D: settings toggles reportedly include "auto-shoot, auto-reload, aim assist, fire button mode, joystick mode" (generic Google Sites page, low authority). — [Pixel Gun 3d How To Change Controls (Google Sites)](https://sites.google.com/view/pixel-gun-3d-how-to-change-co)
- Pixel Gun 3D fan wiki changelog: 15.5.0 "improved strafe and jump dynamics", 15.4.0 "better controls", 16.1.0 "finalized the control settings", 9.4.0 "reworked ... Controls". — [Pixel Gun 3D Wiki (wiki.gg) updates](https://pg3d.wiki.gg/wiki/Pixel_Gun_3D_Updates); [Pixel Gun 3D fandom updates](https://pixelgun.fandom.com/wiki/Pixel_Gun_3D_Updates)

### Inferences
- GUESS: "joystick mode" in Pixel Gun 3D is probably fixed vs floating (dynamic origin). Unverified.
- The Gangstar launch complaints ("twitchy", "ice rink") support what our V_39 work already does: a dead zone and a response curve (`stickThrottle`) instead of raw linear input.

### Gaps
- Dead zone size, sprint-by-push and analog walk speed for both games: not found in any source.

## 3. Settings: sensitivity (aim/scope), invert Y, layout editor, size/opacity, gyro

### Takeaway
Gangstar Vegas (official help centre): Options > CONTROLS tab with sensitivity sliders, a choice of control scheme per vehicle type (4 types) and for on foot, and a Motion (gyro) slider. Not every scheme supports gyro. I found no confirmed button-layout editor. Pixel Gun 3D (third-party sources only): a layout editor that drags, resizes and sets the opacity of each button; separate camera and aim/scope sensitivity; fixed/floating fire button.

### Cited Findings
- Gangstar Vegas: Options > CONTROLS tab, sensitivity sliders on the left of that menu, and a choice of control scheme "for 4 types of vehicles and for the main character without a vehicle". — [Gameloft help: change the control scheme or sensitivity](https://gameloft.helpshift.com/hc/en/26-gangstar-vegas/faq/1534-how-can-i-change-the-control-scheme-or-sensitivity)
- Gangstar Vegas: "not all control schemes support gyroscope", and not all bike schemes allow stunts. — [Gameloft help: change the control scheme or sensitivity](https://gameloft.helpshift.com/hc/en/26-gangstar-vegas/faq/1534-how-can-i-change-the-control-scheme-or-sensitivity/)
- Gangstar Vegas: gyro is turned on/off in Options > CONTROLS through a "Motion Slider". — [Gameloft help: Can I disable the gyroscope feature?](https://gameloft.helpshift.com/hc/en/26-gangstar-vegas/faq/1535-can-i-disable-the-gyroscope-feature/)
- Gangstar Vegas: vehicle steering choices are tilt, arrow buttons or stick, set per vehicle (for example arrows for cars, tilt for bikes). The TouchArcade reviewer found tilt hard and switched to buttons. — [TouchArcade review, 2013](https://toucharcade.com/2013/06/12/gangstar-vegas-review/); [Steemit review](https://steemit.com/gaming/@haryormidei/gangstar-vegas-review)
- Gangstar Vegas "Streets Glow-Up": bike controls revamped, and the old feel can be restored in Options. — [Gangstar Vegas official news: Streets Glow-Up](https://gangstar-vegas.com/news/streets-glow-up-update-has-released)
- Gangstar Vegas on foot: an older walkthrough says the only on-foot option is turning sensitivity up or down (as summarised in search results; no button remapping). — [SuperCheats Gangstar Vegas controls](https://www.supercheats.com/gangstar-vegas/walkthrough/controls)
- Pixel Gun 3D: gear icon (top right) > customise "the size, position, and transparency of each button by tapping and dragging them" (low authority). — [Pixel Gun 3d How To Change Controls (Google Sites)](https://sites.google.com/view/pixel-gun-3d-how-to-change-co)
- Pixel Gun 3D: separate camera sensitivity and aim sensitivity. Aim/scope sensitivity is usually set lower (spammy "Top Settings 2023" page). — [imexhs mirror of Top Settings 2023](https://dbsebnik.imexhs.com/imexhs-news/pixel-gun-3d-top-settings-for-2023-1767646868)
- Pixel Gun 2 (sequel, same studio): camera sensitivity, scope sensitivity, an acceleration setting, a "Custom Layout Settings" menu for moving controls, and a "second fire button" option (suggested values: camera 50, scope 30, acceleration 30). — [GamingonPhone: Pixel Gun 2 settings guide](https://gamingonphone.com/guides/pixel-gun-2-best-settings-and-sensitivity-guide)
- Pixel Gun 3D PC Edition: sensitivity 0–100, default 25, and a later update extended the slider downwards (community wiki, old). — [mouse-sensitivity.com PG3D PC Edition](https://www.mouse-sensitivity.com/updates/updates/pixel-gun-3d-pc-edition-r1427/)
- Pixel Gun 3D: controls were changed in March 2024 so every mode can be played on gamepad alone, ahead of the PC Edition. — [Pixel Gun 3D on X, March 2024](https://x.com/PixelGun3D/status/1765725647576416313)

### Inferences
- The common pattern is: one look slider plus a lower scope/aim slider (Pixel Gun), a choice of schemes per context (Gangstar: on foot plus each vehicle type), and gyro as opt-in.
- Invert Y: no evidence for either game. Do not claim either game has it.

### Gaps
- Invert Y in either game: not found.
- A Gangstar Vegas button-layout editor or size/opacity control: not found (and an old source says on foot has only sensitivity).
- Official Pixel Gun 3D documentation of its Controls menu: none found (hub.pixelgun3d.com never surfaced for controls).

## 4. Auto-follow camera on foot and in vehicles, and recentring after a drag

### Takeaway
Nothing I found documents auto-follow or recentre timing for either game. The only data point is a 2009 review of the first Gangstar calling its auto camera "slow".

### Cited Findings
- First Gangstar (2009, iPhone): "the auto-movement of the camera was slow". This is an older game in the series. — [TechCrunch review, 2009](https://techcrunch.com/2009/09/07/review-gamelofts-gta-style-gangstar-for-the-iphone-is-hella-phat/)
- Gangstar Vegas vehicle bug: on-screen buttons sometimes missing. Suggested fix: restart, and look 360° around the vehicle before entering. — [SuperCheats Q&A](https://www.supercheats.com/android/questions/gangstar-vegas/346356/how-do-your-drive-a-car.htm)
- Gangstar Vegas with a controller: users disagree on whether the right stick moves the camera (one says it does not and there is no option; another, on an 8BitDo, says it does). — [controller.wtf: Gangstar Vegas](https://controller.wtf/gangstar-vegas); [controller.wtf forum](https://controller.wtf/forum/6b09089/gangstar-vegas)

### Inferences
- GUESS: like most mobile GTA-likes, Gangstar Vegas's car camera probably swings back behind the car on its own. Unverified; would need video footage.
- Pixel Gun 3D is first person, so "follow" does not apply on foot.

### Gaps
- Recentre delay after a drag, and follow behaviour on foot and in vehicles: no source. Needs gameplay video review, which was not possible here (YouTube not reachable or surfaced).

## 5. Two thumbs and a third finger

### Takeaway
No source describes multi-touch handling for Gangstar Vegas. For Pixel Gun 2, a guide mentions two-thumb vs three/four-finger "claw" layouts and a "second fire button". That points to Cubic Games designing for extra fingers (a second fire button on the left side). This is from the sequel, not confirmed for PG3D.

### Cited Findings
- Pixel Gun 2: a standard two-thumb layout is suggested for beginners, and a 3–4 finger claw layout for faster reactions. A setting keeps the "second fire button" set to "Always". — [GamingonPhone: Pixel Gun 2 settings guide](https://gamingonphone.com/guides/pixel-gun-2-best-settings-and-sensitivity-guide)
- Gangstar Vegas 2020: the drag-the-Shoot-button scheme lets one thumb fire and aim while the other moves (two-thumb fire, aim and move). — [Gangstar Vegas official news: A Landmark 2020](https://gangstar-vegas.com/news/landmark-update-2020)

### Inferences
- Both studios fix the "fire while moving and looking" problem on two thumbs by making the fire button a look surface (Gangstar's drag Shoot button, a floating fire button), with auto-shoot or aim assist as fallbacks (Pixel Gun toggles, low authority). A second fire button on the left serves claw players.

### Gaps
- How either game treats a third finger landing on empty look space while another finger is already looking: not documented.

## 6. Complaints about touch not registering, and the fixes shipped

### Takeaway
I found no official patch note fixing unresponsive touch in either game. What exists: Gangstar launch-era complaints about the stick, a Gangstar missing-buttons-in-vehicles workaround, and a Pixel Gun forum thread about 3D Touch versus Haptic Touch on newer iPhones.

### Cited Findings
- Gangstar Vegas: TouchArcade gave 4/5 but criticised the controls and technical issues. Metacritic 61. — [Wikipedia: Gangstar Vegas](https://en.wikipedia.org/wiki/Gangstar_Vegas)
- Gangstar Vegas: missing vehicle buttons. The workaround is to restart and "reset the button position" (user answer). — [SuperCheats Q&A](https://www.supercheats.com/android/questions/gangstar-vegas/346356/how-do-your-drive-a-car.htm)
- Pixel Gun 3D: a forum thread "How to enable 3D Touch?" notes that iPhone XR and 11 have only Haptic Touch (Settings > Accessibility > Touch > 3D & Haptic Touch). This suggests an old pressure-based input that newer phones cannot use. — [Pixel Gun fandom forum thread](https://pixelgun.fandom.com/f/p/3297856395936108949)
- Pixel Gun 3D patch 25.4: fixed a gamepad bug where weapons reloaded instantly when switching. This is not a touch fix. — [Pixel Gun 3D hub: Patch Note 25.4](https://hub.pixelgun3d.com/news/updates/patch-note-254)

### Inferences
- Lesson for a web game: do not depend on pressure (3D Touch / `force`) input. Newer iPhones lack it.

### Gaps
- Official fixes for dropped touches or multi-touch in either game: none found. Reddit (r/PixelGun, r/Gangstar) never appeared in search results, and fetches were blocked.
