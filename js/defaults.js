// Default rewards and settings. Change these to ship different defaults.
// Players can also edit rewards in-game (⚙️ button); their edits are saved in the browser.
//
// Reward fields:
//   score        points needed to unlock it
//   repeatEvery  0 = fires once per run; N = fires again every N points after `score`
//   emoji        big emoji on the card (used when there is no image)
//   title        top text
//   message      bottom text
//   style        'day' (crayon drawing on paper) | 'night' (scribbly night drawing)
//   imageSrc     optional bundled image path (e.g. 'assets/hat-sang.png')
//   videoSrc     optional bundled video path (e.g. 'assets/prize-1000.mp4')
//   imageKey / videoKey / soundKey are set by the in-game editor when you upload media.

export const DEFAULT_REWARDS = [
  { id: 'warmup', score: 100, repeatEvery: 0, emoji: '🔥', title: 'Khởi động xong', message: 'Nó bắt đầu thấy đau rồi đó', style: 'day' },
  { id: 'hat-sang', score: 300, repeatEvery: 0, emoji: '✨', title: '+1 Hắt sáng của meo', message: 'Hắt sáng xịn cho meo lên hình lung linh', style: 'day', imageSrc: 'assets/hat-sang.png' },
  { id: 'den-meo', score: 600, repeatEvery: 0, emoji: '💡', title: '+1 Đèn của meo', message: 'Bật đèn sáng trưng, chụp ảnh hết nước chấm', style: 'night', imageSrc: 'assets/den-meo.png' },
  { id: 'video-1000', score: 1000, repeatEvery: 0, emoji: '🎬', title: 'Video đặc biệt!', message: 'Quà đặc biệt mốc 1000 điểm dành cho bạn', style: 'day', videoSrc: 'assets/prize-1000.mp4' },
  { id: 'sep', score: 1500, repeatEvery: 0, emoji: '👑', title: 'Trùm cuối', message: 'Nó phải gọi bạn là Sếp cả ngày', style: 'night' },
  { id: 'every1k', score: 2000, repeatEvery: 1000, emoji: '🏆', title: 'Thêm một lần nữa', message: 'Cứ mỗi 1000 điểm, nó nợ bạn thêm một lần', style: 'day' },
];

export const DEFAULT_SETTINGS = {
  maxHp: 360, // health per life (each "văn ngu")
  sound: true,
  skin: 'bale',
  background: 'day',
};

/**
 * v3 made ballet the default outfit. Settings saved by v2 keep everything but the outfit,
 * since v2 saved the old default for every player whether they picked it or not.
 */
export function fromV2Settings(v2) {
  if (!v2 || typeof v2 !== 'object') return null;
  const { skin, ...rest } = v2;
  return rest;
}

/**
 * Merge saved settings onto the defaults. Drops options that no longer exist
 * (v1 had a voice toggle, a victim name, and skins and arenas that were removed).
 */
export function cleanSettings(saved, { skins, backgrounds }) {
  const s = { ...DEFAULT_SETTINGS };
  if (saved && typeof saved === 'object') {
    if (Number(saved.maxHp) >= 10) s.maxHp = Math.min(5000, Math.round(Number(saved.maxHp)));
    if (typeof saved.sound === 'boolean') s.sound = saved.sound;
    if (skins.includes(saved.skin)) s.skin = saved.skin;
    if (backgrounds.includes(saved.background)) s.background = saved.background;
  }
  return s;
}
