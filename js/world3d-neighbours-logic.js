// V_102: the neighbours. Twelve people you get to know: where they are at each hour, what they say, the
// small favours they ask and the hearts you earn. Pure rules: no DOM, no Three.js.
//
// Each one lives on one city block and only walks its sidewalk, so nobody has to cross a road. Where they
// stand is a function of the hour alone: every co-op screen works out the same spot without a message.

import { dayGap } from './world3d-logic.js?v=119';
import { talkTopics } from './world3d-talk-logic.js?v=119';

export const NEIGHBOUR = {
  count: 12,
  speed: 2.6, // m/s along the sidewalk
  dayS: 150, // seconds of a whole day (timePhase 0 to 1 in _step)
  parts: [0, 0.225, 0.45, 0.68], // morning, afternoon, evening, night (night = home)
  nearM: 3.2, // you can talk to someone this close
  tagM: 16, // their name shows from here
  waveM: 9,
  favoursADay: 3,
  remember: 10, // no line comes back within this many talks with one person
  greetPts: 1, // the first word of a day
  favourPts: 4,
  hearts: [3, 8, 14, 21, 29], // points for 1 to 5 hearts
  giftAt: 3,
  friendAt: 5,
  cash: 120, // for a favour, and 20 more for each heart
  giftCash: 300,
  itemM: 5, // how near you pick up the thing they asked for
  rideM: 16, // how near a stop counts at the wheel
  stopMps: 2.5, // "stopped" at the wheel
};

const A = -101.2; const B = -10.8; const C = 10.8; const D = 101.2; // block edges, 10.8 m from the road centre
const PARK = [C, C, D, D];
const SAIGON = [C, 346.8, D, 437.2];
const HUE = [A, 346.8, B, 437.2];
const CAMPUS = [A, 122.8, B, 213.2];
const DORMS = [A, 234.8, B, 325.2];
const STADIUM = [C, 122.8, D, 213.2];
const MURALS = [-213.2, A, -122.8, B];
const VILLAS = [-213.2, C, -122.8, D];
const LANTERNS = [122.8, -213.2, 157.2, -122.8];
const BEACH = [122.8, A, 157.2, B];

/**
 * `at`: morning, afternoon, evening and home, each a point on the edge of `block`.
 * `say` anyone hears; `warm` from 2 hearts, `close` from 4; `rain` and `night` when it is so.
 * `dish.from` and `ride.to` are building ids (`ride.at` is a point), `photo` is a place of the album.
 */
