# 🖍️ Đấm Mặt (Punch Face)

A silly browser game made for one friend. Five crayon-drawn animals dance on a green field, all wearing his face. Press the big ▶ button and you get to punch, kick, bonk and throw a floppy crayon version of him. Hits leave swelling and bruises right where they land. When his health runs out he floats up to heaven and comes back down as the next "văn ngu".

The game is in Vietnamese and drawn like a kid's crayon picture.

**Play it:** https://elitevanor.github.io/punch-face/

## How to play

1. On the entrance, tap an animal to make it jump, then press the yellow ▶ button.
2. Pick a weapon at the bottom (or press 1-5), then tap the body:

| Weapon | Key | Damage | Notes |
|---|---|---|---|
| Đấm (punch) | 1 | 8 | Fists from the bottom corners |
| Đá (kick) | 2 | 12 | Launches him upward |
| Đèn cột (tube lamp) | 3 | 11 | A long stick light swung from above, flashes warm light |
| Búa (hammer) | 4 | 10 | Squeaky bonk, leaves a bump |
| Túm và ném (grab and throw) | 5 | – | Drag and throw. Slamming into walls or the floor does damage |

- **Bruises:** every hit swells the spot it lands on and bruises it. Bruises start red and turn purple, then blue. Hits close together stack and get worse. Everything heals on respawn. No blood.
- **Head hits** do 1.5×. **Crits** (12% chance) do 2×.
- **Combos:** hits less than 0.8 s apart add +10% points each, up to 2×.
- **Lives:** each life ("văn ngu 1", "văn ngu 2", …) has 360 HP. At 0 HP: K.O., the soul floats away, and the next văn ngu comes down from heaven. The score keeps counting.
- 👕 changes the outfit (Học sinh, Khủng long, Múa ba lê, Lực sĩ chân gà, Quả chuối) and the arena (day or night). 🏠 goes back to the dancing animals.

## The face

The friend's photo is `assets/friend.jpg`. Its 478 face landmarks were found once with MediaPipe Face Landmarker and saved in `assets/friend-landmarks.json`, so the game loads no model. `js/morph.js` builds a triangle mesh on those landmarks and warps the photo so his face outline fits each head shape (a light morph, no caricature). Hair stays; only the red backdrop is cut out.

On the ragdoll his face fills the head edge to edge with its real skin, and his hair and ears poke out around the head with a crayon outline. On the animals his skin is recolored to the fur color with its light and shadow kept, while his eyes, mouth, glasses and hair stay natural.

To use a different person, replace `assets/friend.jpg`, start the server and regenerate the landmarks (needs Playwright and the `face_landmarker.task` model from MediaPipe):

```bash
node tools/landmarks.cjs path/to/face_landmarker.task
```

If the CDN is blocked, set `MP_LOCAL` to a local copy of the `@mediapipe/tasks-vision` package.

## Rewards (customizable)

Press ⚙️ in the game to edit rewards. Each reward has points, an optional "repeat every N points", an emoji, a title, a message, a style (day or night card), and an optional picture and sound you upload. A reward pops up every time the score passes its points. Export and import reward lists as JSON.

Default rewards live in [`js/defaults.js`](js/defaults.js). You can also upload your own hit sounds in ⚙️.

## Run it locally

Static site, no build step. It uses ES modules, so it needs a local web server.

```bash
npm start
```

Then open http://localhost:8080.

## Tests

```bash
npm test
```

Unit tests: game rules, rewards cleanup, tools, settings migration from v1, bruise stacking and colors.

```bash
node tests/e2e.cjs
```

End-to-end check in headless Chromium (needs Playwright and a running `npm start`). It checks that the entrance has no words and one button, plays a full life with the friend's face, and checks bruises, reward popups, K.O., respawn as "văn ngu 2", healing, and that no voice is spoken.

## Project layout

```
index.html            entrance, game, dialogs (Vietnamese)
css/style.css         crayon styling
js/main.js            screen flow, HUD, wardrobe, settings
js/entrance.js        crayon field and the five dancing animals
js/crayon.js          crayon drawing helpers (grain, wobbly double outlines, line boil)
js/game.js            Matter.js ragdoll, weapons, effects, K.O. -> ghost -> heaven
js/game-logic.js      pure rules (unit tested)
js/bruises.js         swelling and bruises on the face photo
js/bodies.js          the crayon outfits
js/backgrounds.js     day and night arenas
js/face.js            loads the photo and landmarks, fallback crop
js/morph.js           face mesh, warp to a head shape, skin recolor
tools/landmarks.cjs   regenerates assets/friend-landmarks.json
js/audio.js           synthesized sound effects and uploaded sounds
js/rewards.js         reward popup, trophy shelf, reward editor
js/defaults.js        default rewards and settings
assets/friend.jpg     the friend's photo
docs/STYLE.md         the visual style spec
```

## Notes

- **Sound:** sound effects only, no voices. All built-in sounds are synthesized in the browser. No copyrighted audio ships with the repo.
- The photo is part of this public repo and site. Only use a photo of someone who is in on the joke.

## Third-party

- [Matter.js](https://github.com/liabru/matter-js) 0.20.0, MIT (`vendor/matter.min.js`)
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 1.3.0 and the Face Landmarker model, Apache 2.0 (used only by `tools/landmarks.cjs`, not shipped)
- [Pangolin](https://fonts.google.com/specimen/Pangolin) font, SIL OFL 1.1 (`vendor/fonts/`)

## License

MIT. See [LICENSE](LICENSE).
