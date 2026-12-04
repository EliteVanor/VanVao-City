# Punch Face: notes for agents

Static browser game, no build step. Serve with `npm start`, open http://localhost:8080.

- Game rules live in `js/game-logic.js` and are unit tested (`npm test`). Keep them free of DOM and physics.
- Physics and rendering live in `js/game.js` (Matter.js from `vendor/`). Matter applies constraint damping even at 0 stiffness, so pose-spring damping is scaled with `poseStrength`.
- Default rewards: `js/defaults.js`. Visual rules: `docs/STYLE.md`.
- End-to-end check: `node tests/e2e.cjs` with the server running.
- No copyrighted meme audio or images in the repo. Sounds are synthesized in `js/audio.js`.

When compacting, keep the list of modified files, the test commands and open decisions.
