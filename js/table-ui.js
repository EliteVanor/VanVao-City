// V_118: the window of the sidewalk tables: the list of games, the two boards, the rules in pictures. It only shows
// `world.tables.view()` and passes taps on; the rules are in world3d-*-logic.js. It imports none of them: the page would
// load the city's code before the player opens it.
import * as audio from './audio.js?v=122';

const SIDE = 15;
const quick = matchMedia('(prefers-reduced-motion: reduce)');
/** Ô ăn quan on the screen: the row in front of you left to right, the far row the other way round. */
const NEAR = [0, 1, 2, 3, 4];
const FAR = [10, 9, 8, 7, 6];
const BIGS = [11, 5];

export function createTableUi({ $, getWorld, toast, onGone }) {
  const dlg = $('w3d-table');
  const main = $('table-main');
  let page = 'list'; // list, play or rules
  let rules = 'oaq';
  let chosen = -1; // ô ăn quan: the square in hand
  let ghost = -1; // caro: the square under the finger or the keys
  let zoom = false;
  let picked = []; // tiến lên: the cards in hand that you lifted
  let shown = null; // the last game drawn, so that a move is only played out once
  let run = null; // the stones on their way: { steps, k, b, q, s, hand, timer }
  let grid = null; // the caro canvas
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const button = (key, cls, text, act) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.key = key;
    b.addEventListener('click', act);
    return b;
  };
  const tables = () => getWorld()?.tables;
  const note = el('p', 'table-say'); // one for good: a screen reader follows it
  note.setAttribute('role', 'status');
  const tell = (text) => { if (note.textContent !== text) note.textContent = text; return note; };

  // ---------- the list of games ----------
  function list(v) {
    const out = v.waiting.map((t) => {
      const row = el('div', 'table-game table-wait');
      row.append(el('span', 'table-face', t.icon), el('strong', '', t.text), button(`join-${t.i}`, 'btn primary-btn', '🪑 Vào chơi', () => { if (tables().join(t.i)) onGone?.(); }));
      return row;
    });
    for (const g of v.games) {
      const card = el('section', 'table-game');
      const words = el('div', 'table-words');
      const wins = g.won.reduce((a, n) => a + n, 0);
      words.append(el('strong', '', g.name), el('span', '', wins ? `${g.how} • 🏆 ${wins}` : g.how));
      const acts = el('div', 'table-acts');
      if (g.kept) acts.append(button(`on-${g.id}`, 'btn primary-btn', `▶️ Chơi tiếp với ${g.kept}`, () => play(g.id, null)));
      acts.append(...v.levels.map((l, i) => {
        const b = button(`new-${g.id}-${i}`, 'btn table-level', '', () => play(g.id, i));
        b.append(el('i', '', l.icon), el('span', '', l.name));
        b.setAttribute('aria-label', `${g.name}, mức ${l.name}${g.friends ? `, đấu với ${l.who}` : ''}`);
        return b;
      }));
      if (v.friends && g.friends) acts.append(button(`friend-${g.id}`, 'btn', '👥 Rủ bạn chơi', () => { if (!tables().seat && !tables().go()) return; tables().invite(g.id); }));
      acts.append(button(`rules-${g.id}`, 'btn', '❓ Cách chơi', () => { rules = g.id; page = 'rules'; draw(); }));
      card.append(el('span', 'table-face', g.icon), words, acts);
      out.push(card);
    }
    return out;
  }
  function play(game, level) {
    if (!tables().seat && !tables().go()) return;
    onGone?.();
    shown = null;
    tables().solo(game, level);
  }

  // ---------- a player's name plate ----------
  function plate(now, who, st) {
    const mine = who === 0;
    const row = el('div', `table-plate${mine ? ' me' : ''}`);
    const seat = mine ? now.me : 1 - now.me;
    const turn = !st.over && !now.empty && !now.left && st.turn === seat;
    row.classList.toggle('turn', turn);
    row.append(el('strong', '', now.names[who] || '⏳ Đang chờ bạn ngồi vào…'));
    if (now.game === 'oaq') row.append(el('b', 'table-score', `🏅 ${st.s[seat]}`));
    else row.append(el('b', `table-mark m${seat + 1}`, seat ? '⭕' : '❌'));
    if (turn) row.append(el('span', 'table-turn', mine ? '👈 Tới bạn' : '🤔 Đang nghĩ'));
    return row;
  }

  // ---------- ô ăn quan ----------
  /** Little stones in a square, always at the same spots, so they do not jump about. */
  function stones(n, big) {
    const box = el('span', 'oaq-stones');
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < Math.min(n, big ? 16 : 12); i++) {
      const s = el('i');
      const a = i * 2.4;
      const r = Math.sqrt((i + 0.5) / (big ? 16 : 12)) * 38;
      s.style.left = `${50 + Math.cos(a) * r}%`;
      s.style.top = `${50 + Math.sin(a) * r}%`;
      box.append(s);
    }
    return box;
  }
  function square(i, st, opts = {}) {
    const big = i === 5 || i === 11;
    const quan = i === 5 ? st.q[0] : i === 11 ? st.q[1] : 0;
    const n = opts.act ? button(`sq-${i}`, 'oaq-sq', null, opts.act) : el('div', 'oaq-sq');
    n.classList.toggle('big', big);
    if (quan) n.append(el('span', 'oaq-quan', '🪨'));
    n.append(stones(st.b[i], big), el('b', '', String(st.b[i])));
    if (opts.on) n.classList.add('on');
    if (opts.ate) n.classList.add('ate');
    if (opts.act) { n.setAttribute('aria-label', `Ô ${opts.no}: ${st.b[i]} viên`); n.setAttribute('aria-pressed', String(Boolean(opts.on))); }
    return n;
  }
  function oaqBoard(st, { me = 0, at = -1, ate = false, tap = null } = {}) {
    const turn = (i) => (i + me * 6) % 12; // both of us have our own row in front
    const board = el('div', 'oaq');
    const put = (i, col, row) => {
      const sq = square(turn(i), st, { on: turn(i) === at, ate: ate && turn(i) === at, act: tap && i < 5 && st.b[turn(i)] ? () => tap(turn(i)) : null, no: i + 1 });
      sq.style.gridColumn = String(col);
      sq.style.gridRow = row;
      board.append(sq);
    };
    put(BIGS[0], 1, '1 / 3');
    FAR.forEach((i, k) => put(i, k + 2, '1'));
    NEAR.forEach((i, k) => put(i, k + 2, '2'));
    put(BIGS[1], 7, '1 / 3');
    return board;
  }
  function oaq(now) {
    const live = run || { ...now.st, hand: 0, at: chosen, ate: false };
    const st = run ? { ...now.st, b: run.b, q: run.q, s: run.s, turn: now.before.turn, over: false } : now.st;
    const mine = !run && !st.over && st.turn === now.me && !now.empty && !now.closed;
    const board = oaqBoard(st, { me: now.me, at: live.at, ate: live.ate, tap: mine ? (i) => { chosen = chosen === i ? -1 : i; audio.play('pop'); draw(chosen < 0 ? null : 'go-1'); } : null });
    if (run) { board.classList.add('busy'); board.addEventListener('click', settle); }
    const hint = el('div', 'table-acts oaq-go');
    if (mine && chosen >= 0) {
      hint.append(
        button('go-0', 'btn primary-btn', '⬅️ Rải bên trái', () => go(0)),
        button('go-1', 'btn primary-btn', 'Rải bên phải ➡️', () => go(1)),
      );
    } else hint.append(tell(run ? (run.ate ? `😋 Ăn ${run.won}!` : `✋ Còn ${run.hand} viên trên tay`) : mine ? '👇 Chọn một ô của bạn' : words(now)));
    return [plate(now, 1, st), board, plate(now, 0, st), hint];
  }
  function go(up) {
    const i = chosen;
    chosen = -1;
    if (!tables().move(i * 2 + up)) draw();
  }

  /** Play a move out, stone by stone. A tap on the board skips to the end. */
  function animate(now, ms) {
    stop();
    run = { steps: now.steps, k: 0, b: [...now.before.b], q: [...now.before.q], s: [...now.before.s], hand: 0, at: -1, ate: false, won: 0, by: now.before.turn };
    const tick = () => {
      const s = run.steps[run.k++];
      if (!s) { settle(); return; }
      run.ate = false;
      if (s.k === 'take') { run.hand = s.n; run.b[s.i] = 0; run.at = s.i; audio.play('pop'); }
      if (s.k === 'drop') { run.hand--; run.b[s.i]++; run.at = s.i; audio.play('scopeTick'); }
      if (s.k === 'eat') {
        run.b[s.i] = 0;
        if (s.quan) run.q[s.i === 5 ? 0 : 1] = 0;
        run.won = s.n + s.quan * 10;
        run.s[run.by] += run.won;
        run.at = s.i;
        run.ate = true;
        audio.play(s.quan ? 'goal' : 'pickup');
      }
      if (s.k === 'fill') toast('🪨 Hết sỏi trong hàng: lấy 5 viên đã ăn rải lại mỗi ô một viên.');
      if (s.k === 'end') { settle(); return; }
      run.timer = setTimeout(tick, s.k === 'eat' ? ms * 3 : ms);
      draw();
    };
    tick();
  }
  function stop() { if (run) clearTimeout(run.timer); run = null; }
  function settle() { if (!run) return; stop(); draw(); finished(); }

  // ---------- caro ----------
  const caroAt = (x, y) => (x >= 0 && y >= 0 && x < SIDE && y < SIDE ? y * SIDE + x : -1);
  /** The part of the board on show: all of it, or nine squares around the ghost. */
  function frame(now) {
    if (!zoom) return { x: 0, y: 0, n: SIDE };
    const c = ghost >= 0 ? ghost : now.last ?? 112;
    const k = (v) => Math.max(0, Math.min(SIDE - 9, v - 4));
    return grid.held || { x: k(c % SIDE), y: k(Math.floor(c / SIDE)), n: 9 };
  }
  function paint(now) {
    const px = grid.clientWidth * Math.min(3, devicePixelRatio || 1);
    if (!px) return;
    if (grid.width !== Math.round(px)) grid.width = grid.height = Math.round(px);
    const g = grid.getContext('2d');
    const f = frame(now);
    const c = grid.width / f.n;
    g.fillStyle = '#fffdf5';
    g.fillRect(0, 0, grid.width, grid.height);
    const cell = (at) => [((at % SIDE) - f.x) * c, (Math.floor(at / SIDE) - f.y) * c];
    if (now.last != null && !now.st.line) { const [x, y] = cell(now.last); g.fillStyle = '#ffe14d'; g.fillRect(x, y, c, c); }
    for (const at of now.st.line || []) { const [x, y] = cell(at); g.fillStyle = '#b8f29e'; g.fillRect(x, y, c, c); }
    g.strokeStyle = '#8fb8d8';
    g.lineWidth = Math.max(1, c * 0.04);
    g.beginPath();
    for (let i = 0; i <= f.n; i++) { g.moveTo(i * c, 0); g.lineTo(i * c, grid.height); g.moveTo(0, i * c); g.lineTo(grid.width, i * c); }
    g.stroke();
    g.lineCap = 'round';
    const mark = (at, who) => {
      const [x, y] = cell(at);
      g.lineWidth = c * 0.15;
      g.strokeStyle = who === 1 ? '#e5322d' : '#2563c9';
      g.beginPath();
      if (who === 1) { g.moveTo(x + c * 0.24, y + c * 0.24); g.lineTo(x + c * 0.76, y + c * 0.76); g.moveTo(x + c * 0.76, y + c * 0.24); g.lineTo(x + c * 0.24, y + c * 0.76); } else g.arc(x + c / 2, y + c / 2, c * 0.29, 0, 7);
      g.stroke();
    };
    for (let at = 0; at < now.st.c.length; at++) if (now.st.c[at]) mark(at, now.st.c[at]);
    if (ghost >= 0 && !now.st.over) {
      const [x, y] = cell(ghost);
      g.fillStyle = 'rgba(38, 34, 31, 0.1)';
      g.fillRect(x, 0, c, grid.height);
      g.fillRect(0, y, grid.width, c);
      g.globalAlpha = 0.55;
      if (!now.st.c[ghost]) mark(ghost, now.me + 1);
      g.globalAlpha = 1;
      g.lineWidth = c * 0.1;
      g.strokeStyle = '#26221f';
      g.strokeRect(x, y, c, c);
    }
  }
  function newGrid() {
    grid = el('canvas', 'caro');
    grid.dataset.key = 'grid';
    grid.tabIndex = 0;
    grid.setAttribute('role', 'application');
    const view = () => tables().view().now;
    const mine = (n) => n && !n.st.over && n.st.turn === n.me && !n.empty && !n.closed;
    const spot = (e) => {
      const r = grid.getBoundingClientRect();
      const f = frame(view());
      return caroAt(f.x + Math.floor(((e.clientX - r.left) / r.width) * f.n), f.y + Math.floor(((e.clientY - r.top) / r.height) * f.n));
    };
    const point = (e) => { const at = spot(e); if (at !== ghost) { ghost = at; paint(view()); say(view()); } };
    // A mouse plays with one click. A finger is wider than a square: it picks one, may slide, and "Đặt" (or a second tap) plays it.
    let before = -1;
    grid.addEventListener('pointerdown', (e) => {
      if (!mine(view())) return;
      before = ghost;
      grid.held = zoom ? frame(view()) : null; // the board does not slide away under the finger
      grid.setPointerCapture(e.pointerId);
      point(e);
    });
    grid.addEventListener('pointermove', (e) => { if (mine(view()) && (e.pointerType === 'mouse' || e.buttons)) point(e); });
    grid.addEventListener('pointerup', (e) => {
      grid.held = null;
      if (mine(view()) && ghost >= 0 && (e.pointerType === 'mouse' || before === ghost)) place(); else draw();
    });
    grid.addEventListener('pointercancel', () => { grid.held = null; });
    grid.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !e.buttons && ghost >= 0 && document.activeElement !== grid) { ghost = -1; paint(view()); } });
    grid.addEventListener('click', (e) => { if (!e.detail && mine(view()) && ghost >= 0) place(); }); // A on a pad
    grid.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const n = view();
      if (step) {
        const from = ghost >= 0 ? ghost : n.last ?? 112;
        const to = ghost < 0 ? from : caroAt((from % SIDE) + step[0], Math.floor(from / SIDE) + step[1]);
        if (to < 0) return; // off the board: a pad goes on to the buttons
        e.preventDefault();
        ghost = to;
        paint(n);
        say(n);
      } else if ((e.key === 'Enter' || e.key === ' ') && ghost >= 0) { e.preventDefault(); place(); }
    });
    return grid;
  }
  function place() {
    const at = ghost;
    ghost = -1; // first: a move draws the board again
    if (tables().move(at)) audio.play('pop'); else { ghost = at; audio.play('bonk'); draw(); }
  }
  /** For a screen reader, and under the board: where the ghost stands. */
  function say(now) {
    const mine = !now.st.over && now.st.turn === now.me && !now.empty && !now.closed;
    const text = mine && ghost >= 0 ? `Hàng ${Math.floor(ghost / SIDE) + 1}, cột ${(ghost % SIDE) + 1}: ${now.st.c[ghost] ? 'có quân rồi' : 'trống'}` : mine ? '👇 Chạm một ô để đặt quân' : words(now);
    tell(text);
    const b = main.querySelector('[data-key=place]');
    if (b) b.disabled = !mine || ghost < 0 || Boolean(now.st.c[ghost]);
  }
  function caro(now) {
    if (!grid) newGrid();
    grid.setAttribute('aria-label', 'Bàn cờ caro 15 nhân 15. Phím mũi tên để chọn ô, Enter để đặt.');
    const acts = el('div', 'table-acts');
    acts.append(note);
    if (!now.st.over) {
      const z = button('zoom', 'btn', zoom ? '🔎 Xem cả bàn' : '🔍 Phóng to', () => { zoom = !zoom; draw(); });
      acts.append(button('place', 'btn primary-btn', '✅ Đặt ở đây', place), z);
    }
    return [plate(now, 1, now.st), grid, plate(now, 0, now.st), acts];
  }

  // ---------- tiến lên (V_119) ----------
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const RANK_WORDS = ['Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Bồi', 'Đầm', 'Già', 'Xì', 'Heo'];
  const SUITS = ['♠', '♣', '♦', '♥'];
  const SUIT_WORDS = ['bích', 'chuồn', 'rô', 'cơ'];
  const PLACES = ['🥇', '🥈', '🥉', '🐢'];
  const PLACE_WORDS = ['Nhất', 'Nhì', 'Ba', 'Bét'];
  function card(c, act) {
    const n = act ? button(`card-${c}`, 'pcard', null, act) : el('span', 'pcard');
    n.append(el('b', '', RANKS[c >> 2]), el('i', '', SUITS[c & 3]));
    n.classList.toggle('red', (c & 3) > 1);
    const name = `${RANK_WORDS[c >> 2]} ${SUIT_WORDS[c & 3]}`;
    if (act) { n.setAttribute('aria-label', name); n.setAttribute('aria-pressed', String(picked.includes(c))); }
    return n;
  }
  const spread = (list) => { const s = el('div', 'pcards'); s.append(...list.map((c) => card(c))); return s; };
  function cards(now) {
    const { st } = now;
    const mine = !st.over && st.turn === now.me;
    picked = picked.filter((c) => st.h[now.me].includes(c));
    const others = el('div', 'card-others');
    for (const p of [1, 2, 3]) {
      const place = st.out.indexOf(p);
      const one = el('div', 'card-seat');
      one.classList.toggle('turn', !st.over && st.turn === p);
      one.classList.toggle('off', st.passed[p]);
      one.append(el('strong', '', now.names[p]), el('span', '', place >= 0 ? `${PLACES[place]} ${PLACE_WORDS[place]}` : st.passed[p] ? 'Bỏ lượt' : `🂠 ${st.h[p].length} lá`));
      others.append(one);
    }
    const felt = el('div', 'card-felt');
    if (st.over) felt.append(el('p', '', st.out.map((p, i) => `${PLACES[i]} ${now.names[p]}`).join('  ')));
    else if (st.last) felt.append(el('span', '', `${now.names[st.last.by]}:`), spread(st.last.c));
    else felt.append(el('p', '', mine ? (st.n ? '🆕 Bàn trống: đánh gì cũng được' : '🆕 Bạn có 3♠: đánh trước, phải có lá 3♠') : '🆕 Bàn trống'));
    const hand = el('div', 'card-hand');
    hand.append(...st.h[now.me].map((c) => card(c, () => { picked = picked.includes(c) ? picked.filter((x) => x !== c) : [...picked, c]; audio.play('scopeTick'); draw(); })));
    const acts = el('div', 'table-acts card-go');
    const place = st.out.indexOf(now.me);
    acts.append(tell(st.over ? words(now) : place >= 0 ? `${PLACES[place]} Bạn về ${PLACE_WORDS[place]}! Chờ mọi người đánh nốt…` : mine ? '👇 Chọn bài rồi bấm Đánh' : st.passed[now.me] ? '😌 Bạn đã bỏ lượt này' : `🤔 ${now.names[st.turn]} đang nghĩ…`));
    if (!st.over && place < 0) {
      const play = button('put', 'btn primary-btn', '✅ Đánh', () => { const c = picked; picked = []; if (tables().put(c)) audio.play('slap'); else { picked = c; draw(); } });
      play.disabled = !mine || !picked.length || !tables().fits(picked);
      const pass = button('pass', 'btn', '✋ Bỏ lượt', () => { picked = []; tables().put([]); });
      pass.disabled = !mine || !st.last;
      const hint = button('hint', 'btn', '💡 Gợi ý', () => { picked = tables().hint(); audio.play('pop'); draw(picked.length ? 'put' : 'pass'); if (!picked.length) tell('💡 Không có gì nên đánh: bỏ lượt đi.'); });
      hint.disabled = !mine;
      acts.append(play, pass, hint);
    }
    return [others, felt, hand, acts];
  }

  // ---------- the rules, in pictures ----------
  function ruleBook() {
    const step = (pic, text) => { const s = el('li', 'table-rule'); s.append(pic, el('span', '', text)); return s; };
    const ol = el('ol', 'table-rules');
    if (rules === 'oaq') {
      const at = (b, q = [1, 1]) => ({ b, q });
      const pic = (st, on, ate) => { const p = oaqBoard(st, { at: on, ate }); p.classList.add('small'); p.setAttribute('aria-hidden', 'true'); return p; };
      ol.append(
        step(pic(at([5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5, 0]), 1), 'Hàng dưới là của bạn. Chọn một ô, rồi chọn rải qua trái hay qua phải.'),
        step(pic(at([5, 0, 6, 6, 6, 1, 6, 5, 5, 5, 5, 0]), 6), 'Rải mỗi ô một viên. Rải hết mà ô kế tiếp còn sỏi thì hốt lên rải tiếp.'),
        step(pic(at([2, 1, 0, 7, 3, 2, 4, 1, 6, 5, 4, 3]), 3, true), 'Ô kế tiếp trống thì ăn hết ô ngay sau nó. Sau đó lại trống rồi có sỏi: ăn tiếp!'),
        step(pic(at([2, 1, 0, 0, 3, 2, 4, 1, 6, 5, 4, 6]), 11), 'Gặp hai ô trống liền nhau, hoặc gặp ô quan, là hết lượt. Quan 🪨 đáng 10 điểm, nhưng phải có từ 5 viên nằm cùng mới ăn được.'),
        step(pic(at([1, 2, 0, 1, 0, 0, 0, 3, 0, 1, 0, 0], [0, 0]), -1), 'Hai ô quan sạch bóng là hết ván. Sỏi còn trong hàng ai thì về người đó. Nhiều điểm hơn là thắng.'),
      );
    } else if (rules === 'cards') {
      const c = (text) => text.split(' ').map((w) => RANKS.indexOf(w.slice(0, -1)) * 4 + SUITS.indexOf(w.at(-1)));
      const pic = (...plays) => { const p = el('div', 'card-pic'); p.setAttribute('aria-hidden', 'true'); plays.forEach((t, i) => { if (i) p.append(el('b', '', '<')); p.append(spread(c(t))); }); return p; };
      ol.append(
        step(pic('3♠', '3♥', 'K♣', 'A♣', '2♥'), 'Nhỏ nhất là 3, lớn nhất là 2 (con heo). Cùng số thì ♠ < ♣ < ♦ < ♥. Ai có 3♠ đánh trước.'),
        step(pic('7♠ 7♦', '9♣ 9♥'), 'Người sau đánh cùng kiểu, cùng số lá mà lớn hơn: lẻ, đôi, ba lá.'),
        step(pic('4♠ 5♥ 6♣', '6♦ 7♠ 8♠'), 'Sảnh là từ ba lá nối nhau, khác chất cũng được, không có heo.'),
        step(pic('8♥'), 'Không đỡ được thì bỏ lượt, chờ vòng sau. Ba người bỏ hết thì người đánh cuối mở vòng mới.'),
        step(pic('2♠', '5♠ 5♣ 6♠ 6♦ 7♣ 7♥'), 'Chặt heo: ba đôi liền hoặc bốn lá giống nhau.'),
        step(pic('3♠'), 'Hết bài trước là nhất. Ở đây không có tới trắng, không phạt heo thối, không ăn tiền.'),
      );
    } else {
      const pic = (rows) => {
        const p = el('div', 'caro-pic');
        p.setAttribute('aria-hidden', 'true');
        for (const ch of rows.join('')) p.append(el('i', ch === 'x' || ch === 'X' ? 'x' : ch === 'o' ? 'o' : '', ch === '.' ? '' : ch === 'o' ? '○' : '✕'));
        for (const [i, ch] of [...rows.join('')].entries()) if (ch === 'X') p.children[i].classList.add('win');
        return p;
      };
      ol.append(
        step(pic(['.......', '..xo...', '...x...', '..o....', '.......']), 'Hai người thay nhau đặt quân vào ô trống.'),
        step(pic(['......o', '.X..o..', '.oX....', '...X..o', '....X..', '.....X.']), 'Năm quân liền nhau, ngang, dọc hay chéo đều thắng.'),
        step(pic(['.......', '.......', '.oxxx..', '..o....', '.......']), 'Thấy ba quân liền mà hai đầu trống là phải chặn ngay!'),
      );
    }
    const back = el('div', 'table-acts');
    back.append(button('back', 'btn primary-btn', '👌 Hiểu rồi', () => { page = tables().at ? 'play' : 'list'; draw(); }));
    return [ol, back];
  }

  // ---------- all together ----------
  function words(now) {
    if (now.left) return '🪑 Bạn chơi đã rời bàn.';
    if (now.empty) return '📣 Đã gọi cả phòng. Có người ngồi vào là bắt đầu.';
    if (!now.st.over) return `🤔 ${now.names[1]} đang nghĩ…`;
    if (now.end?.place != null) return `${PLACES[now.end.place]} Bạn về ${PLACE_WORDS[now.end.place]}!${now.end.cash ? ` +💵 ${now.end.cash}` : ''}`; // V_119
    const e = now.end;
    const pay = e?.cash ? ` +💵 ${e.cash}` : '';
    return e?.won === null ? `🤝 Hòa rồi!${pay}` : e?.won ? `🎉 Bạn thắng!${pay}` : `😅 ${now.names[1]} thắng ván này.${pay}`;
  }
  let told = null;
  function finished() {
    const now = tables()?.view().now;
    if (!now?.st.over || told === now.st) return;
    told = now.st;
    audio.play(now.end?.won ? 'goal' : 'slideWhistleDown');
  }
  function foot(now) {
    const acts = el('div', 'table-acts table-foot');
    if (now.st.over && !run && !now.closed) acts.append(button('again', 'btn primary-btn', '🔁 Ván nữa', () => { chosen = ghost = -1; picked = []; tables().again(); }));
    if (now.undo && !run) acts.append(button('undo', 'btn', '↩️ Đi lại', () => { chosen = ghost = -1; tables().undo(); }));
    acts.append(button('rules', 'btn', '❓ Cách chơi', () => { settle(); rules = now.game; page = 'rules'; draw(); }));
    acts.append(button('leave', 'btn', now.friend ? '🚪 Rời bàn' : '🎲 Trò khác', () => { stop(); chosen = ghost = -1; tables().leave(); }));
    return acts;
  }

  function draw(focus = null) {
    if (!dlg.open) return;
    const v = tables()?.view();
    if (!v) return;
    const now = v.now;
    if (page !== 'rules') page = now ? 'play' : 'list';
    if (!now) { stop(); shown = null; }
    if (now?.steps && now.before && now.st !== shown) {
      shown = now.st;
      chosen = -1;
      if (now.game === 'oaq' && now.steps.length) { animate(now, quick.matches ? 50 : v.stepMs); return; }
      if (!now.st.over && (now.st.turn === now.me || now.game === 'cards')) audio.play('pop');
      finished();
    } else if (now && now.st !== shown) { stop(); shown = now.st; }
    const key = focus || (dlg.contains(document.activeElement) ? document.activeElement.dataset?.key : null);
    const body = $('table-body');
    const top = body.scrollTop;
    dlg.classList.toggle('play', page === 'play');
    $('table-title').textContent = page === 'rules' ? '❓ Cách chơi' : now ? `${now.icon} ${now.name}` : '🎲 Bàn cờ vỉa hè';
    main.replaceChildren(...(page === 'rules' ? ruleBook() : now ? [...(now.game === 'oaq' ? oaq : now.game === 'cards' ? cards : caro)(now), foot(now)] : list(v)));
    if (page === 'play' && now.game === 'caro') { paint(now); say(now); }
    body.scrollTop = top;
    if (key) (dlg.querySelector(`[data-key="${CSS.escape(key)}"]:not(:disabled)`) || dlg.querySelector('#table-main button:not(:disabled)'))?.focus({ preventScroll: true });
  }

  new ResizeObserver(() => { if (dlg.open && grid?.isConnected) { const now = tables()?.view().now; if (now) paint(now); } }).observe(main);
  dlg.addEventListener('close', () => { stop(); chosen = ghost = -1; picked = []; page = 'list'; });
  return {
    /** From the world: open the window, draw again, or ask whether it is open. */
    on(what) {
      if (what === 'shown') return dlg.open;
      if (what === 'open') this.open(); else draw();
      return dlg.open;
    },
    open() {
      if (!getWorld()) return;
      page = 'list';
      shown = tables().at?.st || null;
      if (!dlg.open) dlg.showModal();
      draw();
      $('table-body').scrollTop = 0;
    },
    close() { if (dlg.open) dlg.close(); },
  };
}
