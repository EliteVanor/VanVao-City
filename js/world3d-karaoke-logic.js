// V_84: karaoke. The notes come from the songs the radio plays (songs.js). Pure rules: no DOM, no audio.
import { BGM_STEP_SEC, RADIO_STATIONS } from './songs.js?v=124';
import { CAROLS } from './world3d-choir-logic.js?v=124';
import { DANCES } from './world3d-tet-logic.js?v=124';

/** Three songs, one line of words per bar. The words are our own. */
export const SONGS = [
  { id: 'pop', emoji: '☀️', name: 'Cả Phố Cười Vang', words: ['Sáng nay phố thơm mùi phở', 'Xe lăn bánh qua đèn xanh', 'Chào cô bán trà đầu ngõ', 'Cho con ly ít đá nha', 'Cười lên đi cho trời nắng', 'Buồn thì thả xuống sông trôi', 'Cả phố hát theo mình đó', 'Là la lá la là la'] },
  { id: 'meo', emoji: '🐈', name: 'Mèo Đi Đêm', words: ['Mèo đi trên mái nhà khuya', 'Bốn chân êm như gió', 'Đèn lồng soi cái đuôi cong', 'Ai gọi meo meo đó?', 'Cá nướng thơm bên kia đường', 'Mèo ta đi cho kịp', 'Ăn xong nằm ngắm trăng tròn', 'Meo mèo meo, ngủ thôi!'] },
  { id: 'chill', emoji: '🌊', name: 'Chiều Biển Vàng', words: ['Sóng đưa con thuyền thúng', 'Nắng rơi trên vai mình', 'Dừa nghiêng nghe biển hát', 'Dép để quên trên cát', 'Mai kia về lại phố', 'Nhớ chiều biển vàng ơi', 'Nhớ ly dừa mát lạnh', 'Nhớ ai ngồi kế bên'] },
];

/** V_99: who opens the panel decides the songs and the words around them. */
export const SETS = {
  karaoke: { songs: SONGS, title: '🎤 Karaoke', help: 'Chọn bài rồi bấm đúng lúc nốt chạm vạch.', bubble: '🎤' },
  choir: { songs: CAROLS, title: '🎶 Ca đoàn mèo', help: 'Chỉ huy ba nhóm mèo: trái, giữa, phải. Bấm đúng lúc nốt chạm vạch.', bubble: '🎶' },
  lan: { songs: DANCES, title: '🦁 Múa lân', help: 'Nốt rơi vào cột nào, lân nhảy lên cột đó. Hai bạn cùng mở bảng này là một đầu, một đuôi.', bubble: '🥁' },
};

/** `gap`: least eighth-notes between two notes. `ahead`: seconds a note is seen before it is sung. */
export const LEVELS = {
  easy: { name: 'Dễ', gap: 2, ahead: 2, perfect: 0.09, good: 0.18, cash: 100 },
  hard: { name: 'Khó', gap: 1, ahead: 1.5, perfect: 0.065, good: 0.13, cash: 175 },
};
export const KARAOKE = {
  passes: 2, lead: 8 * BGM_STEP_SEC, lanes: 3, tail: 0.6,
  goodPoints: 0.6, strayCost: 0.3, stars: [0.5, 0.75, 0.92], doneCash: 30, // for each star, every time
  minHits: 12, offset: { min: -0.08, max: 0.25 },
};
export const starsMax = (set) => SETS[set].songs.length * Object.keys(LEVELS).length * 3;
export const songKey = (id, level) => `${id}:${level}`;
export const starsIn = (set, stars) => SETS[set].songs.reduce((n, { id }) => Object.keys(LEVELS).reduce((m, level) => m + (stars.get(songKey(id, level)) || 0), n), 0);

/** The notes of a song: [{ t, lane, note }]. Low notes on the left, high notes on the right. */
export function chartOf(id, level) {
  const { melody } = RADIO_STATIONS[id];
  const sung = melody.filter(Boolean).sort((a, b) => a - b);
  const [low, high] = [sung[Math.floor(sung.length / 3)], sung[Math.floor((sung.length * 2) / 3)]];
  const out = [];
  let last = -Infinity;
  for (let i = 0; i < melody.length * KARAOKE.passes; i++) {
    const note = melody[i % melody.length];
    if (!note || i - last < LEVELS[level].gap) continue;
    last = i;
    out.push({ t: KARAOKE.lead + i * BGM_STEP_SEC, lane: note <= low ? 0 : note <= high ? 1 : 2, note });
  }
  return out;
}