export const NEIGHBOURS = [
  {
    id: 'quoc-bao', name: 'Quốc Bảo', icon: '📮', hobby: 'sưu tầm tem', job: 'postman', look: ['#2e8b57', '#26221f', '#2e8b57'],
    block: PARK, at: [[78, C], [54, C], [33, C], [D, 34]], spots: ['cạnh bưu điện', 'giữa bưu điện và trạm 115', 'góc công viên', 'đầu hẻm phía đông'],
    dish: { from: 'meo-boba', emoji: '🧋', name: 'trà sữa' }, ride: { to: 'police-hq', name: 'Tổng cục Cảnh sát' }, photo: 'khach-san',
    gift: { icon: '📮', name: 'Con tem in hình bạn' },
    say: ['Thư tay giờ hiếm lắm nha.', 'Đi bộ mười vòng rồi đó.', 'Nhà nào nuôi chó tui biết hết.', 'Địa chỉ ghi đẹp là tui thương.', 'Tem con mèo này hiếm nè.', 'Hộp thư đầy hóa đơn không à.', 'Giày này mòn ba đôi rồi.', 'Có thư tình, tui không đọc đâu.', 'Phố này tui nhắm mắt cũng đi.'],
    warm: ['Có thư nào tui đưa bạn trước.', 'Tui để dành cho bạn con tem nè.'], close: ['Bạn là địa chỉ tui thuộc nhất.', 'Có ngày tui viết thư cho bạn.'],
    rain: 'Mưa ướt thư là tui xót lắm.', night: 'Tan ca rồi, ngâm chân thôi.',
  },
  {
    id: 'huu-phuoc', name: 'Hữu Phước', icon: '♟️', hobby: 'đánh cờ tướng', job: 'elder', look: ['#c9b38a', '#6b5a4a', '#b9b2a6'],
    block: PARK, at: [[C, 52], [C, 76], [30, D], [C, 97]], spots: ['cạnh tháp xanh', 'bên phòng gym', 'bàn cờ cạnh quán đài phun', 'dưới căn hộ gió mát'],
    dish: { from: 'cafe-van', emoji: '☕', name: 'cà phê phin' }, ride: { to: 'hotel-meo', name: 'Khách Sạn Meo' }, photo: 'khach-san',
    gift: { icon: '♟️', name: 'Quân tướng đỏ đã mòn' },
    say: ['Đi một nước phải nghĩ ba nước.', 'Hồi đó tui lái xe buýt tuyến 3.', 'Bốn chục năm chưa trễ chuyến.', 'Ngồi đây coi người ta đi cũng vui.', 'Cờ tàn mới biết ai cao tay.', 'Chân đau là trời sắp trở gió.', 'Nhớ thắt dây an toàn nghe chưa.', 'Cây này tui trồng hồi 20 tuổi.', 'Ai rảnh làm ván cờ không?'],
    warm: ['Bữa nay chấp bạn một xe đó.', 'Ghế này tui chừa cho bạn.'], close: ['Bạn đánh cờ dở mà vui tính.', 'Có bạn, chiều nào cũng ngắn.'],
    rain: 'Mưa là hết chỗ bày cờ.', night: 'Già rồi, 9 giờ là buồn ngủ.',
  },
  {
    id: 'hong-nhung', name: 'Hồng Nhung', icon: '🥖', hobby: 'nghe cải lương', job: 'vendor', look: ['#ff7eb6', '#6b4f9c', '#e8c070'],
    block: SAIGON, at: [[75, 346.8], [50, 346.8], [30, 346.8], [D, 385]], spots: ['góc xe bánh mì', 'giữa phố Sài Gòn', 'cạnh quán cơm tấm', 'hẻm sau tiệm bánh'],
    dish: { from: 'ca-phe-bet-sg', emoji: '☕', name: 'cà phê sữa đá' }, ride: { at: [56, 392], name: 'Chợ Bến Thành' }, photo: 'ben-thanh',
    gift: { icon: '🥖', name: 'Thẻ ăn bánh mì trọn đời' },
    say: ['Bánh mì nóng, ăn liền nha!', 'Thêm ớt hay thôi nè?', 'Nhìn là biết bạn chưa ăn sáng.', 'Pa-tê tui làm từ 4 giờ sáng.', 'Bán hết sớm là về coi tuồng.', 'Khách quen tui nhớ mặt hết.', 'Bánh giòn là nhờ lò than đó.', 'Đồ chua làm hôm qua, vừa tới.', 'Đừng bỏ bữa, nghe không!'],
    warm: ['Bạn ăn là tui thêm chả liền.', 'Ổ này không tính tiền nha.'], close: ['Tui kể tuồng cho bạn nghe nha.', 'Bạn tới là tui bán đắt liền.'],
    rain: 'Mưa bánh mau ỉu lắm.', night: 'Dọn xe thôi, mai bán tiếp.',
  },
  {
    id: 'minh-khang', name: 'Minh Khang', icon: '🧳', hobby: 'đi tìm món cũ', job: null, look: ['#4da6ff', '#3a5a8c', '#ffe14d'],
    block: SAIGON, at: [[C, 408], [C, 387], [C, 399], [45, 437.2]], spots: ['vỉa hè cà phê bệt', 'cạnh tiệm cơm tấm', 'vỉa hè cà phê bệt', 'nhà trọ sau phố'],
    dish: { from: 'hu-tieu-sg', emoji: '🍜', name: 'hủ tiếu gõ' }, ride: { at: [56, 508], name: 'Landmark 81' }, photo: 'landmark',
    gift: { icon: '🧳', name: 'Móc khóa mang từ xa về' },
    say: ['Xa nhà mười hai năm rồi đó.', 'Ở bển không có mùi này đâu.', 'Đường này hồi xưa nhỏ xíu.', 'Tui quên cách băng qua đường rồi.', 'Nắng Sài Gòn đúng là nắng nhà.', 'Tết này tui ở lại ăn bánh chưng.', 'Tiếng rao này nhớ muốn khóc.', 'Gọi món mà quên tên, quê ghê.', 'Tui đang tìm quán hồi nhỏ.'],
    warm: ['Có bạn đi cùng đỡ lạc hơn.', 'Bạn chỉ tui nói lóng với nha.'], close: ['Nhờ bạn mà tui muốn ở lại.', 'Về đây là có người để gọi rồi.'],
    rain: 'Mưa ở nhà nghe khác hẳn nha.', night: 'Lệch múi giờ, chưa buồn ngủ.',
  },
  {
    id: 'van-lanh', name: 'Văn Lành', icon: '🧵', hobby: 'thả đèn hoa đăng', job: null, look: ['#8a5cc2', '#fbf7ec', '#6b4f9c'],
    block: HUE, at: [[A, 412], [A, 385], [A, 399], [-70, 437.2]], spots: ['gần tiệm áo dài', 'cạnh quán bún bò', 'trước hẻm áo dài', 'nhà sau trà cung đình'],
    dish: { from: 'bun-bo-hue', emoji: '🍲', name: 'bún bò' }, ride: { to: 'che-hue-royal', name: 'Chè Hẻm Huế' }, photo: 'ngo-mon',
    gift: { icon: '🧵', name: 'Khăn lụa thêu tên bạn' },
    say: ['Một tà áo may ba ngày.', 'Kim nhỏ mà việc lớn đó.', 'Vải tím này nhuộm bằng tay.', 'Bún bò phải cay mới đúng vị.', 'Đo rồi mới cắt, đừng vội.', 'Nút áo rớt cứ đem qua đây.', 'Mắt kém rồi, xỏ kim hoài.', 'Đèn hoa đăng thả xuôi mới đẹp.', 'Phố cổ đi chậm mới thấy hay.'],
    warm: ['Số đo của bạn tui nhớ rồi.', 'Ghé uống trà, đừng ngại nha.'], close: ['Áo cưới của bạn để tui may.', 'Tui thêu bạn vô khăn rồi đó.'],
    rain: 'Mưa Huế, may áo là hợp nhất.', night: 'Đêm nay thả đèn không?',
  },
  {
    id: 'ngoc-han', name: 'Ngọc Hân', icon: '🩺', hobby: 'chạy bộ', job: 'medic', look: ['#fbf7ec', '#7cc4f0', '#fbf7ec'],
    block: CAMPUS, at: [[B, 185], [-32, 213.2], [B, 176], [B, 137]], spots: ['trước trạm y tế', 'sau rạp học xá', 'gần trạm y tế', 'nhà cạnh giảng đường'],
    dish: { from: 'campus-cafe', emoji: '🥤', name: 'nước ép cam' }, ride: { to: 'stadium-gate', name: 'Sân Vận Động' }, photo: 'khach-san',
    gift: { icon: '🩹', name: 'Hộp cứu thương mini' },
    say: ['Hôm nay uống nước chưa đó?', 'Ngồi lâu là đau lưng nha.', 'Sinh viên toàn thiếu ngủ thôi.', 'Té xe nhớ rửa vết thương.', 'Năm cây số mỗi sáng đó.', 'Bệnh lười thì không có thuốc.', 'Khởi động rồi hẵng chạy nha.', 'Ăn rau đi, đừng cãi.', 'Ca trực nào cũng có chuyện.'],
    warm: ['Mai chạy chung một vòng không?', 'Bạn khỏe hẳn ra rồi đó.'], close: ['Có gì gọi tui, giờ nào cũng được.', 'Bạn là bệnh nhân tui quý nhất.'],
    rain: 'Lau khô tóc, kẻo cảm.', night: 'Tắt điện thoại, ngủ đi nha.',
  },
  {
    id: 'thao-my', name: 'Thảo My', icon: '🐈', hobby: 'nuôi mèo phố', job: 'student', look: ['#ffffff', '#2f4f9c', '#26221f'],
    block: DORMS, at: [[B, 250], [-36, 234.8], [B, 243], [B, 292]], spots: ['đường ra giảng đường', 'trước CLB sinh viên', 'góc ký túc xá', 'ký túc xá Đông'],
    dish: { from: 'study-bakery', emoji: '🥐', name: 'bánh sừng bò' }, ride: { to: 'park-gym', name: 'Gym Công Viên' }, photo: 'thien-van',
    gift: { icon: '🐾', name: 'Vòng tay dấu chân mèo' },
    say: ['Con mèo cam này có sáu cái nhà.', 'Mai thi mà nay còn cho mèo ăn.', 'Suỵt, nó đang ngủ trên cặp tui.', 'Mèo chọn mình, không phải ngược lại.', 'Hết tiền ăn, còn tiền hạt mèo.', 'Bạn có mùi cá khô không đó?', 'Tên nó mỗi nhà gọi một kiểu.', 'Điểm danh giùm tui nha, đùa đó.', 'Mì gói trứng là đại tiệc rồi.'],
    warm: ['Mèo thấy bạn là vẫy đuôi đó.', 'Bạn trông mèo giùm bữa nha.'], close: ['Mèo với tui đều chọn bạn rồi.', 'Đậu bằng là tui khao bạn liền.'],
    rain: 'Mưa rồi, mèo trốn đâu ta?', night: 'Đêm nào mèo cũng họp ở đây.',
  },
  {
    id: 'bich-lien', name: 'Bích Liên', icon: '🍲', hobby: 'nấu phở', job: 'elder', look: ['#e59ab2', '#5a3c26', '#d9d2c5'],
    block: STADIUM, at: [[32, 122.8], [66, 122.8], [41, 122.8], [C, 162]], spots: ['đầu phố sân bóng', 'cạnh cổng sân bóng', 'giữa phố sân bóng', 'nhà cạnh y khoa'],
    dish: { from: 'pho-beo', emoji: '🍜', name: 'phở bò' }, ride: { to: 'pho-beo', name: 'Phở Béo Đèn Lồng' }, photo: 'khach-san',
    gift: { icon: '🥣', name: 'Tô sành của quán phở xưa' },
    say: ['Nước phở phải ninh tám tiếng.', 'Công thức cũ tui để đâu mất rồi.', 'Thiếu hồi là mất hồn tô phở.', 'Bánh phở trụng ba giây thôi.', 'Ngày xưa quán tui đông lắm.', 'Ăn hết nước là khen người nấu.', 'Gừng nướng, đừng quên gừng nướng.', 'Mùi này giống mà chưa phải.', 'Ăn phở, đừng coi điện thoại.'],
    warm: ['Bạn nếm giùm tui nồi này nha.', 'Tô của bạn tui thêm hành trần.'], close: ['Nhớ ra vị cũ, tui chỉ bạn.', 'Bạn ăn ngon là tui vui cả ngày.'],
    rain: 'Mưa vầy là phải có tô phở.', night: 'Khuya nay phải canh nồi nước.',
  },
  {
    id: 'duc-thinh', name: 'Đức Thịnh', icon: '🔧', hobby: 'độ xe cổ', job: 'worker', look: ['#ff944d', '#3a5a8c', '#ffd84a'],
    block: MURALS, at: [[-213.2, -40], [-213.2, -20], [-213.2, -66], [-213.2, -95]], spots: ['cạnh cây xăng', 'sau cây xăng', 'gần tháp tranh', 'gara cuối phố'],
    dish: { from: 'palette-cafe-w', emoji: '🧋', name: 'trà đào' }, ride: { to: 'crayon-gallery', name: 'Phòng Tranh Sáp' }, photo: 'thien-van',
    gift: { icon: '🔧', name: 'Cờ lê mạ vàng' },
    say: ['Nghe tiếng máy là biết bệnh.', 'Xe cổ khó chiều như mèo vậy.', 'Nhớ thay nhớt, đừng để tui la.', 'Con này ráp từ ba chiếc khác.', 'Tay dính dầu, khỏi bắt tay nha.', 'Drift hoài là vỏ xe khóc đó.', 'Đồ zin là đồ zin, khác liền.', 'Bu-gi còn mới, chạy ngon ơ.', 'Bạn đậu xe hơi lệch rồi kìa.'],
    warm: ['Xe bạn đem đây tui coi cho.', 'Tui chừa đồ xịn cho bạn đó.'], close: ['Chìa khóa gara nè, cứ vô nha.', 'Ráp xong xe, bạn lái đầu tiên.'],
    rain: 'Mưa coi chừng ngập bô nha.', night: 'Xíu nữa tắt đèn gara thôi.',
  },
  {
    id: 'kim-chi', name: 'Kim Chi', icon: '🎨', hobby: 'vẽ tường', job: null, look: ['#ffe14d', '#59c959', '#ff5d73'],
    block: VILLAS, at: [[-145, C], [-182, C], [-159, C], [-122.8, 45]], spots: ['bức tường đầu phố', 'dãy biệt thự', 'giữa phố bút sáp', 'gác trọ gần đồn'],
    dish: { from: 'lavender-villa', emoji: '🍪', name: 'bánh quy' }, ride: { to: 'comic-shop-nw', name: 'Tiệm Truyện Tranh' }, photo: 'thien-van',
    gift: { icon: '🖍️', name: 'Bức ký họa vẽ bạn' },
    say: ['Tường trắng nhìn ngứa tay ghê.', 'Màu vàng này pha ba lần đó.', 'Đứng yên, tui vẽ xíu thôi.', 'Tranh xấu cũng là tranh mà.', 'Sáp gãy thì vẽ bằng nửa cây.', 'Ai xóa con mèo tui vẽ rồi?', 'Vẽ sai thì gọi là phong cách.', 'Trời hôm nay màu gì nhỉ?', 'Tay áo dính màu là đồng phục.'],
    warm: ['Tui vẽ bạn vô tường rồi đó.', 'Bạn chọn màu giùm tui đi.'], close: ['Bức đẹp nhất tui để dành bạn.', 'Có bạn, tranh tui nhiều màu hơn.'],
    rain: 'Mưa trôi hết màu của tui!', night: 'Đèn đường làm màu dịu hẳn.',
  },
  {
    id: 'tan-loc', name: 'Tấn Lộc', icon: '🎣', hobby: 'câu cá', job: null, look: ['#7ce8c8', '#c9b38a', '#4da6ff'],
    block: BEACH, at: [[157.2, -65], [152, A], [157.2, -85], [157.2, -30]], spots: ['đường ra biển', 'góc phố biển Bắc', 'cạnh cung đại dương', 'nhà sau tiệm lướt sóng'],
    dish: { from: 'flamingo-bakery', emoji: '🍰', name: 'bánh kem' }, ride: { to: 'gelato-bar', name: 'Quán Kem Mèo Vàng' }, photo: 'du-quay',
    gift: { icon: '🐚', name: 'Vỏ ốc nghe được tiếng biển' },
    say: ['Cá cắn câu lúc mình ngáp đó.', 'Hôm qua sẩy con to bằng này nè!', 'Biển lặng quá là sắp có gió.', 'Mồi tôm là ăn chắc nhất.', 'Câu cá là để nghĩ chuyện khác.', 'Kéo từ từ, đừng có giật.', 'Ốc này nghe được sóng nè.', 'Thuyền tui tên là Mèo Lười.', 'Cá nhỏ thì thả, để nó lớn.'],
    warm: ['Tui chỉ bạn chỗ nhiều cá nha.', 'Cần câu này cho bạn mượn đó.'], close: ['Bữa nào ra khơi, có chỗ cho bạn.', 'Chuyện con cá to, chỉ bạn tin.'],
    rain: 'Mưa nhỏ là cá nổi lên đó.', night: 'Câu đêm mới đúng là câu.',
  },
  {
    id: 'diem-quynh', name: 'Diễm Quỳnh', icon: '🎤', hobby: 'hát ngoài phố', job: null, look: ['#b892ff', '#26221f', '#ff7eb6'],
    block: LANTERNS, at: [[122.8, -172], [122.8, -143], [122.8, -165], [122.8, -202]], spots: ['cạnh nhà hàng đèn lồng', 'gần cổng bến tàu', 'góc hát quen', 'phòng trọ cuối phố'],
    dish: { from: 'seafood-lantern', emoji: '🍵', name: 'trà gừng mật ong' }, ride: { to: 'karaoke-meo', name: 'Karaoke Meo' }, photo: 'du-quay',
    gift: { icon: '🎵', name: 'Bản thu bài hát đầu tay' },
    say: ['Tui chỉ dám hát khi vắng người.', 'Đông người là quên lời liền.', 'La la la... ủa, bạn nghe hả?', 'Giọng khàn thì uống trà gừng.', 'Bài này viết trên xe buýt đó.', 'Tim đập nhanh hơn cả nhịp bài.', 'Đừng vỗ tay, tui run lắm.', 'Micro cầm ngược cũng có rồi.', 'Hát trong bụng cũng là hát mà.'],
    warm: ['Có bạn đứng đây tui đỡ run.', 'Nghe thử đoạn mới này nha.'], close: ['Bài này tui viết về bạn đó.', 'Lên sân khấu, tui nhìn bạn nha.'],
    rain: 'Mưa che tiếng, tui hát to nè.', night: 'Đêm xuống là tui hết run.',
  },
];

