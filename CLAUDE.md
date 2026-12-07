# Punch Face: notes for agents

Static browser game, no build step. Serve with `npm start`, open http://localhost:8080.

- Game rules live in `js/game-logic.js` and are unit tested (`npm test`). Keep them free of DOM and physics.
- Physics and rendering live in `js/game.js` (Matter.js from `vendor/`). Matter applies constraint damping even at 0 stiffness, so pose-spring damping is scaled with `poseStrength`.
- Default rewards: `js/defaults.js`. Visual rules: `docs/STYLE.md`.
- End-to-end check: `node tests/e2e.cjs` with the server running.
- Co-op over a real WebRTC link (two tabs, local PeerJS signaling): `npm i --no-save peer@1` once, then `node tests/coop-p2p.cjs` with the server running. The PeerJS cloud host is blocked in cloud sessions, so this is the way to test co-op there.
- No copyrighted audio or images in the repo. Sounds are synthesized in `js/audio.js`. Sound effects only: no voices.
- The game UI is Vietnamese. The entrance has no words: keep it that way.
- Everything is drawn with the helpers in `js/crayon.js` (Path2D + `crayon()`). New shapes should use them.
- Logo, favicon and social card are drawn by `tools/logo.js` (the game's own face warp and crayon helpers). The logo has no words. Redraw with `node tools/logo.cjs` while `npm start` runs. README screenshots live in `docs/img/`.
- The face is `assets/friend.jpg` with precomputed landmarks in `assets/friend-landmarks.json` (no model at runtime). Regenerate them with `node tools/landmarks.cjs <model.task>` if the photo changes.
- `js/morph.js` warps the face onto each head along a Delaunay mesh and recolors skin to fur on the animals. Hair, eyes, mouth and glasses stay natural. The game head is ONE warp (`renderHeadWithEars`): his face fills the head oval edge to edge (hairline on the top, since MediaPipe's outline stops below it), and his hair and ears poke out around it. Never draw a second copy of the ears: each ear must exist once. Animals keep only their animal ears.

- Shipping: the owner gave standing approval to push, open the PR and merge it right away once the work is done and verified (tests, e2e, screenshots). Merge with `merge_method=rebase` so commits keep the EliteVanor noreply author.

- Auto-continue & subagent efficiency: when resuming an already-approved step after a token/quota limit reset or compaction, inspect `git status`/scratch outputs first and continue from the last checkpoint without redoing completed work or bypassing pending user approval/shipping gates; reuse idle subagents across sequential steps and batch Playwright checks into scratch scripts.

When compacting, keep the list of modified files, the test commands and open decisions.
