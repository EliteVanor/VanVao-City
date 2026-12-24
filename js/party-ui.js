// V_98: the page's part of a party game: the picker in the Co-Op tab, the call card, the countdown, the blindfold and
// the podium. The game itself lives in world.party (js/world3d-party.js).
import * as audio from './audio.js?v=114';

const MEDAL = ['🥇', '🥈', '🥉'];

export function createPartyUi({ $, getWorld, closePhone, touch, padOn }) {
  const card = $('w3d-party');
  const set = (el, words) => { if (el.textContent !== words) el.textContent = words; };
  const party = () => getWorld()?.party;
  let view = null;

  /** The list of games comes with the world, so the page itself does not load it. */
  function pickers(games) {
    $('party-games').replaceChildren(...[...games].map(([id, g]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-sm party-pick';
      b.dataset.party = id;
      const small = document.createElement('small');
      small.textContent = g.min > 1 ? `từ ${g.min} người` : 'một mình cũng được';
      b.append(`${g.icon} ${g.name}`, small);
      return b;
    }));
  }
  $('party-games').addEventListener('click', (e) => {
    const id = e.target.closest('[data-party]')?.dataset.party;
    if (id && party()?.open(id)) closePhone();
  });
  $('party-leave').addEventListener('click', () => { if (party()?.leave()) { audio.play('pop'); closePhone(); } });
  $('party-yes').addEventListener('click', () => { party()?.key('y'); });
  $('party-no').addEventListener('click', () => { if (view?.host && view.mode === 'call') party()?.leave(); else party()?.key('n'); });

  /** The room link as a QR code, drawn when someone opens the box. */
  let qrFor = '';
  const qr = $('mp-qr');
  async function drawCode() {
    const url = getWorld()?.mp?.getShareUrl();
    if (!qr.open || !url || url === qrFor) return;
    qrFor = url;
    try {
      const { drawQr } = await import('./qr.js?v=114');
      if (!drawQr($('mp-qr-code'), url)) qr.hidden = true;
    } catch { qrFor = ''; }
  }
  qr.addEventListener('toggle', drawCode);

  let phoneKey = '';
  /** The picker follows the room (called with every HUD update, writes only on a change). */
  function phone() {
    const p = party()?.phone();
    $('screen-3d').classList.toggle('party-on', Boolean(p?.on));
    if (!p) return;
    const key = `${p.on}|${p.guest}|${p.people}|${p.room}`;
    if (key === phoneKey) return;
    phoneKey = key;
    qr.hidden = !p.room;
    drawCode();
    if (!$('party-games').childElementCount) pickers(p.games);
    for (const b of $('party-games').children) b.disabled = p.on || p.guest || p.people < p.games.get(b.dataset.party).min;
    $('party-leave').hidden = !p.on;
    set($('party-note'), p.guest ? '👑 Chủ phòng chọn trò, bạn sẽ nhận lời mời.' : p.people < 2 ? 'Tạo phòng rồi gửi link là bạn bè vào chơi chung được.' : 'Chọn một trò, cả phòng nhận lời mời.');
  }

  /** `v` comes from Party._view, or null when there is nothing to show. */
  function show(v) {
    view = v;
    card.hidden = !v;
    if (!v) return;
    card.dataset.mode = v.mode;
    const keys = !touch() && !padOn();
    const key = (k, pad) => (keys ? ` (${k})` : padOn() ? ` (${pad})` : '');
    set($('party-title'), v.mode === 'call' ? `${v.icon} ${v.host ? `Đang mời chơi ${v.name}` : `${v.by} rủ chơi ${v.name}`}` : v.mode === 'podium' ? `${v.name}${v.cash ? ` • +💵 ${v.cash}` : ''}` : v.name);
    set($('party-count'), v.n ? String(v.n) : '');
    set($('party-how'), v.how || '');
    const rows = v.mode === 'podium' ? v.rows : v.mode === 'call' ? v.who : [];
    $('party-rows').replaceChildren(...rows.map((r) => {
      const li = document.createElement('li');
      if (typeof r === 'string') { li.textContent = r; return li; }
      li.classList.toggle('me', r.me);
      const name = document.createElement('b');
      name.textContent = `${MEDAL[r.rank - 1] || `${r.rank}.`} ${r.bot ? '🤖 ' : ''}${r.name}`;
      const res = document.createElement('span');
      res.textContent = r.text;
      li.append(name, res);
      return li;
    }));
    const asks = v.mode === 'call' && !v.host && v.yes === null;
    const yes = $('party-yes');
    const no = $('party-no');
    yes.hidden = !(asks || (v.mode === 'podium' && v.host));
    no.hidden = !(asks || v.mode === 'podium' || (v.mode === 'call' && v.host));
    set(yes, asks ? `✅ Chơi${key('Y', 'A')}` : `🔁 Chơi lại${key('Y', 'A')}`);
    set(no, asks ? `❌ Thôi${key('N', 'B')}` : v.mode === 'podium' ? `👌 Xong${key('N', 'B')}` : '❌ Hủy');
  }
  return { show, phone };
}