const BY_ID = new Map(NEIGHBOURS.map((r) => [r.id, r]));
export const neighbourById = (id) => BY_ID.get(id) || null;

// ---------- where they are ----------

/** 0 morning, 1 afternoon, 2 evening, 3 night. */
export function dayPart(phase) {
  const p = ((phase % 1) + 1) % 1;
  let i = 3;
  while (i > 0 && p < NEIGHBOUR.parts[i]) i -= 1;
  return i;
}

const around = ([x0, z0, x1, z1]) => 2 * (x1 - x0 + z1 - z0);

/** A point of the block's edge as metres from its (x0, z0) corner: along +x, +z, -x, -z. */
export function edgeAt([x0, z0, x1, z1], x, z) {
  const w = x1 - x0;
  const h = z1 - z0;
  if (Math.abs(z - z0) < 0.01) return x - x0;
  if (Math.abs(x - x1) < 0.01) return w + z - z0;
  if (Math.abs(z - z1) < 0.01) return w + h + x1 - x;
  return 2 * w + h + z1 - z;
}

/** The point `u` metres along the edge, written into `out`. */
export function edgePoint(block, u, out = {}) {
  const [x0, z0, x1, z1] = block;
  const w = x1 - x0;
  const h = z1 - z0;
  const L = around(block);
  let d = ((u % L) + L) % L;
  if (d <= w) { out.x = x0 + d; out.z = z0; return out; }
  d -= w;
  if (d <= h) { out.x = x1; out.z = z0 + d; return out; }
  d -= h;
  if (d <= w) { out.x = x1 - d; out.z = z1; return out; }
  out.x = x0;
  out.z = z1 - (d - w);
  return out;
}

