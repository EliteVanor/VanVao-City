// V_64: Mở rộng bản đồ về phía Nam (z = 310..560) với 4 khu vực và 10 địa danh nổi tiếng Việt Nam.
// Thuần dữ liệu và toán học: không phụ thuộc DOM hay Three.js để chạy unit test độc lập.

/** Các vùng nước, cầu, đảo mới của phần mở rộng Việt Nam (gộp vào WORLD). */
export const VIETNAM_WORLD_BOXES = {
  hoanKiemLake: { minX: -286, maxX: -148, minZ: 360, maxZ: 428 },
  hoanKiemDecks: [
    { minX: -178, maxX: -146, minZ: 388, maxZ: 396 }, // Cầu Thê Húc
    { minX: -204, maxX: -176, minZ: 376, maxZ: 408 }, // Đảo Đền Ngọc Sơn
    { minX: -242, maxX: -222, minZ: 388, maxZ: 408 }, // Đảo Tháp Rùa
  ],
  goldenBridge: { minX: 198, maxX: 262, minZ: 392, maxZ: 408 }, // Cầu Vàng Đà Nẵng
  haLongIsland: { minX: 258, maxX: 356, minZ: 364, maxZ: 444 }, // Đảo Hạ Long (Đảo Ti Tốp)
  haLongDock: { minX: 286, maxX: 318, minZ: 442, maxZ: 458 }, // Cầu Tàu Vịnh Hạ Long
};

/** 4 khu vực Việt Nam mới nối tiếp 12 khu cũ (tổng 16 khu). */
export const VIETNAM_DISTRICTS = [
  {
    id: 'ha-noi',
    name: 'Phố Cổ Hà Nội & Hồ Gươm',
    icon: '🐢',
    vibe: 'Hồ Hoàn Kiếm, Tháp Rùa, Cầu Thê Húc, Chùa Một Cột & Khuê Văn Các',
    minX: -320, maxX: -112, minZ: 310, maxZ: 560,
  },
  {
    id: 'hue-hoi-an',
    name: 'Cố Đô Huế & Hội An',
    icon: '🏯',
    vibe: 'Ngọ Môn Kinh Thành Huế, Chùa Cầu Hội An & phố đèn lồng cổ',
    minX: -112, maxX: 0, minZ: 310, maxZ: 560,
  },
  {
    id: 'sai-gon',
    name: 'Trung Tâm Sài Gòn',
    icon: '🏙️',
    vibe: 'Chợ Bến Thành, Landmark 81, Nhà Thờ Đức Bà & Tháp Bitexco',
    minX: 0, maxX: 168, minZ: 310, maxZ: 560,
  },
  {
    id: 'ha-long',
    name: 'Vịnh Hạ Long & Cầu Vàng',
    icon: '🐉',
    vibe: 'Cầu Vàng bàn tay khổng lồ, Đảo Ti Tốp, Hòn Trống Mái & thuyền buồm',
    minX: 168, maxX: 385, minZ: 310, maxZ: 560,
  },
];

