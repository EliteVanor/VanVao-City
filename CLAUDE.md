# Punch Face: notes for agents

Static browser game, no build step. Serve with `npm start`, open http://localhost:8080.

- Game rules live in `js/game-logic.js` and are unit tested (`npm test`). Keep them free of DOM and physics.
- Physics and rendering live in `js/game.js` (Matter.js from `vendor/`). Matter applies constraint damping even at 0 stiffness, so pose-spring damping is scaled with `poseStrength`.
- Default rewards: `js/defaults.js`. Visual rules: `docs/STYLE.md`.
- End-to-end check: `node tests/e2e.cjs` with the server running.
- No copyrighted audio or images in the repo. Sounds are synthesized in `js/audio.js`. Sound effects only: no voices.
- The game UI is Vietnamese. The entrance has no words: keep it that way.
- Everything is drawn with the helpers in `js/crayon.js` (Path2D + `crayon()`). New shapes should use them.
- The face is `assets/friend.jpg` with precomputed landmarks in `assets/friend-landmarks.json` (no model at runtime). Regenerate them with `node tools/landmarks.cjs <model.task>` if the photo changes.
- `js/morph.js` warps the face onto each head along a Delaunay mesh and recolors skin to fur on the animals. Hair, eyes, mouth and glasses stay natural. The game head is ONE warp (`renderHeadWithEars`) that stretches sideways past the face outline so his real ears poke out of the head. Never draw a second copy of the ears: each ear must exist once. Animals keep only their animal ears.

When compacting, keep the list of modified files, the test commands and open decisions.