export const songLength = (id) => KARAOKE.lead + RADIO_STATIONS[id].melody.length * KARAOKE.passes * BGM_STEP_SEC + KARAOKE.tail;

/** The line of words at second `t`: { text, next, k } with k the part already sung (0 to 1). */
export function wordsAt(song, t) {
  const bar = (RADIO_STATIONS[song.id].melody.length / song.words.length) * BGM_STEP_SEC;
  const at = (t - KARAOKE.lead) / bar;
  const n = song.words.length;
  const total = n * KARAOKE.passes;
  if (at >= total) return { text: '', next: '', k: 0 };
  const i = Math.max(0, Math.floor(at));
  return { text: song.words[i % n], next: i + 1 < total ? song.words[(i + 1) % n] : '', k: Math.max(0, at - i) };
}

/** One go at a song. The functions below change it in place: it lives for one song. */
export function startRun(id, level, offset = 0) {
  const notes = chartOf(id, level);
  return { id, level, offset, notes, marks: notes.map(() => null), from: 0, points: 0, strays: 0, combo: 0, best: 0, errors: [] };
}

/** Notes nobody sang in time break the chain. Returns how many just went by. */
export function passNotes(run, t) {
  const late = LEVELS[run.level].good + run.offset;
  let missed = 0;
  while (run.from < run.notes.length && run.notes[run.from].t + late < t) {
    if (run.marks[run.from] === null) {
      run.marks[run.from] = 'miss';
      run.combo = 0;
      missed++;
    }
    run.from++;
  }
  return missed;
}

/** A tap on a lane at second `t`. Returns { mark: 'perfect' | 'good' | 'stray', note }. */
export function sing(run, lane, t) {
  const rule = LEVELS[run.level];
  for (let i = run.from; i < run.notes.length; i++) {
    const n = run.notes[i];
    const off = t - run.offset - n.t;
    if (off < -rule.good) break;
    if (n.lane !== lane || run.marks[i] !== null || off > rule.good) continue;
    const mark = Math.abs(off) <= rule.perfect ? 'perfect' : 'good';
    run.marks[i] = mark;
    run.points += mark === 'perfect' ? 1 : KARAOKE.goodPoints;
    run.combo++;
    run.best = Math.max(run.best, run.combo);
    run.errors.push(t - n.t);
    return { mark, note: n.note };
  }
  run.strays++;
  run.combo = 0;
  return { mark: 'stray', note: 0 };
}

/** 0 to 1. Taps on nothing cost, or drumming on all three lanes would win. */
export const accuracy = (run) => Math.max(0, (run.points - run.strays * KARAOKE.strayCost) / run.notes.length);
export const starsOf = (ratio) => KARAOKE.stars.filter((s) => ratio >= s).length;

/**
 * Bluetooth speakers and slow screens make everybody late by the same time. After a song, move halfway
 * toward the player's own middle, so the next one fits the phone.
 */
export function nextOffset(run) {
  if (run.errors.length < KARAOKE.minHits) return run.offset;
  const mid = [...run.errors].sort((a, b) => a - b)[run.errors.length >> 1];
  const { min, max } = KARAOKE.offset;
  return Math.min(max, Math.max(min, run.offset + (mid - run.offset) / 2));
}

/** What a finished song gives. Each star pays once. */
export function settleSong(run, had = 0) {
  const ratio = accuracy(run);
  const stars = starsOf(ratio);
  const gained = Math.max(0, stars - had);
  return { ratio, stars, gained, best: Math.max(had, stars), cash: gained * LEVELS[run.level].cash + stars * KARAOKE.doneCash };
}

/** The save: stars per song and level, and the player's own delay. Junk is dropped. */
export function cleanKaraoke(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stars = new Map();
  for (const { id } of Object.values(SETS).flatMap((s) => s.songs)) {
    for (const level of Object.keys(LEVELS)) {
      const key = songKey(id, level);
      const v = s.stars && typeof s.stars === 'object' && Object.hasOwn(s.stars, key) ? s.stars[key] : 0;
      if (Number.isInteger(v) && v >= 1 && v <= 3) stars.set(key, v);
    }
  }
  const { min, max } = KARAOKE.offset;
  return { stars, offset: Number.isFinite(s.offset) ? Math.min(max, Math.max(min, s.offset)) : 0 };
}
