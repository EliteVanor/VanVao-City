// V_104: the stories in the phone's book tab: what is going on, what was said last, what each ending left behind.
// State and rules live in world.stories (js/world3d-stories.js).
import * as audio from './audio.js?v=115';

const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

export function createStoriesUi({ $, getWorld, closePhone }) {
  const tales = () => getWorld()?.stories;
  const heard = new Set(); // whose last talk is unfolded

  function button(text, label, act) {
    const b = el('button', 'btn tale-btn', text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => { audio.play('pop'); act(); });
    return b;
  }

  function card(s, ready) {
    const got = s.ends.filter((e) => e.got);
    const box = el('div', `tale${got.length === 2 ? ' done' : ''}${s.on ? ' on' : ''}`);
    box.append(el('strong', '', `${s.icon} ${s.name}`));
    const state = s.step ? `Bước ${s.step}/${s.steps}: ${s.goal}`
      : got.length === 2 ? 'Đã nghe đủ hai kết' : got.length ? 'Còn một kết khác, chơi lại là thấy'
        : ready ? `${s.who} có chuyện muốn kể` : 'Giúp một người hàng xóm trước, rồi họ sẽ kể';
    box.append(el('span', 'tale-state', state));
    for (const e of got) box.append(el('span', 'tale-end', `${e.icon} ${e.name}: ${e.told}`));
    if (s.last) {
      const d = el('details', 'tale-last');
      d.open = heard.has(s.id);
      d.addEventListener('toggle', () => (d.open ? heard.add(s.id) : heard.delete(s.id)));
      d.append(el('summary', '', `🗨️ Nghe lại ${s.last.who}`), ...s.last.lines.map((l) => el('p', '', l)));
      box.append(d);
    }
    const row = el('div', 'tale-acts');
    const go = (id, name) => button(`📍 ${name}`, `Chỉ đường tới ${name}`, () => { tales()?.find(id); closePhone(); });
    if (s.on) row.append(button('⏸ Để sau', `Để sau: ${s.name}`, () => { tales()?.pause(); draw(s.id); }));
    else if (s.step) row.append(button('▶ Kể tiếp', `Kể tiếp: ${s.name}`, () => { tales()?.start(s.id); closePhone(); }));
    else if (got.length) row.append(button('🔁 Chơi lại', `Chơi lại: ${s.name}`, () => { tales()?.start(s.id); closePhone(); }));
    else row.append(go(s.id, s.who));
    row.append(...got.map((e) => go(e.id, e.name)));
    box.append(row);
    box.dataset.tale = s.id;
    return box;
  }

  function draw(focus = '') {
    const v = tales()?.phone();
    if (!v) return;
    $('tale-list').replaceChildren(...v.stories.map((s) => card(s, v.ready)));
    if (focus) $('tale-list').querySelector(`[data-tale="${focus}"] .tale-btn`)?.focus({ preventScroll: true });
  }
  return { draw };
}