/** 10 cụm địa danh Việt Nam nổi bật dùng để né vật thể, đặt nhãn và vẽ bản đồ. */
export const VIETNAM_LANDMARKS = [
  { id: 'hoan-kiem', name: 'Hồ Hoàn Kiếm & Tháp Rùa', district: 'ha-noi', x: -232, z: 398, minX: -288, maxX: -140, minZ: 358, maxZ: 430 },
  { id: 'chua-mot-cot', name: 'Chùa Một Cột', district: 'ha-noi', x: -272, z: 504, minX: -288, maxX: -256, minZ: 488, maxZ: 522 },
  { id: 'khue-van-cac', name: 'Khuê Văn Các', district: 'ha-noi', x: -168, z: 504, minX: -194, maxX: -142, minZ: 484, maxZ: 536 },
  { id: 'ngo-mon-hue', name: 'Ngọ Môn Huế', district: 'hue-hoi-an', x: -56, z: 392, minX: -80, maxX: -32, minZ: 368, maxZ: 416 },
  { id: 'chua-cau-hoi-an', name: 'Chùa Cầu Hội An', district: 'hue-hoi-an', x: -56, z: 504, minX: -96, maxX: -16, minZ: 486, maxZ: 522 },
  { id: 'cho-ben-thanh', name: 'Chợ Bến Thành', district: 'sai-gon', x: 56, z: 392, minX: 34, maxX: 78, minZ: 374, maxZ: 410 },
  { id: 'landmark-81', name: 'Landmark 81', district: 'sai-gon', x: 56, z: 508, minX: 38, maxX: 74, minZ: 490, maxZ: 526 },
  { id: 'nha-tho-duc-ba', name: 'Nhà Thờ Đức Bà', district: 'sai-gon', x: 140, z: 392, minX: 127, maxX: 153, minZ: 373, maxZ: 411 },
  { id: 'bitexco-tower', name: 'Tháp Bitexco', district: 'sai-gon', x: 140, z: 504, minX: 125, maxX: 155, minZ: 492, maxZ: 516 },
  { id: 'cau-vang-ha-long', name: 'Cầu Vàng & Vịnh Hạ Long', district: 'ha-long', x: 230, z: 400, minX: 196, maxX: 264, minZ: 390, maxZ: 410 },
];

/** Khu vực phụ cấm đặt prop trên Đảo Hạ Long (đồi Đình Ti Tốp). */
export const VIETNAM_EXTRA_RESERVED = [
  { id: 'ti-top-hill', minX: 310, maxX: 342, minZ: 370, maxZ: 398 },
  { id: 'thap-but', minX: -146, maxX: -138, minZ: 376, maxZ: 384 },
];

/** Hộp va chạm đặc của các công trình địa danh (Ngọ Môn chừa cổng giữa 8m đi xuyên qua). */
export const VIETNAM_COLLIDERS = [
  { id: 'thap-rua-body', minX: -236, maxX: -228, minZ: 394, maxZ: 402, h: 12 },
  { id: 'den-ngoc-son-body', minX: -196, maxX: -184, minZ: 386, maxZ: 398, h: 9 },
  { id: 'chua-mot-cot-pillar', minX: -274.2, maxX: -269.8, minZ: 501.8, maxZ: 506.2, h: 10 },
  { id: 'ngo-mon-west-wing', minX: -78, maxX: -60, minZ: 382, maxZ: 402, h: 5.6 },
  { id: 'ngo-mon-east-wing', minX: -52, maxX: -34, minZ: 382, maxZ: 402, h: 5.6 },
  { id: 'cho-ben-thanh-hall', minX: 36, maxX: 76, minZ: 378, maxZ: 406, h: 11 },
  { id: 'landmark-81-core', minX: 43, maxX: 69, minZ: 495, maxZ: 521, h: 66 },
  { id: 'nha-tho-duc-ba-nave', minX: 129, maxX: 151, minZ: 375, maxZ: 409, h: 24 },
  { id: 'bitexco-body', minX: 132, maxX: 148, minZ: 496, maxZ: 512, h: 54 },
  { id: 'ti-top-pavilion', minX: 318, maxX: 330, minZ: 378, maxZ: 390, h: 12 },
];

