// V_116: the home window: the three houses, and the plan where the owner puts furniture. It only shows `world.home.view()`;
// the rules are in world3d-home-logic.js. It imports no rules: the page would load the city's code before the player opens it.

export function createHomeUi({ $, getWorld, onGone }) {
  const dlg = $('w3d-home');
  let decor = false; // the plan, or the list of houses
  let moving = false; // the next tap on the plan says where the piece goes
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const button = (key, cls, text, act) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.key = key;
    b.addEventListener('click', act);
    return b;
  };
  const wish = (w) => { const ok = getWorld()?.home.do(w); draw(); return ok; };
  const away = () => { dlg.close(); onGone?.(); };

  function houses(v) {
    return v.list.map((h) => {
      const card = el('div', 'home-house');
      card.append(el('span', 'home-face', h.icon));
      const words = el('div', 'home-words');
      words.append(el('strong', '', h.name), el('span', '', h.own ? `Của bạn • ${h.pieces}/${h.spots} món` : `💵 ${h.price} • ${h.where}`));
      const acts = el('div', 'home-acts');
      if (!h.own && v.here === h.id) acts.append(button(`buy-${h.id}`, 'btn primary-btn', v.cash >= h.price ? '🔑 Mua nhà này' : `Còn thiếu 💵 ${h.price - v.cash}`, () => { if (wish({ act: 'buy', id: h.id })) open('decor'); }));
      else if (h.own && v.now && v.here === h.id) acts.append(button(`fit-${h.id}`, 'btn primary-btn', '🔧 Sắp nhà', () => open('decor')));
      else if (h.own) acts.append(button(`go-${h.id}`, 'btn primary-btn', '🏡 Về nhà', () => { if (getWorld()?.home.go(h.id)) away(); }));
      else acts.append(button(`way-${h.id}`, 'btn', '📍 Chỉ đường tới mua', () => { getWorld()?.home.way(h.id); away(); }));
      card.append(words, acts);
      return card;
    });
  }

  function plan(v) {
    const n = v.now;
    const world = getWorld();
    const at = n.edit - n.first;
    const here = n.cells[at];
    const map = el('div', 'home-plan');
    map.setAttribute('role', 'group');
    map.setAttribute('aria-label', moving ? 'Chọn chỗ mới' : `Mặt bằng tầng ${n.floor}`);
    map.append(...n.cells.map((c, i) => {
      const b = button(`cell-${i}`, 'home-cell', c ? c.icon : '＋', () => {
        if (moving && i !== at) { moving = false; wish({ act: 'move', cell: n.edit, to: n.first + i }); return; }
        moving = false;
        world.home.choose(n.first + i);
        draw();
      });
      b.setAttribute('aria-label', `Chỗ ${i + 1}: ${c ? c.name : 'trống'}`);
      b.setAttribute('aria-pressed', String(i === at));
      return b;
    }));
    const out = [map, el('p', 'home-door', '🚪 cửa ra vào')];
    const acts = el('div', 'home-acts');
    if (here) {
      acts.append(
        button('turn', 'btn', '🔄 Xoay', () => wish({ act: 'turn', cell: n.edit })),
        button('move', 'btn', moving ? '👆 Chạm chỗ mới' : '↔️ Dời', () => { moving = !moving; draw(); }),
        ...(here.pick ? [button('next', 'btn', here.pick === 'album' ? '🖼️ Đổi ảnh' : '🎁 Đổi quà', () => wish({ act: 'next', cell: n.edit }))] : []),
        button('away', 'btn', '📦 Cất', () => wish({ act: 'away', cell: n.edit })),
      );
    }
    if (n.floors > 1) acts.append(button('floor', 'btn', n.floor === 1 ? '⬆ Lên tầng 2' : '⬇ Xuống tầng 1', async () => { moving = false; await world.home.climb(); draw(); }));
    if (acts.childNodes.length) out.push(acts);
    out.push(el('h3', '', here ? `${here.icon} ${here.name}. Đổi món khác:` : 'Đặt gì vào đây?'));
    const list = el('div', 'home-pieces');
    list.append(...v.pieces.map((p) => {
      const b = button(`piece-${p.id}`, 'home-piece', '', () => wish({ act: 'put', cell: n.edit, piece: p.id }));
      b.append(el('i', '', p.icon), el('span', '', p.name), el('b', p.kept ? 'home-kept' : 'shop-price', p.kept ? `Kho: ${p.kept}` : p.price ? `💵 ${p.price}` : 'Miễn phí'));
      b.setAttribute('aria-pressed', String(here?.id === p.id));
      return b;
    }));
    const styles = el('div', 'home-styles');
    styles.append(...v.styles.map((s, i) => {
      const b = button(`style-${i}`, 'home-style', '', () => wish({ act: 'style', style: i }));
      b.style.background = `linear-gradient(135deg, ${s.swatch[0]} 45%, ${s.swatch[2]} 45% 58%, ${s.swatch[1]} 58%)`;
      b.setAttribute('aria-label', `Màu nhà ${s.name}`);
      b.title = s.name;
      b.setAttribute('aria-pressed', String(i === n.style));
      return b;
    }));
    out.push(list, el('h3', '', `🎨 Màu nhà (💵 ${v.stylePrice})`), styles);
    return out;
  }

  function draw() {
    const v = getWorld()?.home?.view();
    if (!v) return;
    const key = dlg.contains(document.activeElement) ? document.activeElement.dataset?.key : null;
    const body = $('home-body');
    const top = body.scrollTop;
    if (!v.now) decor = false;
    dlg.classList.toggle('decor', decor);
    $('home-title').textContent = decor ? `🔧 ${v.now.name}` : '🏡 Nhà của tôi';
    $('home-cash').textContent = `💵 ${v.cash}`;
    $('home-main').replaceChildren(...(decor ? plan(v) : houses(v)));
    body.scrollTop = top;
    if (key) (dlg.querySelector(`[data-key="${CSS.escape(key)}"]`) || dlg.querySelector('#home-main button'))?.focus({ preventScroll: true });
  }

  function open(what) {
    const w = getWorld();
    if (!w) return;
    decor = what === 'decor';
    moving = false;
    if (decor) w.home.begin();
    draw();
    $('home-body').scrollTop = 0;
    if (!dlg.open) dlg.showModal();
  }

  dlg.addEventListener('close', () => { moving = false; getWorld()?.home?.choose(-1); });
  return { open, close() { if (dlg.open) dlg.close(); } };
}
