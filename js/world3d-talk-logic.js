// V_73: what people on the street say, and who carries an umbrella. Pure rules: no DOM, no Three.js.
//
// Everyone keeps a line of their own (`npc.line`, from the job or the big list). On top of it, people
// near you now and then talk about what is going on: you, the weather, the hour, the district.

import { NPC_JOBS } from './world3d-city-logic.js?v=137';

export const TALK = {
  everyS: [9, 20], // game seconds between two remarks nobody asked for
  nearM: 9, // the speaker is at most this far from you
  ownLine: 0.3, // how often someone says their own line although there is news
  remember: 10, // no line comes back within this many remarks
  stormHurry: 1.6, // everybody runs in a storm, umbrella or not
  hurry: 1.35, // how much faster people without an umbrella walk in the rain
  wrap: 17, // letters on one line of a bubble before it takes two
};

const LINES = {
  wanted: ['Tui không thấy gì hết!', 'Ê, mặt này trên ti vi nè!', 'Chạy lẹ đi, họ tới kìa!', 'Đừng đứng gần tui nha!', 'Tối nay lên thời sự rồi!'],
  fire: ['Cháy kìa! Lùi ra!', 'Xe ai mà khói dữ vậy?', 'Gọi 114 đi mấy bạn!', 'Bảo hiểm có chịu không ta?'],
  rain: ['Quên mang dù rồi!', 'Mưa vầy ăn phở là nhất.', 'Mới giặt đồ xong mà...', 'Trú tạm hiên này đi!', 'Đường trơn, chạy từ từ nha!', 'Mưa Sài Gòn, chút là tạnh.'],
  storm: ['Sét kìa! Vô nhà lẹ!', 'Bay mất cái dù rồi!', 'Ai lái máy bay giờ này trời?', 'Bữa nay cá to nổi lên nè.', 'Gió vầy tóc tai chi nữa.', 'Đóng cửa sổ chưa ta?'],
  petals: ['Hoa rơi đẹp quá trời!', 'Đứng im, để tui chụp cho!', 'Quét mệt nghỉ luôn...', 'Ước gì ngày nào cũng vầy.'],
  fireflies: ['Đom đóm kìa, nhỏ tiếng thôi!', 'Hồi nhỏ hay bắt bỏ hũ nè.', 'Tắt đèn ngắm mới đẹp.'],
  day: ['Nắng này phơi cá khô được.', 'Trưa nay ăn gì ta?', 'Đi làm mà như đi chơi.', 'Cà phê sữa đá không?', 'Kẹt xe nữa rồi...'],
  sunset: ['Trời màu cam kìa!', 'Tan làm, ra biển không?', 'Giờ này ra bến ngắm là nhất.', 'Chiều rồi, về thôi.'],
  night: ['Khuya rồi còn đi đâu đó?', 'Đói bụng, kiếm gì ăn đêm đi.', 'Đèn neon chói hết cả mắt.', 'Mai còn đi làm mà...', 'Thức khuya nổi mụn đó!'],
  tet: ['Chúc mừng năm mới nha!', 'Ra phố hoa Nguyễn Huệ chụp hình chưa?', 'Mua được chậu quất đẹp lắm.', 'Có lì xì cho tui hông?', 'Bánh chưng nấu tới sáng mới chín.', 'Nghe trống lân chưa kìa!', 'Dọn nhà mệt mà vui.', 'Năm mới bớt trễ giờ nha.'],
  noel: ['Giáng sinh an lành nha!', 'Tối nay ra Nhà thờ Đức Bà chơi không?', 'Nghe nói có quà trên mái nhà đó!', 'Sài Gòn làm gì có tuyết... ủa?', 'Ai thấy ông già Noel đâu không?', 'Mua đèn ông sao chưa?', 'Chụp hình với cây thông đi!'],
  car: ['Xe đẹp vậy, cho đi ké!', 'Đậu xe kiểu gì vậy trời?', 'Bóp còi ít thôi nha!', 'Vượt đèn đỏ là tui méc đó!'],
};

/** Two or more lines for each district, by id. A Map, because the id comes from outside. */
const DISTRICT_LINES = new Map(Object.entries({
  'san-bay': ['Máy bay lại trễ chuyến.', 'Quá 7 ký hành lý rồi...'],
  'ben-giai-tri': ['Đu quay hay tàu lượn trước?', 'Kẹo bông dính hết mặt.'],
  'san-dua': ['Hôm nay ai giữ kỷ lục vậy?', 'Nghe mùi lốp cháy chưa?'],
  'pho-dem': ['Lồng đèn này tui treo đó!', 'Phở Béo Đèn Lồng ngon xỉu!'],
  'doi-hoang-hon': ['Leo dốc mệt muốn xỉu.', 'Tối lên đài ngắm sao nha!'],
  'trung-tam': ['Hẹn ở Khách Sạn Meo nha!', 'Trung tâm là phải đông.'],
  'khu-bu-sap': ['Coi chừng dính màu!', 'Tường này ai vẽ mà dễ thương ghê.'],
  'bai-bien': ['Cát vô dép khó chịu ghê.', 'Nước hôm nay ấm lắm!'],
  'dao-doi': ['Hải đăng kìa, đẹp không?', 'Lỡ tàu thì bơi về thôi.'],
  'dam-lay': ['Đừng cho cá sấu ăn nha!', 'Muỗi ở đây to bằng mèo.'],
  'dai-hoc': ['Deadline tối nay nè trời ơi.', 'Ai cho mượn vở với!'],
  'cang-meowami': ['Tàu này chở toàn cá khô.', 'Coi chừng xe nâng!'],
  'ha-noi': ['Kem Tràng Tiền không?', 'Cụ Rùa nay có nổi không ta?', 'Trà đá vỉa hè đi!'],
  'hue-hoi-an': ['Bún bò cay thiệt cay nha!', 'Thả đèn hoa đăng chưa?', 'Đi nhẹ, nói khẽ, chụp ảnh thôi.'],
  'sai-gon': ['Ly trà đá, ngồi xíu đi!', 'Bến Thành trả giá nửa tiền nha.', 'Cơm tấm sườn bì chả!'],
  'ha-long': ['Đi thuyền coi chừng say sóng.', 'Hai bàn tay kia ai nặn vậy?'],
  'sa-pa': ['Lên Fansipan săn mây nha!', 'Ruộng bậc thang vàng óng!', 'Lạnh vầy ăn lẩu cá hồi đi!'],
  'da-lat': ['Chụp hoa Dã Quỳ Lâm Viên!', 'Làm ly sữa đậu nành nóng!', 'Ga Đà Lạt chụp hình đẹp!'],
  'mekong': ['Ra Chợ Nổi ăn hủ tiếu đi!', 'Cây bẹo treo đủ thứ trái!', 'Rừng tràm Trà Sư mát ghê!'],
  'phu-quoc': ['Hoàng hôn Cầu Hôn đẹp quá!', 'Qua Bãi Sao tắm biển nha!', 'Tối coi pháo hoa Phú Quốc!'],
}));

