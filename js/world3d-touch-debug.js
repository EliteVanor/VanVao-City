// V_40: ?touch=1 shows every finger the touch router tracks, so a missed drag on a real phone can be seen:
// a ring per finger (its role: look, stick, tap, hold, surface), the camera owner filled, and counters
// for browser cancels. V_41: a log of the last lands, camera owner changes and lifts (with each finger's
// pointermove count) stays on screen after the fingers lift, so one screenshot after a miss tells
// whether the moves never came (iOS) or another finger held the camera. Plain HTML like the perf overlay (exempt from the crayon rule); it takes no touches.
import { lookOwner } from './world3d-touch-logic.js?v=41';

const ROLE_COLOR = { look: '#36d17a', canvas: '#36d17a', stick: '#4aa8ff', tap: '#ffb020', hold: '#ff5a5a', surface: '#c08cff', ignore: '#999' };

export function startTouchDebug(world) {
  const layer = document.createElement('div');
  layer.id = 'w3d-touch-debug';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;font:12px/1.3 ui-monospace,monospace;color:#fff';
  const info = document.createElement('div');
  info.style.cssText = 'position:absolute;left:50%;top:calc(env(safe-area-inset-top) + 4px);translate:-50% 0;background:rgba(0,0,0,.6);padding:3px 8px;border-radius:6px;white-space:pre';
  const log = document.createElement('div');
  log.style.cssText = 'position:absolute;left:50%;top:calc(env(safe-area-inset-top) + 26px);translate:-50% 0;background:rgba(0,0,0,.6);padding:3px 8px;border-radius:6px;white-space:pre';
  layer.append(info, log);
  const lines = [];
  const note = (text) => { lines.push(text); if (lines.length > 8) lines.shift(); log.textContent = lines.join('\n'); };
  const moves = new Map();
  let lastOwner = null;
  document.body.append(layer);
  const counts = { down: 0, pcancel: 0, tcancel: 0, adopt: 0 };
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') counts.down++; }, true);
  window.addEventListener('pointercancel', (e) => { if (e.pointerType === 'touch') { counts.pcancel++; note(`cancel #${e.pointerId}`); } }, true);
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') moves.set(e.pointerId, (moves.get(e.pointerId) || 0) + 1); }, true);
  window.addEventListener('touchcancel', () => { counts.tcancel++; }, true);
  const dots = new Map();
  const seenLook = new Set();
  const frame = () => {
    const router = world._fingers;
    const owner = lookOwner(router);
    for (const [id, el] of dots) {
      if (router.fingers.has(id)) continue;
      note(`lift #${id} (${moves.get(id) || 0} moves)`);
      el.remove(); dots.delete(id); seenLook.delete(id); moves.delete(id);
    }
    for (const f of router.fingers.values()) {
      let el = dots.get(f.id);
      if (!el) {
        el = document.createElement('div');
        el.style.cssText = 'position:absolute;width:64px;height:64px;margin:-32px 0 0 -32px;border:3px solid;border-radius:50%;display:grid;place-items:center;font-weight:700;text-shadow:0 1px 2px #000';
        layer.append(el);
        dots.set(f.id, el);
        note(`land #${f.id} ${f.role}${f.look ? ' look' : ''} at ${Math.round(f.x)},${Math.round(f.y)}`);
      }
      if (f.look && f.role !== 'canvas' && !seenLook.has(f.id)) { seenLook.add(f.id); counts.adopt++; }
      const role = f.look ? 'look' : f.role;
      const c = ROLE_COLOR[role] || '#fff';
      el.style.left = `${f.x}px`;
      el.style.top = `${f.y}px`;
      el.style.borderColor = c;
      el.style.background = f === owner ? `${c}66` : 'transparent';
      el.textContent = `${role} ${moves.get(f.id) || 0}`;
    }
    if ((owner?.id ?? null) !== lastOwner) { lastOwner = owner?.id ?? null; note(lastOwner === null ? 'camera free' : `camera -> #${lastOwner}`); }
    info.textContent = `fingers ${router.fingers.size}  down ${counts.down}  adopt ${counts.adopt}  pointercancel ${counts.pcancel}  touchcancel ${counts.tcancel}`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return layer;
}
