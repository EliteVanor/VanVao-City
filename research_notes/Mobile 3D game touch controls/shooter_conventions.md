# Touch-control conventions in mobile 3D shooters (camera look focus)

Researched 2026-12-10. Network note: learn.microsoft.com, devdocs.xbox.com, forums.unrealengine.com and gamedeveloper.com do not resolve in this cloud session, so those pages are cited from search snippets only, not full reads. Most per-game numbers come from community settings guides (Sportskeeda, VideoGamer, GameWith etc.), not official docs, and many are 2019-2023. Treat game-specific numbers as community starting points, not official defaults.

## Look zone: where can a drag turn the camera, and do buttons pass drags through?

### Takeaway
The current platform recommendation (Apple WWDC 2026) is: the whole right half of the screen is an invisible relative touchpad for camera look, with buttons layered on top; mobile shooters additionally let some buttons (fire, ADS) rotate the camera when dragged, and expose that as a toggle. There is also a dedicated "free look" (eye) button in PUBG Mobile and Free Fire that orbits the camera without turning the character.

### Cited Findings
- Apple WWDC26 session 358 "Make your game great with touch": the camera touchpad uses `colliderShape = .rightSide`, which "covers the right half of the screen", with `reportsRelativeValues = true` so it "works wherever the player touches"; there is "no visible control to clutter the screen." — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Same session: don't map a virtual right thumbstick to the camera: "Directly mapping the right thumbstick to camera movement on touch can cause over-rotation, and can feel sluggish. A touchpad gives you both speed and precision. The camera moves immediately... exactly as far as their finger moves, with no latency or drift at the start or end of a gesture." — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Same session: avoid placing controls where movement or camera input is expected; keep the centre clear; frequent actions near the thumbs, menus at the top. — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Same session: an aim-and-throw action was redesigned as one button that is held and dragged to aim (drag deltas read in `touchesMoved` while held); goal: playable "with only two fingers anywhere, anytime". — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Xbox Touch Adaptation Kit (cloud-gaming touch layouts) has a "touchpad" control described as "an analog control that enables the player to interact similar to a laptop touchpad" (snippet only, page not reachable). — [Microsoft TAK designer's guide](https://learn.microsoft.com/en-us/gaming/gdk/docs/features/common/game-streaming/building-touch-layouts/game-streaming-tak-designers-guide); [TAK touch axis reference](https://devdocs.xbox.com/reference/system/touchadaptationkit/types/game-streaming-touch-axis)
- Call of Duty: Mobile has a "Fire Button Allows Rotation" setting (dragging the fire button rotates the camera while firing) and a "Fixed R-Fire Button" option that locks the right fire button in place; Apex Legends Mobile had an "ADS Button Rotates Camera" option. Guides differ on whether to turn them on. — [Attack of the Fanboy CoD Mobile settings](https://attackofthefanboy.com/guides/call-of-duty-mobile-best-settings/); [Attack of the Fanboy Apex Mobile settings](https://attackofthefanboy.com/guides/best-apex-legends-mobile-controller-settings/)
- CoD Mobile (Activision, Oct 2019): "Simple" mode auto-fires when the crosshair is on an enemy; "Advanced" mode has a separate fire button (left) and ADS button (right) so the right thumb keeps aiming; layout is customizable by dragging elements. — [Activision blog, Getting a Grip on CoD Mobile Controls](https://blog.activision.com/call-of-duty/2019-10/Getting-a-Grip-on-the-Call-of-Duty-Mobile-Controls); [Sportskeeda, COD Mobile how to play](https://sportskeeda.com/esports/cod-mobile-how-to-play-the-game)
- PUBG Mobile early guides: a second fire button on the left exists so the right thumb can keep dragging to aim while the left thumb fires ("crouch, aim with your right thumb, and use the fire button on the left"). — [PocketGamer PUBG Mobile tips](https://www.pocketgamer.com/pubg-mobile/pubg-mobile-cheats-and-tips-everything-you-need-to-adjust-to-mobile-pubg/)
- PUBG Mobile "free look" is the eye button: look around without the character turning; it has its own "Camera Sensitivity (Free Look)" slider. — [VideoGamer PUBG Mobile sensitivity](https://www.videogamer.com/guides/pubg-mobile-best-sensitivity-settings)
- Free Fire has a separate "Free Look" sensitivity slider next to General, Red Dot, 2x, 4x and sniper scope. — [91mobiles Free Fire sensitivity](https://www.91mobiles.com/hub/free-fire-sensitivity-settings-best-free-fire-best-sensitivity-settings-for-enhanced-gaming-experience/)
- Developer pain point: in engines where a pressed UI button captures the touch, the camera cannot move while that finger holds the button (Roblox and UE forum threads); the fix is to let the button not consume the drag. — [Roblox DevForum: camera move while touching a button](https://devforum.roblox.com/t/how-to-let-camera-move-while-still-touching-a-mobile-button/636233); [UE forum: can't move camera while fire pressed](https://forums.unrealengine.com/t/cant-move-the-camera-by-touching-while-the-fire-button-is-pressed-help-please/151716)

### Inferences
- The convergent pattern: right half = look surface; any finger that lands on empty right-half screen becomes a look finger; fire (and often ADS) buttons both act and look (press = fire, drag = turn), because in shooters you must aim while firing with one thumb. Other buttons (jump, reload, crouch) are tap-only.
- Free-look (eye) buttons are a shooter-specific extra (look behind while running straight); not needed for a GTA-like game unless desired. (inference)

### Gaps
- No official PUBG Mobile / Free Fire doc confirming whether their right fire button rotates the camera by default; I found no reliable source. (From play experience the right fire button in PUBG Mobile does rotate when dragged; unverified guess.)
- Exact Apple touchpad sensitivity defaults not given in the session.

## Multi-touch ownership: which finger owns the camera?

### Takeaway
No source states a formal rule. Platform APIs track each touch independently by id and bind it to the control it began on (the touch that starts in the touchpad's region drives the touchpad until it lifts). "First finger wins, others ignored" vs "newest wins" is not documented by any game.

### Cited Findings
- Apple's Touch Controller framework forwards every UITouch with an index (`handleTouchBegan(at:index: touch.hash)`) and the framework assigns each to the control whose collider it hits, i.e. per-finger tracking. — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Unity On-Screen Stick binds to the pointer that pressed it; its origin may be set by the initial press position (dynamic origin) inside a `Dynamic Origin Range`. — [Unity OnScreenStick.Behaviour 1.9](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.9/api/UnityEngine.InputSystem.OnScreen.OnScreenStick.Behaviour.html); [Unity On-screen Controls manual](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.8/manual/OnScreen.html)
- Apple's design goal is two fingers (left stick + right touchpad/buttons), reducing multi-finger combos (sprint on stick, merged buttons). — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)

### Inferences
- Practical rule implied by per-touch binding: a touch owns what it started on, for its whole life. If two fingers are both on the look surface, the common engine behaviour (guess) is either to sum their deltas or to keep only the first; summing makes the camera jump, so "first look finger owns the camera until it lifts; a second finger landing on empty right-side space is ignored (or becomes a tap)" is the safe choice. When the owner lifts while another eligible finger is down, hand over to that finger with its delta baseline reset to its current position (no jump). This is a design guess, not documented by any game.
- Claw players (3-4 fingers) in PUBG/CoD use one finger for look and others for buttons, which is consistent with "buttons and look are separate owners". (inference)

### Gaps
- No primary source on PUBG/CoD/Free Fire behaviour when two fingers drag the look area at once.

## Dead zone, tap vs drag threshold, sensitivity, curves, ADS, gyro

### Takeaway
Look on touch is direct 1:1-style delta mapping (no curve, no smoothing per Apple); sensitivity is a % slider per context (camera/free-look, ADS, each scope, vehicle, gyro). Tap-vs-drag threshold: use the OS touch slop, about 8 dp on Android.

### Cited Findings
- Android `ViewConfiguration.getScaledTouchSlop()`: "distance in pixels a touch can wander before we think the user is scrolling"; scaled for density; commonly 8 dp in AOSP config (a fork diff shows 4dp to 8dp; device overlays may change it). — [Android ViewConfiguration](https://developer.android.com/reference/android/view/ViewConfiguration); [Android: manage touch events in a ViewGroup](https://developer.android.com/training/gestures/viewgroup.html); [e/OS AOSP config diff](https://gitlab.e.foundation/e/os/android_frameworks_base/-/commit/cf6a6522fdbce05896d3a551f7cd6243857ceced)
- Apple: touchpad camera moves "exactly as far as their finger moves" with no latency/drift (linear, unsmoothed). — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Xbox TAK axis model: each axis has optional deadzone ("size and shape of the area where no input will be read"), optional response curve, and sensitivity ("multiplier applied after response curve calculation"). — [TAK touch axis reference](https://devdocs.xbox.com/reference/system/touchadaptationkit/types/game-streaming-touch-axis)
- PUBG Mobile sliders (community values): camera/free look ~150% suggested; beginner guide 150% for camera, TPP, FPP; PUBG Lite guide 110% character/vehicle, 115% parachute; extremes make the eye button hard to use. Separate sliders exist for each scope and for gyro. — [VideoGamer](https://www.videogamer.com/guides/pubg-mobile-best-sensitivity-settings); [Sportskeeda beginners](https://sportskeeda.com/esports/pubg-mobile-best-sensitivity-settings-beginners); [Sportskeeda PUBG Lite](https://www.sportskeeda.com/esports/pubg-mobile-lite-best-sensitivity-settings)
- Free Fire (community): General 80-100, Red Dot 85-95, 4x ~60-65, sniper ~45-50 (lowest), Free Look 40-85 depending on guide; "setting all values to maximum is not advisable". — [91mobiles Free Fire](https://www.91mobiles.com/hub/free-fire-sensitivity-settings-best-free-fire-best-sensitivity-settings-for-enhanced-gaming-experience/); [Sportskeeda Free Fire](https://sportskeeda.com/free-fire/best-free-fire-sensitivity-settings-increase-headshots-low-end-android-phones)
- CoD Mobile: separate Camera sensitivity (looking when not firing) and Firing sensitivity (guides say copy camera values), standard vs ADS; examples standard 65 / ADS 88 or 85 / 90 (2020-2022 guides). Gyroscope can be limited to "ADS only"; gyro examples TPP 95%, FPP turning 75%, optics 35%. — [Sportskeeda: choose COD Mobile sensitivity](https://www.sportskeeda.com/esports/how-choose-best-sensitivity-settings-cod-mobile); [Sportskeeda COD gyro](https://www.sportskeeda.com/esports/cod-mobile-best-gyroscope-sensitivity-settings); [Sportskeeda COD no recoil 2022](https://www.sportskeeda.com/esports/best-cod-mobile-sensitivity-settings-2022-recoil)
- Fortnite mobile has Touch Sensitivity, Touch Targeting (ADS), Touch Scope and a Vertical Multiplier; community values vary widely (e.g. 0.60/0.80/0.60/1.00 vs 45%/65%/62%/84%). — [GameWith Fortnite](https://gamewith.net/fortnite/article/show/218); [VideoGamer Fortnite mobile](https://www.videogamer.com/guides/fortnite-best-mobile-settings-ios-android)
- Genshin Impact: camera sensitivity slider and a "Default Camera Distance" slider (up to 6.0) on mobile. — [TouchTapPlay Genshin mobile controls](https://www.touchtapplay.com/genshin-impact-mobile-controls-and-settings/); [MobileBytes Genshin FOV](https://mobilebytes.gg/can-you-increase-fov-genshin-impact/)

### Inferences
- Universal pattern: ADS/scope sensitivity lower than hip/camera, scaled per zoom level (higher zoom = lower sensitivity), and a vertical multiplier (Fortnite) because vertical drags are shorter on a landscape phone.
- None of the sources show look acceleration on touch; linear delta x sensitivity is the norm. (inference from Apple guidance and absence of curve settings in the games' menus)
- Slider values are relative to each game's internal base, so "150%" in PUBG has no transferable deg/px meaning.

### Gaps
- No source gives degrees per pixel or per mm for any game's default. No source documents a look dead zone in a shipped mobile shooter (the TAK axis model allows one; unknown if used for touchpads).
- No confirmed max range for CoD Mobile sliders (the "300" claim was not verified).

## Camera auto-follow / recenter on foot and in vehicles

### Takeaway
Shooters (PUBG, CoD, Free Fire) do not auto-rotate the on-foot camera: the player owns the camera, the character runs camera-relative. GTA-style and adventure games offer optional auto-follow (Roblox "Follow" mode on touch; GTA mods exist to disable GTA's auto-centering; Genshin can auto-reset the vertical angle on slopes).

### Cited Findings
- PUBG Mobile third person lets you turn the camera around 360 freely. — [PocketGamer FPP mode article](https://www.pocketgamer.com/pubg-mobile/pubg-mobile-cheats-and-tips-everything-you-need-to-know-about-fpp-mode)
- Roblox `DevTouchCameraMovementMode`: `Classic` keeps the camera following the player without turning when they walk sideways; `Follow` turns the camera automatically as the player moves left/right. Roblox users ask how to disable the default auto camera swing. — [Roblox DevTouchCameraMovementMode](https://create.roblox.com/docs/reference/engine/enums/DevTouchCameraMovementMode); [Roblox DevForum: disable auto camera swing](https://devforum.roblox.com/t/any-way-to-disable-the-default-auto-camera-swing/3814271)
- GTA V auto-centers the camera on foot and in cars; a popular mod exists to remove it ("no auto rotation camera on foot and cars (no autocentering)"). — [gta5-mods](https://www.gta5-mods.com/scripts/no-auto-rotation-camera-on-foot-no-autocentering)
- Genshin: "Camera Y-Axis Resets Automatically" option lets the vertical angle follow terrain on slopes (wiki mirror; platform availability unverified). — [Genshin wiki mirror, Settings](https://destructoidmod.netlify.app/host-https-genshin-impact.fandom.com/wiki/Settings)

### Inferences
- For a GTA-like open world on touch: on foot, no auto-yaw (or only gentle follow when running straight and no finger on the look surface); in vehicles, recentering behind the car after a short idle delay is the console GTA norm. (inference from the GTA mod's existence, which implies GTA does it by default)

### Gaps
- No source found on PUBG Mobile vehicle camera recentering; the game may not have such an option.
- GTA mobile ports' (Rockstar/Netflix) exact touch camera recenter timings not found.

## Joystick: floating vs fixed, sprint lock, dead zone

### Takeaway
Modern guidance is a floating/dynamic stick whose input area is the whole left half; sprint is triggered by pushing the stick far (Apple: magnitude > 0.8) or by pushing up past the stick into a sprint-lock zone (PUBG/CoD convention).

### Cited Findings
- Apple: left stick `colliderShape = .leftSide` ("Don't set as .circle") because "players can't physically feel where their finger is relative to a visual control"; `hidesWhenNotPressed = true`; sprint when stick magnitude > 0.8 (run modifier 1.3) instead of a sprint button. — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Xbox TAK: "relative" joystick responds relative to where the touch began; recommends absolute left stick for character games and relative where gradual speed changes (walk-to-run) matter (snippet). — [Microsoft TAK designer's guide](https://learn.microsoft.com/en-us/gaming/gdk/docs/features/common/game-streaming/building-touch-layouts/game-streaming-tak-designers-guide)
- Unity OnScreenStick: Movement Range is a box edge centred on the press point (50 = 25 px each way); behaviours for static vs dynamic origin. — [Unity On-screen Controls manual](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.8/manual/OnScreen.html); [Unity OnScreenStick.Behaviour](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.9/api/UnityEngine.InputSystem.OnScreen.OnScreenStick.Behaviour.html)
- Roblox `DynamicThumbstick` puts a stick wherever the player touches the lower (left) part of the screen. — [Roblox DevTouchMovementMode](https://create.roblox.com/docs/reference/engine/enums/DevTouchMovementMode)
- UE touch interface: thumbstick Center values < 1 are screen fractions; "Prevent Recenter" flag stops the stick moving to the touch point (i.e. recentering/floating is the default). — [UE forum: recenter virtual joystick](https://forums.unrealengine.com/t/recenter-virtual-joystick-anywhere-in-the-screen/309960); [UE SVirtualJoystick API](https://docs.unrealengine.com/4.26/API/Runtime/Slate/Widgets/Input/SVirtualJoystick/index.html)

### Inferences
- PUBG/CoD "push the stick up past the ring to lock sprint" is widely known but I found no citable source in this session (guess, from game knowledge).

### Gaps
- No published stick dead-zone numbers from PUBG/CoD/Free Fire.

## Latency practices

### Takeaway
Apply touch deltas immediately, unsmoothed, 1:1 with finger travel (Apple). No source recommends smoothing look input on touch.

### Cited Findings
- "The camera moves immediately... exactly as far as their finger moves, with no latency or drift at the start or end of a gesture." — [Apple WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)
- Zach Gage GDC 2012: touch controls must reliably work, not mostly work (player confidence). — [Game Developer: designing better controls for touchscreen](https://www.gamedeveloper.com/mobile/designing-better-controls-for-the-touchscreen-experience)

### Inferences
- For a web game: accumulate pointermove deltas (use coalesced events if available) and apply them in the next rendered frame's camera update, not via a lerp; any smoothing adds the "drift at end of gesture" Apple warns against. (inference)

### Gaps
- No measured latency targets found for touch look.