/**
 * What someone could say about now, most pressing first. `now` is { stars, fire, weather, time, district,
 * inCar }. Wanted players and burning cars push the small talk aside.
 */
export function talkTopics(now) {
  if (now.stars >= 2) return LINES.wanted;
  if (now.fire) return LINES.fire;
  const out = [...(DISTRICT_LINES.get(now.district) || [])];
  if (now.weather === 'storm') return LINES.storm;
  if (now.weather === 'rain') out.push(...LINES.rain);
  else if (now.weather === 'petals') out.push(...LINES.petals);
  else if (now.weather === 'fireflies' && now.time === 'night') out.push(...LINES.fireflies);
  if (now.festival === 'noel') out.push(...LINES.noel); // V_96
  if (now.festival === 'tet') out.push(...LINES.tet); // V_112
  if (now.inCar) out.push(...LINES.car);
  return out.concat(LINES[now.time === 'night' || now.time === 'sunset' ? now.time : 'day']);
}

/** One line: about now, or the person's `own`. `recent` (newest last) is what was said lately. */
export function pickLine(now, own, recent = [], rand = Math.random) {
  const urgent = now.stars >= 2 || now.fire;
  if (own && !urgent && !recent.includes(own) && rand() < TALK.ownLine) return own;
  const all = talkTopics(now);
  const fresh = all.filter((l) => !recent.includes(l));
  const list = fresh.length ? fresh : all;
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}

/** The recent list with one more line. */
export const remember = (recent, line) => [...recent, line].slice(-TALK.remember);

/** Game seconds until the next remark. */
export const nextTalkIn = (rand = Math.random) => TALK.everyS[0] + rand() * (TALK.everyS[1] - TALK.everyS[0]);

/** A bubble's text in one or two rows: a long one breaks at the space nearest its middle. */
export function wrapBubble(text, max = TALK.wrap) {
  const s = String(text).trim();
  if (s.length <= max) return [s];
  let cut = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === ' ' && (cut < 0 || Math.abs(i - s.length / 2) < Math.abs(cut - s.length / 2))) cut = i;
  }
  return cut < 0 ? [s] : [s.slice(0, cut), s.slice(cut + 1)];
}

/** V_122: a bubble or sign near the camera takes at most this part of the screen. */
export const BADGE = { mostW: 0.42, mostH: 0.17 };
/** How much smaller it is drawn: `w` x `h` meters, `d` meters ahead, the camera's two scale numbers. */
export function badgeShrink(w, h, d, p0, p5) {
  return d > 0.05 ? Math.min(1, (BADGE.mostW * 2 * d) / (w * p0), (BADGE.mostH * 2 * d) / (h * p5)) : 1;
}

// ---------- umbrellas ----------

export const UMBRELLA = {
  max: 64, // drawn at once
  farM: 70, // nobody sees one further away
  openS: 0.7, // time to open or close
  colors: ['#ff5d73', '#ffe14d', '#4da6ff', '#7ce8c8', '#ff944d', '#b892ff', '#ff7eb6', '#59c959'],
};

/** A nón lá keeps the rain off by itself. */
const hasRainHat = (npc) => NPC_JOBS[npc.job]?.hatShape === 'conical';

/** Two of three people own an umbrella (by their number, so every co-op screen agrees). */
export function ownsUmbrella(npc) {
  return npc.index % 3 !== 0 && !hasRainHat(npc) && npc.role !== 'dancer' && npc.role !== 'sitter' && npc.role !== 'guard' && npc.role !== 'patrol';
}

/** How fast people walk now: those without an umbrella hurry through the rain. */
export function rainPace(npc, raining, storm = false) {
  if (storm && (npc.role === 'walker' || npc.role === 'beachgoer')) return TALK.stormHurry;
  return raining && !ownsUmbrella(npc) && !hasRainHat(npc) && (npc.role === 'walker' || npc.role === 'beachgoer') ? TALK.hurry : 1;
}

/** 0 closed to 1 open, moving towards the weather. */
export function stepUmbrella(open, raining, dt) {
  const step = Math.max(0, dt) / UMBRELLA.openS;
  return raining ? Math.min(1, open + step) : Math.max(0, open - step);
}
