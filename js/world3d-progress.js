// V_72: runs the city book (rules: world3d-progress-logic.js). Systems call `world.note(stat, value)`;
// notes wait in a buffer and reach the book twice a second, so a busy frame costs one Map write.
// The book is personal: in co-op nothing of it is sent, each screen counts what its own player does.
import { saveJSON, loadJSON } from './storage.js?v=122';
import { earnCash } from './world3d-logic.js?v=122';
import * as audio from './audio.js?v=122';
import { STATS, PROGRESS, cleanProgress, noteStat, wonText, travelStat, wearTitle } from './world3d-progress-logic.js?v=122';

import { POOL, WEEK, cleanWeek, noteWeek, weekNumber } from './world3d-week-logic.js?v=122';

const KEY = 'w3d-progress';
const WEEK_KEY = 'w3d-week';

export class CityBook {
  constructor(world) {
    this.w = world;
    const saved = loadJSON(KEY, null);
    this.p = cleanProgress(saved);
    this.isNew = !saved;
    this.week = cleanWeek(loadJSON(WEEK_KEY, null), weekNumber()); // V_85
    this.weekDirty = false;
    this.buf = new Map();
    this.flushT = 0;
    this.saveT = 0;
    this.dirty = false;
    this.last = null;      // where the traveller was last step
    this.smooth = 0;
    this.cash = null;      // the wallet at the last flush
    this.seen = { kills: 0, deaths: 0 }; // session counters of the combat system already counted
  }

  note(stat, value = 1) {
    const def = STATS.get(stat);
    if (!def) return;
    if (def.kind === 'set') {
      if (!this.buf.has(stat)) this.buf.set(stat, new Set());
      this.buf.get(stat).add(value);
    } else {
      const old = this.buf.get(stat) || 0;
      this.buf.set(stat, def.kind === 'max' ? Math.max(old, value) : old + value);
    }
  }

  /** Once a step: metres travelled, then a flush when it is time. */
  step(dt) {
    const w = this.w;
    if (!w.photoMode && !w.combat?.dead) {
      const me = w.inCar || w.player;
      const how = travelStat({
        carKind: w.inCar?.kind || null,
        passenger: Boolean(w.ridingCar || w.ridingPeerId),
        indoor: Boolean(w.activeDoorBuilding),
        riding: Boolean(w.activeRide || w.roomSeat),
        parachute: Boolean(w.player.parachute),
        swimming: Boolean(w.player.swimming),
      });
      const last = this.last;
      if (how && last && last.how === how) {
        const d = Math.hypot(me.x - last.x, me.z - last.z);
        if (d > 0.001 && d < PROGRESS.maxStepM) {
          this.note(how, d);
          if (how === 'drive') { this.smooth += d; this.note('smooth', this.smooth); } // V_78: metres since the last knock
        }
        if ((me.y || 0) > 0) this.note('height', me.y);
      }
      if (!last) this.last = { how, x: me.x, z: me.z };
      else { last.how = how; last.x = me.x; last.z = me.z; }
    }
    this.flushT += dt;
    if (this.flushT >= PROGRESS.flushS) { this.saveT += this.flushT; this.flushT = 0; this.flush(); }
  }

  /** Things other systems already count: read, not reported. */
  _poll() {
    const w = this.w;
    if (Number.isFinite(w.cash)) {
      if (this.cash != null && w.cash < this.cash) this.note('spent', this.cash - w.cash);
      this.note('wallet', w.cash);
      this.cash = w.cash;
    }
    const st = w.combat?.stats;
    if (st) {
      if (st.kills > this.seen.kills) this.note('kos', st.kills - this.seen.kills);
      if (st.deaths > this.seen.deaths) this.note('deaths', st.deaths - this.seen.deaths);
      this.seen.kills = st.kills;
      this.seen.deaths = st.deaths;
    }
    if (w.wanted?.stars) this.note('wanted', w.wanted.stars);
    if (w.remotePlayers?.size) this.note('friends', w.remotePlayers.size);
    if (w._regionMix?.toId) this.note('districts', w._regionMix.toId);
    if (w.weatherState?.active) this.note('weathers', w.weatherState.active);
    this.note('beacons', w.unlockedBeacons?.size || 0);
    this.note('luckyCats', w.luckyCats?.found?.size || 0);
    const c = w.collection;
    if (c) {
      this.note('landmarks', c.landmarks.length);
      this.note('fishKinds', Object.keys(c.fish).length);
      this.note('critterKinds', Object.keys(c.critters).length);
    }
    this.note('days', loadedStreak(w));
  }

