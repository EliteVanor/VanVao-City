// V_110: this week's photo theme at work: what the viewfinder says, the prize, and what the card shows.
// Rules and the list: world3d-theme-logic.js. The album (world3d-album.js) hands over every shot.
import { THEME, cleanTheme, partsOf, themeLook, themeOf, themeText } from './world3d-theme-logic.js?v=115';
import { albumEntry } from './world3d-album-logic.js?v=115';
import { daysLeft, weekNumber } from './world3d-week-logic.js?v=115';
import { loadJSON, saveJSON } from './storage.js?v=115';

const KEY = 'w3d-theme';
export const THEME_PRINT = 'tuan'; // its small print, next to the album's

export class PhotoTheme {
  constructor(world) {
    this.w = world;
    this.told = false;
    this._week();
  }

  /** A game left open over Sunday night gets the new theme. */
  _week() {
    const now = weekNumber();
    if (this.st?.week === now) return;
    this.st = cleanTheme(loadJSON(KEY, null), now);
    this.now = themeOf(now);
  }

  /** The album's shot, plus how you stand in it. */
  _shot(shot) {
    const w = this.w;
    return { ...shot, pose: w.photo.pose, frame: w.photo.frameId, tall: w.photo.tall, driving: Boolean(w.inCar) };
  }

  /** Words for the viewfinder: it counts, or what is missing at the right place. Null: nothing to say. */
  look(shot) {
    this._week();
    if (this.st.at) return null;
    const l = themeLook(this.now, this._shot(shot));
    if (l.ok) return { ok: true, text: `🗓️ Đúng đề tài tuần: ${this.now.name}` };
    return l.atPlace ? { ok: false, text: `🗓️ Còn thiếu: ${l.missing.join(', ')}` } : null;
  }

  /** The first time photo mode opens and it is not done: say what it is. */
  tell() {
    this._week();
    if (this.told || this.st.at) return;
    this.told = true;
    this.w.cb.onToast?.(`🗓️ Đề tài tuần: ${themeText(this.now)}`);
  }

  /** A picture was taken. Returns an album line when it is this week's theme, once. */
  take(shot) {
    this._week();
    if (this.st.at || !themeLook(this.now, this._shot(shot)).ok) return null;
    this.st.at = Date.now();
    saveJSON(KEY, this.st);
    this.w.note('themes');
    return { id: THEME_PRINT, name: this.now.name, cash: THEME.cash, theme: true };
  }

  /** For the card in the phone (js/main.js loads nothing of this). */
  view() {
    this._week();
    const t = this.now;
    return {
      icon: t.icon, name: t.name, parts: partsOf(t).map((p) => p.text), place: albumEntry(t.place).name,
      at: albumEntry(t.place).at, done: this.st.at > 0, cash: THEME.cash, days: daysLeft(), print: THEME_PRINT,
    };
  }
}
