<div align="center">

# 🖍️ Đấm Mặt (Punch Face)

**A silly crayon browser game — tap, bonk, kick, and unlock prizes!**

<br>

<a href="https://elitevanor.github.io/punch-face/" target="_blank" rel="noopener noreferrer">
  <img src="https://img.shields.io/badge/%E2%96%B6%EF%B8%8F_CH%C6%A0I_NGAY_%E2%80%94_PLAY_NOW-FFE14D?style=for-the-badge&logoColor=26221F&labelColor=E5322D" alt="Play Punch Face" height="52">
</a>

<br>

<sub><a href="https://elitevanor.github.io/punch-face/" target="_blank" rel="noopener noreferrer">https://elitevanor.github.io/punch-face/</a> ↗️ (works on phone & desktop — no download needed!)</sub>

</div>

---

## 🎮 How to Play (3 Easy Steps)

1. 🐾 **Tap the dancing animals** on the start screen to make them jump, then press the big yellow **▶** button.
2. 🥊 **Pick a weapon** at the bottom of the screen and tap away!
3. 🏆 **Rack up points** to unlock prizes at **300**, **600**, and **1000** points!

---

## 🎁 Unlockable Prizes

Hit higher scores to unlock special rewards:

<div align="center">

| ⭐ 300 Points | ⭐ 600 Points | ⭐ 1000 Points |
| :---: | :---: | :---: |
| <img src="assets/hat-sang.png" width="120" alt="+1 Hắt sáng của meo"> | <img src="assets/den-meo.png" width="120" alt="+1 Đèn của meo"> | <h1>🎬</h1> |
| **✨ +1 Hắt sáng của meo** | **💡 +1 Đèn của meo** | **🎬 Văn ngu vãi** |
| *Hắt sáng siêu xịn cho meo* | *Có đèn chụp ảnh siêu đẹp* | *Special video surprise!* |

</div>

---

## 🥊 Pick Your Weapon

<details open>
<summary><strong>Click to see all 5 weapons</strong></summary>

<br>

| Icon | Weapon | What it does |
| :---: | :--- | :--- |
| 👊 | **Đấm** *(Key `1`)* | Fast punches from both sides |
| 🦶 | **Đá** *(Key `2`)* | Big kick that launches him into the air |
| 💡 | **Đèn cột** *(Key `3`)* | Swings a glowing tube light from above |
| 🔨 | **Búa** *(Key `4`)* | Squeaky bonk right on the spot |
| 🖐️ | **Túm và ném** *(Key `5`)* | Grab, drag, and toss him into the walls! |

</details>

---

## 👕 Dress Up & Customize

<details>
<summary><strong>Click to explore outfits, arenas & secret buttons</strong></summary>

<br>

- 👕 **Wardrobe:** Switch outfits anytime (**Múa ba lê**, **Học sinh**, **Khủng long**, **Lực sĩ chân gà**, **Quả chuối**) and flip between **☀️ Day** and **🌙 Night** arenas.
- 🏆 **Trophy Shelf:** Check all the prizes you've unlocked so far.
- ⚙️ **Customize Prizes & Sounds:** Add your own prize photos, videos, or funny hit sounds right inside the game!
- 🔊 **Sound:** Toggle music & sound effects on or off.
- 🏠 **Home:** Go back to the dancing animals anytime.

</details>

---

## 💡 Quick Tips

<details>
<summary><strong>Want a higher score? Click here!</strong></summary>

<br>

- 🎯 **Aim for the head** for **1.5×** extra points!
- ⚡ **Tap fast** to build combos — up to **2×** points per hit!
- 💥 **Lucky crits** deal **2×** damage with a slow-motion flash.
- 😇 **K.O.!** When his HP hits 0, he floats up to heaven and a brand-new **"văn ngu"** drops in — your score keeps going!

</details>

---

<details>
<summary>🛠️ <sub>For Developers (local setup, tests & credits)</sub></summary>

<br>

No build step — static ES modules.

```bash
npm start   # serve at http://localhost:8080
npm test    # run unit tests
```

- Default prizes live in [`js/defaults.js`](js/defaults.js).
- Replace [`assets/prize-1000.mp4`](assets/prize-1000.mp4) to swap the 1000-point video.
- All built-in sound effects and BGM are synthesized in [`js/audio.js`](js/audio.js) (no copyrighted audio).
- Built with [Matter.js](https://github.com/liabru/matter-js) (MIT) and [Pangolin](https://fonts.google.com/specimen/Pangolin) (SIL OFL 1.1). Licensed under [MIT](LICENSE).

</details>
