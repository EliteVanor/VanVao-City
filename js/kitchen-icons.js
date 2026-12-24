// V_91: small pictures for parts of a dish that have no emoji. White or coloured shapes with an ink line, like the HUD glyphs.
const INK = '#26221f';
const svg = (inner) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ART = new Map(Object.entries({
  noodle: '<path d="M8 9c-3 6 2 8 0 14M13 9c-3 6 2 9 0 17M18 9c-3 6 2 9 0 17M23 9c-3 6 2 8 0 14" stroke-width="5.500"/><path d="M8 9c-3 6 2 8 0 14M13 9c-3 6 2 9 0 17M18 9c-3 6 2 9 0 17M23 9c-3 6 2 8 0 14" stroke="#fff3cf" stroke-width="2.600"/><path d="M2 10 30 5M2 5l28 1" stroke="#a9714b" stroke-width="2.500"/>',
  ball: '<circle cx="11" cy="19" r="7" fill="#a9714b"/><circle cx="22" cy="20" r="6" fill="#b98058"/><circle cx="17" cy="11" r="6" fill="#bd875f"/><path d="M8 17c1-2 2-2 3-2M15 9c1-1 2-1 3-1"/>',
  pate: '<path d="M5 13l5-5h17v11l-5 6H5z" fill="#c98767"/><path d="M5 13h17v12M22 13l5-5"/><path d="M9 17h.1M14 20h.1M18 16.500h.1M11 21.500h.1" stroke-width="3"/>',
  milk: '<path d="M8 8h16v18H8z" fill="#fff"/><path d="M8 13h16v8H8z" fill="#5db7ff"/><ellipse cx="16" cy="8" rx="8" ry="2.600" fill="#e8e4da"/><path d="M12 17h8"/>',
  dong: '<path d="M16 3c8 5 10 16 0 26C6 19 8 8 16 3z" fill="#4fa34a"/><path d="M16 5v23M16 12l5-3M16 17l6-3M16 22l5-3M16 12l-5-3M16 17l-6-3M16 22l-5-3" stroke-width="1.500"/>',
  chuoi: '<path d="M4 22C8 8 20 3 28 6c1 9-7 20-21 21z" fill="#7ec850"/><path d="M5 25C12 20 20 14 27 7M12 19l-3-7M17 16l-3-9M22 11l4 4M17 16l6 5M12 20l5 5" stroke-width="1.500"/>',
  nep: '<path d="M4 17h24c0 7-5 11-12 11S4 24 4 17z" fill="#5db7ff"/><path d="M6 17c1-6 6-10 10-10s9 4 10 10z" fill="#fffdf5"/><path d="M12 12l2 1M17 10l2 1M19 14l2-1M14 15l2-1" stroke-width="1.500"/>',
  dau: '<path d="M4 17h24c0 7-5 11-12 11S4 24 4 17z" fill="#d9dde2"/><path d="M6 17c1-6 6-10 10-10s9 4 10 10z" fill="#ffd23f"/><path d="M12 13h.1M16 10h.1M20 13h.1M16 14h.1" stroke-width="2.500"/>',
  thit: '<path d="M5 9h22v15H5z" fill="#ff9e9a"/><path d="M5 9h22v5H5z" fill="#c98767"/><path d="M5 18h22" stroke="#fff3dc" stroke-width="3.500"/><path d="M5 9h22v15H5z"/>',
  gac: '<path d="M4 17h24c0 7-5 11-12 11S4 24 4 17z" fill="#5db7ff"/><path d="M6 17c1-6 6-10 10-10s9 4 10 10z" fill="#ff5d3a"/><path d="M12 12l2 1M17 10l2 1M19 14l2-1M14 15l2-1" stroke-width="1.500"/>',
  phin: '<path d="M8 6h16v9H8z" fill="#d9dde2"/><path d="M5 15h22" stroke-width="3"/><path d="M13 3h6v3h-6z" fill="#d9dde2"/><path d="M9 19h14l-1.500 9h-11z" fill="#6b3f22"/><path d="M16 15v4"/>',
}));
export const partPicture = (name) => svg(ART.get(name) || '');
