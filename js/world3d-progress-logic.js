// V_72: the city book. What the player has done, and the goals built on it. Pure rules: no DOM, no Three.js.
//
// A system reports with `world.note(stat, value)`; the world buffers and calls `noteStat` here. Three kinds
// of stat: `sum` adds up, `max` keeps the best, `set` collects different ids (districts, rooms, cars).
// A later round adds its stats to STATS and its goals to GOALS: nothing else has to change.

const sum = { kind: 'sum' };
const max = { kind: 'max' };
const set = { kind: 'set' };

/** Every stat the book keeps. A Map, because saves and callers look names up in it. */
export const STATS = new Map(Object.entries({
  // getting around, in metres
  drive: sum, walk: sum, fly: sum, sail: sum, glide: sum, swim: sum, height: max,
  // driving
  drift: sum, driftBest: max, stunts: sum, jumpBest: max, laps: sum, courses: sum, stars: max, honks: sum, cars: set, owned: max,
  // V_91: the kitchen
  cooked: sum, cookStars: max, pours: sum, bowls: sum, kitchenTools: max,
  smooth: max, valets: sum, boosts: sum, trapBest: max, zoneBest: max,
  // work and money
  tasks: sum, fares: sum, busFares: sum, busStops: set, fares5: sum, work: sum, games: sum, perfect: sum, events: sum, wallet: max, spent: sum,
  // finding things
  songs: sum, songStars: max, boards: max, storm: sum, snacks: sum, scenic: set, districts: set, rooms: set, landmarks: max, beacons: max, luckyCats: max, fishKinds: max, critterKinds: max,
  fish: sum, fishBig: max, orders: sum, dishes: set, photos: sum, weathers: set,
  // fun and people
  weeks: sum, album: max, goals: sum, balloons: sum, ducks: sum, buffalo: sum, monkey: sum, fireworks: sum, sits: sum, sleeps: sum, catVisits: sum, hats: set, friends: max, days: max,
  // V_98: party games
  parties: sum, partyWins: sum, partyKinds: set,
  // V_102: the neighbours
  favours: sum, hearts: max,
  // V_107: the camera studio
  poses: set, frames: set, crowdPics: sum, friendPics: sum, timerPics: sum, clips: sum, themes: sum,
  // V_104: the stories
  stories: max, endings: max,
  // V_116: a home of your own, and friends in it
  homes: max, homePieces: max, homeGuests: sum, homeVisits: sum, homeCat: sum, phrases: set,
  // V_118: the sidewalk tables
  tableGames: sum, oaqWins: sum, oaqBest: max, caroWins: sum, tableHard: sum, tableFriends: sum, cardsWins: sum, cardsBombs: sum,
  // V_101: the fair
  cans: sum, canStreak: max,
  // V_97: rescue shifts
  rescues: sum, rescueBest: max,
  // V_96: Noel
  noelGifts: max, noelDrops: sum, noelRuns: sum, snowballs: sum, noelShow: sum, carols: sum, carolStars: max,
  // V_112: Tết
  tetDances: sum, tetStars: max, tetDuos: sum, tetCakes: sum, tetWishes: max, tetEnvelopes: max, tetWords: max, tetCustoms: max, tetNights: sum,
  // trouble
  props: sum, wrecks: sum, kos: sum, wanted: max, deaths: sum,
}));

/** How many different ids one `set` stat may hold (a hand-made save cannot grow it forever). */
export const SET_CAP = 80;
const NUM_CAP = 1e9;
const ID_RE = /^[\w-]{1,40}$/;

export const GOAL_GROUPS = [
  { id: 'drive', name: '🚗 Lái xe' },
  { id: 'explore', name: '🗺️ Khám phá' },
  { id: 'work', name: '💼 Làm ăn' },
  { id: 'fun', name: '🎈 Vui chơi' },
  { id: 'trouble', name: '🚨 Quậy phá' },
  { id: 'secret', name: '❔ Bí mật' },
];