/** Sàn đi bộ, cầu vồng gỗ, sân thượng và bãi đáp trực thăng tại các địa danh Việt Nam. */
export const VIETNAM_PLATFORMS = [
  // Cầu Thê Húc (nối bờ Đông Hồ Gươm vào Đảo Đền Ngọc Sơn)
  { id: 'vn-the-huc-east', minX: -158, maxX: -148, minZ: 389, maxZ: 395, y0: 1.5, y1: 0, axis: 'x', isBridge: true },
  { id: 'vn-the-huc-mid', minX: -168, maxX: -158, minZ: 389, maxZ: 395, y: 1.5, isBridge: true },
  { id: 'vn-the-huc-west', minX: -178, maxX: -168, minZ: 389, maxZ: 395, y0: 0, y1: 1.5, axis: 'x', isBridge: true },

  // Chùa Một Cột (bậc thang phía Bắc & sàn đài liên hoa)
  { id: 'vn-mot-cot-stair', minX: -275, maxX: -269, minZ: 490, maxZ: 498, y0: 0, y1: 3.8, axis: 'z', isBridge: true },
  { id: 'vn-mot-cot-deck', minX: -277, maxX: -267, minZ: 498, maxZ: 510, y: 3.8, roof: true },

  // Ngọ Môn Huế (cầu thang 2 bên & sân đài Ngũ Phụng)
  { id: 'vn-ngo-mon-terrace', minX: -78, maxX: -34, minZ: 382, maxZ: 402, y: 5.6, roof: true },
  { id: 'vn-ngo-mon-stair-w', minX: -82, maxX: -78, minZ: 390, maxZ: 402, y0: 0, y1: 5.6, axis: 'z', roof: true },
  { id: 'vn-ngo-mon-stair-e', minX: -34, maxX: -30, minZ: 390, maxZ: 402, y0: 0, y1: 5.6, axis: 'z', roof: true },

  // Chùa Cầu Hội An (bắc qua kênh Sông Hoài)
  { id: 'vn-chua-cau-n', minX: -60, maxX: -52, minZ: 491, maxZ: 499, y0: 0, y1: 1.8, axis: 'z', isBridge: true },
  { id: 'vn-chua-cau-mid', minX: -60, maxX: -52, minZ: 499, maxZ: 509, y: 1.8, isBridge: true },
  { id: 'vn-chua-cau-s', minX: -60, maxX: -52, minZ: 509, maxZ: 517, y0: 1.8, y1: 0, axis: 'z', isBridge: true },

  // Sân thượng Chợ Bến Thành, đài ngắm Landmark 81 và sân đỗ trực thăng Bitexco
  { id: 'vn-ben-thanh-roof', minX: 36, maxX: 76, minZ: 378, maxZ: 406, y: 11.2, roof: true },
  { id: 'vn-landmark81-sky', minX: 43, maxX: 69, minZ: 495, maxZ: 521, y: 66.2, roof: true },
  { id: 'vn-bitexco-helipad', minX: 119, maxX: 137, minZ: 495, maxZ: 513, y: 36.2, roof: true },

  // Cầu Vàng Đà Nẵng (Bãi Biển -> đôi bàn tay đá khổng lồ -> Đảo Hạ Long)
  { id: 'vn-golden-bridge-w', minX: 198, maxX: 212, minZ: 394, maxZ: 406, y0: 0, y1: 6.2, axis: 'x', isBridge: true },
  { id: 'vn-golden-bridge-mid', minX: 212, maxX: 248, minZ: 394, maxZ: 406, y: 6.2, isBridge: true },
  { id: 'vn-golden-bridge-e', minX: 248, maxX: 262, minZ: 394, maxZ: 406, y0: 6.2, y1: 0, axis: 'x', isBridge: true },
];

/**
 * 20 tòa nhà Việt Nam mới (cùng định dạng với EXPANSION_SPECS).
 * Đưa tổng số tòa nhà từ 180 lên 200 (12 đi thẳng vào + 188 mở cửa phòng riêng).
 */
