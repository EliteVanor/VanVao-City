// Hệ thống logic Thời Tiết Bút Sáp thuần túy cho Thành Phố Mèowami 3D.
// Hoàn toàn không phụ thuộc DOM hay Three.js để unit test độc lập.

export const WEATHER_MODES = ['auto', 'sunny', 'petals', 'rain', 'fireflies', 'storm'];

export const WEATHER_META = {
  sunny: { id: 'sunny', icon: '☀️', label: 'Nắng Đẹp' },
  petals: { id: 'petals', icon: '🌸', label: 'Gió Hoa Đào' },
  rain: { id: 'rain', icon: '🌦️', label: 'Mưa Nhiệt Đới' },
  fireflies: { id: 'fireflies', icon: '✨', label: 'Đêm Đom Đóm' },
  storm: { id: 'storm', icon: '⛈️', label: 'Bão Mèo' },
};

/** V_79: water falls from the sky (rain or storm). */
export const isWet = (weather) => weather === 'rain' || weather === 'storm';

/** V_79: in auto mode a rain turns into a storm now and then: the second one, then every third. */
export const STORM_CYCLE = { first: 2, every: 3, lastS: 70 };
export const brewsStorm = (rains) => rains >= STORM_CYCLE.first && (rains - STORM_CYCLE.first) % STORM_CYCLE.every === 0;

const AUTO_CYCLE_DURATION_SEC = 80;
const RAINBOW_DURATION_SEC = 45;
const DAY_AUTO_CYCLE = ['sunny', 'petals', 'rain'];
const NIGHT_AUTO_CYCLE = ['fireflies', 'rain'];

function normalizeTimeMode(timeMode) {
  if (timeMode === 'night' || timeMode === 'sunset' || timeMode === 'day') return timeMode;
  return 'day';
}

function getAutoCycle(timeMode) {
  return normalizeTimeMode(timeMode) === 'night' ? NIGHT_AUTO_CYCLE : DAY_AUTO_CYCLE;
}

/**
 * Khởi tạo trạng thái thời tiết ban đầu.
 * @param {string} mode - 'auto' | 'sunny' | 'petals' | 'rain' | 'fireflies'
 * @param {string} [timeMode='day']
 */
export function createWeatherState(mode = 'auto', timeMode = 'day') {
  const validMode = WEATHER_MODES.includes(mode) ? mode : 'auto';
  const tm = normalizeTimeMode(timeMode);
  const active = validMode === 'auto'
    ? (tm === 'night' ? 'fireflies' : 'sunny')
    : validMode;
  return {
    mode: validMode,
    active,
    timer: AUTO_CYCLE_DURATION_SEC,
    rainbowTimer: 0,
    cycleIndex: 0,
    rains: 0,
  };
}

/**
 * Chuyển đổi chế độ thời tiết (kiểm tra hợp lệ theo WEATHER_MODES).
 * Khi vừa dứt 'rain' sang 'sunny' hoặc 'petals', kích hoạt cầu vồng sau mưa 45 giây.
 */
export function setWeatherMode(state, mode, timeMode = 'day') {
  const prev = state || createWeatherState('auto', timeMode);
  const prevActive = WEATHER_META[prev.active] ? prev.active : 'sunny';

  if (!WEATHER_MODES.includes(mode)) {
    return {
      mode: WEATHER_MODES.includes(prev.mode) ? prev.mode : 'auto',
      active: prevActive,
      timer: Number.isFinite(prev.timer) ? Math.max(0, prev.timer) : AUTO_CYCLE_DURATION_SEC,
      rainbowTimer: Math.max(0, Number(prev.rainbowTimer) || 0),
      cycleIndex: Number.isInteger(prev.cycleIndex) ? prev.cycleIndex : 0,
    };
  }

  const tm = normalizeTimeMode(timeMode);
  const cycle = getAutoCycle(tm);

  let nextActive;
  let nextTimer = Number.isFinite(prev.timer) ? Math.max(0, prev.timer) : AUTO_CYCLE_DURATION_SEC;
  let nextCycleIndex = Number.isInteger(prev.cycleIndex) ? prev.cycleIndex : 0;

  if (mode === 'auto') {
    if (prev.mode === 'auto' && (cycle.includes(prevActive) || prevActive === 'storm')) {
      nextActive = prevActive;
      nextCycleIndex = Math.max(0, cycle.indexOf(prevActive));
    } else {
      nextActive = cycle[0];
      nextTimer = AUTO_CYCLE_DURATION_SEC;
      nextCycleIndex = 0;
    }
  } else {
    nextActive = mode;
    const idx = cycle.indexOf(mode);
    nextCycleIndex = idx >= 0 ? idx : 0;
  }

  let rainbowTimer = Math.max(0, Number(prev.rainbowTimer) || 0);
  if (isWet(prevActive) && (nextActive === 'sunny' || nextActive === 'petals')) {
    rainbowTimer = RAINBOW_DURATION_SEC;
  } else if (isWet(nextActive)) {
    rainbowTimer = 0;
  }

  return {
    mode,
    active: nextActive,
    timer: nextTimer,
    rainbowTimer,
    cycleIndex: nextCycleIndex,
    rains: prev.rains || 0,
  };
}

/**
 * Cập nhật trạng thái thời tiết mỗi khung hình.
 * Tự động giảm rainbowTimer, và xoay vòng thời tiết trong chế độ 'auto'.
 */