/** Metres from `a` to `b` along the edge, the short way: + is with the direction of edgeAt. */
export function shortWay(block, a, b) {
  const L = around(block);
  const d = (((b - a) % L) + L) % L;
  return d > L / 2 ? d - L : d;
}

/** Each one's four spots as edge metres and the way to each from the spot before: worked out once. */
const DAYS = new Map(NEIGHBOURS.map((r) => {
  const us = r.at.map(([x, z]) => edgeAt(r.block, x, z));
  return [r.id, us.map((u, i) => { const from = us[(i + 3) % 4]; return { from, way: shortWay(r.block, from, u) }; })];
}));

/** Metres the person walks to the spot of `part`. */
export const wayM = (r, part) => Math.abs(DAYS.get(r.id)[part].way);

/** Where `r` is at this hour, written into `out`: { x, z, yaw, moving, part }. No memory, so every screen agrees. */
export function neighbourAt(r, phase, out = {}) {
  const N = NEIGHBOUR;
  const p = ((phase % 1) + 1) % 1;
  const part = dayPart(p);
  const { from, way } = DAYS.get(r.id)[part];
  const gone = (p - N.parts[part]) * N.dayS * N.speed;
  const len = Math.abs(way);
  const dir = Math.sign(way);
  const moving = gone < len;
  const u = from + dir * Math.min(gone, len);
  edgePoint(r.block, u + dir * 0.5, out);
  const ax = out.x;
  const az = out.z;
  edgePoint(r.block, u, out);
  // On the way they look ahead; at their spot they face the street, out of the block.
  const [x0, z0, x1, z1] = r.block;
  out.yaw = moving ? Math.atan2(ax - out.x, az - out.z)
    : Math.abs(out.z - z0) < 0.01 ? Math.PI : Math.abs(out.z - z1) < 0.01 ? 0 : Math.abs(out.x - x0) < 0.01 ? -Math.PI / 2 : Math.PI / 2;
  if (!moving && x1 === out.x) out.yaw = Math.PI / 2;
  out.moving = moving;
  out.part = part;
  return out;
}