  /** The first book of a player who already played: start from what the older saves know. */
  _seed() {
    const w = this.w;
    this.isNew = false;
    this.note('tasks', w.taskState?.completedCount || 0);
    this.note('fares', w.fareLog?.rides || 0);
    this.note('fares5', w.fareLog?.five || 0);
    this.note('balloons', w.collection?.balloonsPopped || 0);
    this.note('fireworks', w.collection?.fireworksLaunched || 0);
    for (const f of Object.values(w.collection?.fish || {})) { this.note('fish', f.count || 0); this.note('fishBig', f.bestCm || 0); }
  }

  flush(force = false) {
    const seeding = this.isNew; // old saves fill the book, not this week's goals
    if (this.isNew) this._seed();
    this._poll();
    const won = [];
    this._turnWeek();
    for (const [stat, v] of this.buf) {
      for (const one of v instanceof Set ? v : [v]) {
        const out = noteStat(this.p, stat, one);
        if (out.p !== this.p) { this.p = out.p; this.dirty = true; }
        won.push(...out.won);
        if (!seeding) this._noteWeek(stat, one);
      }
    }
    this.buf.clear();
    if (won.length) this._pay(won);
    if (this.weekDirty && (force || this.saveT >= PROGRESS.saveS)) this._saveWeek();
    if (this.dirty && (force || won.length || this.saveT >= PROGRESS.saveS)) {
      this.dirty = false;
      this.saveT = 0;
      saveJSON(KEY, this.p);
    }
    return won;
  }

  /** V_85: a new Monday, even while playing: new goals from zero. */
  _turnWeek() {
    const now = weekNumber();
    if (now !== this.week.week) { this.week = cleanWeek(null, now); this.weekDirty = true; }
  }

  _saveWeek() {
    this.weekDirty = false;
    saveJSON(WEEK_KEY, this.week);
  }

  _noteWeek(stat, value) {
    const out = noteWeek(this.week, stat, value);
    if (out.st === this.week) return;
    this.week = out.st;
    this.weekDirty = true;
    if (!out.won.length) return;
    const w = this.w;
    const cash = WEEK.cash + (out.all ? WEEK.allCash : 0);
    w.cash = earnCash(w.cash, cash);
    this.cash = w.cash;
    saveJSON('w3d-cash', w.cash);
    this._saveWeek();
    if (out.all) this.note('weeks'); // lands in the buffer the running flush still reads
    audio.play('taskDone');
    const n = Object.keys(this.week.steps).length;
    w.cb?.onGoal?.({ title: out.all ? '🗓️ Xong cả tuần!' : `🗓️ ${out.won[0].name}`, statsText: `Tuần này ${n}/${POOL.length} • +💵 ${cash}`, count: 1, cash });
    w._emitHud?.();
  }

  _pay(won) {
    const w = this.w;
    const cash = won.reduce((s, x) => s + x.cash, 0);
    w.cash = earnCash(w.cash, cash);
    this.cash = w.cash;
    saveJSON('w3d-cash', w.cash);
    audio.play('taskDone');
    const best = won.reduce((a, b) => (b.cash > a.cash ? b : a));
    const t = wonText(best);
    if (won.length > 1) t.statsText = `và ${won.length - 1} mục tiêu nữa • +💵 ${cash}`;
    w.cb?.onGoal?.({ ...t, count: won.length, cash });
    w._emitHud?.();
  }

  wear(title) {
    this.p = wearTitle(this.p, title);
    saveJSON(KEY, this.p);
    return this.p.title;
  }
}

/** The daily gift's streak (saved by the gift itself). */
function loadedStreak(w) {
  if (w._streakSeen == null) w._streakSeen = Number(loadJSON('w3d-daily', null)?.streak) || 0;
  return w._streakSeen;
}
