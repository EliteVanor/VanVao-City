// V_85: three goals a week, the same for everyone, from the date alone. Pure rules: no DOM, no storage.
// They count the same reports as the city book (`world.note`), from zero each Monday.
import { STATS } from './world3d-progress-logic.js?v=124';

export const WEEK = { cash: 300, allCash: 700, stepA: 5 };

/** One goal of each row a week. Only things a player can do again: never "find" or "own". */
export const POOL = [
  { id: 'road', goals: [
    { stat: 'boosts', icon: '💫', name: 'Nhả drift cho xe vọt', target: 25 },
    { stat: 'trapBest', icon: '📸', name: 'Qua cổng bắn tốc độ thật nhanh', target: 140, unit: 'kmh' },
    { stat: 'stunts', icon: '🚀', name: 'Nhảy cầu', target: 8 },
    { stat: 'zoneBest', icon: '🎯', name: 'Drift trong vòng', target: 350 },
    { stat: 'laps', icon: '🏁', name: 'Chạy trọn vòng đua', target: 5 },
    { stat: 'smooth', icon: '🍃', name: 'Lái một mạch không va', target: 1500, unit: 'km' },
    { stat: 'courses', icon: '⭐', name: 'Bay hoặc lái thuyền trọn vòng', target: 3 },
  ] },
  { id: 'work', goals: [
    { stat: 'fares', icon: '🚕', name: 'Chở khách taxi', target: 5 },
    { stat: 'fish', icon: '🐟', name: 'Câu cá', target: 8 },
    { stat: 'tasks', icon: '📦', name: 'Làm nhiệm vụ', target: 5 },
    { stat: 'busFares', icon: '🚌', name: 'Khách xuống xe buýt', target: 12 },
    { stat: 'games', icon: '💼', name: 'Phụ việc trong tiệm', target: 6 },
  ] },
  { id: 'fun', goals: [
    { stat: 'songs', icon: '🎤', name: 'Hát karaoke', target: 3 },
    { stat: 'goals', icon: '⚽', name: 'Sút bóng vào lưới', target: 5 },
    { stat: 'walk', icon: '👟', name: 'Đi dạo', target: 3000, unit: 'km' },
    { stat: 'snacks', icon: '🍢', name: 'Ăn vặt', target: 6 },
    { stat: 'photos', icon: '📸', name: 'Chụp ảnh', target: 6 },
    { stat: 'glide', icon: '🪂', name: 'Lượn dù', target: 800, unit: 'km' },
    { stat: 'fireworks', icon: '🎆', name: 'Bắn pháo hoa', target: 5 },
    { stat: 'swim', icon: '🏊', name: 'Bơi', target: 300, unit: 'km' },
  ] },
];

/** The number of the week, counted in Mondays of the player's own calendar. */
export function weekNumber(date = new Date()) {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5); // 1970-01-01 was a Thursday
  return Math.floor((day + 3) / 7);
}

/** Days left in the week, today included. */
export const daysLeft = (date = new Date()) => 7 - ((date.getDay() + 6) % 7);

/** The three goals of a week. Each row walks its whole list before one comes back. */
export function goalsOf(week) {
  return POOL.map(({ id, goals }) => {
    const step = goals.length % WEEK.stepA ? WEEK.stepA : 1; // no common divisor with the list length
    const g = goals[((week * step) % goals.length + goals.length) % goals.length];
    return { id: `week-${id}`, stat: g.stat, icon: g.icon, name: g.name, steps: [g.target], cash: [WEEK.cash], unit: g.unit };
  });
}

/** The save of this week. An older week, or junk, starts from zero. */
export function cleanWeek(saved, week) {
  const out = { week, nums: {}, steps: {} };
  if (!saved || typeof saved !== 'object' || saved.week !== week) return out;
  for (const g of goalsOf(week)) {
    const v = saved.nums && typeof saved.nums === 'object' && Object.hasOwn(saved.nums, g.stat) ? saved.nums[g.stat] : 0;
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.nums[g.stat] = Math.min(1e9, v);
    if (saved.steps && typeof saved.steps === 'object' && Object.hasOwn(saved.steps, g.id) && saved.steps[g.id] === 1) out.steps[g.id] = 1;
  }
  return out;
}

/** Count one report. Returns { st, won: [goal], all } with `all` true when this one finished the week. */
export function noteWeek(st, stat, value) {
  const goal = goalsOf(st.week).find((g) => g.stat === stat);
  const v = Number(value);
  if (!goal || !Number.isFinite(v) || v <= 0) return { st, won: [], all: false };
  const old = st.nums[stat] || 0;
  const now = STATS.get(stat).kind === 'max' ? Math.max(old, v) : old + v;
  if (now === old) return { st, won: [], all: false };
  const next = { ...st, nums: { ...st.nums, [stat]: now } };
  if (now < goal.steps[0] || st.steps[goal.id]) return { st: next, won: [], all: false };
  next.steps = { ...st.steps, [goal.id]: 1 };
  return { st: next, won: [goal], all: Object.keys(next.steps).length === POOL.length };
}