export const VIETNAM_BUILDING_SPECS = [
  // === PHỐ CỔ HÀ NỘI & HỒ GƯƠM (+6) ===
  ['pho-thin-hn', -302, 364, 14, 12, 12, '#ffe082', '#d9483b', '#ff944d', 'PHỞ THÌN BỜ HỒ', 'ha-noi', 'cafe', 'shophouse', 'PHỞ HN', true, true, 'ac_units', 41, '🍜 Phở Thìn Bờ Hồ', 'Kiên', 'Tô phở tái lăn thơm nức mùi gừng hành đúng chất Hà Nội!'],
  ['bun-cha-hn', -302, 414, 14, 12, 11, '#f4b37a', '#3fa34d', '#ffe14d', 'BÚN CHẢ HÀNG MÀNH', 'ha-noi', 'cafe', 'shophouse', 'BÚN CHẢ', true, true, null, 42, '🥢 Bún Chả Hàng Mành', 'Hương', 'Chả nướng than hoa giòn rụm kèm nước mắm chua ngọt hết sảy!'],
  ['ca-phe-trung', -132, 364, 14, 12, 13, '#d7b892', '#ffe14d', '#ffb36b', 'CÀ PHÊ TRỨNG', 'ha-noi', 'cafe', 'shophouse', 'CÀ PHÊ', true, true, 'garden', 43, '☕ Cà Phê Trứng Phố Cổ', 'Giảng', 'Lớp kem trứng bông mịn béo ngậy trên tách cà phê nóng hổi!'],
  ['banh-com-hn', -132, 414, 14, 12, 11, '#9be09e', '#e5322d', '#7cff6b', 'BÁNH CỐM HÀNG THAN', 'ha-noi', 'bakery', 'shophouse', 'CỐM', true, false, 'water_tower', 44, '🍃 Bánh Cốm Hàng Than', 'Cúc', 'Bánh cốm xanh dẻo thơm mùi lá sen mùa thu Hà Nội!'],
  ['nha-hat-lon-hn', -298, 472, 16, 14, 16, '#fff0b3', '#e8a838', '#ffe14d', 'NHÀ HÁT LỚN HN', 'ha-noi', 'cinema', 'civic', 'HÁT LỚN', true, false, 'garden', 0, '🎭 Nhà Hát Lớn Hà Nội', 'Hòa', 'Sân khấu vàng rực phong cách cổ điển giữa lòng Thủ đô!'],
  ['hang-gai-silk', -132, 472, 14, 12, 13, '#f7a6c2', '#ffe14d', '#ff7eb6', 'LỤA HÀNG GAI', 'ha-noi', 'shop', 'shophouse', 'LỤA', true, false, 'ac_units', 45, '🧣 Phố Lụa Hàng Gai', 'Thúy', 'Khăn lụa mềm mại và nón lá vẽ tay xinh xắn mang về làm quà!'],

  // === CỐ ĐÔ HUẾ & HỘI AN (+6) ===
  ['bun-bo-hue', -92, 360, 14, 12, 11, '#ffb385', '#c0392b', '#ff5d3a', 'BÚN BÒ HUẾ', 'hue-hoi-an', 'cafe', 'shophouse', 'BÚN BÒ', true, true, null, 46, '🌶️ Bún Bò Huế Cố Đô', 'Huệ', 'Nước dùng sả ớt cay nồng đậm đà hương vị miền Trung!'],
  ['che-hue-royal', -20, 360, 14, 12, 11, '#ffe0b5', '#8f6ed5', '#ffe14d', 'CHÈ HẺM HUẾ', 'hue-hoi-an', 'bakery', 'shophouse', 'CHÈ HUẾ', true, true, 'garden', 47, '🍧 Chè Hẻm Cố Đô', 'Mơ', 'Chè bột lọc heo quay và chè hạt sen long nhãn ngọt thanh!'],
  ['ao-dai-hue', -92, 426, 14, 12, 12, '#c8a2ff', '#ffe14d', '#d580ff', 'ÁO DÀI TÍM HUẾ', 'hue-hoi-an', 'shop', 'shophouse', 'ÁO DÀI', true, false, null, 48, '👘 Tiệm Áo Dài Tím Huế', 'Nga', 'Sắc tím mộng mơ xứ Huế lung linh bên bờ sông Hương!'],
  ['tra-cung-dinh', -20, 426, 14, 12, 12, '#f5d489', '#2e8b57', '#ffe14d', 'TRÀ CUNG ĐÌNH', 'hue-hoi-an', 'cafe', 'villa', null, true, true, 'garden', 0, '🍵 Trà Cung Đình Huế', 'Đình', 'Ấm trà thảo mộc hoàng cung giúp tinh thần sảng khoái ngay!'],
  ['cao-lau-hoian', -92, 472, 14, 12, 11, '#ffd966', '#d9483b', '#ffe14d', 'CAO LẦU HỘI AN', 'hue-hoi-an', 'cafe', 'shophouse', 'CAO LẦU', true, true, null, 49, '🏮 Cao Lầu Phố Hội', 'Thu', 'Mái ngói rêu phong và tô cao lầu đậm vị dưới ánh đèn lồng!'],
  ['banh-mi-phuong', -20, 472, 14, 12, 11, '#ffd166', '#e5322d', '#ff944d', 'BÁNH MÌ PHƯỢNG', 'hue-hoi-an', 'bakery', 'shophouse', 'BÁNH MÌ', true, true, 'ac_units', 50, '🥖 Bánh Mì Phượng Hội An', 'Phượng', 'Ổ bánh mì nóng giòn đầy ắp nhân nướng thơm lừng cả góc phố!'],

  // === TRUNG TÂM SÀI GÒN (+6) ===
  ['com-tam-sg', 20, 360, 14, 12, 12, '#ffd08a', '#e5322d', '#ff944d', 'CƠM TẤM SÀI GÒN', 'sai-gon', 'cafe', 'shophouse', 'CƠM TẤM', true, true, 'ac_units', 51, '🍚 Cơm Tấm Sườn Bì Chả', 'Sơn', 'Dĩa cơm tấm sườn nướng mỡ hành ăn xong chạy siêu khỏe luôn!'],
  ['banh-mi-sg', 92, 360, 14, 12, 12, '#ffe066', '#3fa34d', '#ffe14d', 'BÁNH MÌ SÀI GÒN', 'sai-gon', 'bakery', 'shophouse', 'BÁNH MÌ', true, true, null, 52, '🥖 Bánh Mì Chảo Sài Gòn', 'Tài', 'Nhanh gọn nóng giòn đúng nhịp sống sôi động Sài Gòn!'],
  ['ca-phe-bet-sg', 20, 426, 14, 12, 12, '#8fd3ff', '#ffe14d', '#4df5ff', 'CÀ PHÊ BỆT SG', 'sai-gon', 'cafe', 'shophouse', 'CÀ PHÊ', true, true, 'garden', 53, '🧋 Cà Phê Sữa Đá Bệt', 'Nhân', 'Ngồi vỉa hè ngắm Nhà Thờ Đức Bà và uống ly bạc xỉu mát lạnh!'],
  ['hu-tieu-sg', 92, 426, 14, 12, 12, '#ffab91', '#4df5ff', '#ff7eb6', 'HỦ TIẾU GÕ SG', 'sai-gon', 'cafe', 'shophouse', 'HỦ TIẾU', true, true, 'ac_units', 54, '🍜 Hủ Tiếu Nam Vang SG', 'Hùng', 'Nước lèo ngọt thanh nghi ngút khói suốt đêm Sài Gòn!'],
  ['banh-xeo-sg', 20, 472, 14, 12, 13, '#ffe14d', '#3fa34d', '#ffe14d', 'BÁNH XÈO NAM BỘ', 'sai-gon', 'cafe', 'loft', 'BÁNH XÈO', true, true, 'billboard', 55, '🥞 Bánh Xèo Nam Bộ', 'Vũ', 'Vành bánh vàng giòn rụm gói rau sống tươi ngon hết ý!'],
  ['saigon-sky-cafe', 92, 472, 14, 12, 19, '#7ce8ff', '#ff7eb6', '#4df5ff', 'SAIGON SKY BAR', 'sai-gon', 'rooftop_lounge', 'glass_tower', 'SKY SG', false, false, 'neon_crown', 0, '🌃 Saigon Sky Café', 'Khôi', 'Ngắm trọn Landmark 81 và Tháp Bitexco rực sáng về đêm!'],

  // === VỊNH HẠ LONG & CẦU VÀNG (+2) ===
  ['hai-san-ha-long', 280, 382, 16, 12, 11, '#7ce8c8', '#ffe14d', '#4df5ff', 'HẢI SẢN HẠ LONG', 'ha-long', 'beach', 'kiosk', null, false, true, null, 0, '🦀 Hải Sản Vịnh Hạ Long', 'Hải', 'Chả mực giã tay và ghẹ hấp nóng hổi ngay bên bờ vịnh xanh!'],
  ['resort-ti-top', 326, 424, 18, 12, 12, '#ff9ebb', '#4df5ff', '#ff4fd8', 'RESORT ĐẢO TI TỐP', 'ha-long', 'beach', 'villa', null, true, false, 'pool', 0, '🏝️ Resort Đảo Ti Tốp', 'Ngọc', 'Qua Cầu Vàng tới đảo nghỉ dưỡng ngắm Hòn Trống Mái cực chill!'],
];