const km = (m) => (m >= 1000 ? `${+(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
const FORMATS = { km, kmh: (v) => `${Math.round(v)} km/h`, m: (v) => `${Math.round(v)} m`, cm: (v) => `${Math.round(v)} cm`, cash: (v) => `💵 ${Math.round(v)}` };

/**
 * A goal has steps, each a value of its stat. `cash` pays once per step. `title` comes with the last step.
 * `secret` goals show only their hint until the first step is done.
 */
export const GOALS = [
  // Lái xe
  { id: 'road', group: 'drive', icon: '🛣️', name: 'Đường xa không ngại', stat: 'drive', steps: [1000, 10000, 42195, 150000], cash: [50, 150, 400, 1000], unit: 'km', title: 'Bác Tài Xuyên Phố' },
  { id: 'drift', group: 'drive', icon: '💨', name: 'Cháy lốp', stat: 'drift', steps: [500, 5000, 25000], cash: [100, 250, 600], title: 'Vua Cháy Lốp' },
  { id: 'drift-best', group: 'drive', icon: '🌀', name: 'Một cú drift để đời', stat: 'driftBest', steps: [150, 400, 900], cash: [100, 250, 500] },
  { id: 'boost', group: 'drive', icon: '💫', name: 'Nhả drift là vọt', stat: 'boosts', steps: [5, 50, 300], cash: [100, 250, 700], title: 'Trùm Vọt Cua' },
  { id: 'trap', group: 'drive', icon: '📸', name: 'Phạt nguội cũng cười', stat: 'trapBest', steps: [90, 130, 165], cash: [50, 200, 500], unit: 'kmh' },
  { id: 'zone', group: 'drive', icon: '🎯', name: 'Vẽ vòng tròn', stat: 'zoneBest', steps: [150, 400, 800], cash: [100, 250, 600] },
  { id: 'stunt', group: 'drive', icon: '🚀', name: 'Bánh không chạm đất', stat: 'stunts', steps: [1, 10, 50], cash: [50, 200, 500], title: 'Phi Công Xe Máy' },
  { id: 'jump', group: 'drive', icon: '📏', name: 'Nhảy xa', stat: 'jumpBest', steps: [15, 30, 45], cash: [100, 200, 400], unit: 'm' },
  { id: 'garage', group: 'drive', icon: '🔑', name: 'Xe nào cũng lái', stat: 'cars', steps: [3, 12, 30], cash: [100, 300, 800], title: 'Nhà Sưu Tầm Chìa Khóa' },
  { id: 'owner', group: 'drive', icon: '🏠', name: 'Ga-ra nhà mình', stat: 'owned', steps: [1, 4, 12], cash: [100, 400, 2000], title: 'Chủ Ga-ra' },
  { id: 'smooth', group: 'drive', icon: '🍃', name: 'Êm như ru', stat: 'smooth', steps: [500, 2000, 6000], cash: [100, 250, 700], unit: 'km', title: 'Tay Lái Lụa' },
  { id: 'valet', group: 'drive', icon: '📲', name: 'Xe ơi, ra đây!', stat: 'valets', steps: [1, 10], cash: [50, 200] },
  { id: 'laps', group: 'drive', icon: '🏁', name: 'Ôm cua Sân Đua', stat: 'laps', steps: [1, 10, 40], cash: [100, 250, 600] },
  { id: 'honk', group: 'drive', icon: '📯', name: 'Bóp còi cho vui', stat: 'honks', steps: [10, 100], cash: [50, 150] },
  { id: 'fly', group: 'drive', icon: '🚁', name: 'Đường hàng không', stat: 'fly', steps: [1000, 10000, 50000], cash: [100, 250, 600], unit: 'km' },
  { id: 'sail', group: 'drive', icon: '⛵', name: 'Ra khơi', stat: 'sail', steps: [500, 5000, 20000], cash: [100, 250, 500], unit: 'km' },
  // Khám phá
  { id: 'districts', group: 'explore', icon: '🏙️', name: 'Đi khắp các quận', stat: 'districts', steps: [4, 10, 20], cash: [100, 250, 600], title: 'Thổ Địa Mèowami' },
  { id: 'beacons', group: 'explore', icon: '📡', name: 'Bật hết các Trụ', stat: 'beacons', steps: [1, 10, 20], cash: [50, 250, 800] },
  { id: 'landmarks', group: 'explore', icon: '📍', name: 'Check-in địa danh', stat: 'landmarks', steps: [3, 8, 12], cash: [50, 150, 400] },
  { id: 'cats', group: 'explore', icon: '🐱', name: 'Mèo Thần Tài', stat: 'luckyCats', steps: [1, 8, 16], cash: [50, 300, 1000], title: 'Bạn Của Mèo' },
  { id: 'rooms', group: 'explore', icon: '🚪', name: 'Vào nhà người ta chơi', stat: 'rooms', steps: [5, 25, 80], cash: [100, 300, 900], title: 'Khách Không Mời' },
  { id: 'walk', group: 'explore', icon: '👟', name: 'Mòn dép', stat: 'walk', steps: [1000, 10000, 42195], cash: [50, 200, 600], unit: 'km' },
  { id: 'glide', group: 'explore', icon: '🪂', name: 'Rơi có phong cách', stat: 'glide', steps: [100, 1500, 8000], cash: [100, 200, 500], unit: 'km' },
  { id: 'height', group: 'explore', icon: '⛰️', name: 'Nhìn xuống thành phố', stat: 'height', steps: [22, 60, 100], cash: [50, 150, 300], unit: 'm' },
  { id: 'fish-kinds', group: 'explore', icon: '🐟', name: 'Đủ loại cá', stat: 'fishKinds', steps: [3, 8, 14, 20], cash: [100, 200, 400, 1000], title: 'Ngư Ông Sáp Màu' },
  { id: 'stars', group: 'drive', icon: '⭐', name: 'Thợ săn sao', stat: 'stars', steps: [3, 12, 24, 72], cash: [150, 500, 1500, 5000], title: 'Bá Chủ 72 Sao' },
  { id: 'boards', group: 'explore', icon: '🪧', name: 'Phá bảng gỗ', stat: 'boards', steps: [1, 10, 20, 30], cash: [50, 200, 400, 1200], title: 'Thợ Phá Bảng' },
  { id: 'market', group: 'explore', icon: '🏮', name: 'Ăn sập Chợ Đêm', stat: 'dishes', steps: [1, 6, 14], cash: [50, 200, 700], title: 'Trùm Ăn Đêm' },
  { id: 'snacks', group: 'explore', icon: '🧋', name: 'Trà sữa vỉa hè', stat: 'snacks', steps: [1, 10, 40], cash: [50, 150, 400] },
  { id: 'storm', group: 'explore', icon: '⛈️', name: 'Đội bão ra đường', stat: 'storm', steps: [1, 5], cash: [150, 500], unit: 'phút' },
  { id: 'bus-tour', group: 'explore', icon: '🚏', name: 'Một vòng xe buýt', stat: 'busStops', steps: [3, 10], cash: [50, 300] },
  { id: 'scenic', group: 'explore', icon: '🎡', name: 'Ngồi ngắm cảnh', stat: 'scenic', steps: [1, 4], cash: [50, 250] },
  { id: 'critters', group: 'explore', icon: '🦋', name: 'Nhà côn trùng học', stat: 'critterKinds', steps: [3, 6, 10], cash: [100, 200, 600] },
  // Làm ăn
  { id: 'tasks', group: 'work', icon: '📋', name: 'Việc gì cũng nhận', stat: 'tasks', steps: [1, 10, 50, 150], cash: [50, 200, 600, 1500], title: 'Siêu Nhân Chạy Việc' },
  { id: 'fares', group: 'work', icon: '🚕', name: 'Chạy taxi', stat: 'fares', steps: [1, 10, 50], cash: [50, 250, 800] },
  { id: 'bus', group: 'work', icon: '🚌', name: 'Bác tài xe buýt', stat: 'busFares', steps: [3, 30, 120], cash: [100, 300, 900], title: 'Bác Tài Số Một' },
  { id: 'orders', group: 'work', icon: '🧊', name: 'Mối ruột của vựa cá', stat: 'orders', steps: [1, 10, 40], cash: [100, 300, 900] },
  { id: 'fares5', group: 'work', icon: '⭐', name: 'Khách chấm 5 sao', stat: 'fares5', steps: [1, 10, 30], cash: [100, 300, 900], title: 'Tài Xế 5 Sao' },
  { id: 'work', group: 'work', icon: '🧹', name: 'Phụ việc khắp phố', stat: 'work', steps: [3, 20, 80], cash: [50, 200, 500] },
  { id: 'perfect', group: 'work', icon: '🎯', name: 'Canh chuẩn không trượt', stat: 'perfect', steps: [1, 10, 40], cash: [50, 200, 600] },
  { id: 'wallet', group: 'work', icon: '💰', name: 'Ví dày', stat: 'wallet', steps: [2000, 10000, 50000], cash: [100, 300, 1000], unit: 'cash', title: 'Đại Gia Bút Sáp' },
  { id: 'spent', group: 'work', icon: '🛍️', name: 'Tiền là phải tiêu', stat: 'spent', steps: [500, 5000, 50000], cash: [50, 200, 800], unit: 'cash' },
  // Vui chơi
  { id: 'events', group: 'fun', icon: '🪩', name: 'Phố có biến', stat: 'events', steps: [1, 10, 30], cash: [50, 200, 500] },
  { id: 'soccer', group: 'fun', icon: '⚽', name: 'Chân sút Mèowami', stat: 'goals', steps: [1, 10, 50], cash: [50, 150, 500], title: 'Vua Phá Lưới' },
  { id: 'balloons', group: 'fun', icon: '🎈', name: 'Bụp bóng quà', stat: 'balloons', steps: [1, 10, 40], cash: [50, 150, 400] },
  { id: 'fireworks', group: 'fun', icon: '🎆', name: 'Pháo hoa', stat: 'fireworks', steps: [1, 15], cash: [50, 150] },
  { id: 'photos', group: 'fun', icon: '📸', name: 'Sống ảo', stat: 'photos', steps: [1, 15, 60], cash: [50, 150, 400] },
  { id: 'album', group: 'fun', icon: '🖼️', name: 'Đầy cuốn album', stat: 'album', steps: [5, 12, 26], cash: [200, 500, 1500], title: 'Phó Nháy Mèowami' },
  { id: 'poses', group: 'fun', icon: '🕺', name: 'Đủ tám dáng', stat: 'poses', steps: [1, 4, 8], cash: [50, 100, 300], title: 'Người Mẫu Vỉa Hè' },
  { id: 'photo-frames', group: 'fun', icon: '🎴', name: 'Đóng khung', stat: 'frames', steps: [1, 5], cash: [50, 250] },
  { id: 'crowd-pics', group: 'fun', icon: '🙋', name: 'Chụp cả xóm', stat: 'crowdPics', steps: [1, 12], cash: [50, 300] },
  { id: 'friend-pics', group: 'fun', icon: '🫶', name: 'Ảnh chung với bạn', stat: 'friendPics', steps: [1, 8], cash: [100, 300] },
  { id: 'timer-pics', group: 'fun', icon: '⏱️', name: 'Hẹn giờ', stat: 'timerPics', steps: [1, 8], cash: [50, 150] },
  { id: 'themes', group: 'fun', icon: '🗓️', name: 'Đúng đề tài tuần', stat: 'themes', steps: [1, 4, 12], cash: [100, 400, 1200], title: 'Nhiếp Ảnh Gia Tuần' }, // V_110
  { id: 'clips', group: 'fun', icon: '🎬', name: 'Đạo diễn mười giây', stat: 'clips', steps: [1, 10], cash: [50, 300], title: 'Đạo Diễn Mèowami' },
  { id: 'weeks', group: 'fun', icon: '🗓️', name: 'Trọn ba việc trong tuần', stat: 'weeks', steps: [1, 4, 12], cash: [100, 400, 1500], title: 'Tuần Nào Cũng Xong' },
  { id: 'cook', group: 'work', icon: '🍳', name: 'Ra món!', stat: 'cooked', steps: [10, 100, 500], cash: [50, 300, 1000], title: 'Đầu Bếp Phố' },
  { id: 'cook-stars', group: 'work', icon: '⭐', name: 'Ba bếp ba sao', stat: 'cookStars', steps: [1, 5, 9], cash: [50, 250, 1000], title: 'Bếp Trưởng' },
  { id: 'pours', group: 'work', icon: '🥣', name: 'Chan vừa tay', stat: 'pours', steps: [5, 50, 250], cash: [50, 200, 600] },
  { id: 'bowls', group: 'work', icon: '🛵', name: 'Không đổ giọt nào', stat: 'bowls', steps: [1, 10, 40], cash: [50, 250, 800], title: 'Ship Thần Tốc' },
  { id: 'kitchen-tools', group: 'work', icon: '🔪', name: 'Sắm đồ nghề', stat: 'kitchenTools', steps: [1, 9], cash: [50, 600] },
  { id: 'songs', group: 'fun', icon: '🎤', name: 'Hát karaoke', stat: 'songs', steps: [1, 10], cash: [50, 300] },
  { id: 'song-stars', group: 'fun', icon: '🌟', name: 'Sao karaoke', stat: 'songStars', steps: [3, 9, 18], cash: [100, 300, 1000], title: 'Ca Sĩ Mèowami' },
  { id: 'ducks', group: 'fun', icon: '🦆', name: 'Nhường đường cho vịt', stat: 'ducks', steps: [1, 8], cash: [100, 400] },
  { id: 'buffalo', group: 'fun', icon: '🐃', name: 'Mục đồng', stat: 'buffalo', steps: [200, 3000], cash: [100, 400], unit: 'km', title: 'Mục Đồng Mèowami' },
  { id: 'cat-visits', group: 'fun', icon: '😻', name: 'Mèo tới chơi', stat: 'catVisits', steps: [1, 10], cash: [50, 200] },
  { id: 'big-fish', group: 'fun', icon: '🐋', name: 'Cá to nhất', stat: 'fishBig', steps: [40, 80, 120], cash: [100, 200, 400], unit: 'cm' },
  { id: 'days', group: 'fun', icon: '🔥', name: 'Ngày nào cũng ghé', stat: 'days', steps: [3, 7], cash: [150, 400] },
  { id: 'friends', group: 'fun', icon: '🤝', name: 'Chơi chung mới vui', stat: 'friends', steps: [1, 3], cash: [150, 400] },
  { id: 'parties', group: 'fun', icon: '🎮', name: 'Chơi chung một trò', stat: 'parties', steps: [1, 10, 40], cash: [100, 300, 800] },
  { id: 'party-wins', group: 'fun', icon: '🥇', name: 'Đứng nhất bục', stat: 'partyWins', steps: [1, 8, 25], cash: [100, 400, 1000], title: 'Trùm Trò Chơi' },
  { id: 'party-kinds', group: 'fun', icon: '🎲', name: 'Trò nào cũng thử', stat: 'partyKinds', steps: [2, 4], cash: [150, 500], title: 'Hội Trưởng Hội Chơi' },
  { id: 'cans', group: 'fun', icon: '🥫', name: 'Bắn lon hội chợ', stat: 'cans', steps: [10, 100, 500], cash: [50, 200, 600], title: 'Xạ Thủ Hội Chợ' },
  { id: 'favours', group: 'fun', icon: '🏘️', name: 'Giúp hàng xóm', stat: 'favours', steps: [1, 12, 50], cash: [50, 300, 900], title: 'Hàng Xóm Quốc Dân' },
  { id: 'hearts', group: 'fun', icon: '❤️', name: 'Đi đâu cũng có người quen', stat: 'hearts', steps: [3, 20, 60], cash: [100, 400, 1500], title: 'Cả Phố Thương' },
  { id: 'stories', group: 'fun', icon: '📖', name: 'Chuyện trong phố', stat: 'stories', steps: [1, 2, 4], cash: [100, 200, 600], title: 'Người Kể Chuyện' },
  { id: 'endings', group: 'fun', icon: '🔀', name: 'Mỗi chuyện hai kết', stat: 'endings', steps: [2, 5, 8], cash: [100, 300, 1000] },
  { id: 'can-streak', group: 'fun', icon: '🎯', name: 'Phát nào trúng phát đó', stat: 'canStreak', steps: [5, 15, 30], cash: [50, 200, 500] },
  { id: 'rescues', group: 'work', icon: '🚨', name: 'Cứu người, dập lửa', stat: 'rescues', steps: [3, 15, 50], cash: [100, 300, 1000], title: 'Anh Hùng Đường Phố' },
  { id: 'rescue-best', group: 'work', icon: '🏅', name: 'Ca trực đủ 9 sao', stat: 'rescueBest', steps: [6, 9], cash: [100, 400] },
  { id: 'noel-gifts', group: 'explore', icon: '🎁', name: 'Quà trên mái nhà', stat: 'noelGifts', steps: [1, 10, 20], cash: [50, 300, 1000], title: 'Trợ Lý Ông Già Noel' },
  { id: 'noel-drops', group: 'work', icon: '🛵', name: 'Ném quà trúng cửa', stat: 'noelDrops', steps: [8, 40], cash: [100, 400] },
  { id: 'noel-runs', group: 'work', icon: '🎅', name: 'Giao đủ tám món', stat: 'noelRuns', steps: [1, 5], cash: [100, 500], title: 'Ông Già Noel Xe Máy' },
  { id: 'snowballs', group: 'fun', icon: '☃️', name: 'Chọi tuyết giữa Sài Gòn', stat: 'snowballs', steps: [5, 50], cash: [50, 200] },
  { id: 'noel-show', group: 'fun', icon: '🔔', name: 'Đón nửa đêm', stat: 'noelShow', steps: [1], cash: [150] },
  { id: 'carols', group: 'fun', icon: '🎶', name: 'Chỉ huy ca đoàn mèo', stat: 'carolStars', steps: [3, 9, 18], cash: [100, 300, 1000], title: 'Nhạc Trưởng Mèo' },
  { id: 'tet-envelopes', group: 'explore', icon: '🧧', name: 'Lì xì giấu khắp phố', stat: 'tetEnvelopes', steps: [1, 6, 12], cash: [68, 268, 868], title: 'Thần Tài Đi Bộ' },
  { id: 'tet-dances', group: 'fun', icon: '🦁', name: 'Múa lân trên cột', stat: 'tetStars', steps: [3, 9, 18], cash: [100, 300, 1000], title: 'Vua Lân Mèo' },
  { id: 'tet-duos', group: 'fun', icon: '🥁', name: 'Hai người một con lân', stat: 'tetDuos', steps: [1, 5], cash: [150, 400] },
  { id: 'tet-cakes', group: 'work', icon: '🟩', name: 'Gói bánh ngày Tết', stat: 'tetCakes', steps: [5, 40], cash: [100, 400], title: 'Nghệ Nhân Bánh Chưng' },
  { id: 'tet-wishes', group: 'fun', icon: '💬', name: 'Đi chúc Tết cả xóm', stat: 'tetWishes', steps: [3, 12], cash: [100, 500] },
  { id: 'tet-words', group: 'fun', icon: '🖌️', name: 'Đủ sáu chữ ông đồ', stat: 'tetWords', steps: [1, 6], cash: [50, 300] },
  { id: 'tet-customs', group: 'fun', icon: '🏮', name: 'Ăn Tết cho đủ lệ', stat: 'tetCustoms', steps: [1, 6], cash: [100, 500], title: 'Người Giữ Tết' },
  { id: 'tet-nights', group: 'fun', icon: '🎆', name: 'Đón giao thừa', stat: 'tetNights', steps: [1], cash: [150] },
  // V_116: a home of your own
  { id: 'home-own', group: 'work', icon: '🏡', name: 'An cư lạc nghiệp', stat: 'homes', steps: [1, 3], cash: [200, 1500], title: 'Chủ Nhà Ba Cổng' },
  { id: 'home-pieces', group: 'fun', icon: '🛋️', name: 'Nhà là phải có đồ', stat: 'homePieces', steps: [4, 12, 40], cash: [100, 300, 900], title: 'Trùm Bày Biện' },
  { id: 'home-guests', group: 'fun', icon: '🫖', name: 'Khách tới nhà', stat: 'homeGuests', steps: [1, 10], cash: [100, 400] },
  { id: 'home-visits', group: 'fun', icon: '🥾', name: 'Ghé nhà bạn chơi', stat: 'homeVisits', steps: [1, 10], cash: [100, 400] },
  { id: 'home-cat', group: 'fun', icon: '🐈', name: 'Con sen chăm chỉ', stat: 'homeCat', steps: [1, 20], cash: [50, 300] },
  { id: 'say-all', group: 'fun', icon: '💬', name: 'Nói ít hiểu nhiều', stat: 'phrases', steps: [3, 12], cash: [50, 250] },
  // V_118: the sidewalk tables
  { id: 'tables', group: 'fun', icon: '🎲', name: 'Khách quen bàn cờ', stat: 'tableGames', steps: [1, 10, 50], cash: [50, 200, 600], title: 'Cao Thủ Vỉa Hè' },
  { id: 'oaq-wins', group: 'fun', icon: '🪨', name: 'Thắng ô ăn quan', stat: 'oaqWins', steps: [1, 10], cash: [80, 400] },
  { id: 'oaq-best', group: 'fun', icon: '🏅', name: 'Hốt sạch bàn sỏi', stat: 'oaqBest', steps: [40, 55], cash: [100, 400], title: 'Vua Sỏi' },
  { id: 'caro-wins', group: 'fun', icon: '❌', name: 'Năm quân một hàng', stat: 'caroWins', steps: [1, 10], cash: [80, 400] },
  { id: 'cards-wins', group: 'fun', icon: '🃏', name: 'Về nhất tiến lên', stat: 'cardsWins', steps: [1, 10], cash: [80, 400] }, // V_119
  { id: 'cards-bombs', group: 'fun', icon: '💣', name: 'Chặt heo', stat: 'cardsBombs', steps: [1, 5], cash: [100, 400], title: 'Đồ Tể Heo' },
  { id: 'table-hard', group: 'fun', icon: '🧓', name: 'Thắng Cụ Phước', stat: 'tableHard', steps: [1, 5], cash: [200, 800], title: 'Học Trò Cụ Phước' },
  { id: 'table-friends', group: 'fun', icon: '👥', name: 'Đánh cờ với bạn', stat: 'tableFriends', steps: [1, 10], cash: [100, 400] },
  // Quậy phá
  { id: 'props', group: 'trouble', icon: '🪑', name: 'Dọn vỉa hè bằng xe', stat: 'props', steps: [5, 50, 250], cash: [50, 150, 500], title: 'Ác Mộng Ghế Đá' },
  { id: 'wrecks', group: 'trouble', icon: '💥', name: 'Khói bốc lên rồi', stat: 'wrecks', steps: [1, 15], cash: [50, 250] },
  { id: 'wanted', group: 'trouble', icon: '🚨', name: 'Nổi tiếng với cảnh sát', stat: 'wanted', steps: [1, 3, 5], cash: [50, 150, 400] },
  // Bí mật
  { id: 'nap', group: 'secret', icon: '😴', name: 'Ngủ nhờ', hint: 'Giường nhà ai mà êm vậy ta?', stat: 'sleeps', steps: [1, 10], cash: [100, 200], secret: true },
  { id: 'lazy', group: 'secret', icon: '🪑', name: 'Chuyên gia ngồi', hint: 'Mỏi chân thì làm gì?', stat: 'sits', steps: [5, 40], cash: [100, 250], secret: true, title: 'Thánh Lười' },
  { id: 'oops', group: 'secret', icon: '👻', name: 'Ủa, xỉu rồi', hint: 'Thua cũng có quà. Lần đầu thôi nha.', stat: 'deaths', steps: [1], cash: [100], secret: true },
  { id: 'swim', group: 'secret', icon: '🏊', name: 'Quên mang thuyền', hint: 'Biển đẹp mà không có thuyền...', stat: 'swim', steps: [100, 1000], cash: [100, 250], unit: 'km', secret: true },
  { id: 'monkey', group: 'secret', icon: '🐒', name: 'Trả nón đây!', hint: 'Đội nón đẹp ra đồng chơi thử xem.', stat: 'monkey', steps: [1, 5], cash: [100, 300], secret: true },
  { id: 'weather', group: 'secret', icon: '🌦️', name: 'Đổi trời như đổi áo', hint: 'Hôm nay nắng, mưa hay...?', stat: 'weathers', steps: [5], cash: [150], secret: true },
];

const GOALS_BY_STAT = new Map();
for (const g of GOALS) {
  if (!GOALS_BY_STAT.has(g.stat)) GOALS_BY_STAT.set(g.stat, []);
  GOALS_BY_STAT.get(g.stat).push(g);
}
const GOAL_BY_ID = new Map(GOALS.map((g) => [g.id, g]));

export function createProgress() {
  return { nums: {}, sets: {}, steps: {}, title: null };
}

/** A saved book, checked by type. Unknown stats, goals and ids are dropped. */
export function cleanProgress(saved) {
  const p = createProgress();
  if (!saved || typeof saved !== 'object') return p;
  for (const [stat, { kind }] of STATS) {
    if (kind === 'set') {
      const list = saved.sets && typeof saved.sets === 'object' ? saved.sets[stat] : null;
      if (Array.isArray(list)) {
        const ids = [...new Set(list.filter((id) => typeof id === 'string' && ID_RE.test(id)))].slice(0, SET_CAP);
        if (ids.length) p.sets[stat] = ids;
      }
    } else {
      const v = saved.nums && typeof saved.nums === 'object' && Object.hasOwn(saved.nums, stat) ? saved.nums[stat] : 0;
      if (typeof v === 'number' && v > 0 && Number.isFinite(v)) p.nums[stat] = Math.min(NUM_CAP, v);
    }
  }
  for (const g of GOALS) {
    const n = saved.steps && typeof saved.steps === 'object' && Object.hasOwn(saved.steps, g.id) ? saved.steps[g.id] : 0;
    if (Number.isInteger(n) && n > 0) p.steps[g.id] = Math.min(n, g.steps.length);
  }
  if (typeof saved.title === 'string' && earnedTitles(p).includes(saved.title)) p.title = saved.title;
  return p;
}

export function statValue(p, stat) {
  const def = STATS.get(stat);
  if (!def) return 0;
  return def.kind === 'set' ? (p.sets[stat]?.length || 0) : (p.nums[stat] || 0);
}

/**
 * Report one thing. Returns { p, won }: the new book (the same object when nothing changed) and the goal
 * steps it finished, each { goal, step, cash, last }. A step is won once, ever.
 */
export function noteStat(p, stat, value = 1) {
  const def = STATS.get(stat);
  if (!def) return { p, won: [] };
  let next;
  if (def.kind === 'set') {
    const id = String(value);
    const have = p.sets[stat] || [];
    if (!ID_RE.test(id) || have.includes(id) || have.length >= SET_CAP) return { p, won: [] };
    next = { ...p, sets: { ...p.sets, [stat]: [...have, id] } };
  } else {
    const v = Number(value);
    const old = p.nums[stat] || 0;
    if (!Number.isFinite(v) || v <= 0) return { p, won: [] };
    const now = Math.min(NUM_CAP, def.kind === 'max' ? Math.max(old, v) : old + v);
    if (now === old) return { p, won: [] };
    next = { ...p, nums: { ...p.nums, [stat]: now } };
  }
  const won = [];
  const at = statValue(next, stat);
  for (const goal of GOALS_BY_STAT.get(stat) || []) {
    let done = next.steps[goal.id] || 0;
    while (done < goal.steps.length && at >= goal.steps[done]) {
      won.push({ goal, step: done, cash: goal.cash[done] || 0, last: done === goal.steps.length - 1 });
      done += 1;
    }
    if (done !== (next.steps[goal.id] || 0)) next = { ...next, steps: { ...next.steps, [goal.id]: done } };
  }
  return { p: next, won };
}

export function earnedTitles(p) {
  return GOALS.filter((g) => g.title && (p.steps[g.id] || 0) >= g.steps.length).map((g) => g.title);
}

/** Wear a title that was earned, or none. */
export function wearTitle(p, title) {
  if (title == null || title === p.title) return p.title == null ? p : { ...p, title: null };
  return earnedTitles(p).includes(title) ? { ...p, title } : p;
}

/** One goal as the book shows it. `ratio` runs from the last finished step to the next one. */
export function goalView(p, goal) {
  const done = Math.min(p.steps[goal.id] || 0, goal.steps.length);
  const complete = done >= goal.steps.length;
  const value = statValue(p, goal.stat);
  const target = goal.steps[complete ? goal.steps.length - 1 : done];
  const fmt = FORMATS[goal.unit] || ((v) => String(Math.floor(v)));
  const hidden = Boolean(goal.secret) && done === 0;
  return {
    id: goal.id,
    group: goal.group,
    icon: hidden ? '❔' : goal.icon,
    name: hidden ? '???' : goal.name,
    note: hidden ? goal.hint : `${fmt(Math.min(value, target))} / ${fmt(target)}`,
    done,
    steps: goal.steps.length,
    complete,
    hidden,
    ratio: complete ? 1 : Math.max(0, Math.min(1, value / target)),
    cash: complete ? 0 : goal.cash[done] || 0,
    title: goal.title || null,
  };
}

/** The unfinished goals nearest to their next step. Goals not started and secrets stay out. */
export function closestGoals(p, n = 3) {
  return GOALS.map((g) => goalView(p, g))
    .filter((v) => !v.complete && !v.hidden && v.ratio > 0)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, n);
}

/** Steps finished out of all steps. */
export function bookScore(p) {
  let done = 0;
  let total = 0;
  for (const g of GOALS) { total += g.steps.length; done += Math.min(p.steps[g.id] || 0, g.steps.length); }
  return { done, total };
}

/** The line shown when a step is won. */
export function wonText({ goal, step, cash, last }) {
  const n = goal.steps.length > 1 ? ` (${step + 1}/${goal.steps.length})` : '';
  const title = last && goal.title ? ` • Danh hiệu "${goal.title}"` : '';
  return { title: `${goal.icon} ${goal.name}${n}`, statsText: `+💵 ${cash}${title}` };
}

export const goalById = (id) => GOAL_BY_ID.get(id) || null;

/** How the player gets about, for the distance stats. null = not counted (a passenger, a room, a ride). */
export function travelStat({ carKind = null, passenger = false, indoor = false, riding = false, parachute = false, swimming = false } = {}) {
  if (passenger || indoor || riding) return null;
  if (carKind) return carKind === 'heli' || carKind === 'plane' ? 'fly' : carKind === 'boat' ? 'sail' : 'drive';
  if (parachute) return 'glide';
  return swimming ? 'swim' : 'walk';
}

export const PROGRESS = {
  flushS: 0.5,   // buffered notes reach the book this often
  saveS: 8,      // and the disk this often (at once when a step is won or the world stops)
  maxStepM: 6,   // a longer move in one step is a teleport, not travel
};
