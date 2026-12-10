# iOS Safari / WebKit web touch input for a multi-touch WebGL game (iOS 17-27, as of Dec 2026)

Network note: bugs.webkit.org, auto-bugs.webkit.org and dart.googlesource.com were blocked in this research session, so WebKit bug statuses come from lists.webkit.org mirrors, search snippets and third-party trackers that quote them. Any status marked "unverified" must be re-checked on bugs.webkit.org.

## Q1. Pointer Events vs Touch Events on iOS: multi-finger bugs, and which is more reliable

### Takeaway
I found no current WebKit bug saying a second simultaneous touch pointer is dropped by iOS Safari. Both models deliver every finger. Almost every documented failure is a touch that WebKit or iOS takes over (scroll, pinch, edge gesture, caret/text gestures). When that happens, the two models disagree: on iOS 27 a pointercancel can arrive with no matching touchcancel/touchend. Engines are split. Phaser and PlayCanvas use touch events; three.js and Babylon use pointer events. Both models work if you track by id and handle cancel.

### Cited Findings
- WebKit has supported Pointer Events on iOS since Safari 13 (2019). Pointer capture and implicit capture for iOS were committed in Jan 2019 — [WebKit bug 193917](https://bugs.webkit.org/show_bug.cgi?id=193917).
- **iOS 27 (Oct 2026): pointercancel without touchcancel/touchend.** When native scroll takes over a long-press touch, iOS 27 sends `pointercancel` but neither `touchcancel` nor `touchend`, so touch-event code is left with a "stuck" touch after the finger lifts. A horizontal drag that does not scroll gets no pointercancel at all. The likely cause is WebKit bug 325710, whose fix had "landed but not yet shipped" as of Oct 12 2026 — [cybersemics/em PR #5954](https://github.com/cybersemics/em/pull/5954).
- **iOS 27: withheld touchmove/touchend/pointerup after a double tap on a contenteditable caret.** After it, touchmove (0 events vs 47-49 normally), touchend and pointerup stop for drags near the caret. The state survives reloads and only ends when the app is killed. It reproduces in Safari 27.0.1, in a tab and in a Home Screen web app. It was not reproduced on iOS 26 (Safari 26.6.1). `touch-action: manipulation` and `preventDefault()` did not help. Reported as WebKit bug 322561 (opened for em issue #6132 on Oct 24 2026) — [em issue #6132](https://github.com/cybersemics/em/issues/6132). The behaviour traces to 311216@main (bug 311961). 322312@main (bug 325710) limits it to a site quirk, but that fix "is not in the iOS 27.0.x branches" — [em issue #6123](https://github.com/cybersemics/em/issues/6123). Relevance to a game: it only matters with a contenteditable on the page. Guess: a text field (chat or name box) open in the HUD could trigger it.
- Older drop (iOS 13): pointer events were not propagated to the DOM when iOS detected a potential double click, even if the finger moved between the taps — [WebKit bug 211521](https://bugs.webkit.org/show_bug.cgi?id=211521) (from search snippet; current status unverified).
- Capture state after cancel: one regression left touch and click events unresponsive after Safari was dismissed, because the capture data's state was never updated when pointercancel was dispatched. Fixed in WebKit as bug 279146 — cited in the search result summary for [WebKit PR list / bug 279146](https://bugs.webkit.org/show_bug.cgi?id=279146) (version fixed: unverified).
- 2026 regression: calling `preventDefault()` on a touch `pointerdown` stopped suppressing compatibility mouse events (bug 329600, fix PR) — [WebKit PR #79072](https://github.com/WebKit/WebKit/pull/79072).
- iOS Safari 18.2 coalesced events carried a wrong `pointerId`. Flutter shipped a workaround ("Work around wrong pointerId in coalesced events in iOS Safari 18.2", Flutter engine #56719 / PR #56903) — [Flutter engine commit](https://dart.googlesource.com/external/github.com/flutter/engine/+/23447c4674b0837ada66d29099147e05a695cec4), [flutter/engine PR #56903](https://github.com/flutter/engine/pull/56903). (Title only, page blocked. It affects multi-finger code that reads `getCoalescedEvents()` and keys on their pointerId.)
- MDN: with touch events, browsers usually emulate mouse/click only for a single active touch point, and multi-finger gestures usually produce only touch events. Pointer events support multiple simultaneous pointers — [MDN Using Touch Events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events/Using_Touch_Events), [MDN Pointer events multi-touch](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Multi-touch_interaction).

### Inferences
- In a full-screen `touch-action: none` game, neither model drops a second finger by itself. The real risks are (a) a touch that the system or WebKit "steals" and (b) code that forgets cancel paths. The iOS 27 bug where pointercancel arrives without touchcancel argues for **listening to both** pointercancel and touchcancel/touchend as "finger gone" signals. Another option is a watchdog: each frame, compare your active set with the `TouchEvent.touches` list of the latest touch event and drop ids that are no longer present.
- Touch events give a `touches` list (all current fingers) with every event, which is a free way to resync. Pointer events have no equivalent snapshot. This is a real robustness edge for touch events in games (inference).

### Gaps
- Could not open bugs.webkit.org to search for "second pointer" or "multiple pointers pointercancel" bugs on current iOS. No such bug surfaced in search.
- Could not confirm which iOS 27.x point release ships the bug 325710 fix.

## Q2. What causes pointercancel / touchcancel on iOS

### Takeaway
The documented causes are: the browser starting a pan or zoom that touch-action allows, native scroll taking over (iOS 27), pinch, system edge gestures and the home or app switcher, and app switching. iOS 27 also has a caret/double-tap quirk. touch-action `manipulation` has a known bug where pointercancel is NOT sent on scroll, so the page sees a frozen pointer instead.

### Cited Findings
- MDN lists touchcancel causes as including the user switching apps through the app switcher or "home" button — [MDN touchcancel](https://developer.mozilla.org/en-US/docs/Mozilla_event_reference/touchcancel).
- Chromium's cross-browser notes say that pressing home in Safari while a finger is down sends touchcancel — [Touch Event behavior details across browsers (Google doc)](https://docs.google.com/document/d/12k_LL_Ot9GjF8zGWP9eI_3IMbSizD72susba0frg44Y/mobilebasic).
- Edge swipes (since iOS 7): a WebKit engineer said touches near the screen edge are deliberately held back "until the gesture has failed (to match the HI guidelines for the edge swipe)". Touches that turn into a system gesture may never reach the page — [WebKit bug 136531](https://bugs.webkit.org/show_bug.cgi?id=136531) (2014). A 2022 bug filed against iOS 15.4.1 reports edge-related pointer/swipe problems — [WebKit bug 239014](https://bugs.webkit.org/show_bug.cgi?id=239014) (status unverified).
- WebKit has iOS layout tests in which a pinch on an element with `touch-action: pinch-zoom` fires a pointercancel for each touch, and in which panning fires pointercancel for `pan-x` — [touch-action-pointercancel-pinch-zoom-expected.txt](https://webkit.googlesource.com/WebKit/+/master/LayoutTests/pointerevents/ios/touch-action-pointercancel-pinch-zoom-expected.txt), [touch-action-pointercancel-pan-x-expected.txt](https://webkit.googlesource.com/WebKit/+/master/LayoutTests/pointerevents/ios/touch-action-pointercancel-pan-x-expected.txt).
- **Bug 240917 (May 2022, still NEW as far as found):** with `touch-action: manipulation`, scrolling does NOT dispatch pointercancel, while `pan-x pan-y pinch-zoom` does, though manipulation is meant to be an alias. It reproduces back to iOS 13. Forwarded to Apple's internal tracker — [lists.webkit.org: bug 240917](https://lists.webkit.org/pipermail/webkit-unassigned/2022-May/1037051.html), [follow-up Sept 2023](https://lists.webkit.org/pipermail/webkit-unassigned/2023-September/1123279.html).
- iOS 27: native scroll taking over a long press sends pointercancel only (see Q1) — [em PR #5954](https://github.com/cybersemics/em/pull/5954).
- Real-world: on Babylon.js, `touch-action: none` on body and canvas stopped Safari's tab-switcher pinch, but touch controls could still break when the iOS dock/home bar was dragged up (iPadOS 13 era) — [Babylon forum: Safari touch-action, fullscreen](https://forum.babylonjs.com/t/babylon-app-on-safari-touch-action-fullscreen/432), [Babylon forum: UniversalCamera touch breaks on iPadOS 13.2](https://forum.babylonjs.com/t/univeral-camera-touch-controls-break-on-ipados-safari-13-2/7162).
- MDN: changing touch-action after a gesture has started has no effect on that gesture — [MDN touch-action](https://developer.mozilla.org/Web/CSS/touch-action).

### Inferences
- Text selection or callout, long-press menus, a DOM change under the finger, and an element removed or `display:none`'d under the finger: I found **no sourced iOS rule** that these fire cancel. Guess: with implicit capture, removing the captured element makes the spec "lost pointer capture" path fire `lostpointercapture`, and later events go to the hit-tested element or the document. With touch events, a removed target still gets events, but they no longer bubble to ancestors in the document, so delegated listeners on a parent miss touchmove/touchend. Listen on `window`/`document` to be safe. This is widely known but not sourced here.
- Never use `touch-action: manipulation` on game surfaces that need cancel signals (bug 240917). Use `none`.

### Gaps
- No primary source found for: long-press callout cancelling touches on iOS 17+, Control Center or Notification Center swipe behaviour in a web page, or the exact edge-zone width. A developer heuristic used 25 px — [gist (MartijnHols)](https://gist.github.com/MartijnHols/709965559cbdb6b241c12e5866941e69).

## Q3. touch-action on iOS, second finger, pinch, preventDefault

### Takeaway
`touch-action: none` on the game surface (and its ancestors up to the body) is the reliable setting. Safari lets two-finger pan and pinch through on elements whose touch-action allows some panning, against the spec (bug 238543). As a second line of defence, add non-passive `touchmove` preventDefault plus `gesturestart` preventDefault. Do not count on the viewport meta to block zoom: iOS 10+ ignores `user-scalable=no`.

### Cited Findings
- **Bug 238543 (Mar 2022):** on Safari, two-finger panning still happens on an element with `touch-action: pan-x`, though the spec says multi-finger pan/zoom needs the `pinch-zoom` token. Chrome Android blocks it — [lists.webkit.org: bug 238543](https://lists.webkit.org/pipermail/webkit-unassigned/2022-March/1028900.html) (fix status unknown).
- MDN: `touch-action: none` disables browser handling of all panning and zooming gestures — [MDN touch-action](https://developer.mozilla.org/Web/CSS/touch-action).
- WebKit, 2015: `touch-action: manipulation` makes touches on that element count only for panning and pinch-zoom (it removes double-tap zoom and the 350 ms tap delay). So **manipulation still allows pinch**, and a pinch fires pointercancel per the WebKit tests above — [WebKit blog: More Responsive Tapping on iOS](https://webkit.org/blog/5610/more-responsive-tapping-on-iOS/).
- iOS 10+ ignores `user-scalable`, `minimum-scale` and `maximum-scale` in the viewport meta — [WebKit blog: New Interaction Behaviors in iOS 10](https://webkit.org/?p=7367).
- Apple's Safari guide: `preventDefault()` on touch events turns off default multi-touch/gesture behaviour (example: preventDefault in touchmove to stop scrolling). iOS also sends `GestureEvent` (`gesturestart/gesturechange/gestureend`, with `scale` and `rotation`) during multi-touch sequences. A two-finger pan on a non-scrollable element pans the page and generates no events — [Apple Safari Web Content Guide: Handling Events](https://developer.apple.com/library/safari/documentation/appleapplications/reference/SafariWebContent/HandlingEvents/HandlingEvents.html) (archived doc; it warns behaviour may change).
- Engines: PlayCanvas sets touch-action "none" on attach and calls `preventDefault()` in touchmove when `e.cancelable` — [PlayCanvas touch-device.js](https://raw.githubusercontent.com/playcanvas/engine/main/src/platform/input/touch-device.js). Babylon VirtualJoystick sets `style.touchAction = "none"` plus `preventDefault()` in pointerdown — [Babylon virtualJoystick.ts](https://raw.githubusercontent.com/BabylonJS/Babylon.js/master/packages/dev/core/src/Misc/virtualJoystick.ts). three.js OrbitControls sets `touchAction = 'none'` — [OrbitControls.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/controls/OrbitControls.js).

### Inferences
- Does iOS honour `touch-action: none` on the element under a SECOND finger? The spec computes the allowed action per touch at touchstart, from the element under that finger. A second finger that lands on an element whose chain allows pinch (for example a HUD button with `manipulation` over a `none` canvas) can let iOS start a pinch that cancels BOTH fingers (inference from bug 238543 and the per-touch pinch-zoom cancel test; not directly sourced). Safe rule: every element a finger can land on (canvas, HUD buttons, joystick zone, root) gets `touch-action: none` during play. `manipulation` on html/body is fine only if no game element inherits it. In CSS touch-action is not inherited, but effective touch-action is the intersection along the ancestor chain, so `none` on a child wins.
- Belt and braces, commonly used: `document.addEventListener('touchmove', e => e.preventDefault(), {passive:false})` and `document.addEventListener('gesturestart', e => e.preventDefault())`. Note that preventDefault on touchstart also suppresses synthetic clicks (inference from standard behaviour).

### Gaps
- Did not find a 2025-2026 test on current iOS confirming whether bug 238543 still reproduces.

## Q4. Implicit pointer capture, setPointerCapture with many pointers, target moving

### Takeaway
On iOS, touch pointers are implicitly captured to the pointerdown target (since 2019). setPointerCapture works per pointerId, so several fingers can each be captured to different elements. Known quirks: capture taken during pointerdown only applies from the next event, and before Safari 15.5 capture did not route events outside the element's bounds.

### Cited Findings
- WebKit r246897 (Jun 2019): touch pointers are implicitly captured on pointerdown, and the capture takes effect from the following pointermove/pointerup — [WebKit changeset 246897](https://trac.webkit.org/r246897).
- Mobile Safari 13: `releasePointerCapture()` did not release the implicit touch capture (it worked in 11-12 with the polyfill era) — [WebKit bug 199803](https://bugs.webkit.org/show_bug.cgi?id=199803) (fix version unverified).
- Bug 220196 (2021): on iOS, setPointerCapture did not deliver events outside the element boundary for touch. A May 2022 comment says it was mostly fixed in Safari 15.5, but if capture is set in pointerdown, the next move/up can still go to the old target — [WebKit bug 220196](https://bugs.webkit.org/show_bug.cgi?id=220196), [mailing-list comment May 2022](https://lists.webkit.org/pipermail/webkit-unassigned/2022-May/1037094.html).
- Capture bookkeeping on pointercancel was buggy until bug 279146 (see Q1).
- WebKit source of the capture logic: [PointerCaptureController.cpp](https://webkit.googlesource.com/WebKit/+/master/Source/WebCore/page/PointerCaptureController.cpp).

### Inferences
- Because of implicit capture, a finger that starts on a HUD button keeps sending pointermove to that button (not to the canvas) even after it slides off. To turn such a finger into a camera drag, listen for pointermove on `window`/`document` and route by pointerId (three.js does this: pointermove/pointerup on ownerDocument) — [OrbitControls.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/controls/OrbitControls.js).
- Babylon's VirtualJoystick treats `pointerout` as pointer-up. Guess: with implicit capture, `pointerout` fires only around pointerup/cancel, so this is safe on iOS, but it would break if capture were released.

### Gaps
- No source on what WebKit does when the captured element is moved by CSS transform mid-drag (guess: nothing changes, since capture is to the element, not to its position).

## Q5. Is the target fixed for its lifetime?

### Takeaway
Touch events: yes, always. Apple documents that every event of a touch sequence goes to the touchstart element. Pointer events: per spec they are hit-tested per move unless captured. On iOS, touch pointers are implicitly captured, so in practice they also stick to the pointerdown element, until capture is released.

### Cited Findings
- Apple: "a sequence of touch events is delivered to the element that received the original touchstart event regardless of the current location of the touches" — [Apple: Handling Events](https://developer.apple.com/library/safari/documentation/appleapplications/reference/SafariWebContent/HandlingEvents/HandlingEvents.html).
- Implicit capture of touch pointers on iOS — [WebKit r246897](https://trac.webkit.org/r246897).

### Inferences
- Consequence for a "start on a button, then drag to look" design: with either model, read moves from a document-level listener keyed by `identifier`/`pointerId`. Don't expect the canvas to receive them. With pointer events, an explicit `releasePointerCapture` would make later moves hit-test, so `pointerover`/`pointerenter` would fire on whatever is under the finger.

### Gaps
- None beyond Q4.

## Q6. Event rate, getCoalescedEvents, rAF rate, latency

### Takeaway
iOS Safari has `getCoalescedEvents()` since 18.2 (with a pointerId bug in 18.2). rAF is capped near 60 Hz on iPhone ProMotion by default. It is throttled to 30 fps in Low Power Mode (deliberate since iOS 14). It is also throttled in some other cases, such as cross-origin iframes. True 120 Hz rAF on iPhone is still an open request.

### Cited Findings
- getCoalescedEvents: supported in Safari / iOS Safari from 18.2 — [caniuse](https://caniuse.com/mdn-api_pointerevent_getcoalescedevents). The iOS implementation landed as bug 277185, 281520@main, July 2024 — [WebKit bug 277185](https://bugs.webkit.org/show_bug.cgi?id=277185), [webkit-changes Jul 2024](https://lists.webkit.org/pipermail/webkit-changes/2024-July/304567.html). Wrong pointerId in coalesced events on iOS 18.2 — [flutter/engine PR #56903](https://github.com/flutter/engine/pull/56903).
- rAF-aligned input events (coalescing of pointer/mouse/touch into the frame) are tracked in [WebKit bug 210454](https://bugs.webkit.org/show_bug.cgi?id=210454) ([2024 list mail](https://lists.webkit.org/pipermail/webkit-unassigned/2024-August/1178880.html)).
- Low Power Mode: rAF throttled to 30 fps. A WebKit engineer said this was intentional (r213169) and that the iOS 13 behaviour was the bug — [WebKit bug 215745](https://bugs.webkit.org/show_bug.cgi?id=215745), [popmotion: When iOS throttles rAF to 30fps](https://popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe), [motion.dev](https://motion.dev/magazine/when-browsers-throttle-requestanimationframe). A MacRumors forum post claims 60 fps instead (unreliable, conflicting) — [MacRumors thread](https://forums.macrumors.com/threads/enable-smoother-120hz-browsing-in-safari.2476442/page-4).
- 120 Hz: "Support for 120Hz requestAnimationFrame" open since 2017. A 2024 comment says iOS doesn't support 120 Hz rAF — [WebKit bug 173434](https://bugs.webkit.org/show_bug.cgi?id=173434), [2024-05 list mail](https://lists.webkit.org/pipermail/webkit-unassigned/2024-May/1165402.html). Turning off the "Prefer Page Rendering Updates near 60fps" feature flag lifts the cap on iPad Pro and Mac but reportedly not on iPhone Pro — [WebKit bug 272165](https://bugs.webkit.org/show_bug.cgi?id=272165). WKWebView 120 Hz request — [WebKit bug 294338](https://bugs.webkit.org/show_bug.cgi?id=294338). Low Power caps CSS/WAAPI animations at 30 fps, 60 on 120 Hz devices otherwise — [WebKit bug 281429](https://www2.webkit.org/show_bug.cgi?id=281429).

### Inferences
- Touch hardware samples at 120 Hz on ProMotion iPhones, and WebKit coalesces moves (guess, not sourced here). A game should accumulate deltas per pointer between frames and consume them once per rAF, never assume one move per frame. When the game drops to ~30 fps, several moves arrive per frame. Summing deltas (not taking the last position minus a stale anchor) avoids lost camera motion.
- Treat the frame budget as 60 Hz max on iPhone. Low Power Mode halves it.

### Gaps
- No measured input-to-frame latency figure for iOS Safari found.

## Q7. Other gotchas

### Takeaway
Use `touch-action: none` and preventDefault on gesturestart. Use `-webkit-touch-callout: none` and `user-select: none` / `-webkit-user-select: none` for long-press menus. Use `touch-action: manipulation` or `none` for double-tap zoom (iOS ignores user-scalable=no). Home-screen web apps have their own quirks. The left-edge Back swipe and bottom home-indicator swipes are system gestures a web page cannot turn off. Native apps can (Unity `deferSystemGesturesMode`); the web has no equivalent.

### Cited Findings
- iOS 10+ ignores user-scalable / min/max-scale — [WebKit blog iOS 10](https://webkit.org/?p=7367).
- Double-tap zoom and tap delay are removed by `touch-action: manipulation` or a device-width viewport — [WebKit blog: More Responsive Tapping](https://webkit.org/blog/5610/more-responsive-tapping-on-iOS/). A WebKit bug reports that the 300 ms delay came back in home-screen web apps (`apple-mobile-web-app-capable`) even with `user-scalable=no` or `manipulation` — [WebKit bug 156232](https://bugs.webkit.org/show_bug.cgi?id=156232) (from search summary; status unverified).
- Edge swipes are withheld until the system gesture fails — [WebKit bug 136531](https://bugs.webkit.org/show_bug.cgi?id=136531). Native iOS apps can defer system edge gestures (Unity `deferSystemGesturesMode`); no web API is mentioned — [Unity docs](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/PlayerSettings.iOS-deferSystemGesturesMode.html).
- The iOS 27 caret quirk happens in both Safari tabs and Home Screen web apps — [em issue #6132](https://github.com/cybersemics/em/issues/6132).
- Gesture events exist on iOS (`gesturestart/change/end`) — [Apple Handling Events](https://developer.apple.com/library/safari/documentation/appleapplications/reference/SafariWebContent/HandlingEvents/HandlingEvents.html).

### Inferences
- `-webkit-touch-callout: none` and `user-select: none` are standard practice for game UIs, but I found no primary 2025-26 source on their effect on cancels. Mark as unsourced practice.
- Keep thumb controls away from the left edge (Back swipe in Safari) and the bottom ~20-30 px (home indicator). Place joystick zones inside `env(safe-area-inset-*)` (guess, standard practice).

### Gaps
- No source found for Control Center or Notification Center behaviour in Safari web content, or for Safari's tab-bar swipe on iOS 26/27.

## Q8. What established engines do

### Takeaway
Phaser and PlayCanvas use **touch events** (`touchstart/move/end/cancel`, with preventDefault). three.js OrbitControls and Babylon (VirtualJoystick) use **pointer events** keyed by `pointerId` with `touch-action: none`. Both camps ship on iOS. None of the sources I read say why for iOS in particular.

### Cited Findings
- PlayCanvas TouchDevice: touchstart/touchend/touchmove/touchcancel only. preventDefault in touchmove when cancelable. touch-action none on attach — [touch-device.js](https://raw.githubusercontent.com/playcanvas/engine/main/src/platform/input/touch-device.js).
- Phaser 3 TouchManager: touch events only, on the canvas (and optionally window.top). `{passive:false}` when `capture` is set. preventDefault on touchstart/touchend (canvas target, cancelable), touchmove and touchcancel — [Phaser TouchManager.js](https://raw.githubusercontent.com/phaserjs/phaser/master/src/input/touch/TouchManager.js).
- three.js OrbitControls: pointerdown/pointercancel on the element, pointermove/pointerup on the document. `setPointerCapture` on the first pointer. Tracks `_pointers` and `_pointerPositions[pointerId]`. `touchAction = 'none'` — [OrbitControls.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/controls/OrbitControls.js).
- Babylon VirtualJoystick: pointerdown/move/up/out/cancel on a full-screen canvas. The first pointer on the joystick side becomes `_joystickPointerId`, and other pointers go in a map by pointerId. Sets touch-action none and calls preventDefault in pointerdown — [virtualJoystick.ts](https://raw.githubusercontent.com/BabylonJS/Babylon.js/master/packages/dev/core/src/Misc/virtualJoystick.ts).
- nipplejs: multitouch is opt-in (`multitouch: false` default, only in dynamic mode, `maxNumberOfNipples`). Its event source could not be fetched (repo file paths 404'd) — [nipplejs README](https://github.com/yoannmoinet/nipplejs).
- A cross-platform framework (Dec 2026) found that its web layer dropped second touches because it ignored `isPrimary === false` pointers. The fix was a per-pointerId map, removing the isPrimary filter, and cancelling all contacts on window `blur` — [expo/exact issue #3002](https://github.com/expo/exact/issues/3002) (tested in Chromium only).

### Inferences
- Recommended robust pattern for this game (synthesis, not a single source):
  1. `touch-action: none` on html, body, canvas and every HUD control during play. Non-passive `touchmove` preventDefault on document. `gesturestart` preventDefault.
  2. Track fingers in a Map keyed by `pointerId` (or `Touch.identifier`). Never filter on `isPrimary`.
  3. Listen for move/up/cancel on `window`, since targets stick to the start element.
  4. Treat `pointercancel`, `touchcancel`, `lostpointercapture`, window `blur`, `visibilitychange`→hidden and `pagehide` as "release all / release this id". On iOS 27, also reconcile against `TouchEvent.touches` (or reset any pointer not updated for N seconds while no touch is active), because pointercancel can arrive with no touchend and vice versa.
  5. Accumulate per-pointer deltas and consume them once per rAF.
  6. Keep content-editable/text fields out of the play surface (iOS 27 caret bug).

### Gaps
- nipplejs internals (pointer vs touch on iOS) unverified.