/** Các hòn đảo đá vôi kỳ vĩ trên Vịnh Hạ Long (đặt hoàn toàn trên mặt biển SE). */
export const VIETNAM_KARSTS = [
  { id: 'trong-mai-a', x: 296, z: 506, r: 6.5, h: 19, tiltZ: -0.22, cap: true, seed: 101 }, // Hòn Trống
  { id: 'trong-mai-b', x: 309, z: 506, r: 5.8, h: 16, tiltZ: 0.24, cap: true, seed: 102 },  // Hòn Mái
  { id: 'karst-1', x: 242, z: 454, r: 10, h: 28, tiltZ: 0.04, cap: true, seed: 103 },
  { id: 'karst-2', x: 230, z: 518, r: 13, h: 36, tiltZ: -0.05, cap: true, seed: 104 },
  { id: 'karst-3', x: 274, z: 536, r: 11, h: 24, tiltZ: 0.03, cap: true, seed: 105 },
  { id: 'karst-4', x: 344, z: 520, r: 14, h: 42, tiltZ: -0.04, cap: true, seed: 106 },
  { id: 'karst-5', x: 366, z: 468, r: 11, h: 31, tiltZ: 0.06, cap: true, seed: 107 },
  { id: 'karst-6', x: 366, z: 342, r: 10, h: 26, tiltZ: -0.03, cap: true, seed: 108 },
  { id: 'karst-7', x: 268, z: 340, r: 9, h: 22, tiltZ: 0.04, cap: true, seed: 109 },
  { id: 'karst-8', x: 316, z: 336, r: 8, h: 18, tiltZ: -0.05, cap: true, seed: 110 },
];