// ---------- the book of who knows you ----------

export const FAVOURS = ['dish', 'ride', 'photo', 'cat', 'fish'];

export const heartsOf = (points) => NEIGHBOUR.hearts.filter((h) => points >= h).length;
export const pointsOf = (book, id) => book.pts.get(id) || 0;
export const heartsFor = (book, id) => heartsOf(pointsOf(book, id));
export const allHearts = (book) => NEIGHBOURS.reduce((n, r) => n + heartsFor(book, r.id), 0);

export function createNeighbourBook() {
  return { day: null, helped: [], met: [], pts: new Map(), last: new Map(), total: 0 };
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ids = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === 'string' && BY_ID.has(id)))] : []);
const whole = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);

/** A saved book, checked by type. */
export function cleanNeighbourBook(saved) {
  const b = createNeighbourBook();
  if (!saved || typeof saved !== 'object') return b;
  if (typeof saved.day === 'string' && DAY_RE.test(saved.day)) b.day = saved.day;
  b.helped = ids(saved.helped).slice(0, NEIGHBOUR.favoursADay);
  b.met = ids(saved.met);
  b.total = whole(saved.total, 1e6);
  for (const { id } of NEIGHBOURS) {
    const p = saved.pts && typeof saved.pts === 'object' && Object.hasOwn(saved.pts, id) ? whole(saved.pts[id], 999) : 0;
    if (p) b.pts.set(id, p);
    const l = saved.last && typeof saved.last === 'object' && Object.hasOwn(saved.last, id) ? saved.last[id] : null;
    if (FAVOURS.includes(l)) b.last.set(id, l);
  }
  return b;
}

