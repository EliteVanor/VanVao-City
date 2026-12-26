// V_96: the festival's block in the phone's task tab. State and rules live in world.festival (js/world3d-festival.js) and
// world.tet (js/world3d-tet.js, V_112).
import * as audio from './audio.js?v=125';

export function createFestivalUi({ $, getWorld, closePhone }) {
  const panel = $('festival-panel');
  let drawn = '';
  const set = (el, words) => { if (el.textContent !== words) el.textContent = words; };

  /** V_112: each custom with how to do it, and once done what it is for. */
  function drawTet() {
    const t = getWorld()?.tet?.phone();
    $('tet-panel').hidden = !t;
    if (!t) return;
    set($('tet-title'), `🧧 ${t.title}`);
    const key = JSON.stringify(t.customs);
    if (key !== drawn) {
      drawn = key;
      $('tet-customs').replaceChildren(...t.customs.map((c) => {
        const li = document.createElement('li');
        const [icon, name, state, words] = ['b', 'strong', 'em', 'span'].map((tag) => document.createElement(tag));
        icon.textContent = c.icon;
        name.textContent = c.name;
        state.textContent = c.done ? '✅' : c.n;
        if (c.done) state.setAttribute('aria-label', 'đã xong');
        words.textContent = c.done ? c.why : c.how;
        li.className = c.done ? 'done' : '';
        li.append(icon, name, state, words);
        return li;
      }));
    }
    set($('tet-hint'), t.hint ? `🧧 Lì xì giấu trong phố ${t.found}/${t.total}. Bao gần nhất: ${t.hint}` : `🧧 Bạn đã tìm đủ ${t.total} bao lì xì!`);
  }

  function draw() {
    drawTet();
    const f = getWorld()?.festival?.phone();
    panel.hidden = !f;
    if (!f) return;
    const all = f.found >= f.total;
    set($('festival-title'), `${f.icon} ${f.name} • 🎁 ${f.found}/${f.total}`);
    set($('festival-drop'), all ? '🎁 Đủ quà trên mái' : '🪂 Thả dù lấy quà');
    $('festival-drop').disabled = all;
    set($('festival-run'), f.run ? `🏁 Bỏ giao quà ${f.run}` : '🛵 Giao 8 món quà');
    $('festival-hat').disabled = !f.hat;
    $('festival-hat').setAttribute('aria-pressed', String(f.wears));
    set($('festival-hat'), f.wears ? '🎅 Cất nón Noel' : '🎅 Đội nón Noel');
    set($('festival-note'), `${f.next ? `Món gần nhất: ${f.next}. ` : ''}${f.hat ? '' : 'Gặp ông già Noel ở quảng trường để nhận nón. '}Ca đoàn mèo trước nhà thờ đợi bạn chỉ huy. Chọi tuyết: chọn ☃️ ở nút đồ chơi 🎉. Nửa đêm có pháo hoa.`);
  }

  const on = (id, act) => $(id).addEventListener('click', () => {
    const fest = getWorld()?.festival;
    if (!fest?.on) return;
    if (act(fest)) closePhone();
    draw();
  });
  on('festival-drop', (f) => f.drop());
  on('festival-run', (f) => { if (f.run) { f.stopRun(); return false; } return f.startRun(); });
  on('festival-hat', () => { getWorld().setAccessory('santa_hat'); audio.play('pop'); return false; });
  on('festival-go', (f) => { f.goThere(); return true; });

  $('tet-go').addEventListener('click', () => { getWorld()?.tet?.goThere(); closePhone(); });

  /** Santa opened the phone: his block at the top, and the first job ready for a key or a pad. */
  function show() {
    draw();
    panel.scrollIntoView({ block: 'nearest' });
    panel.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }
  return { draw, show };
}