/** 2 thuyền buồm gỗ đỏ cánh dơi đặc trưng Vịnh Hạ Long (đặt trên nước mở, dập dềnh nhẹ). */
export const VIETNAM_JUNK_BOATS = [
  { id: 'junk-west', x: 260, z: 478, yaw: 0.5, scale: 1.0 },
  { id: 'junk-east', x: 336, z: 478, yaw: -0.7, scale: 1.1 },
];

function pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ) {
  const cx = Math.max(minX, Math.min(rx, maxX));
  const cz = Math.max(minZ, Math.min(rz, maxZ));
  const dx = rx - cx;
  const dz = rz - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x: rx, z: rz, hit: false };
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: rx + (dx / dist) * push, z: rz + (dz / dist) * push, hit: true };
  }
  const penL = Math.abs(rx - minX);
  const penR = Math.abs(maxX - rx);
  const penT = Math.abs(rz - minZ);
  const penB = Math.abs(maxZ - rz);
  const m = Math.min(penL, penR, penT, penB);
  if (m === penL) return { x: minX - radius, z: rz, hit: true };
  if (m === penR) return { x: maxX + radius, z: rz, hit: true };
  if (m === penT) return { x: rx, z: minZ - radius, hit: true };
  return { x: rx, z: maxZ + radius, hit: true };
}

/** Va chạm với các công trình địa danh Việt Nam. Bỏ qua hộp thấp hơn độ cao `y + 1.2`. */
export function resolveVietnamCollisions(x, z, radius, y = 0) {
  let rx = x;
  let rz = z;
  let hit = false;
  for (const box of VIETNAM_COLLIDERS) {
    if (box.h && y >= box.h - 1.2) continue;
    const r = pushCircleOutBox(rx, rz, radius, box.minX, box.maxX, box.minZ, box.maxZ);
    if (r.hit) { rx = r.x; rz = r.z; hit = true; }
  }
  return { x: rx, z: rz, hit };
}

/** True khi điểm (x, z) nằm trong vùng giữ chỗ của một trong các địa danh Việt Nam. */
export function isInVietnamLandmark(x, z, pad = 0) {
  for (const lm of VIETNAM_LANDMARKS) {
    if (x >= lm.minX - pad && x <= lm.maxX + pad && z >= lm.minZ - pad && z <= lm.maxZ + pad) return true;
  }
  for (const r of VIETNAM_EXTRA_RESERVED) {
    if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) return true;
  }
  return false;
}