export function stepWeatherState(state, dt = 0, { timeMode = 'day' } = {}) {
  const prev = state || createWeatherState('auto', timeMode);
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const tm = normalizeTimeMode(timeMode);
  const prevActive = WEATHER_META[prev.active] ? prev.active : 'sunny';

  let rainbowTimer = Math.max(0, (Number(prev.rainbowTimer) || 0) - step);

  if (prev.mode !== 'auto') {
    const manualMode = WEATHER_META[prev.mode] ? prev.mode : 'sunny';
    return {
      mode: manualMode,
      active: manualMode,
      timer: Number.isFinite(prev.timer) ? Math.max(0, prev.timer) : AUTO_CYCLE_DURATION_SEC,
      rainbowTimer: isWet(manualMode) ? 0 : rainbowTimer,
      cycleIndex: Number.isInteger(prev.cycleIndex) ? prev.cycleIndex : 0,
    };
  }

  const cycle = getAutoCycle(tm);
  let rains = prev.rains || 0;

  // V_79: a storm runs its time, whatever the clock says, and then the sky clears.
  if (prevActive === 'storm') {
    const left = Math.min(STORM_CYCLE.lastS, Number.isFinite(prev.timer) ? prev.timer : STORM_CYCLE.lastS) - step;
    return left > 0
      ? { mode: 'auto', active: 'storm', timer: left, rainbowTimer: 0, cycleIndex: 0, rains }
      : { mode: 'auto', active: cycle[0], timer: AUTO_CYCLE_DURATION_SEC, rainbowTimer: RAINBOW_DURATION_SEC, cycleIndex: 0, rains };
  }

  if (!cycle.includes(prevActive)) {
    const nextActive = cycle[0];
    if (prevActive === 'rain' && nextActive !== 'rain') {
      rainbowTimer = RAINBOW_DURATION_SEC;
    }
    return {
      mode: 'auto',
      active: nextActive,
      timer: AUTO_CYCLE_DURATION_SEC,
      rainbowTimer,
      cycleIndex: 0,
      rains,
    };
  }

  let timer = (Number.isFinite(prev.timer) ? prev.timer : AUTO_CYCLE_DURATION_SEC) - step;
  let active = prevActive;
  let cycleIndex = cycle.indexOf(prevActive);
  if (cycleIndex < 0) cycleIndex = 0;

  if (timer <= 0) {
    const before = active;
    cycleIndex = (cycleIndex + 1) % cycle.length;
    active = cycle[cycleIndex];
    timer = AUTO_CYCLE_DURATION_SEC;
    if (before === 'rain') {
      rains += 1;
      if (brewsStorm(rains)) return { mode: 'auto', active: 'storm', timer: STORM_CYCLE.lastS, rainbowTimer: 0, cycleIndex: 0, rains };
    }
    if (before === 'rain' && active !== 'rain') {
      rainbowTimer = RAINBOW_DURATION_SEC;
    } else if (active === 'rain') {
      rainbowTimer = 0;
    }
  }

  return {
    mode: 'auto',
    active,
    timer,
    rainbowTimer,
    cycleIndex,
    rains,
  };
}

/**
 * Tính các thông số khí quyển (sương mù, ánh sáng, cầu vồng, độ ẩm mặt đường, nhãn tiếng Việt).
 * Ban đêm (basePalette?.mode === 'night') luôn ẩn cầu vồng (rainbowAlpha = 0).
 */
export function getWeatherAtmosphere(weatherState, basePalette = {}) {
  const rawActive = weatherState?.active
    || (weatherState?.mode && weatherState.mode !== 'auto' ? weatherState.mode : 'sunny');
  const weatherId = WEATHER_META[rawActive] ? rawActive : 'sunny';
  const meta = WEATHER_META[weatherId];
  const baseMode = basePalette?.mode || 'day';
  const isNight = baseMode === 'night';
  const hasPostRainRainbow = Math.max(0, Number(weatherState?.rainbowTimer) || 0) > 0;

  let fogNear = 280;
  let fogFar = 1180;
  let lightMul = 1.0;
  let rainbowAlpha = 0;
  let puddleBoost = 0;
  let gloom = 0; // V_79: how far the sky turns dark grey

  if (weatherId === 'sunny') {
    fogNear = 280;
    fogFar = 1180;
    lightMul = 1.0;
    rainbowAlpha = isNight ? 0 : (hasPostRainRainbow ? 0.85 : (baseMode === 'day' ? 0.2 : 0));
    puddleBoost = 0;
  } else if (weatherId === 'petals') {
    fogNear = 260;
    fogFar = 1120;
    lightMul = 0.96;
    rainbowAlpha = isNight ? 0 : (hasPostRainRainbow ? 0.85 : 0.15);
    puddleBoost = 0;
  } else if (weatherId === 'rain') {
    fogNear = 155;
    fogFar = 660;
    lightMul = 0.78;
    rainbowAlpha = 0;
    puddleBoost = 0.42;
  } else if (weatherId === 'storm') {
    fogNear = 130;
    fogFar = 560;
    lightMul = 0.5;
    puddleBoost = 0.5;
    gloom = isNight ? 0.35 : 0.62;
  } else if (weatherId === 'fireflies') {
    fogNear = 220;
    fogFar = 980;
    lightMul = 0.92;
    rainbowAlpha = 0;
    puddleBoost = 0.12;
  }

  return {
    fogNear,
    fogFar,
    lightMul,
    rainbowAlpha,
    puddleBoost,
    gloom,
    weatherId,
    weatherIcon: meta.icon,
    weatherLabel: meta.label,
  };
}
