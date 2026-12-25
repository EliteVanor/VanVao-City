// The source of the 3D world for tests that read it: world3d.js and the parts that moved out of it (V_121). A part says
// `w.` where world3d.js says `this.`, so both read the same here.
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
export const PARTS = ['world3d-toys.js', 'world3d-football.js', 'world3d-map.js', 'world3d-police.js', 'world3d-friend-figures.js', 'world3d-street-events.js'];
export const worldSource = () => [read('world3d.js'), ...PARTS.map((f) => read(f).replace(/\bw\./g, 'this.'))].join('\n');
