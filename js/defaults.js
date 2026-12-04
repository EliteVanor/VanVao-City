// Default rewards and settings. Change these to ship different defaults.
// Players can also edit rewards in-game (⚙️ button); their edits are saved in the browser.
//
// Reward fields:
//   score        points needed to unlock it
//   repeatEvery  0 = fires once per run; N = fires again every N points after `score`
//   emoji        big emoji on the card (used when there is no image)
//   title        top text
//   message      bottom text
//   style        'meme' (classic image macro) | 'boomer' (Chúc Ngày Mới card) | 'deepfried'
//   imageKey / soundKey are set by the in-game editor when you upload a picture or sound.

export const DEFAULT_REWARDS = [
  { id: 'warmup', score: 100, repeatEvery: 0, emoji: '🔥', title: 'Warm-up done', message: 'They felt that one', style: 'meme' },
  { id: 'boba', score: 300, repeatEvery: 0, emoji: '🧋', title: 'Loser buys boba', message: 'No take-backs. Size L. Full topping.', style: 'meme' },
  { id: 'pho', score: 600, repeatEvery: 0, emoji: '🍜', title: 'Phở is on them', message: 'Extra bò viên, obviously', style: 'deepfried' },
  { id: 'morning', score: 1000, repeatEvery: 0, emoji: '🌹', title: 'Chúc Ngày Mới', message: 'An lành • Ngập tràn niềm vui • Hạnh phúc', style: 'boomer' },
  { id: 'sep', score: 1500, repeatEvery: 0, emoji: '👑', title: 'Certified Menace', message: "They must call you 'Sếp' for a whole day", style: 'meme' },
  { id: 'every1k', score: 2000, repeatEvery: 1000, emoji: '🏆', title: 'Another one', message: 'Every 1000 pts: one more favor owed', style: 'deepfried' },
];

export const DEFAULT_SETTINGS = {
  maxHp: 100,
  sound: true,
  voice: true,
  victimName: 'My Friend',
  skin: 'boss',
  background: 'sunset',
};
