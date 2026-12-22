// V_83: 30 smash boards in alleys, on roofs and on the pier. Pure rules: no DOM, no Three.js.
// The table is frozen: a board's place in it is its id in the save. Add new ones at the end, never remove one.
// `along` is the way the alley runs ('x' or 'z'). `roof` is a roof platform to land on. Pick one whose drawn roof
// is flat: some have a raised block that the platform does not know, and it hides the board (e2e v83 checks).

const alley = (id, x, z, along) => ({ id, x, z, along });
const roof = (id, platform) => ({ id, roof: platform });

export const BOARDS = [
  alley('bay-west', -254, -252, 'x'), alley('bay-east', 80, -242, 'z'), alley('fun-north', 186, -194, 'x'),
  alley('fun-pier', 234, -132, 'z'), alley('race', -278, -136, 'x'), alley('lantern-west', -56, -200, 'x'),
  alley('lantern-east', 80, -146, 'x'), alley('hills', -262, -26, 'z'), alley('center-north', 46, -86, 'z'),
  alley('center-east', 98, 56, 'x'), alley('crayon-hall', -40, -24, 'x'), alley('crayon-west', -182, -54, 'z'),
  alley('crayon-south', -78, 68, 'z'), alley('beach', 140, 88, 'x'), alley('island', 320, -24, 'x'),
  alley('uni-lab', 56, 254, 'x'), alley('uni-gate', -78, 140, 'z'), alley('port', 188, 188, 'x'),
  alley('hue', -80, 386, 'z'), alley('hanoi', -146, 392, 'x'), alley('saigon', 140, 466, 'z'),
  alley('halong', 264, 400, 'x'), alley('pier', 240, 0, 'x'),
  roof('r-cinema', 'roof-metro-cinema'), roof('r-loft', 'roof-graffiti-loft-nw'), roof('r-lantern', 'roof-lantern-cinema'),
  roof('r-mall', 'roof-ocean-mall'), roof('r-port', 'roof-shipyard-loft'), roof('r-dorm', 'roof-dorm-east'),
  roof('r-saigon', 'roof-banh-xeo-sg'),
];

export const BOARD_RULES = { reach: 2.2, carReach: 3.2, height: 3, cash: 50, every: 10, everyCash: 300 };

/** Every board with its place in the world. `platforms` are the roofs, `ground(x, z)` the height of the surface. */
export function placeBoards(platforms, ground) {
  return BOARDS.map((b) => {
    if (!b.roof) return { id: b.id, x: b.x, z: b.z, y: ground(b.x, b.z), yaw: b.along === 'z' ? 0 : Math.PI / 2, roof: false };
    const p = platforms.find((q) => q.id === b.roof);
    return { id: b.id, x: (p.minX + p.maxX) / 2, z: (p.minZ + p.maxZ) / 2, y: p.y, yaw: Math.PI / 4, roof: true };
  });
}

/** Saved ids: known ones only, each once. */
export function cleanBoards(saved) {
  const ids = new Set(Array.isArray(saved) ? saved.filter((v) => typeof v === 'string') : []);
  return new Set(BOARDS.filter((b) => ids.has(b.id)).map((b) => b.id));
}

/** The board the player goes through on the way from `a` to `b` this frame, or null. A fast car skips none. */
export function smashed(boards, found, a, b, inVehicle) {
  const r = inVehicle ? BOARD_RULES.carReach : BOARD_RULES.reach;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  if (len2 > 900) return null; // a teleport, not a move
  for (const q of boards) {
    if (Math.abs(q.x - b.x) > 40 || Math.abs(q.z - b.z) > 40 || found.has(q.id)) continue;
    const t = len2 ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / len2)) : 1;
    const y = (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t;
    if (Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z) <= r && y > q.y - 1.5 && y < q.y + BOARD_RULES.height) return q;
  }
  return null;
}

/** What the `count`-th board pays. Every tenth one is worth more (and gives a paint colour in round 6). */
export const boardCash = (count) => BOARD_RULES.cash + (count % BOARD_RULES.every === 0 ? BOARD_RULES.everyCash : 0);
export const boardPaints = (count) => Math.floor(count / BOARD_RULES.every);
