// V_73: the photo album. 26 pictures to take: 14 places and 12 moments. Pure rules: no DOM, no Three.js.
//
// The world describes a shot as plain data and `see(point, r)`: is this point in the picture, how far is it,
// and does nothing stand in front of it. A place counts when it is in the picture, close enough to be the
// subject and not hidden. A moment counts by what is going on, or by who is in the picture.

export const ALBUM_RULES = {
  frame: 0.85, // how far from the middle a subject may be (1 = the edge of the picture)
  aspect: 16 / 9, // the shape of the saved picture (capturePhoto cuts the view to it)
  placeCash: 80,
  momentCash: 150,
  personM: 16,
  lookS: 0.25, // how often the viewfinder looks for a subject
};

const place = (id, icon, name, hint, x, y, z, r, far) => ({ id, kind: 'place', icon, name, hint, at: { x, y, z }, r, far, cash: ALBUM_RULES.placeCash });
const moment = (id, icon, name, hint, test) => ({ id, kind: 'moment', icon, name, hint, test, cash: ALBUM_RULES.momentCash });

const seen = (shot, list, far) => (list || []).filter((p) => {
  const s = shot.see(p, 1);
  return s && s.dist <= far;
}).length;

/** Points along the big rainbow over the bay (rainbowGroup in world3d-outside.js): the bow, not the sky under it. */
export const RAINBOW_ARC = Array.from({ length: 13 }, (_, i) => {
  const a = ((15 + i * 12.5) * Math.PI) / 180;
  const along = 266 * Math.cos(a);
  return { x: 275 + along * Math.cos(0.55), y: -14 + 266 * Math.sin(a), z: -220 + along * Math.sin(0.55) };
});

/** `r`: how far the subject's own walls reach around the point (they never count as in the way). */
export const ALBUM = [
  place('rua', '🐢', 'Tháp Rùa', 'Giữa hồ, ai cũng chụp mà chưa ai chụp đẹp.', -232, 8, 398, 10, 90),
  place('mot-cot', '🪷', 'Chùa Một Cột', 'Đếm thử xem mấy cột.', -272, 7, 504, 9, 60),
  place('khue-van', '📜', 'Khuê Văn Các', 'Chụp xong thi đậu là cái chắc.', -168, 6, 504, 12, 60),
  place('ngo-mon', '🏯', 'Ngọ Môn Huế', 'Lấy hết cả cổng vô hình nha.', -56, 9, 392, 26, 90),
  place('chua-cau', '🏮', 'Chùa Cầu Hội An', 'Cây cầu trên tờ 20 ngàn.', -56, 5, 504, 16, 70),
  place('ben-thanh', '🕰️', 'Chợ Bến Thành', 'Cái đồng hồ nổi tiếng nhất Sài Gòn.', 56, 9, 392, 24, 90),
  place('landmark', '🏙️', 'Landmark 81', 'Cao quá, lùi ra xa mới vừa khung.', 56, 34, 508, 22, 200),
  place('duc-ba', '⛪', 'Nhà Thờ Đức Bà', 'Coi chừng bồ câu.', 140, 16, 392, 20, 110),
  place('bitexco', '🚁', 'Tháp Bitexco', 'Tòa nhà đội cái đĩa bay.', 140, 30, 504, 14, 180),
  place('cau-vang', '🤲', 'Cầu Vàng', 'Hai bàn tay khổng lồ ở phía biển.', 230, 9, 400, 22, 110),
  place('du-quay', '🎡', 'Đu quay bến tàu', 'Bến Tàu Giải Trí, nhìn đâu cũng thấy.', 274, 14, -112, 16, 130),
  place('hai-dang', '🗼', 'Hải Đăng Mèowami', 'Tháp sọc đỏ trắng ngoài khơi. Đảo Đôi nhìn ra là thấy.', 448, 26, 145, 8, 210),
  place('khach-san', '🏨', 'Khách Sạn Meo', 'Màu hồng, ngay trung tâm.', 28, 14, -41, 18, 80),
  place('thien-van', '🔭', 'Đài thiên văn', 'Trên Đồi Hoàng Hôn.', -252, 8, -88, 12, 90),

  moment('hoang-hon', '🌅', 'Hoàng hôn ngoài bến', 'Đu quay, lúc mặt trời xuống.', (s) => s.time === 'sunset' && s.fits('du-quay')),
  moment('dem-sai-gon', '🌃', 'Sài Gòn không ngủ', 'Tòa nhà cao nhất, lúc lên đèn.', (s) => s.time === 'night' && s.fits('landmark')),
  moment('hoa-roi', '🌸', 'Hoa rơi Hồ Gươm', 'Đợi hoa bay rồi ra hồ.', (s) => s.weather === 'petals' && s.fits('rua')),
  moment('cau-vong', '🌈', 'Sau cơn mưa', 'Tạnh mưa, nhìn ra vịnh phía đông bắc.', (s) => s.rainbow && seen(s, RAINBOW_ARC, 1e4) >= 2),
  moment('tren-troi', '☁️', 'Selfie trên trời', 'Chụp khi đang ở cao hơn 40 m.', (s) => s.aboveM >= 40),
  moment('truy-na', '🚨', 'Ảnh truy nã', '3 sao trở lên, có xe cảnh sát trong hình.', (s) => s.stars >= 3 && seen(s, s.police, 45) > 0),
  moment('dong-vui', '👨‍👩‍👧‍👦', 'Ảnh tập thể', '6 người trong một tấm.', (s) => seen(s, s.people, 30) >= 6),
  moment('than-tai', '🐱', 'Bắt quả tang Thần Tài', 'Chụp mèo trước khi nhặt nó.', (s) => seen(s, s.cats, 14) > 0),
  moment('chay-no', '😎', 'Người ngầu không quay đầu', 'Đứng trước một chiếc xe đang cháy.', (s) => seen(s, s.fires, 25) > 0),
  moment('tia-set', '⚡', 'Tay nhanh hơn chớp', 'Trời bão, giơ máy lên và chờ tia sét.', (s) => seen(s, s.bolt, 1e4) > 0),
  moment('ban-than', '🤝', 'Tấm này có bạn', 'Rủ bạn vào phòng rồi chụp chung.', (s) => seen(s, s.friends, 20) > 0),
  moment('hang-xom', '🏘️', 'Hàng xóm thân', 'Thân 5 tim với một người trong phố rồi chụp chung.', (s) => seen(s, s.close, 14) > 0), // V_102
];

