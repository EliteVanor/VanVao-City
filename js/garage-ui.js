// V_90: the garage window: buy a car, paint it, tune it, call it. It only shows `world.garage.view()`; the rules are in world3d-garage-logic.js.
// It imports no rules: the page would load the city's code before the player opens it.

const BARS = [['maxSpeed', 'Tốc độ'], ['accel', 'Độ bốc'], ['turnSpeed', 'Bẻ lái']];
const icon = (kind) => (kind === 'bike' ? '🏍️' : '🚗');

export function createGarageUi({ $, getWorld, onCalled }) {
  const dlg = $('w3d-garage');
  let sel = null;
  let atShop = false;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const button = (key, cls, text, act) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.key = key;
    b.addEventListener('click', act);
    return b;
  };
  const doIt = (act, value) => { getWorld()?.garage.do(act, sel, value); render(); };

  function detail(v, car) {
    const box = $('garage-detail');
    const head = el('div', 'garage-head');
    const tile = el('span', 'garage-tile big', icon(car.kind));
    tile.style.background = car.color;
    const name = el('div', 'garage-name');
    name.append(el('strong', '', car.name), el('span', '', car.own ? `Của bạn • ${car.seats} chỗ` : `💵 ${car.price} • ${car.seats} chỗ`));
    head.append(tile, name);
    const stats = el('dl', 'garage-bars');
    for (const [k, label] of BARS) {
      const now = Math.round(car.tuned[k] * 100);
      const more = now - Math.round(car.bars[k] * 100);
      const dd = el('dd');
      const bar = el('i');
      bar.style.width = `${now}%`;
      if (more > 0) bar.style.setProperty('--more', `${(more / now) * 100}%`);
      dd.append(bar, el('span', 'sr-only', `${now} trên 100`));
      stats.append(el('dt', '', label), dd);
    }
    const out = [head, stats];
    if (car.own) out.push(button('call', 'big-btn primary', '📲 Gọi xe này tới', () => { if (getWorld()?.callMyCar(car.id)) { dlg.close(); onCalled?.(); } }));
    if (!atShop) {
      out.push(button('way', 'btn garage-way', car.own ? '📍 Chỉ đường tới gara (sơn, độ)' : '📍 Chỉ đường tới gara để mua', () => {
        const w = getWorld();
        w?.setPin(w.garage.shop());
        dlg.close();
        onCalled?.();
      }));
    } else if (!car.own) {
      out.push(button('buy', 'big-btn primary', v.cash >= car.price ? `🔑 Mua xe (💵 ${car.price})` : `Còn thiếu 💵 ${car.price - v.cash}`, () => doIt('buy')));
    } else {
      const paints = el('div', 'garage-paints');
      const swatch = (key, hex, label, value, open) => {
        const b = button(key, 'garage-paint', '', () => doIt('paint', value));
        b.style.background = hex;
        b.setAttribute('aria-label', label);
        b.title = label;
        b.setAttribute('aria-pressed', String((car.own.color || null) === value));
        if (!open) { b.disabled = true; b.textContent = '🔒'; }
        return b;
      };
      paints.append(swatch('paint-first', car.first, 'Màu gốc', null, true), ...v.paints.map((p) => swatch(`paint-${p.hex}`, p.hex, p.open ? p.name : `${p.name}: tông ${p.boards} bảng gỗ`, p.hex, p.open)));
      const tunes = el('div', 'garage-tunes');
      tunes.append(...v.tunes.map((t) => {
        const b = button(`tune-${t.id}`, 'btn garage-tune', '', () => doIt('tune', t.id));
        b.append(el('strong', '', `${t.icon} ${t.name}`), el('span', '', t.text));
        b.setAttribute('aria-pressed', String(car.own.tune === t.id));
        return b;
      }));
      out.push(el('h3', '', `🎨 Sơn (💵 ${v.paintPrice})`), paints);
      const locked = v.paints.filter((p) => !p.open);
      if (locked.length) out.push(el('p', 'garage-note', `🔒 Tông ${locked.map((p) => p.boards).join(', ')} bảng gỗ để mở màu hiếm (đang có ${v.boards}).`));
      out.push(el('h3', '', `🔧 Độ xe, mỗi xe một món (💵 ${v.tunePrice})`), tunes);
    }
    box.replaceChildren(...out);
  }

  function render() {
    const v = getWorld()?.garage?.view();
    if (!v) return;
    const key = dlg.contains(document.activeElement) ? document.activeElement.dataset?.key : null;
    if (!v.cars.some((c) => c.id === sel)) sel = v.pick || v.cars[0].id;
    $('garage-count').textContent = `🔑 ${v.count}/${v.total} xe`;
    $('garage-cash').textContent = `💵 ${v.cash}`;
    detail(v, v.cars.find((c) => c.id === sel));
    $('garage-list').replaceChildren(...v.cars.map((c) => {
      const b = button(`car-${c.id}`, 'garage-card', '', () => { sel = c.id; render(); $('garage-body').scrollTop = 0; });
      const tile = el('span', 'garage-tile', icon(c.kind));
      tile.style.background = c.color;
      b.append(tile, el('strong', '', c.name), el('span', c.own ? 'garage-own' : 'shop-price', c.own ? 'Của bạn' : `💵 ${c.price}`));
      b.setAttribute('aria-pressed', String(c.id === sel));
      return b;
    }));
    if (key) (dlg.querySelector(`[data-key="${CSS.escape(key)}"]:not([disabled])`) || dlg.querySelector('#garage-detail button'))?.focus();
  }

  return {
    open(shop) {
      atShop = Boolean(shop);
      sel = null;
      render();
      if (!dlg.open) dlg.showModal();
    },
    close() { if (dlg.open) dlg.close(); },
  };
}
