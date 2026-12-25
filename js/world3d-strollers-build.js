// V_113: how the festival people look: paper figures of kit pieces, one list for each look. Pure.
import { person } from './world3d-tet-build.js?v=122';
import { around } from './world3d-kit.js?v=122';

const SHADE = '#a39c8e';

/** `k`: how tall (a child is 0.66). `extra(put)`: what they carry. The dark disc under the feet stands in for a shadow. */
function look(k, wear, extra = null) {
  const out = [];
  const put = around(out, { x: 0, z: 0 });
  person(put, wear);
  extra?.(put);
  const all = out.map(([kind, x, y, z, w, h, d, ...rest]) => [kind, x * k, y * k, z * k, w * k, h * k, d * k, ...rest]);
  all.push(['c', 0, 0.02, 0, 0.95 * k, 0.02, 0.8 * k, SHADE]);
  return all;
}
const hair = (put, color = '#2b2320') => { put('b', 0, 1.98, -0.24, 0.66, 0.7, 0.16, color); };
const balloon = (color) => (put) => { hair(put); put('b', 0.62, 2.5, 0, 0.03, 1.8, 0.03, '#f4f4f0'); put('b', 0.62, 3.6, 0, 0.6, 0.72, 0.6, color); put('b', 0.62, 3.6, 0, 0.72, 0.5, 0.5, color); };

/** For each festival four looks: one draw each. */
export const STROLLER_LOOKS = new Map([
  ['tet', [
    () => look(1, { robe: '#e2574c', hat: 'non' }, hair),
    () => look(1, { robe: '#2f6fb0', hat: '#24457a' }),
    () => look(0.97, { robe: '#f2c230', trousers: '#fbf7ec', hat: '#e0a21c' }, (put) => { hair(put); for (let i = 0; i < 5; i++) put('b', 0.5 + (i % 2) * 0.12, 1.5 + i * 0.22, 0.3, 0.2, 0.18, 0.2, i % 2 ? '#ff8fb4' : '#ffc0d4'); put('b', 0.5, 1.7, 0.3, 0.06, 1.2, 0.06, '#6b4a30'); }),
    () => look(0.66, { robe: '#d6332c', trousers: '#ffcf4a', hat: '#d6332c' }, balloon('#ff7ac0')),
  ]],
  ['noel', [
    () => look(1, { robe: '#3f7f5a', trousers: '#3c4660', hat: '#d6332c' }, (put) => { put('b', 0, 1.44, 0.02, 0.6, 0.18, 0.54, '#f4f4f0'); put('b', 0.2, 1.2, 0.26, 0.16, 0.5, 0.08, '#f4f4f0'); }),
    () => look(1, { robe: '#c9566b', trousers: '#4a3a4f', hat: '#f4f4f0' }, hair),
    () => look(1, { robe: '#4a6fb8', trousers: '#2f3550', hat: '#d6332c' }, (put) => { put('b', 0.5, 0.86, 0.34, 0.5, 0.42, 0.42, '#ffd23f'); put('b', 0.5, 0.86, 0.34, 0.52, 0.44, 0.1, '#d6332c'); }),
    () => look(0.66, { robe: '#ffcf4a', trousers: '#7a4a2e', hat: '#d6332c' }, balloon('#6fd0ff')),
  ]],
]);