export const packNeighbourBook = (b) => ({ day: b.day, helped: b.helped, met: b.met, total: b.total, pts: Object.fromEntries(b.pts), last: Object.fromEntries(b.last) });

/** A new day opens new favours. The day only moves forward, so a clock turned back gives nothing. */
export function openDay(book, today) {
  if (!DAY_RE.test(String(today)) || (book.day && !(dayGap(book.day, today) > 0))) return false;
  book.day = today;
  book.helped = [];
  book.met = [];
  return true;
}

/** The first word of the day with someone. True when it was the first. */
export function greet(book, id) {
  if (!BY_ID.has(id) || book.met.includes(id)) return false;
  book.met.push(id);
  book.pts.set(id, pointsOf(book, id) + NEIGHBOUR.greetPts);
  return true;
}

/** V_104: points from a story, not a favour of the day. */
export function befriend(book, id, points) {
  if (BY_ID.has(id) && points > 0) book.pts.set(id, pointsOf(book, id) + points);
}

export const favoursLeft = (book) => Math.max(0, NEIGHBOUR.favoursADay - book.helped.length);
export const canAsk = (book, id) => BY_ID.has(id) && favoursLeft(book) > 0 && !book.helped.includes(id);

/** What someone asks for today: the same all day, never what they asked last. The very first one is a cat close by. */
export function favourKind(book, id) {
  if (!book.total) return 'cat';
  const list = FAVOURS.filter((k) => k !== book.last.get(id));
  let h = 7;
  for (const c of `${book.day}${id}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

/** A favour is done. Returns { cash, hearts, up, gift, friend } (what is new), or null when it does not count. */
export function thank(book, id, kind) {
  if (!canAsk(book, id) || !FAVOURS.includes(kind)) return null;
  const N = NEIGHBOUR;
  const was = heartsFor(book, id);
  book.helped.push(id);
  book.last.set(id, kind);
  book.total += 1;
  book.pts.set(id, pointsOf(book, id) + N.favourPts);
  const hearts = heartsFor(book, id);
  const reached = (n) => was < n && hearts >= n;
  const gift = reached(N.giftAt);
  return { cash: N.cash + hearts * 20 + (gift ? N.giftCash : 0), hearts, up: hearts > was, gift, friend: reached(N.friendAt) };
}

export const heartRow = (n) => '❤'.repeat(n) + '♡'.repeat(NEIGHBOUR.hearts.length - n);

// ---------- what they say ----------

const LAST = {
  dish: ['Món bữa trước ngon hết sức!', 'Bữa đó bạn mua đúng quán ruột.'],
  ride: ['Bạn lái xe êm ghê đó.', 'Bữa đó đi nhờ xe bạn vui quá.'],
  photo: ['Tấm hình đó tui treo rồi nha.', 'Bạn chụp hình có nghề đó.'],
  cat: ['Con mèo nhắc bạn hoài đó.', 'Nhờ bạn mà mèo chịu về nhà.'],
  fish: ['Con cá bữa đó kho ngon lắm.', 'Bạn câu mát tay ghê.'],
};

const ASK = {
  dish: ['Thèm {dish} quá, lấy giùm nha!', 'Tui đặt {dish} rồi, lấy giùm nha?'],
  ride: ['Cho tui đi nhờ một đoạn nha?', 'Mỏi chân quá, chở tui với!'],
  photo: ['Chụp giùm tui một tấm hình nha?', 'Tui thiếu đúng một tấm hình.'],
  cat: ['Con mèo của tui đi đâu rồi?', 'Bạn thấy con mèo cam không?'],
  fish: ['Câu giùm tui một con cá nha?', 'Tối nay thèm cá, câu giùm nha!'],
};

const THANKS = ['Trời ơi, cảm ơn bạn nha!', 'Đúng là hàng xóm tốt nhất!', 'Bạn cứu tui một bàn đó!', 'Hậu tạ bạn nè, đừng ngại!', 'Bạn dễ thương quá trời!'];

const pick = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];

/** All `r` may say now. `now` is people.now(), `hearts` and `last` come from the book. */
export function neighbourLines(r, now, hearts = 0, last = null) {
  const out = [...r.say];
  if (hearts >= 2) out.push(...r.warm);
  if (hearts >= 4) out.push(...r.close);
  if (now.weather === 'rain' || now.weather === 'storm') out.push(r.rain);
  if (now.time === 'night') out.push(r.night);
  if (last && LAST[last]) out.push(...LAST[last]);
  return out;
}

/** One line of `r`: mostly their own, now and then the talk of the street. `recent` is what they said lately. */
export function neighbourLine(r, now, { hearts = 0, last = null, recent = [], rand = Math.random } = {}) {
  const street = talkTopics(now);
  const fresh = (list) => list.filter((l) => !recent.includes(l));
  const own = fresh(neighbourLines(r, now, hearts, last));
  const news = fresh(street);
  const urgent = now.stars >= 2 || now.fire;
  const first = news.length && (rand() < (urgent ? 0.6 : 0.2) || !own.length) ? news : own;
  return pick(first.length ? first : r.say, rand);
}

export const askLine = (r, kind, rand = Math.random) => pick(ASK[kind], rand).replace('{dish}', r.dish.name);
export const thanksLine = (rand = Math.random) => pick(THANKS, rand);

/** What a favour is called in the prompt and in the phone. */
export function favourName(r, kind, place = '') {
  switch (kind) {
    case 'dish': return `${r.dish.emoji} lấy ${r.dish.name}`;
    case 'ride': return `🚗 chở tới ${r.ride.name}`;
    case 'photo': return `📸 chụp ${place || 'một nơi'}`;
    case 'cat': return '🐈 tìm mèo lạc';
    default: return '🐟 câu một con cá';
  }
}

/** Where the lost cat sits: on the same block, 35 to 60 m from `u`, on the side the day picks. */
export function catSpot(r, x, z, seed = 0, out = {}) {
  const [x0, z0, x1, z1] = r.block;
  // Someone who stands off the edge (a held favour, a bump) counts from the nearest side.
  const side = [Math.abs(z - z0), Math.abs(x - x1), Math.abs(z - z1), Math.abs(x - x0)];
  const k = side.indexOf(Math.min(...side));
  const cx = Math.max(x0, Math.min(x1, x));
  const cz = Math.max(z0, Math.min(z1, z));
  const u = k === 0 ? edgeAt(r.block, cx, z0) : k === 1 ? edgeAt(r.block, x1, cz) : k === 2 ? edgeAt(r.block, cx, z1) : edgeAt(r.block, x0, cz);
  const far = 35 + (Math.abs(seed) % 26);
  return edgePoint(r.block, u + (seed % 2 ? -far : far), out);
}
