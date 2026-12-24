// V_116: quick phrases for friends in a room: a picture and a few words, so nobody has to type (or read Vietnamese). Pure: no DOM.
const s = (id, icon, short, text = short) => ({ id, icon, short, text });
/** In the order of a clock, from twelve. `short` fits the ring, `text` goes in the bubble. */
export const SAY = [
  s('hi', '👋', 'Chào', 'Chào nha!'), s('follow', '👉', 'Theo tui', 'Đi theo tui!'), s('ride', '🚗', 'Lên xe', 'Lên xe đi!'), s('wait', '✋', 'Chờ tui', 'Chờ tui chút!'),
  s('home', '🏡', 'Về nhà', 'Ghé nhà tui chơi!'), s('photo', '📸', 'Chụp hình', 'Chụp chung đi!'), s('race', '🏁', 'Đua không', 'Đua không?'), s('eat', '🍜', 'Đi ăn', 'Đi ăn thôi!'),
  s('help', '🆘', 'Cứu tui', 'Cứu tui với!'), s('sorry', '🙏', 'Xin lỗi', 'Xin lỗi nha!'), s('thanks', '💖', 'Cảm ơn', 'Cảm ơn nhiều!'), s('wow', '🤩', 'Đỉnh quá', 'Đỉnh quá trời!'),
];
const BY_ID = new Map(SAY.map((x) => [x.id, x]));
export const sayText = (id) => { const x = BY_ID.get(id); return x ? `${x.icon} ${x.text}` : null; };
