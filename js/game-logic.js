// Pure game rules: HP, score, combos, K.O. and milestone checks.
// No DOM, no physics, so it can be unit tested with `node --test`.

export const TOOLS = {
  punch: { id: 'punch', name: 'Đấm', damage: 8, force: 0.09, key: '1' },
  kick: { id: 'kick', name: 'Đá', damage: 12, force: 0.15, key: '2' },
  lamp: { id: 'lamp', name: 'Đèn cột', damage: 11, force: 0.11, key: '3' },
  bonk: { id: 'bonk', name: 'Búa', damage: 10, force: 0.07, key: '4' },
  grab: { id: 'grab', name: 'Túm và ném', damage: 0, force: 0, key: '5' },
};

export const PART_MULTIPLIER = { head: 1.5, torso: 1, arm: 0.7, leg: 0.8 };

export const RULES = {
  maxHp: 360,
  comboWindowMs: 800,
  comboStep: 0.1, // +10% points per combo hit
  comboMaxBonus: 1.0, // caps at x2.0
  critChance: 0.12,
  critMultiplier: 2,
  impactMinSpeed: 9, // throw impacts below this speed do nothing
  impactMaxDamage: 25,
  maxRepeatsPerHit: 5, // stop one giant hit from spamming 50 popups
};

export function createState({ maxHp = RULES.maxHp } = {}) {
  return {
    maxHp,
    hp: maxHp,
    score: 0,
    combo: 0,
    lastHitAt: -Infinity,
    hits: 0,
    kos: 0,
    phase: 'alive', // 'alive' | 'ko'
  };
}

export function comboMultiplier(combo) {
  const bonus = Math.min(Math.max(combo - 1, 0) * RULES.comboStep, RULES.comboMaxBonus);
  return 1 + bonus;
}

/**
 * Apply one hit. Returns a new state plus what happened.
 * @param {object} state current state (not mutated)
 * @param {{base:number, part?:string, now:number, rand?:()=>number, canCrit?:boolean}} hit
 */
export function applyHit(state, { base, part = 'torso', now, rand = Math.random, canCrit = true }) {
  if (state.phase !== 'alive' || !(base > 0)) {
    return { state, result: { damage: 0, points: 0, crit: false, combo: state.combo, ko: false } };
  }
  const combo = now - state.lastHitAt <= RULES.comboWindowMs ? state.combo + 1 : 1;
  const crit = canCrit && rand() < RULES.critChance;
  const partMult = PART_MULTIPLIER[part] ?? 1;
  const damage = Math.max(1, Math.round(base * partMult * (crit ? RULES.critMultiplier : 1)));
  const points = Math.round(damage * comboMultiplier(combo));
  const hp = Math.max(0, state.hp - damage);
  const ko = hp === 0;
  const next = {
    ...state,
    hp,
    score: state.score + points,
    combo,
    lastHitAt: now,
    hits: state.hits + 1,
    kos: state.kos + (ko ? 1 : 0),
    phase: ko ? 'ko' : 'alive',
  };
  return { state: next, result: { damage, points, crit, combo, ko } };
}

/** Damage from slamming into a wall or the floor after a throw. */
export function impactDamage(speed) {
  if (!(speed > RULES.impactMinSpeed)) return 0;
  return Math.min(RULES.impactMaxDamage, Math.round((speed - RULES.impactMinSpeed) * 1.5));
}

export function respawn(state) {
  return { ...state, hp: state.maxHp, phase: 'alive', combo: 0, lastHitAt: -Infinity };
}

/**
 * Which milestones did the score pass going from prev to next?
 * A reward fires at `score`, then again every `repeatEvery` points (if > 0).
 * Returns [{reward, at}] sorted by the score where it fired.
 */
export function crossedMilestones(prev, next, rewards) {
  const out = [];
  if (!(next > prev)) return out;
  for (const reward of rewards) {
    const s = reward.score;
    const r = reward.repeatEvery || 0;
    if (!(s > 0)) continue;
    if (r > 0) {
      const kMin = prev < s ? 0 : Math.floor((prev - s) / r) + 1;
      const kMax = Math.floor((next - s) / r);
      if (next < s) continue;
      const last = Math.min(kMax, kMin + RULES.maxRepeatsPerHit - 1);
      for (let k = kMin; k <= last; k++) out.push({ reward, at: s + k * r });
    } else if (prev < s && s <= next) {
      out.push({ reward, at: s });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * V_33: a prize with a video (bundled `videoSrc` or an uploaded `videoKey`) plays full screen with
 * sound in both worlds (js/cinema.js). Pictures and plain cards stay in the small reward card.
 */
export function rewardOpensCinema(reward) {
  return Boolean(reward && (reward.videoSrc || reward.videoKey));
}

export const REWARD_STYLES = ['day', 'night'];

/** Clean user-edited rewards so bad input never breaks the game. */
export function normalizeRewards(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => Number(r?.score) >= 1)
    .map((r, i) => ({
      id: String(r?.id ?? `r${i}`),
      score: Math.max(1, Math.floor(Number(r?.score) || 0)),
      repeatEvery: Math.max(0, Math.floor(Number(r?.repeatEvery) || 0)),
      title: String(r?.title ?? '').slice(0, 80) || 'Phần thưởng!',
      emoji: String(r?.emoji ?? '').slice(0, 16),
      message: String(r?.message ?? '').slice(0, 240),
      style: REWARD_STYLES.includes(r?.style) ? r.style : 'day',
      imageSrc: r?.imageSrc ? String(r.imageSrc) : null,
      videoSrc: r?.videoSrc ? String(r.videoSrc) : null,
      imageKey: r?.imageKey ? String(r.imageKey) : null,
      videoKey: r?.videoKey ? String(r.videoKey) : null,
      soundKey: r?.soundKey ? String(r.soundKey) : null,
    }))
    .sort((a, b) => a.score - b.score);
}
