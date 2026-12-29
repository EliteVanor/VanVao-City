// Income: what each thing pays per minute, and how long the shop lasts. Run: node tools/income.mjs
// Payouts and prices are read from the game. The seconds were timed in V_132 by robots: at the wheel with tools/jobs.cjs, with
// hands of 0.4 to 0.85 s a tap for the rest. A child is slower, so compare the jobs with each other. "guess": nobody timed it.
import { FISHING_SPOTS, reelFishing } from '../js/world3d-activities-logic.js?v=134';
import { RODS, FIGHT_STRENGTH, FISHMONGER } from '../js/world3d-fishing-logic.js?v=134';
import { SHIFT, settleShift } from '../js/world3d-kitchen-logic.js?v=134';
import { PARTY } from '../js/world3d-party-logic.js?v=134';
import { RESCUE } from '../js/world3d-rescue-logic.js?v=134';
import { BUS } from '../js/world3d-bus-logic.js?v=134';
import { LEVELS as TABLE_LEVELS } from '../js/world3d-tables-logic.js?v=134';
import { LEVELS as SONG_LEVELS, KARAOKE } from '../js/world3d-karaoke-logic.js?v=134';
import { TIP_BY_STARS } from '../js/world3d-ride-logic.js?v=134';
import { getStreakMultiplier } from '../js/world3d-tasks.js?v=134';
import { RUN } from '../js/world3d-festival-logic.js?v=134';
import { SHOPS, getBuildingInteraction } from '../js/world3d-logic.js?v=134';
import { GOALS } from '../js/world3d-progress-logic.js?v=134';
import { SALE, TUNE_PRICE } from '../js/world3d-garage-logic.js?v=134';
import { ARSENAL } from '../js/world3d-arsenal-logic.js?v=134';
import { ARMOR_PIECES } from '../js/world3d-gear-logic.js?v=134';
import { HOMES, PIECES } from '../js/world3d-home-logic.js?v=134';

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
job('taxi, first fare, 4 stars', fare * (1 + TIP_BY_STARS[4]), 50);
job('taxi, fifth fare in a row, 5 stars', fare * (getStreakMultiplier(5) + TIP_BY_STARS[5]), 50);
job('missions, the four kinds', 300, 60, '0 to 580 each');
job('kitchen, two stars', settleShift(SHIFT.stars[1], 3).cash, 175);
for (const [name, points, tap] of [['kitchen, three stars and more', 800, 0.6], ['kitchen, slow hands', 510, 0.85], ['kitchen, very quick hands', 1540, 0.42]]) job(name, settleShift(points, 3).cash, 175, `${points} points at ${tap} s a tap`);
job('kitchen, three bowls to deliver', 420, 77);
job('small job in a room', 138, 60, 'the timing game');
job('party game, first place', PARTY.cash[0], 95, 'a race, a football match takes up to 143 s');
job('party game, last place', PARTY.cash.at(-1), 115);
for (const [who, secs] of [['ambulance', 130], ['fire engine', 75], ['police car', 140]]) job(`${who}, 3 calls, two stars`, 3 * RESCUE.pay[2] + RESCUE.shiftBonus, secs);
job('bus, 3 people a stop', 3 * BUS.fare, 15, `+${BUS.loopBonus} a loop`);
job('presents, all of them', RUN.stops * RUN.cash + RUN.allCash, 117, 'December, a third of the runs end early');
job('karaoke, known song, hard', 3 * KARAOKE.doneCash, 75, `guess, ${SONG_LEVELS.hard.cash} a new star`);
for (const l of TABLE_LEVELS) job(`board game won, ${l.who}`, l.cash, 300, 'guess');
const [most, least] = [Math.max, Math.min].map((f) => f(...SHOPS.filter((q) => q.id !== 'bank-meo').map((q) => q.helpReward)));
job('any shop counter, press "help"', most, 15, `${least} at the worst one, one press every 15 s`);
const vip = getBuildingInteraction('bank-meo');
job('bank counter, both buttons', vip.helpReward * 5 + 80 * 3, 75, 'one press every 15 s and one every 25 s');
for (const rod of RODS) { const [lo, hi] = fishing(rod); jobs.push({ name: `fishing, ${rod.name}`, perMin: hi, note: `${Math.round(lo)} at the worst spot, an ordered fish pays ${FISHMONGER.pay}x more` }); }

const shop = {
  'cars of your own': sum(SALE.map((s) => s.price)), 'one tuning step each': SALE.length * TUNE_PRICE,
  houses: sum(HOMES.map((h) => h.price)), 'furniture, one of each': sum(PIECES.map((p) => p.price)),
  guns: sum(ARSENAL.map((w) => w.price)), armor: sum(ARMOR_PIECES.map((a) => a.price)), rods: sum(RODS.map((r) => r.price)),
};

console.log('Cash per minute');
for (const j of jobs.sort((a, b) => b.perMin - a.perMin)) console.log(`  ${j.name.padEnd(38)} ${String(Math.round(j.perMin)).padStart(4)}${j.secs ? `   ${Math.round(j.cash)} in ${j.secs} s` : ''}${j.note ? `   ${j.note}` : ''}`);
console.log('\nWhat there is to buy');
for (const [k, v] of Object.entries(shop)) console.log(`  ${k.padEnd(26)} ${String(v).padStart(7)}`);
const all = sum(Object.values(shop)); const goals = sum(GOALS.flatMap((g) => g.cash));
const mid = jobs.map((j) => j.perMin).sort((a, b) => a - b)[Math.floor(jobs.length / 2)];
console.log(`\n${GOALS.length} goals pay ${goals} once. Everything costs ${all}: ${((all - goals) / mid / 60).toFixed(1)} hours of the middle job (${Math.round(mid)} a minute) after the goals.`);
