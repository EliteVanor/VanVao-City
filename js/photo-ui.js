// V_107: the camera studio's buttons (photo mode in the 3D city), the picture card, the clip card and the REC chip.
// What they do lives in world.photo (js/world3d-photo.js), so this page file loads nothing of the world.
import * as audio from './audio.js?v=125';

const SAFE = /^data:image\/(?:png|jpeg|webp);base64,/i;
const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

export function createPhotoUi({ $, getWorld, toast, onPost, onAlbum, beforeOpen, openFeed }) {
  let open = false;
  let filter = 'none';
  let panel = 'pose';
  let shot = null; // { file: Promise<File|null>, name }
  let clip = null; // { file, url, sound }
  let hushed = false; // the music rests while a clip plays with sound
  const ui = $('w3d-photo-ui');
  const studio = () => getWorld()?.photo;
  const press = (b, on) => { b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); };
  const showCard = (on) => { $('w3d-polaroid').hidden = !on; ui.classList.toggle('has-card', on); };
  const canShare = (file) => { try { return Boolean(file && navigator.canShare?.({ files: [file] })); } catch { return false; } };

  function choice(list, id, attr, pick) {
    return list.map((o) => {
      const b = el('button', 'chip-sm', `${o.icon} ${o.name}`);
      b.type = 'button';
      b.dataset[attr] = o.id;
      press(b, o.id === id);
      b.addEventListener('click', () => { pick(o.id); audio.play('pop'); draw(); });
      return b;
    });
  }

  /** The lists come from the world's rules, once. */
  function fill() {
    const p = studio();
    if (!p || $('w3d-photo-frames').childElementCount) return;
    $('w3d-photo-poses').prepend(...choice(p.poses, p.pose, 'photoPose', (id) => { p.setPose(p.pose === id ? null : id); }));
    $('w3d-photo-frames').append(...choice(p.frames, p.frameId, 'photoFrameId', (id) => p.setFrame(id)));
  }

  /** The bright part of the screen is the picture, exactly. */
  function place() {
    const p = studio();
    const view = $('world3d-canvas');
    if (!open || !p || !view) return;
    const box = view.getBoundingClientRect();
    const c = p.crop(box.width, box.height);
    Object.assign($('w3d-photo-frame').style, { left: `${box.left + c.x}px`, top: `${box.top + c.y}px`, width: `${c.w}px`, height: `${c.h}px` });
    const over = $('w3d-photo-over');
    const k = Math.min(2, window.devicePixelRatio || 1);
    const look = p.preview(Math.round(c.w * k), Math.round(c.h * k));
    over.width = look.width;
    over.height = look.height;
    over.getContext('2d').drawImage(look, 0, 0);
  }

  function draw() {
    const p = studio();
    if (!open || !p) return;
    const can = p.canPose;
    ui.querySelectorAll('[data-photo-pose]').forEach((b) => { press(b, b.dataset.photoPose === p.pose); b.disabled = !can; });
    ui.querySelectorAll('[data-photo-frame-id]').forEach((b) => press(b, b.dataset.photoFrameId === p.frameId));
    ui.querySelectorAll('[data-photo-filter]').forEach((b) => press(b, b.dataset.photoFilter === filter));
    ui.querySelectorAll('[data-photo-panel]').forEach((b) => press(b, b.dataset.photoPanel === panel));
    ui.querySelectorAll('[data-photo-page]').forEach((d) => { d.hidden = d.dataset.photoPage !== panel; });
    press($('w3d-photo-look'), p.look);
    $('w3d-photo-look').disabled = !can;
    press($('w3d-photo-crowd'), p.crowd.length > 0);
    $('w3d-photo-nopose').hidden = can;
    $('w3d-photo-dist').value = String(p.distSlider);
    $('w3d-photo-high').value = String(Math.round(p.high * 10));
    const t = $('w3d-photo-timer');
    t.textContent = p.timer ? `⏱️ ${p.timer}s` : '⏱️';
    t.setAttribute('aria-label', p.timer ? `Hẹn giờ ${p.timer} giây` : 'Hẹn giờ: tắt');
    press(t, p.timer > 0);
    const s = $('w3d-photo-shape');
    s.textContent = p.tall ? '📱' : '🖥️';
    s.setAttribute('aria-label', p.tall ? 'Ảnh dọc cho story, bấm để đổi sang ảnh ngang' : 'Ảnh ngang, bấm để đổi sang ảnh dọc');
    $('w3d-photo-clip').hidden = !p.clip.can;
    const view = $('world3d-canvas');
    if (view) view.dataset.photoFilter = filter;
    place();
  }

  function enter() {
    if (open) return;
    const p = studio();
    if (!p) return;
    open = true;
    beforeOpen();
    if (clip) showClip();
    p.tall = innerHeight > innerWidth; // an upright phone takes an upright picture
    getWorld().enterPhotoMode();
    $('screen-3d').classList.add('photo-mode');
    ui.hidden = false;
    showCard(false);
    fill();
    draw();
    audio.play('pop');
  }

  function exit() {
    showCard(false);
    if (!open && ui.hidden) return;
    open = false;
    getWorld()?.exitPhotoMode?.();
    $('screen-3d').classList.remove('photo-mode');
    const view = $('world3d-canvas');
    if (view) delete view.dataset.photoFilter;
    ui.hidden = true;
    ui.classList.remove('flash');
    $('w3d-photo-count').hidden = true;
    if (clip) offerClip();
  }

  function snapNow() {
    ui.classList.remove('flash');
    void ui.offsetWidth;
    ui.classList.add('flash');
    setTimeout(() => ui.classList.remove('flash'), 320);
    const raw = getWorld()?.capturePhoto?.(filter);
    if (!raw) return;
    const { full, ...rest } = raw;
    const post = onPost(rest);
    const name = studio().fileName('anh', 'jpg');
    shot = { name };
    const mine = shot;
    const img = $('w3d-polaroid-img');
    const ok = typeof post.imageDataUrl === 'string' && SAFE.test(post.imageDataUrl);
    if (ok) img.src = post.imageDataUrl; else img.removeAttribute('src');
    img.hidden = !ok;
    img.classList.toggle('tall', Boolean(raw.tall));
    $('w3d-polaroid-caption').textContent = post.text;
    $('w3d-polaroid-meta').textContent = [post.time, post.filterLabel].filter(Boolean).join(' • ');
    $('w3d-polaroid-share').hidden = true;
    showCard(true);
    full.then((blob) => {
      if (shot !== mine || !blob) return;
      mine.file = new File([blob], name, { type: 'image/jpeg' });
      $('w3d-polaroid-share').hidden = !canShare(mine.file);
    });
    const add = raw.albumNew || [];
    if (add.length) {
      audio.play('taskDone');
      const theme = add.find((e) => e.theme); // V_110
      const album = add.filter((e) => !e.theme).map((e) => e.name);
      const said = [theme && `🗓️ Đúng đề tài tuần: ${theme.name}`, album.length && `🖼️ Vào album: ${album.join(', ')}`].filter(Boolean);
      toast(`${said.join(' • ')} • +💵 ${add.reduce((n, e) => n + e.cash, 0)}`);
      onAlbum();
    } else toast('📸 Đã đăng ảnh lên MeoGram!');
  }

  function snap() {
    if (!open) return;
    if (!studio()?.arm()) snapNow();
  }

  function save(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('💾 Đã lưu về máy!');
  }

  async function share(file) {
    if (!canShare(file)) { save(file); return; }
    try { await navigator.share({ files: [file] }); } catch (err) { if (err?.name !== 'AbortError') save(file); } // closed the sheet: nothing to do
  }

  function closeClip() {
    $('w3d-clip-card').hidden = true;
    if (!clip) return;
    const v = $('w3d-clip-video');
    v.pause();
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(clip.url);
    clip = null;
  }

  /** You play on: nothing covers the road until you ask for it. */
  function offerClip() {
    const chip = $('w3d-clip-chip');
    $('w3d-clip-card').hidden = true;
    $('w3d-clip-video').pause();
    chip.textContent = '🎬 Xem phim';
    chip.setAttribute('aria-label', 'Xem đoạn phim vừa quay');
    chip.hidden = false;
  }

  function showClip() {
    $('w3d-clip-chip').hidden = true;
    $('w3d-clip-card').hidden = false;
    $('w3d-clip-video').muted = !clip?.sound || !audio.isSoundEnabled();
    $('w3d-clip-video').play().catch(() => {});
  }

  function toggleClip() {
    const p = studio();
    if (!p?.clip.can) return;
    if (!p.clip.on) {
      closeClip();
      showCard(false);
      toast('🎬 Thoát ra chơi tiếp cũng được, máy vẫn quay');
    }
    p.clip.toggle(p.dress(filter));
  }

  const hooks = {
    onShotTimer(left, fire) {
      const n = $('w3d-photo-count');
      n.hidden = !left;
      n.textContent = left ? String(left) : '';
      if (fire && open) snapNow();
    },
    onClip(state, done) {
      const chip = $('w3d-clip-chip');
      chip.hidden = !state || state.phase === 'end';
      chip.classList.toggle('rec', state?.phase === 'rec');
      if (state) {
        chip.textContent = state.phase === 'count' ? `🎬 ${state.left}` : `⏹ ${state.left}s`;
        chip.setAttribute('aria-label', state.phase === 'count' ? 'Sắp quay, bấm để thôi' : 'Đang quay, bấm để dừng');
      }
      press($('w3d-photo-clip'), Boolean(state));
      if (!done) return;
      const file = new File([done.blob], done.name, { type: done.blob.type });
      clip = { file, url: URL.createObjectURL(done.blob), sound: done.sound };
      const v = $('w3d-clip-video');
      v.classList.toggle('tall', done.tall);
      v.loop = !done.sound; // V_124: with sound it plays once
      v.src = clip.url;
      $('w3d-clip-meta').textContent = `${done.seconds} giây • ${(done.blob.size / 1e6).toFixed(1)} MB • ${done.name.split('.').pop()}, ${done.sound ? 'có' : 'không có'} tiếng`;
      $('w3d-clip-share').hidden = !canShare(file);
      audio.play('taskDone');
      if (open) showClip(); else offerClip();
    },
    onPhotoPad(b) {
      if (b === 'a') snap();
      else if (b === 'b') exit();
      else if (b === 'y') toggleClip();
      else if (b === 'x') callCrowd();
      else if (b === 'left' || b === 'right') { studio().nextPose(b === 'right' ? 1 : -1); draw(); }
    },
  };

  function callCrowd() {
    const p = studio();
    const had = p.crowd.length > 0;
    const n = p.callCrowd();
    if (!n && !had) toast('👀 Không có ai rảnh ở gần đây');
    draw();
  }

  /** Keys while photo mode is open. True: it was ours. */
  function key(k) {
    if (!open) return false;
    const p = studio();
    if (k === ' ' || k === 'enter') {
      if (document.activeElement?.matches('button:focus-visible')) return false; // somebody walks the buttons with Tab: it presses that one
      snap();
    } else if (k === 'v') toggleClip();
    else if (/^[1-8]$/.test(k)) { const o = p.poses[k - 1]; p.setPose(p.pose === o.id ? null : o.id); draw(); } else if (k === 'c') callCrowd();
    else return false;
    return true;
  }

  $('w3d-btn-photo').addEventListener('click', () => (open ? exit() : enter()));
  $('w3d-photo-exit').addEventListener('click', () => { exit(); audio.play('pop'); });
  $('w3d-photo-snap').addEventListener('click', snap);
  $('w3d-photo-clip').addEventListener('click', toggleClip);
  $('w3d-clip-chip').addEventListener('click', () => (clip && !studio()?.clip.on ? showClip() : toggleClip()));
  $('w3d-photo-crowd').addEventListener('click', callCrowd);
  $('w3d-photo-look').addEventListener('click', () => { const p = studio(); p.look = !p.look; audio.play('pop'); draw(); });
  $('w3d-photo-timer').addEventListener('click', () => { const p = studio(); p.timer = p.nextTimer; audio.play('pop'); draw(); });
  $('w3d-photo-shape').addEventListener('click', () => { const p = studio(); p.tall = !p.tall; audio.play('pop'); draw(); });
  $('w3d-photo-dist').addEventListener('input', (e) => { studio().distSlider = Number(e.target.value); });
  $('w3d-photo-high').addEventListener('input', (e) => studio().setHigh(Number(e.target.value) / 10));
  ui.querySelectorAll('[data-photo-panel]').forEach((b) => b.addEventListener('click', () => { panel = panel === b.dataset.photoPanel ? '' : b.dataset.photoPanel; /* again: out of the way */ audio.play('pop'); draw(); }));
  ui.querySelectorAll('[data-photo-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.photoFilter || 'none'; audio.play('pop'); draw(); }));
  $('w3d-polaroid-close').addEventListener('click', () => { showCard(false); });
  $('w3d-polaroid-save').addEventListener('click', () => save(shot?.file));
  $('w3d-polaroid-share').addEventListener('click', () => share(shot?.file));
  $('w3d-polaroid-feed').addEventListener('click', () => { exit(); openFeed(); });
  $('w3d-clip-close').addEventListener('click', closeClip);
  const hush = (on) => { if (on !== hushed) { hushed = on; audio.setBgmDucked(on); } };
  $('w3d-clip-video').addEventListener('play', (e) => hush(!e.target.muted));
  for (const type of ['pause', 'emptied']) $('w3d-clip-video').addEventListener(type, () => hush(false));
  $('w3d-clip-save').addEventListener('click', () => save(clip?.file));
  $('w3d-clip-share').addEventListener('click', () => share(clip?.file));
  addEventListener('resize', () => requestAnimationFrame(place));

  return { enter, exit, key, closeCard: () => showCard(false), hooks, closeClip, get open() { return open; } };
}
