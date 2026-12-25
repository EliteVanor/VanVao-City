// V_22: white pictogram glyphs for the touch controls (Gangstar-style: flat, sharp, see-through buttons).
// The touch controls are the one place exempt from the crayon rule. 24x24 viewBox, drawn in currentColor.

const S = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const GLYPHS = {
  jump: `<path ${S} d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/><path ${S} d="M6 21h12"/>`,
  sprint: `<path ${F} d="M13.5 2 4.5 13.5h6.2L9.8 22l9.2-12h-6.4z"/>`,
  toy: `<path ${F} d="m12 2.8 2.4 5.6 6 .5-4.6 4 1.4 5.9L12 15.6l-5.2 3.2 1.4-5.9-4.6-4 6-.5z"/>`,
  cam: `<rect ${S} x="2.8" y="6.5" width="12.4" height="11" rx="2"/><path ${F} d="m16.5 10.6 5-3v8.8l-5-3z"/>`,
  car: `<path ${S} d="M3.5 15.5V12l2.1-4.4A2 2 0 0 1 7.4 6.5h9.2a2 2 0 0 1 1.8 1.1l2.1 4.4v3.5zM3.8 12h16.4"/><circle ${F} cx="7.5" cy="16.8" r="2.2"/><circle ${F} cx="16.5" cy="16.8" r="2.2"/>`,
  exit: `<path ${S} d="M13 4H6v16h7M10.5 12H21M17.5 8.5 21 12l-3.5 3.5"/>`,
  door: `<rect ${S} x="6" y="3" width="12" height="18" rx="1"/><circle ${F} cx="14.6" cy="12.4" r="1.3"/>`,
  shop: `<path ${S} d="M5 8h14l-1.2 12.5H6.2zM9 8V6.5a3 3 0 0 1 6 0V8"/>`,
  cup: `<path ${S} d="M6.5 8h11l-1.6 12.5H8.1zM5.5 8h13M12 8l2.2-5"/><circle ${F} cx="10.5" cy="16.5" r="1"/><circle ${F} cx="13.5" cy="17.5" r="1"/>`,
  seat: `<path ${S} d="M7 3.5V13h10M7 13l-1 7.5M17 13v7.5M7 8.5h7.5"/>`,
  hook: `<path ${S} d="M14.5 2.5v10.5a4.5 4.5 0 0 1-9 0V10.5M3.5 12.5l2-2 2 2"/>`,
  stand: `<circle ${F} cx="12" cy="4.6" r="2.4"/><path ${S} d="M12 8.5v6.8M7.5 11.2h9M12 15.3l-3.2 6M12 15.3l3.2 6"/>`,
  dice: `<rect ${S} x="4" y="4" width="16" height="16" rx="3"/><circle ${F} cx="8.6" cy="8.6" r="1.7"/><circle ${F} cx="12" cy="12" r="1.7"/><circle ${F} cx="15.4" cy="15.4" r="1.7"/>`, // V_118
  bed: `<path ${S} d="M3 19V7.5M3 14.5h18V19M21 14.5V12a3 3 0 0 0-3-3h-7v5.5"/><circle ${F} cx="7" cy="11.4" r="1.9"/>`,
  stairsUp: `<path ${S} d="M3.5 20.5h4.5v-4.5h4.5v-4.5h4.5V7h3.5M15 3.5h5.5V9"/>`,
  stairsDown: `<path ${S} d="M3.5 20.5h4.5v-4.5h4.5v-4.5h4.5V7h3.5M3.5 3.5 9 9M9 4.5V9H4.5"/>`,
  star: `<path ${F} d="m12 2.8 2.4 5.6 6 .5-4.6 4 1.4 5.9L12 15.6l-5.2 3.2 1.4-5.9-4.6-4 6-.5z"/>`,
  buffalo: `<path ${S} d="M3.2 5.2c-.6 4 1.6 6 5 6.2h7.6c3.4-.2 5.6-2.2 5-6.2"/><path ${S} d="M8 11.4l1.2 6.2c.3 1.6 1.4 2.4 2.8 2.4s2.5-.8 2.8-2.4l1.2-6.2M10.6 17h.01M13.4 17h.01"/>`,
  ride: `<circle ${S} cx="12" cy="10" r="6.8"/><path ${S} d="M12 3.2v13.6M5.2 10h13.6M7.2 5.2l9.6 9.6M16.8 5.2l-9.6 9.6M8 21.5 12 10l4 11.5"/>`,
  gift: `<path ${S} d="M4 9.5h16V13H4zM5.5 13h13v7.5h-13zM12 9.5v11M12 9.2C8.5 9.4 6.6 7.6 7.6 5.6s3.6-.8 4.4 3.6c.8-4.4 3.4-5.6 4.4-3.6s-.9 3.8-4.4 3.6"/>`,
  net: `<circle ${S} cx="9.5" cy="9.5" r="5.6"/><path ${S} d="M5.6 7.2h7.8M5.2 11h8.6M8 4.2v10.6M11.3 4.2v10.6M13.6 13.6 21 21"/>`,
  burst: `<path ${S} d="M12 2.5v4.5M12 17v4.5M2.5 12H7M17 12h4.5M5.3 5.3l3.2 3.2M15.5 15.5l3.2 3.2M18.7 5.3l-3.2 3.2M8.5 15.5l-3.2 3.2"/>`,
  horn: `<path ${F} d="M3.5 9.5h3.8l7.2-4.3v13.6l-7.2-4.3H3.5z"/><path ${S} d="M17.2 9a4.2 4.2 0 0 1 0 6M19.8 6.5a7.6 7.6 0 0 1 0 11"/>`,
  up: `<path ${S} d="M5.5 15.5 12 9l6.5 6.5"/>`,
  down: `<path ${S} d="M5.5 8.5 12 15l6.5-6.5"/>`,
  left: `<path ${S} d="M15 5.5 8.5 12l6.5 6.5"/>`,
  right: `<path ${S} d="M9 5.5 15.5 12 9 18.5"/>`,
  gas: `<path ${F} d="M12 4.5 19.5 17h-15z"/>`,
  brake: `<path ${F} d="M12 19.5 4.5 7h15z"/>`,
  drift: `<circle ${S} cx="12" cy="12" r="8.2"/><circle ${S} cx="12" cy="12" r="2.8"/><path ${S} d="M12 3.8v5.4M12 14.8v5.4M3.8 12h5.4M14.8 12h5.4"/>`,
  nitro: `<path ${F} d="M12.2 2c.9 3.8 5.3 5.6 5.3 11.1a5.5 5.5 0 0 1-11 0c0-3.2 2-4.8 2.3-7.4 1.4 1 2.2 2.6 2.2 4.2 1.2-2.3 1.6-5 1.2-7.9"/>`,
  wheel: `<circle ${S} cx="12" cy="12" r="8.8"/><circle ${F} cx="12" cy="12" r="2.8"/><path ${S} d="M3.4 12H9M15 12h5.6M12 15v5.6"/>`,
  arrows: `<path ${S} d="M8.5 6.5 3 12l5.5 5.5M15.5 6.5 21 12l-5.5 5.5"/>`,
  stick: `<path ${S} d="M12 13.5V7"/><circle ${F} cx="12" cy="5.4" r="3"/><rect ${S} x="4.5" y="14" width="15" height="6" rx="2.5"/>`,
  fist: `<path ${F} d="M6.5 9.2a1.7 1.7 0 0 1 3.4 0v-.6a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 1 3.4.3v.4a1.6 1.6 0 0 1 3 .8v4.2a6.3 6.3 0 0 1-6.3 6.3h-1.2A5.7 5.7 0 0 1 6.5 15z"/><path ${S} d="M4.5 11.5h4.2a1.8 1.8 0 0 1 0 3.6H7"/>`,
  fire: `<circle ${S} cx="12" cy="12" r="7.2"/><path ${S} d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><circle ${F} cx="12" cy="12" r="1.8"/>`,
  rod: `<path ${F} d="M13.8 2 6 13.2h5.2L9.6 22l8.4-12.2h-5.4z"/>`,
  reload: `<path ${S} d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.8 3.8v4.6h-4.6"/>`,
  scope: `<circle ${S} cx="12" cy="12" r="8"/><path ${S} d="M12 2v6M12 16v6M2 12h6M16 12h6"/>`,
  talk: `<path ${S} d="M4 5h16v10.5h-8.5L7 19.5v-4H4z"/><path ${S} d="M8 9h8M8 12h5"/>`,
  hand: `<path ${S} d="M8 12.5V5.8a1.6 1.6 0 0 1 3.2 0V11M11.2 10V4.6a1.6 1.6 0 0 1 3.2 0V11M14.4 10.5V6.2a1.6 1.6 0 0 1 3.2 0v7.3a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.8-2.4l-2.6-3.6a1.6 1.6 0 0 1 2.6-1.9L8 14.5"/>`,
};

export function glyphSvg(name) {
  const body = GLYPHS[name] || GLYPHS.hand;
  return `<svg class="tglyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}

// Writes the glyph only when it changes: the HUD calls this every frame.
export function setGlyph(el, name) {
  if (!el || el.dataset.glyphOn === name) return;
  el.dataset.glyphOn = name;
  el.innerHTML = glyphSvg(name);
}

export function applyGlyphs(root) {
  root?.querySelectorAll('[data-glyph]').forEach((el) => setGlyph(el, el.dataset.glyph));
}

// The room spot glyph for the action button (spot types from world3d-room-actions-logic.js).
export function roomSpotGlyph(spot) {
  if (!spot) return 'hand';
  if (spot.type === 'decor' || spot.type === 'use' || spot.type === 'cat') return 'hand'; // V_116
  if (spot.type === 'sleep') return 'bed';
  if (spot.type === 'sit') return 'seat';
  if (spot.type === 'stairs') return /Xuống/.test(spot.label || '') ? 'stairsDown' : 'stairsUp';
  return 'star';
}
