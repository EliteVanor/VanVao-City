// V_24: the full arsenal (pure data). 6 categories x 10 = 60 weapons with Pixel Gun 3D-style
// mechanics, our own names and designs. Each weapon carries a `look` recipe that
// world3d-gun-sprite.js paints into pixel art; world3d-guns.js extrudes it into a voxel model.
// Decisions: docs/COMBAT_PLAN.md ("Gun design", "Armory shop", "Second gun vendor").

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythical'];
export const RARITY_NAMES = {
  common: 'Thường', uncommon: 'Khá', rare: 'Hiếm', epic: 'Sử thi', legendary: 'Huyền thoại', mythical: 'Thần thoại',
};
export const RARITY_COLORS = {
  common: '#b8c2cc', uncommon: '#5ad16a', rare: '#4da3ff', epic: '#b45cff', legendary: '#ffc93d', mythical: '#ff4fd8',
};
const RARITY_PRICE = { common: 350, uncommon: 650, rare: 1100, epic: 1900, legendary: 3200, mythical: 5200 };
const CAT_PRICE = { primary: 1, backup: 0.7, melee: 0.6, special: 0.9, sniper: 1.1, heavy: 1.25 };

export const ATTRIBUTES = ['area', 'piercing', 'burning', 'poison', 'bleeding', 'stun', 'slow', 'ricochet', 'homing', 'knockback', 'lifesteal', 'chain'];
export const ATTRIBUTE_NAMES = {
  area: 'Sát thương vùng', piercing: 'Xuyên thấu', burning: 'Thiêu đốt', poison: 'Trúng độc', bleeding: 'Chảy máu',
  stun: 'Choáng', slow: 'Làm chậm', ricochet: 'Nảy bật', homing: 'Tự dẫn', knockback: 'Đẩy lùi', lifesteal: 'Hút máu', chain: 'Giật lan',
};

