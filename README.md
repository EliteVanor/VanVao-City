# 🥊 PUNCH FACE

> upload ur friend. punch ur friend. *(respectfully)*

A silly browser game. Upload a photo of yourself or a friend. The game finds the face, sticks it on a floppy cartoon body, and lets you punch, kick, slap and yeet it around. Rack up points, unlock rewards you made up yourself, and watch them K.O., float to heaven as a ghost, and descend again with angel wings.

**Play it:** https://elitevanor.github.io/punch-face/

Photos never leave your device. There is no server. Everything runs in your browser.

## How to play

1. **Upload a face** (or press *Use Demo Dude*). The game auto-detects faces. Drag or resize the yellow circle to fix the crop, and tap a green box if the photo has several faces.
2. **Pick a body:** Office Boss 💼, Dino Onesie 🦖, Ballerina 🩰, Gym Bro (skips leg day) 💪 or Banana Suit 🍌. Then pick an arena.
3. **Fight.** Pick a weapon, then tap or click the body:

| Weapon | Key | Damage | Notes |
|---|---|---|---|
| 🥊 Punch | 1 | 8 | Jab and cross from the bottom corners |
| 🦶 Kick | 2 | 12 | Launches them upward |
| 🩴 Dép Slap | 3 | 6 | The legendary flip-flop |
| 🔨 Bonk | 4 | 10 | Squeaky hammer, leaves a bump |
| ✋ Grab & Yeet | 5 | – | Drag and throw them. Slamming into walls or the floor does damage |

- **Head hits** do 1.5×. **Crits** (12% chance) do 2× and trigger "EMOTIONAL DAMAGE".
- **Combos:** hits less than 0.8 s apart add +10% points each, up to 2×.
- **HP 0 = K.O.** The body drops, the soul floats away, then they come back down from heaven at full HP. Your score keeps counting.

## Rewards (customizable)

Press ⚙️ in the game to edit rewards. Each reward has:

- **Points:** the score that unlocks it.
- **Repeat every:** 0 means once per run. A number N means it unlocks again every N points after that.
- **Emoji, title, message.**
- **Style:** *Classic meme* (white caption text), *Chúc Ngày Mới* 🌹 (the boomer good-morning card), or *Deep fried* 😂.
- **Picture and sound (optional):** upload your own image and meme sound for that reward.

A reward pops up every time the score passes its points. *Restart score* makes them all available again. You can export and import reward lists as JSON to share with friends (text only; pictures and sounds stay on your device).

To change the **default** rewards everyone gets, edit [`js/defaults.js`](js/defaults.js).

You can also upload your own **meme sounds** in ⚙️. One plays at random on some hits.

## Run it locally

It is a static site with no build step. It uses ES modules, so it needs a local web server (opening `index.html` as a file will not work).

```bash
npm start
```

Then open http://localhost:8080. `npm start` runs `python3 -m http.server 8080`. Any static server works.

## Tests

```bash
npm test
```

Unit tests for the game rules (HP, score, combos, crits, milestones, reward cleanup).

```bash
node tests/e2e.cjs
```

End-to-end check in headless Chromium (needs Playwright and a running `npm start`). It plays a round with Demo Dude and checks that hits, reward popups, K.O. and respawn work.

## Project layout

```
index.html            screens and dialogs
css/style.css         meme styling
js/main.js            screen flow, HUD, settings
js/game.js            Matter.js ragdoll, input, effects, K.O. -> ghost -> heaven
js/game-logic.js      pure rules (unit tested)
js/bodies.js          the cartoon bodies
js/backgrounds.js     arenas
js/face.js            photo loading, face detection, crop tool, Demo Dude
js/audio.js           synthesized sound effects, voice lines, uploaded sounds
js/rewards.js         reward popup, trophy shelf, reward editor
js/defaults.js        default rewards and settings
docs/STYLE.md         the visual style spec
```

## Notes

- **Sound:** all built-in sounds are synthesized in the browser (boom, bonk, slap, sad trombone, slide whistle, heavenly choir, airhorn). No copyrighted meme audio ships with the repo. Upload your own clips if you want the real ones.
- **Voice lines** ("oof", "bruh", "emotional damage!") use your browser's text-to-speech. You can turn them off in ⚙️.
- **Face detection** loads MediaPipe from the jsDelivr CDN the first time you upload a photo. If that fails (offline, blocked), you can still place the crop circle by hand.
- Be nice. Only upload people who are in on the joke.

## Third-party

- [Matter.js](https://github.com/liabru/matter-js) 0.20.0, MIT (`vendor/matter.min.js`)
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 1.3.0 and the BlazeFace short-range model, Apache 2.0 (CDN and `models/`)
- [Anton](https://fonts.google.com/specimen/Anton) and [Pacifico](https://fonts.google.com/specimen/Pacifico) fonts, SIL OFL 1.1 (`vendor/fonts/`)

## License

MIT. See [LICENSE](LICENSE).
