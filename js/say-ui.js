// V_116: the ring of quick phrases (T, 💬, up on a pad). Phrases: say-logic.js.
import { SAY, sayText } from './say-logic.js?v=116';

export function createSayUi({ $, getWorld, toast }) {
  const box = document.createElement('dialog');
  box.id = 'w3d-say';
  box.className = 'w3d-say';
  box.setAttribute('aria-label', 'Nói nhanh với bạn chơi');
  const ring = document.createElement('div');
  ring.className = 'say-ring';
  ring.append(...SAY.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'say-one';
    b.dataset.say = s.id;
    b.style.setProperty('--at', `${i * 30}deg`);
    b.setAttribute('aria-label', s.text);
    b.innerHTML = `<i aria-hidden="true">${s.icon}</i><span>${s.short}</span>`;
    return b;
  }));
  const shut = document.createElement('button');
  shut.type = 'button';
  shut.className = 'say-shut';
  shut.setAttribute('aria-label', 'Đóng');
  shut.textContent = '✖️';
  ring.append(shut);
  box.append(ring);
  $('screen-3d').append(box);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-say]');
    if (b) {
      getWorld()?.home.say(b.dataset.say, sayText(b.dataset.say));
    }
    if (b || e.target === box || e.target === ring || e.target.closest('.say-shut')) box.close();
  });
  return {
    /** False when there is nobody to talk to. */
    open() {
      const w = getWorld();
      if (!w || box.open) return false;
      if (!w.remotePlayers.size) { toast('💬 Nói nhanh là để nói với bạn chơi chung. Mở điện thoại, tạo phòng rồi rủ bạn vào nha!'); return false; }
      box.showModal();
      return true;
    },
    close() { if (box.open) box.close(); },
  };
}