// mode: melee | automatic | single | burst | charge | shotgun | beam | rocket | bolt
// dmg per hit (per pellet for shotguns, per second for beams); rate shots/s; mag 0 = no ammo.
// mob = mobility 0-100 (how fast you move holding it); scope = base zoom when scoped (rifles 2, snipers); scopeRange in combat-logic turns it into a min-max range (V_55).
// look = the pixel-art recipe: pal [main, accent, glow, metal], body/barrel/stock/mag/scope/deco.
const W = (o) => o;
const RAW = [
  // ---------------- Primary ----------------
  W({ id: 'cat-rifle', name: 'Liên Thanh Mèo', cat: 'primary', rarity: 'common', mode: 'automatic', dmg: 10, rate: 8, range: 40, mag: 30, reserve: 150, reload: 1.6, mob: 70, attrs: [], scope: 2,
    look: { pal: ['#4f6b8a', '#ffb347', '#ffe14d', '#3a3f47'], body: 'rifle', barrel: 9, stock: 'solid', mag: 'curved', scope: 'short', deco: ['ears'] } }),
  W({ id: 'thunder-burst', name: 'Ba Phát Sấm', cat: 'primary', rarity: 'uncommon', mode: 'burst', burst: 3, dmg: 13, rate: 2.2, range: 42, mag: 24, reserve: 120, reload: 1.7, mob: 68, attrs: ['piercing'], scope: 2,
    look: { pal: ['#7a5cff', '#ffe14d', '#fff3a0', '#2f2a44'], body: 'rifle', barrel: 8, stock: 'skeleton', mag: 'box', scope: 'short', deco: ['bolt'] } }),
  W({ id: 'bloom-shotgun', name: 'Hoa Cải Nổ', cat: 'primary', rarity: 'uncommon', mode: 'shotgun', pellets: 8, spread: 0.16, dmg: 8, rate: 1.2, range: 16, mag: 6, reserve: 36, reload: 2.0, mob: 64, attrs: ['knockback'],
    look: { pal: ['#3fa34d', '#ffe14d', '#fff3a0', '#5a3b26'], body: 'pump', barrel: 8, stock: 'solid', mag: 'tube', deco: ['flower'] } }),
  W({ id: 'bubble-tea-ar', name: 'Trà Sữa Trân Châu', cat: 'primary', rarity: 'rare', mode: 'automatic', dmg: 11, rate: 8.5, range: 38, mag: 36, reserve: 180, reload: 1.7, mob: 66, attrs: ['slow'], scope: 2,
    look: { pal: ['#c98b5a', '#ff8fc8', '#3a2418', '#f2e2c9'], body: 'rifle', barrel: 7, stock: 'solid', mag: 'tank', scope: 'short', deco: ['bubbles', 'straw'] } }),
  W({ id: 'dragon-fruit', name: 'Thanh Long Lửa', cat: 'primary', rarity: 'rare', mode: 'automatic', dmg: 12, rate: 7.5, range: 38, mag: 30, reserve: 150, reload: 1.6, mob: 66, attrs: ['burning'], scope: 2,
    look: { pal: ['#ff3f8e', '#7cff6b', '#ffb347', '#3a1a2a'], body: 'bullpup', barrel: 8, stock: 'none', mag: 'drum', scope: 'short', deco: ['spikes'] } }),
  W({ id: 'jade-scout', name: 'Ngọc Bích Trinh Sát', cat: 'primary', rarity: 'epic', mode: 'single', dmg: 34, rate: 2.4, range: 60, mag: 12, reserve: 60, reload: 1.8, mob: 66, attrs: ['piercing'], scope: 2,
    look: { pal: ['#2fbf8f', '#ffd166', '#a8fff0', '#1e3b34'], body: 'rifle', barrel: 11, stock: 'solid', mag: 'box', scope: 'short', deco: ['gems'] } }),
  W({ id: 'neon-viper', name: 'Rắn Neon', cat: 'primary', rarity: 'epic', mode: 'automatic', dmg: 12, rate: 10, range: 40, mag: 40, reserve: 200, reload: 1.6, mob: 70, attrs: ['poison'],
    look: { pal: ['#1d1b2a', '#7cff6b', '#7cff6b', '#3d3a52'], body: 'smg', barrel: 9, stock: 'skeleton', mag: 'curved', deco: ['stripes', 'fangs'] } }),
  W({ id: 'pho-blaster', name: 'Tô Phở Bốc Khói', cat: 'primary', rarity: 'legendary', mode: 'shotgun', pellets: 9, spread: 0.15, dmg: 10, rate: 1.4, range: 18, mag: 8, reserve: 48, reload: 2.0, mob: 62, attrs: ['burning', 'knockback'],
    look: { pal: ['#f4f1ea', '#e5322d', '#ffb347', '#6b4a2b'], body: 'pump', barrel: 9, stock: 'solid', mag: 'drum', deco: ['steam', 'chopsticks'] } }),
  W({ id: 'lantern-storm', name: 'Bão Đèn Lồng', cat: 'primary', rarity: 'legendary', mode: 'burst', burst: 4, dmg: 14, rate: 2.4, range: 44, mag: 32, reserve: 160, reload: 1.7, mob: 66, attrs: ['ricochet'], scope: 2,
    look: { pal: ['#d7263d', '#ffc93d', '#ffb347', '#3a1515'], body: 'rifle', barrel: 9, stock: 'solid', mag: 'box', scope: 'short', deco: ['lantern', 'tassel'] } }),
  W({ id: 'golden-catling', name: 'Mèo Vàng Thần Tài', cat: 'primary', rarity: 'mythical', mode: 'automatic', dmg: 15, rate: 10, range: 44, mag: 45, reserve: 225, reload: 1.5, mob: 68, attrs: ['lifesteal', 'ricochet'], scope: 2,
    look: { pal: ['#ffc93d', '#ff4fd8', '#fff3a0', '#7a4b12'], body: 'rifle', barrel: 9, stock: 'solid', mag: 'curved', scope: 'short', deco: ['paw', 'gems', 'coins'] } }),

  // ---------------- Backup ----------------
  W({ id: 'pocket-pistol', name: 'Súng Ngắn Bỏ Túi', cat: 'backup', rarity: 'common', price: 0, mode: 'single', dmg: 14, rate: 3, range: 32, mag: 12, reserve: 48, reload: 1.1, mob: 92, attrs: [],
    look: { pal: ['#9aa3ad', '#4da3ff', '#bff6ff', '#3a3f47'], body: 'pistol', barrel: 3, mag: 'grip' } }),
  W({ id: 'candy-smg', name: 'Tiểu Liên Kẹo Ngọt', cat: 'backup', rarity: 'uncommon', mode: 'automatic', dmg: 7, rate: 11, range: 24, mag: 30, reserve: 120, reload: 1.4, mob: 88, attrs: [],
    look: { pal: ['#ff8fc8', '#ffffff', '#ffe14d', '#b0306f'], body: 'smg', barrel: 4, stock: 'none', mag: 'box', deco: ['candy'] } }),
  W({ id: 'twin-pocket', name: 'Hai Nòng Bỏ Túi', cat: 'backup', rarity: 'rare', mode: 'shotgun', pellets: 6, spread: 0.2, dmg: 6, rate: 1.6, range: 12, mag: 2, reserve: 24, reload: 1.3, mob: 86, attrs: ['bleeding'],
    look: { pal: ['#b07a4f', '#ffd166', '#ffb347', '#2b2f36'], body: 'pistol', barrel: 5, mag: 'grip', deco: ['double'] } }),
  W({ id: 'mango-revolver', name: 'Ổ Xoay Xoài', cat: 'backup', rarity: 'common', mode: 'single', dmg: 22, rate: 1.8, range: 34, mag: 6, reserve: 36, reload: 1.6, mob: 90, attrs: ['knockback'],
    look: { pal: ['#ffb000', '#3fa34d', '#fff3a0', '#5a3b26'], body: 'revolver', barrel: 5, mag: 'grip', deco: ['leaf'] } }),
  W({ id: 'frog-pistol', name: 'Ếch Xanh Phun Độc', cat: 'backup', rarity: 'uncommon', mode: 'single', dmg: 12, rate: 3.2, range: 28, mag: 14, reserve: 70, reload: 1.2, mob: 90, attrs: ['poison'],
    look: { pal: ['#5ad16a', '#ff5d73', '#c6ff7a', '#2f5a2f'], body: 'blaster', barrel: 3, mag: 'grip', deco: ['eyes', 'goo'] } }),
  W({ id: 'sparkler-smg', name: 'Que Pháo Hoa', cat: 'backup', rarity: 'rare', mode: 'automatic', dmg: 8, rate: 12, range: 24, mag: 32, reserve: 128, reload: 1.4, mob: 86, attrs: ['burning'],
    look: { pal: ['#2b2f6e', '#ffe14d', '#ffb347', '#14163a'], body: 'smg', barrel: 4, stock: 'none', mag: 'box', deco: ['sparks', 'stars'] } }),
  W({ id: 'coconut-cannon', name: 'Pháo Tay Dừa', cat: 'backup', rarity: 'epic', mode: 'single', dmg: 40, rate: 1.1, range: 30, mag: 4, reserve: 24, reload: 1.8, mob: 82, attrs: ['knockback', 'stun'], stunS: 0.8,
    look: { pal: ['#7a4b2a', '#f4f1ea', '#ffe9a3', '#3a2414'], body: 'hand-cannon', barrel: 4, mag: 'grip', deco: ['palm'] } }),
  W({ id: 'jelly-burst', name: 'Thạch Rau Câu', cat: 'backup', rarity: 'epic', mode: 'burst', burst: 3, dmg: 11, rate: 2.6, range: 28, mag: 21, reserve: 105, reload: 1.3, mob: 88, attrs: ['slow'],
    look: { pal: ['#4df5ff', '#ff8fc8', '#bff6ff', '#1d6f7a'], body: 'blaster', barrel: 3, mag: 'tank', deco: ['wobble'] } }),
  W({ id: 'phoenix-pistol', name: 'Súng Phượng Hoàng', cat: 'backup', rarity: 'legendary', mode: 'single', dmg: 30, rate: 2.4, range: 36, mag: 10, reserve: 60, reload: 1.2, mob: 88, attrs: ['burning', 'ricochet'],
    look: { pal: ['#ff5d2d', '#ffc93d', '#ffe14d', '#5a1a0a'], body: 'pistol', barrel: 4, mag: 'grip', deco: ['wings', 'flames'] } }),
  W({ id: 'moon-cat', name: 'Mèo Trăng', cat: 'backup', rarity: 'mythical', mode: 'automatic', dmg: 11, rate: 11, range: 30, mag: 36, reserve: 144, reload: 1.2, mob: 90, attrs: ['lifesteal', 'piercing'],
    look: { pal: ['#3b3a7a', '#e7e3ff', '#b9a8ff', '#1c1b40'], body: 'smg', barrel: 4, stock: 'none', mag: 'curved', deco: ['ears', 'moon', 'stars'] } }),

  // ---------------- Melee ----------------
  W({ id: 'punch', name: 'Nắm Đấm', cat: 'melee', rarity: 'common', price: 0, mode: 'melee', dmg: 12, rate: 2.4, range: 1.9, mag: 0, reserve: 0, reload: 0, mob: 100, attrs: ['knockback'],
    look: { pal: ['#ffd6b0', '#e5322d', '#ffffff', '#c98b5a'], body: 'fist' } }),
  W({ id: 'broom', name: 'Chổi Tre', cat: 'melee', rarity: 'common', mode: 'melee', dmg: 15, rate: 2.0, range: 2.4, mag: 0, reserve: 0, reload: 0, mob: 96, attrs: ['knockback'],
    look: { pal: ['#d9b26b', '#8a5a2b', '#fff3a0', '#5a3b26'], body: 'broom' } }),
  W({ id: 'ladle', name: 'Muôi Canh', cat: 'melee', rarity: 'common', mode: 'melee', dmg: 14, rate: 2.4, range: 2.1, mag: 0, reserve: 0, reload: 0, mob: 98, attrs: ['stun'], stunS: 0.5,
    look: { pal: ['#c9d1d9', '#6b4a2b', '#ffffff', '#7a8691'], body: 'ladle' } }),
  W({ id: 'bamboo-bat', name: 'Gậy Trúc', cat: 'melee', rarity: 'uncommon', mode: 'melee', dmg: 20, rate: 1.8, range: 2.5, mag: 0, reserve: 0, reload: 0, mob: 94, attrs: ['knockback'],
    look: { pal: ['#8bc34a', '#3e6b1f', '#e6ffb0', '#5a7a2a'], body: 'bat', deco: ['nodes'] } }),
  W({ id: 'fish-sword', name: 'Kiếm Cá Kho', cat: 'melee', rarity: 'rare', mode: 'melee', dmg: 24, rate: 2.0, range: 2.6, mag: 0, reserve: 0, reload: 0, mob: 94, attrs: ['bleeding'],
    look: { pal: ['#7fb3d5', '#ff944d', '#e8f6ff', '#3a5a7a'], body: 'sword', deco: ['fish'] } }),
  W({ id: 'wok-hammer', name: 'Búa Chảo Gang', cat: 'melee', rarity: 'rare', mode: 'melee', dmg: 30, rate: 1.3, range: 2.4, mag: 0, reserve: 0, reload: 0, mob: 88, attrs: ['stun', 'knockback'], stunS: 1,
    look: { pal: ['#2b2f36', '#c0392b', '#ff944d', '#55606b'], body: 'hammer' } }),
  W({ id: 'neon-katana', name: 'Kiếm Neon', cat: 'melee', rarity: 'epic', mode: 'melee', dmg: 30, rate: 2.2, range: 2.8, mag: 0, reserve: 0, reload: 0, mob: 96, attrs: ['bleeding'],
    look: { pal: ['#1d1b2a', '#ff4fd8', '#4df5ff', '#3d3a52'], body: 'katana', deco: ['glowblade'] } }),
  W({ id: 'thunder-axe', name: 'Rìu Sấm', cat: 'melee', rarity: 'epic', mode: 'melee', dmg: 34, rate: 1.4, range: 2.6, mag: 0, reserve: 0, reload: 0, mob: 88, attrs: ['stun', 'area'], stunS: 1.2,
    look: { pal: ['#55606b', '#ffe14d', '#fff3a0', '#2b2f36'], body: 'axe', deco: ['bolt'] } }),
  W({ id: 'ice-fan', name: 'Quạt Băng', cat: 'melee', rarity: 'legendary', mode: 'melee', dmg: 28, rate: 2.0, range: 3.0, mag: 0, reserve: 0, reload: 0, mob: 96, attrs: ['slow', 'area', 'knockback'],
    look: { pal: ['#bff6ff', '#4da3ff', '#ffffff', '#5aa0c8'], body: 'fan', deco: ['snow'] } }),
  W({ id: 'star-hammer', name: 'Búa Sao Băng', cat: 'melee', rarity: 'mythical', mode: 'melee', dmg: 45, rate: 1.2, range: 2.8, mag: 0, reserve: 0, reload: 0, mob: 86, attrs: ['area', 'knockback', 'lifesteal'],
    look: { pal: ['#3b3a7a', '#ffc93d', '#ff4fd8', '#1c1b40'], body: 'hammer', deco: ['stars', 'gems', 'wings'] } }),

  // ---------------- Special ----------------
  W({ id: 'rod', name: 'Gậy Sét', cat: 'special', rarity: 'common', price: 0, mode: 'bolt', dmg: 22, rate: 0.8, range: 12, mag: 0, reserve: 0, reload: 0, mob: 92, attrs: ['stun', 'chain'], stunS: 2, chain: 1,
    look: { pal: ['#6b4a2b', '#ffe14d', '#fff3a0', '#3a2414'], body: 'staff', deco: ['orb'] } }),
  W({ id: 'bubble-wand', name: 'Đũa Bong Bóng', cat: 'special', rarity: 'common', mode: 'shotgun', pellets: 5, spread: 0.22, dmg: 7, rate: 1.6, range: 14, mag: 10, reserve: 60, reload: 1.4, mob: 90, attrs: ['slow'],
    look: { pal: ['#ff8fc8', '#4df5ff', '#bff6ff', '#b0306f'], body: 'wand', deco: ['bubbles'] } }),
  W({ id: 'water-gun', name: 'Súng Nước Mùa Hè', cat: 'special', rarity: 'uncommon', mode: 'beam', dmg: 18, rate: 10, range: 16, mag: 80, reserve: 240, reload: 1.8, mob: 86, attrs: ['knockback', 'slow'],
    look: { pal: ['#ffb000', '#4da3ff', '#bff6ff', '#2b6fb3'], body: 'blaster', barrel: 6, mag: 'tank', deco: ['drops'] } }),
  W({ id: 'firework-tube', name: 'Ống Pháo Hoa', cat: 'special', rarity: 'rare', mode: 'rocket', dmg: 38, radius: 3.2, rate: 1.0, range: 50, mag: 5, reserve: 25, reload: 2.0, mob: 82, attrs: ['area', 'burning'], rocketSpeed: 30,
    look: { pal: ['#e5322d', '#ffe14d', '#ffb347', '#5a1515'], body: 'tube', barrel: 6, deco: ['stars', 'stripes'] } }),
  W({ id: 'laser-pointer', name: 'Bút Laser Mèo', cat: 'special', rarity: 'rare', mode: 'beam', dmg: 30, rate: 10, range: 26, mag: 60, reserve: 180, reload: 1.8, mob: 90, attrs: ['burning'],
    look: { pal: ['#e7e3ff', '#ff3f3f', '#ff5d5d', '#55606b'], body: 'pen', deco: ['paw'] } }),
  W({ id: 'tesla-coil', name: 'Cuộn Tesla', cat: 'special', rarity: 'epic', mode: 'bolt', dmg: 26, rate: 1.1, range: 16, mag: 12, reserve: 48, reload: 1.8, mob: 84, attrs: ['chain', 'stun'], chain: 3, stunS: 0.8,
    look: { pal: ['#2b2f36', '#b87333', '#7ce8ff', '#55606b'], body: 'blaster', barrel: 5, mag: 'box', deco: ['coils'] } }),
  W({ id: 'slime-cannon', name: 'Pháo Thạch Nhờn', cat: 'special', rarity: 'epic', mode: 'rocket', dmg: 32, radius: 3.8, rate: 0.9, range: 44, mag: 4, reserve: 20, reload: 2.1, mob: 80, attrs: ['area', 'poison'], rocketSpeed: 26,
    look: { pal: ['#7a5cff', '#7cff6b', '#7cff6b', '#2f2a44'], body: 'tube', barrel: 5, mag: 'tank', deco: ['goo'] } }),
  W({ id: 'snow-globe', name: 'Quả Cầu Tuyết', cat: 'special', rarity: 'legendary', mode: 'shotgun', pellets: 7, spread: 0.18, dmg: 11, rate: 1.4, range: 18, mag: 8, reserve: 48, reload: 1.8, mob: 86, attrs: ['slow', 'stun'], stunS: 0.6,
    look: { pal: ['#d7263d', '#ffffff', '#bff6ff', '#5a1515'], body: 'blaster', barrel: 4, mag: 'globe', deco: ['snow'] } }),
  W({ id: 'rainbow-beam', name: 'Tia Cầu Vồng', cat: 'special', rarity: 'legendary', mode: 'beam', dmg: 34, rate: 10, range: 22, mag: 70, reserve: 210, reload: 1.8, mob: 86, attrs: ['lifesteal'],
    look: { pal: ['#ffffff', '#ff4fd8', '#4df5ff', '#8a8fa8'], body: 'blaster', barrel: 6, mag: 'tank', deco: ['rainbow'] } }),
  W({ id: 'cosmic-rod', name: 'Gậy Thiên Hà', cat: 'special', rarity: 'mythical', mode: 'bolt', dmg: 34, rate: 1.0, range: 18, mag: 0, reserve: 0, reload: 0, mob: 90, attrs: ['chain', 'stun'], chain: 4, stunS: 1.5,
    look: { pal: ['#1c1b40', '#ff4fd8', '#b9a8ff', '#3b3a7a'], body: 'staff', deco: ['orb', 'stars'] } }),

  // ---------------- Sniper ----------------
  W({ id: 'hawk-eye', name: 'Mắt Diều Hâu', cat: 'sniper', rarity: 'uncommon', mode: 'single', dmg: 60, rate: 0.9, range: 90, mag: 5, reserve: 25, reload: 2.2, mob: 60, attrs: ['piercing'], scope: 4,
    look: { pal: ['#2b2f36', '#c98b5a', '#bff6ff', '#55606b'], body: 'sniper', barrel: 13, stock: 'solid', mag: 'box', scope: 'long', deco: ['feather'] } }),
  W({ id: 'full-charge', name: 'Nạp Đầy Rồi Bắn', cat: 'sniper', rarity: 'epic', mode: 'charge', chargeS: 1.2, dmg: 90, rate: 0.7, range: 85, mag: 4, reserve: 20, reload: 2.4, mob: 58, attrs: ['burning'], scope: 4,
    look: { pal: ['#ff944d', '#2b2f36', '#ffe14d', '#5a3b26'], body: 'sniper', barrel: 12, stock: 'skeleton', mag: 'tank', scope: 'long', deco: ['coils'] } }),
  W({ id: 'bamboo-sniper', name: 'Ống Trúc Bắn Tỉa', cat: 'sniper', rarity: 'common', mode: 'single', dmg: 50, rate: 0.9, range: 80, mag: 5, reserve: 25, reload: 2.3, mob: 64, attrs: [], scope: 3,
    look: { pal: ['#8bc34a', '#d9b26b', '#e6ffb0', '#3e6b1f'], body: 'sniper', barrel: 13, stock: 'solid', mag: 'box', scope: 'long', deco: ['nodes'] } }),
  W({ id: 'owl-scope', name: 'Cú Mèo Đêm', cat: 'sniper', rarity: 'uncommon', mode: 'single', dmg: 56, rate: 1.0, range: 90, mag: 6, reserve: 30, reload: 2.1, mob: 62, attrs: [], scope: 5,
    look: { pal: ['#6b4a2b', '#ffc93d', '#fff3a0', '#3a2414'], body: 'sniper', barrel: 12, stock: 'solid', mag: 'box', scope: 'owl', deco: ['feather'] } }),
  W({ id: 'jungle-crossbow', name: 'Nỏ Mèo Rừng', cat: 'sniper', rarity: 'rare', mode: 'single', dmg: 62, rate: 1.0, range: 70, mag: 1, reserve: 30, reload: 0.9, mob: 70, attrs: ['bleeding'], scope: 3,
    look: { pal: ['#5a3b26', '#3fa34d', '#c6ff7a', '#2b1b10'], body: 'crossbow', barrel: 6, stock: 'solid', scope: 'short', deco: ['leaf'] } }),
  W({ id: 'frost-lance', name: 'Giáo Băng', cat: 'sniper', rarity: 'rare', mode: 'charge', chargeS: 1.0, dmg: 80, rate: 0.8, range: 80, mag: 5, reserve: 25, reload: 2.2, mob: 60, attrs: ['slow'], scope: 4,
    look: { pal: ['#bff6ff', '#4da3ff', '#ffffff', '#5aa0c8'], body: 'sniper', barrel: 13, stock: 'skeleton', mag: 'box', scope: 'long', deco: ['crystal'] } }),
  W({ id: 'rail-catcher', name: 'Súng Ray Bắt Cá', cat: 'sniper', rarity: 'epic', mode: 'charge', chargeS: 1.3, dmg: 110, rate: 0.6, range: 95, mag: 3, reserve: 15, reload: 2.5, mob: 56, attrs: ['piercing'], scope: 6,
    look: { pal: ['#1d6f7a', '#ffb347', '#4df5ff', '#123f45'], body: 'rail', barrel: 13, stock: 'skeleton', mag: 'tank', scope: 'long', deco: ['coils', 'fish'] } }),
  W({ id: 'lotus-longshot', name: 'Sen Hồng Tầm Xa', cat: 'sniper', rarity: 'legendary', mode: 'single', dmg: 85, rate: 0.9, range: 100, mag: 6, reserve: 30, reload: 2.0, mob: 60, attrs: ['piercing', 'ricochet'], scope: 6,
    look: { pal: ['#ff8fc8', '#3fa34d', '#fff3a0', '#b0306f'], body: 'sniper', barrel: 13, stock: 'skeleton', mag: 'box', scope: 'owl', deco: ['flower', 'gems'] } }),
  W({ id: 'storm-eye', name: 'Mắt Bão', cat: 'sniper', rarity: 'legendary', mode: 'burst', burst: 3, dmg: 40, rate: 1.2, range: 90, mag: 9, reserve: 45, reload: 2.2, mob: 58, attrs: ['stun'], stunS: 0.7, scope: 5,
    look: { pal: ['#55606b', '#4df5ff', '#bff6ff', '#2b2f36'], body: 'rail', barrel: 12, stock: 'solid', mag: 'box', scope: 'long', deco: ['bolt'] } }),
  W({ id: 'dragon-sniper', name: 'Rồng Thiêng', cat: 'sniper', rarity: 'mythical', mode: 'charge', chargeS: 1.1, dmg: 140, rate: 0.6, range: 110, mag: 4, reserve: 20, reload: 2.3, mob: 58, attrs: ['burning', 'piercing'], scope: 8,
    look: { pal: ['#d7263d', '#ffc93d', '#ffb347', '#3a1515'], body: 'sniper', barrel: 13, stock: 'solid', mag: 'drum', scope: 'long', deco: ['scales', 'fangs', 'gems'] } }),

  // ---------------- Heavy ----------------
  W({ id: 'shark-cannon', name: 'Pháo Cá Mập', cat: 'heavy', rarity: 'rare', mode: 'rocket', dmg: 70, radius: 4.5, rate: 0.6, range: 60, mag: 3, reserve: 12, reload: 2.6, mob: 52, attrs: ['area', 'knockback'], rocketSpeed: 34,
    look: { pal: ['#5d8fd6', '#ffffff', '#ff5d73', '#2b4a7a'], body: 'launcher', barrel: 6, deco: ['teeth', 'fin'] } }),
  W({ id: 'windmill', name: 'Cối Xay Gió', cat: 'heavy', rarity: 'rare', mode: 'automatic', dmg: 6, rate: 16, range: 30, mag: 90, reserve: 270, reload: 3.0, mob: 50, attrs: [], spinUpS: 0.35,
    look: { pal: ['#c9a227', '#2b2f36', '#fff3a0', '#5a4a12'], body: 'gatling', barrel: 8, mag: 'drum', deco: ['blades'] } }),
  W({ id: 'ice-beam', name: 'Tia Kem Lạnh', cat: 'heavy', rarity: 'epic', mode: 'beam', dmg: 28, rate: 10, range: 18, mag: 60, reserve: 180, reload: 2.2, mob: 54, attrs: ['slow'],
    look: { pal: ['#7ce8ff', '#ff8fc8', '#ffffff', '#2b6f8a'], body: 'cannon', barrel: 5, mag: 'tank', deco: ['cone'] } }),
  W({ id: 'durian-mortar', name: 'Cối Sầu Riêng', cat: 'heavy', rarity: 'common', mode: 'rocket', dmg: 50, radius: 4, rate: 0.7, range: 45, mag: 3, reserve: 12, reload: 2.6, mob: 52, attrs: ['area', 'poison'], rocketSpeed: 24,
    look: { pal: ['#9bbd3a', '#ffd166', '#e6ff7a', '#4a5a1a'], body: 'launcher', barrel: 5, deco: ['spikes'] } }),
  W({ id: 'rice-gatling', name: 'Nồi Cơm Liên Thanh', cat: 'heavy', rarity: 'uncommon', mode: 'automatic', dmg: 7, rate: 15, range: 30, mag: 100, reserve: 300, reload: 3.0, mob: 50, attrs: [], spinUpS: 0.5,
    look: { pal: ['#f4f1ea', '#ff5d73', '#ffe9a3', '#8a8f99'], body: 'gatling', barrel: 7, mag: 'pot', deco: ['steam'] } }),
  W({ id: 'dragon-breath', name: 'Rồng Phun Lửa', cat: 'heavy', rarity: 'rare', mode: 'beam', dmg: 32, rate: 10, range: 14, mag: 70, reserve: 210, reload: 2.4, mob: 54, attrs: ['burning'],
    look: { pal: ['#3fa34d', '#ffc93d', '#ff944d', '#1f4a24'], body: 'cannon', barrel: 5, mag: 'tank', deco: ['fangs', 'flames', 'wings'] } }),
  W({ id: 'bee-swarm', name: 'Bầy Ong Tên Lửa', cat: 'heavy', rarity: 'epic', mode: 'rocket', dmg: 42, radius: 3, rate: 1.4, range: 55, mag: 6, reserve: 24, reload: 2.4, mob: 54, attrs: ['area', 'homing'], rocketSpeed: 22,
    look: { pal: ['#ffc93d', '#1d1b2a', '#fff3a0', '#5a4a12'], body: 'pod', barrel: 4, deco: ['stripes', 'wings'] } }),
  W({ id: 'storm-minigun', name: 'Minigun Sấm Sét', cat: 'heavy', rarity: 'legendary', mode: 'automatic', dmg: 9, rate: 18, range: 34, mag: 120, reserve: 360, reload: 3.0, mob: 48, attrs: ['ricochet'], spinUpS: 0.4,
    look: { pal: ['#2b2f36', '#4df5ff', '#bff6ff', '#55606b'], body: 'gatling', barrel: 9, mag: 'drum', deco: ['bolt', 'coils'] } }),
  W({ id: 'volcano', name: 'Núi Lửa Di Động', cat: 'heavy', rarity: 'legendary', mode: 'rocket', dmg: 85, radius: 5.5, rate: 0.5, range: 60, mag: 3, reserve: 12, reload: 2.8, mob: 48, attrs: ['area', 'burning'], rocketSpeed: 28,
    look: { pal: ['#4a3a34', '#ff5d2d', '#ffb347', '#24180f'], body: 'launcher', barrel: 6, mag: 'tank', deco: ['lava'] } }),
  W({ id: 'comet-cannon', name: 'Pháo Sao Chổi', cat: 'heavy', rarity: 'mythical', mode: 'rocket', dmg: 95, radius: 5, rate: 0.7, range: 70, mag: 4, reserve: 16, reload: 2.6, mob: 52, attrs: ['area', 'homing', 'knockback'], rocketSpeed: 30,
    look: { pal: ['#1c1b40', '#ff4fd8', '#4df5ff', '#3b3a7a'], body: 'launcher', barrel: 7, mag: 'globe', deco: ['stars', 'rainbow', 'gems', 'sparks'] } }),
];

export function priceFor(w) {
  if (typeof w.price === 'number') return w.price;
  return Math.round((RARITY_PRICE[w.rarity] * CAT_PRICE[w.cat]) / 50) * 50;
}

export const ARSENAL = RAW.map((w) => ({ ...w, price: priceFor(w), color: w.look.pal[0] }));

/** Which vendor sells it: the park lantern kiosk (Common-Rare, no Heavy) or the pier tent (Epic+ and Heavy). */
export function vendorFor(w) {
  if (w.price <= 0) return null;
  const tier = RARITIES.indexOf(w.rarity);
  return w.cat === 'heavy' || tier >= RARITIES.indexOf('epic') ? 'pier' : 'park';
}
