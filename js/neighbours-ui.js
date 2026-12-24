// V_102: the neighbours in the phone's book tab: who they are, how close you are, where they stand now.
// State and rules live in world.neighbours (js/world3d-neighbours.js).
import * as audio from './audio.js?v=104';

const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

export function createNeighboursUi({ $, getWorld, closePhone }) {
  function row(p) {
    const box = el('div', `book-goal hood${p.hearts >= 5 ? ' done' : ''}`);
    const ico = el('span', 'book-ico', p.icon);
    ico.setAttribute('aria-hidden', 'true');
    const mid = el('div', 'book-mid');
    const hearts = el('span', 'hood-hearts', p.row);
    hearts.setAttribute('role', 'img');
    hearts.setAttribute('aria-label', `${p.hearts} trên 5 tim`);
    mid.append(el('strong', '', `${p.asks ? '❗ ' : ''}${p.name}`), hearts, el('span', '', `📍 ${p.where}`));
    if (p.likes) mid.append(el('span', '', `Thích ${p.likes}`));
    if (p.gift) mid.append(el('span', '', `Đã tặng: ${p.gift}`));
    const go = el('button', 'btn hood-go', '📍');
    go.type = 'button';
    go.setAttribute('aria-label', `Chỉ đường tới ${p.name}`);
    go.addEventListener('click', () => { audio.play('pop'); getWorld()?.neighbours?.find(p.id); closePhone(); });
    box.append(ico, mid, go);
    return box;
  }

  function draw() {
    const v = getWorld()?.neighbours?.phone();
    if (!v) return;
    $('hood-note').textContent = v.job ? `Đang giúp: ${v.job}`
      : v.left ? `Lại gần ai có ❗ rồi trò chuyện hai lần để nhận việc. Hôm nay còn ${v.left} việc.` : 'Hôm nay giúp đủ 3 việc rồi, mai có việc mới. Tám chuyện thì lúc nào cũng được.';
    $('hood-drop').hidden = !v.job;
    $('hood-list').replaceChildren(...v.people.map(row));
  }

  $('hood-drop').addEventListener('click', () => { getWorld()?.neighbours?.drop(); draw(); $('hood-list').querySelector('button')?.focus({ preventScroll: true }); });
  return { draw };
}
