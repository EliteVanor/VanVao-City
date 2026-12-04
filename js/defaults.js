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
//   imageKey / soundKey are set by the in-game editor when you upload a picture or sound.

export const DEFAULT_REWARDS = [
  { id: 'warmup', score: 100, repeatEvery: 0, emoji: '🔥', title: 'Khởi động xong', message: 'Nó bắt đầu thấy đau rồi đó', style: 'day' },
  { id: 'boba', score: 300, repeatEvery: 0, emoji: '🧋', title: 'Nó bao trà sữa', message: 'Size L, full topping, cấm cãi', style: 'day' },
  { id: 'pho', score: 600, repeatEvery: 0, emoji: '🍜', title: 'Nó bao phở', message: 'Thêm bò viên, khỏi hỏi', style: 'night' },
  { id: 'kem', score: 1000, repeatEvery: 0, emoji: '🍦', title: 'Kem cho cả nhóm', message: 'Nó trả tiền, mình chỉ việc ăn', style: 'day' },
  { id: 'sep', score: 1500, repeatEvery: 0, emoji: '👑', title: 'Trùm cuối', message: 'Nó phải gọi bạn là Sếp cả ngày', style: 'night' },
  { id: 'every1k', score: 2000, repeatEvery: 1000, emoji: '🏆', title: 'Thêm một lần nữa', message: 'Cứ mỗi 1000 điểm, nó nợ bạn thêm một lần', style: 'day' },
];

export const DEFAULT_SETTINGS = {
  maxHp: 360, // health per life (each "văn ngu")
  sound: true,
  skin: 'hocsinh',
  background: 'day',
};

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
