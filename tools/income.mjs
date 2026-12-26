// Income: what each thing pays per minute, and how long the shop lasts. Run: node tools/income.mjs
// Payouts and prices are read from the game. The seconds a round takes are a guess (marked ~) for a normal player:
// change them here when somebody has timed them. Compare the jobs with each other, not with a clock.
import { FISHING_SPOTS, reelFishing } from '../js/world3d-activities-logic.js?v=125';
import { RODS, FIGHT_STRENGTH, FISHMONGER } from '../js/world3d-fishing-logic.js?v=125';
import { SHIFT, settleShift } from '../js/world3d-kitchen-logic.js?v=125';
import { PARTY } from '../js/world3d-party-logic.js?v=125';
import { RESCUE } from '../js/world3d-rescue-logic.js?v=125';
import { BUS } from '../js/world3d-bus-logic.js?v=125';
import { LEVELS as TABLE_LEVELS } from '../js/world3d-tables-logic.js?v=125';
import { LEVELS as SONG_LEVELS, KARAOKE } from '../js/world3d-karaoke-logic.js?v=125';
import { TIP_BY_STARS } from '../js/world3d-ride-logic.js?v=125';
import { getStreakMultiplier } from '../js/world3d-tasks.js?v=125';
import { GOALS } from '../js/world3d-progress-logic.js?v=125';
import { SALE, TUNE_PRICE } from '../js/world3d-garage-logic.js?v=125';
import { ARSENAL } from '../js/world3d-arsenal-logic.js?v=125';
import { ARMOR_PIECES } from '../js/world3d-gear-logic.js?v=125';
import { HOMES, PIECES } from '../js/world3d-home-logic.js?v=125';

let seed = 1;
const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const sum = (list) => list.reduce((a, b) => a + b, 0);

/** An average catch: cash and seconds, with this rod at the best and the worst spot. */
function fishing(rod) {
  const spots = FISHING_SPOTS.map((spot) => {
    let cash = 0; let secs = 0; const n = 4000;
    for (let i = 0; i < n; i++) {
      const mode = ['day', 'sunset', 'night'][i % 3];
      const r = reelFishing({ phase: 'bite', biteTimer: 1, spot, timeMode: mode }, mode, rand, { luck: rod.luck });
      cash += r.reward;
      secs += 2 + 2.7 + 0.8 + FIGHT_STRENGTH[r.fish.rarity] * 7 + 2; // cast, wait, pull, fight, look at it
    }
    return cash / secs * 60;
  });
  return [Math.min(...spots), Math.max(...spots)];
}

const jobs = [];
const job = (name, cash, secs, note = '') => jobs.push({ name, perMin: cash / secs * 60, cash, secs, note });
const fare = 200;
job('taxi, first fare, 4 stars', fare * (1 + TIP_BY_STARS[4]), 75);
job('taxi, fifth fare in a row, 5 stars', fare * (getStreakMultiplier(5) + TIP_BY_STARS[5]), 75);
job('kitchen, two stars', settleShift(SHIFT.stars[1], 3).cash, SHIFT.lengthS + 10);
job('kitchen, three stars and more', settleShift(SHIFT.stars[2] + 150, 3).cash, SHIFT.lengthS + 10);
job('party game, first place', PARTY.cash[0], 170);
job('party game, last place', PARTY.cash.at(-1), 170);
job('rescue call, two stars', RESCUE.pay[2], 70);
job('bus, 3 people a stop', 3 * BUS.fare, 35, `+${BUS.loopBonus} a loop`);
job('karaoke, known song, hard', 3 * KARAOKE.doneCash, 75, `${SONG_LEVELS.hard.cash} a new star`);
for (const l of TABLE_LEVELS) job(`board game won, ${l.who}`, l.cash, 300);
for (const rod of RODS) { const [lo, hi] = fishing(rod); jobs.push({ name: `fishing, ${rod.name}`, perMin: hi, note: `${Math.round(lo)} at the worst spot, an ordered fish pays ${FISHMONGER.pay}x more` }); }

const shop = {
  'cars of your own': sum(SALE.map((s) => s.price)), 'one tuning step each': SALE.length * TUNE_PRICE,
  houses: sum(HOMES.map((h) => h.price)), 'furniture, one of each': sum(PIECES.map((p) => p.price)),
  guns: sum(ARSENAL.map((w) => w.price)), armor: sum(ARMOR_PIECES.map((a) => a.price)), rods: sum(RODS.map((r) => r.price)),
};

console.log('Cash per minute (~ guessed seconds)');
for (const j of jobs.sort((a, b) => b.perMin - a.perMin)) console.log(`  ${j.name.padEnd(38)} ${String(Math.round(j.perMin)).padStart(4)}${j.secs ? `   ${Math.round(j.cash)} in ~${j.secs} s` : ''}${j.note ? `   ${j.note}` : ''}`);
console.log('\nWhat there is to buy');
for (const [k, v] of Object.entries(shop)) console.log(`  ${k.padEnd(26)} ${String(v).padStart(7)}`);
const all = sum(Object.values(shop)); const goals = sum(GOALS.flatMap((g) => g.cash));
const mid = jobs.map((j) => j.perMin).sort((a, b) => a - b)[Math.floor(jobs.length / 2)];
console.log(`\n${GOALS.length} goals pay ${goals} once. Everything costs ${all}: ${((all - goals) / mid / 60).toFixed(1)} hours of the middle job (${Math.round(mid)} a minute) after the goals.`);