/** The IndexedDB key of a picture's small print. */
export const albumPrintKey = (id) => `album_${id}`;

const BY_ID = new Map(ALBUM.map((e) => [e.id, e]));
export const albumEntry = (id) => BY_ID.get(id) || null;

/** A saved album: { id: time taken in ms }. Unknown ids and bad times are dropped. */
export function cleanAlbum(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object') return out;
  for (const { id } of ALBUM) {
    const t = Object.hasOwn(saved, id) ? saved[id] : 0;
    if (typeof t === 'number' && Number.isFinite(t) && t > 0) out[id] = t;
  }
  return out;
}

/**
 * Where a projected point sits in the saved picture, from -1 to 1 each way. `ndc` is the point in the view
 * ({ x, y, z }, three's normalized device coordinates), `aspect` the view's width / height.
 */
export function inPicture(ndc, aspect, rules = ALBUM_RULES) {
  if (!(ndc.z < 1) || !(aspect > 0)) return null; // behind the camera
  const x = ndc.x * Math.max(1, aspect / rules.aspect);
  const y = ndc.y * Math.max(1, rules.aspect / aspect);
  return Math.abs(x) <= rules.frame && Math.abs(y) <= rules.frame ? { x, y } : null;
}

export function fitsPlace(entry, see) {
  const s = see(entry.at, entry.r);
  return Boolean(s) && s.dist <= entry.far;
}

/** Every album picture this shot is, new or not. Indoors nothing outside counts. */
export function albumMatches(shot) {
  if (shot.indoors) return [];
  const s = { ...shot, fits: (id) => fitsPlace(BY_ID.get(id), shot.see) };
  return ALBUM.filter((e) => (e.kind === 'place' ? fitsPlace(e, shot.see) : Boolean(e.test(s))));
}
