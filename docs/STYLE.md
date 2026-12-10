# Style spec

The look is reverse-engineered from three reference drawings: a bright kid's crayon picture (blue clouds, green grass, pink house, river with fish), a scribbly black-crayon night drawing (yellow moon, stars, red and purple swirls, purple house), and the entrance request (green field, blue sky, clouds, sun, dancing animals). The goal is simple and funny, with almost no words.

## Tone

- A kid drew it. Wobbly, uneven, colored outside the lines on purpose.
- The entrance has no words at all: the scene, the dancing animals and one ▶ button.
- In-game words are short Vietnamese sound effects in handwriting ("BỐP!", "CHÍ MẠNG!", "văn ngu 2"). All UI text is Vietnamese.
- Hits cause realistic swelling and bruises (red, then purple, then blue). No blood, no gore.

## Type

- **Everything:** Pangolin (kid handwriting, supports Vietnamese), falling back to Comic Sans and cursive.

## Color

- Paper `#fbf7ec`, crayon ink `#26221f`.
- Day: sky blue `#7cc4f0`, cloud blue `#a9dbf7`, grass `#8fd16a` / `#3fa34d`, sun yellow `#ffd84a` / orange `#f0a000`, house pink `#f06bb4`.
- Night: paper with black scribbles, moon yellow `#f4d03f`, swirl red `#c0392b`, purple `#7d3c98`, house purple `#7d5fc9`.
- UI: yellow `#ffe14d` for primary and selected, red `#e5322d` for alerts.

## Drawing (canvas, `js/crayon.js`)

- Fills get a crayon grain: short pale streaks so the paper shows through.
- Outlines are drawn twice: a full line plus a thinner, slightly offset pass.
- Line boil: the wobble pattern changes about 7 times a second, like hand-drawn animation.
- Big areas (sky, grass, sun, house walls) are back-and-forth hatching, not flat fills.
- The friend's photo is fitted into each head: cut out, red backdrop removed, colors slightly flattened, edge blended into the fur or skin color.

## UI (CSS)

- Hand-drawn boxes: 3px ink border with uneven corner radii (`--wobble`), soft offset shadow, grain stripes over fills.
- Icons only where possible: tool buttons are crayon drawings, no labels. Accessible names stay in `aria-label`.

## Motion

- Animals dance at about 130 bpm, each with its own move: pig wiggles, cat spins, frog jumps, dog sways, duck waddles. Tap one to make it jump.
- The ▶ button breathes. Popups bounce in with overshoot.
- `prefers-reduced-motion` freezes the animals and turns off decorative CSS animation.

## Sound

- Synthesized sound effects only. No voices, no K.O. jingle.

## README art (V_34)

The README is a game trailer page, not the game's crayon look. It is reverse-engineered from two references the owner picked: a sunset open-world trailer poster (top) and a pixel shooter's rarity cards (below). Only the look is borrowed: no logos, fonts or art from either game.

- **Source:** `tools/readme/art.html`, rendered to `docs/img/readme-*.jpg` by `node tools/readme-art.cjs` (no server needed). Edit the HTML, never the JPGs.
- **Layout:** hero poster first (title, "MÈOWAMI 3D SANDBOX", ▶ CHƠI NGAY), then the rarity-card collection, then one poster banner per section (city, combat, co-op, 2D arena, controls) and a closing ▶ CHƠI NGAY banner.
- **Type:** Anton (condensed caps) for titles, Be Vietnam Pro 700/900 for labels. Both support Vietnamese and are SIL OFL 1.1 (`tools/readme/fonts/OFL-*.txt`). Gradient titles need top padding or `background-clip: text` cuts the accents.
- **Color:** sunset `#2b1055` → `#7b2f8f` → `#ff4f9a` → `#ff9d5c` → `#ffd36e`, sea `#2ec5c9` / `#128a9e`, band `#1a0b2e`. Title gradient `#ffe66d` → `#ff8a3d` → `#ff3d8b` → `#b06bff`. Rarity: common `#9aa3b5`, rare `#4fb3ff`, epic `#b57bff`, legendary `#ffc93c`.
- **Words:** all Vietnamese. The English README lives at `docs/README.en.md`. Each image stays under about 350 KB.
