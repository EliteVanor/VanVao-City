// V_64 / V_65: Mở rộng bản đồ về phía Nam (z = 310..560) với 4 khu vực, 10 cụm địa danh
// Việt Nam được thiết kế thành quần thể hoàn chỉnh (tường thành, cổng tam quan, quảng trường,
// lính canh/nhà nho/người giữ phố cổ, và kiến trúc nhà cửa đồng bộ xung quanh).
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
    vibe: 'Hồ Hoàn Kiếm, Cổng Đền Ngọc Sơn, Chùa Một Cột & Văn Miếu — Khuê Văn Các',
    minX: -320, maxX: -112, minZ: 310, maxZ: 560,
  },
  {
    id: 'hue-hoi-an',
    name: 'Cố Đô Huế & Hội An',
    icon: '🏯',
    vibe: 'Hoàng Thành Huế, Ngọ Môn có cấm vệ quân, Phố Cổ Hội An & Chùa Cầu đèn lồng',
    minX: -112, maxX: 0, minZ: 310, maxZ: 560,
  },
  {
    id: 'sai-gon',
    name: 'Trung Tâm Sài Gòn',
    icon: '🏙️',
    vibe: 'Chợ Bến Thành, Công Trường Đức Bà, Phố Đi Bộ Bitexco & Landmark 81 SkyPark',
    minX: 0, maxX: 168, minZ: 310, maxZ: 560,
  },
  {
    id: 'ha-long',
    name: 'Vịnh Hạ Long & Cầu Vàng',
    icon: '🐉',
    vibe: 'Cổng Bà Nà Hills, Cầu Vàng bàn tay đá, Đảo Ti Tốp & Hòn Trống Mái',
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

/** Khu vực phụ cấm đặt prop trên Đảo Hạ Long (đồi Đình Ti Tốp) và Tháp Bút. */
export const VIETNAM_EXTRA_RESERVED = [
  { id: 'ti-top-hill', minX: 310, maxX: 342, minZ: 370, maxZ: 398 },
  { id: 'thap-but', minX: -146, maxX: -138, minZ: 376, maxZ: 384 },
];

/** Hộp va chạm đặc của 10 công trình địa danh (Ngọ Môn chừa cổng giữa 8m đi xuyên qua). */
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

/**
 * V_65: Tường bao quần thể, hàng rào và trụ cổng của 10 khu di tích/quảng trường Việt Nam.
 * Tất cả nằm lùi vào trong khối phố (tránh vỉa hè 10.8m), chừa cổng đi xuyên qua rộng rãi,
 * và không chạm bất kỳ tòa nhà hay cửa ra vào nào.
 */
export const VIETNAM_WALL_COLLIDERS = [
  // Hoàng Thành Huế (x = -83.5..-28.5, z = 353.5..432.5, chừa cổng Bắc & Nam rộng 10m tại x = -61..-51)
  { id: 'hue-wall-w', minX: -84.1, maxX: -82.9, minZ: 353.0, maxZ: 433.0, h: 3.4 },
  { id: 'hue-wall-e', minX: -29.1, maxX: -27.9, minZ: 353.0, maxZ: 433.0, h: 3.4 },
  { id: 'hue-wall-nw', minX: -84.1, maxX: -61.0, minZ: 352.9, maxZ: 354.1, h: 3.4 },
  { id: 'hue-wall-ne', minX: -51.0, maxX: -27.9, minZ: 352.9, maxZ: 354.1, h: 3.4 },
  { id: 'hue-wall-sw', minX: -84.1, maxX: -61.0, minZ: 431.9, maxZ: 433.1, h: 3.4 },
  { id: 'hue-wall-se', minX: -51.0, maxX: -27.9, minZ: 431.9, maxZ: 433.1, h: 3.4 },

  // Văn Miếu — Khuê Văn Các (x = -195.5..-141.5, z = 481.5..539.5, chừa cổng Văn Miếu Môn x = -173..-163)
  { id: 'vm-wall-w', minX: -196.1, maxX: -194.9, minZ: 481.0, maxZ: 540.0, h: 2.9 },
  { id: 'vm-wall-e', minX: -142.1, maxX: -140.9, minZ: 481.0, maxZ: 540.0, h: 2.9 },
  { id: 'vm-wall-s', minX: -196.1, maxX: -140.9, minZ: 538.9, maxZ: 540.1, h: 2.9 },
  { id: 'vm-wall-nw', minX: -196.1, maxX: -173.0, minZ: 480.9, maxZ: 482.1, h: 2.9 },
  { id: 'vm-wall-ne', minX: -163.0, maxX: -140.9, minZ: 480.9, maxZ: 482.1, h: 2.9 },

  // Chùa Một Cột (x = -291..-251, z = 483.5..527.5, chừa cổng Tam Quan x = -277..-267)
  { id: 'cmc-wall-w', minX: -291.6, maxX: -290.4, minZ: 483.0, maxZ: 528.0, h: 2.5 },
  { id: 'cmc-wall-e', minX: -251.6, maxX: -250.4, minZ: 483.0, maxZ: 528.0, h: 2.5 },
  { id: 'cmc-wall-s', minX: -291.6, maxX: -250.4, minZ: 526.9, maxZ: 528.1, h: 2.5 },
  { id: 'cmc-wall-nw', minX: -291.6, maxX: -277.0, minZ: 482.9, maxZ: 484.1, h: 2.5 },
  { id: 'cmc-wall-ne', minX: -267.0, maxX: -250.4, minZ: 482.9, maxZ: 484.1, h: 2.5 },

  // Phố Cổ Hội An — dải lan can gỗ đầu phố Bắc (chừa Cổng Phố Cổ x = -62..-50)
  { id: 'ha-bal-w', minX: -82.0, maxX: -62.0, minZ: 462.4, maxZ: 463.6, h: 1.8 },
  { id: 'ha-bal-e', minX: -50.0, maxX: -30.0, minZ: 462.4, maxZ: 463.6, h: 1.8 },

  // Công Trường Công Xã Paris — Nhà Thờ Đức Bà (hàng rào sắt uốn & trụ gạch chừa cổng Bắc/Nam/Tây)
  { id: 'nd-fence-wn', minX: 124.0, maxX: 125.0, minZ: 353.0, maxZ: 388.0, h: 1.9 },
  { id: 'nd-fence-ws', minX: 124.0, maxX: 125.0, minZ: 396.0, maxZ: 431.0, h: 1.9 },
  { id: 'nd-fence-e', minX: 155.0, maxX: 156.0, minZ: 353.0, maxZ: 431.0, h: 1.9 },
  { id: 'nd-fence-nw', minX: 124.0, maxX: 136.0, minZ: 352.5, maxZ: 353.5, h: 1.9 },
  { id: 'nd-fence-ne', minX: 144.0, maxX: 156.0, minZ: 352.5, maxZ: 353.5, h: 1.9 },
  { id: 'nd-fence-sw', minX: 124.0, maxX: 135.0, minZ: 430.5, maxZ: 431.5, h: 1.9 },
  { id: 'nd-fence-se', minX: 145.0, maxX: 156.0, minZ: 430.5, maxZ: 431.5, h: 1.9 },

  // Trụ cổng Đền Ngọc Sơn (bờ Đông Hồ Gươm, chừa lối đi Cầu Thê Húc z = 388..396)
  { id: 'hk-pier-n', minX: -146.9, maxX: -145.1, minZ: 386.1, maxZ: 387.9, h: 5.5 },
  { id: 'hk-pier-s', minX: -146.9, maxX: -145.1, minZ: 396.1, maxZ: 397.9, h: 5.5 },

  // Trụ cổng Chợ Bến Thành (Bắc & Nam)
  { id: 'bt-pier-sw', minX: 48.2, maxX: 49.8, minZ: 430.2, maxZ: 431.8, h: 6.2 },
  { id: 'bt-pier-se', minX: 62.2, maxX: 63.8, minZ: 430.2, maxZ: 431.8, h: 6.2 },
  { id: 'bt-pier-nw', minX: 48.2, maxX: 49.8, minZ: 352.2, maxZ: 353.8, h: 6.2 },
  { id: 'bt-pier-ne', minX: 62.2, maxX: 63.8, minZ: 352.2, maxZ: 353.8, h: 6.2 },

  // Trụ cổng Landmark 81 SkyPark
  { id: 'l81-pier-w', minX: 48.2, maxX: 49.8, minZ: 465.2, maxZ: 466.8, h: 6.8 },
  { id: 'l81-pier-e', minX: 62.2, maxX: 63.8, minZ: 465.2, maxZ: 466.8, h: 6.8 },

  // Trụ cổng Phố Đi Bộ Bitexco
  { id: 'bx-pier-w', minX: 133.2, maxX: 134.8, minZ: 464.2, maxZ: 465.8, h: 6.0 },
  { id: 'bx-pier-e', minX: 145.2, maxX: 146.8, minZ: 464.2, maxZ: 465.8, h: 6.0 },

  // Trụ cổng Cầu Vàng Bà Nà Hills (phía Tây) & Đảo Ti Tốp (phía Đông)
  { id: 'cv-pier-n', minX: 193.2, maxX: 194.8, minZ: 392.2, maxZ: 393.8, h: 6.4 },
  { id: 'cv-pier-s', minX: 193.2, maxX: 194.8, minZ: 406.2, maxZ: 407.8, h: 6.4 },
  { id: 'tt-pier-n', minX: 263.2, maxX: 264.8, minZ: 392.2, maxZ: 393.8, h: 5.8 },
  { id: 'tt-pier-s', minX: 263.2, maxX: 264.8, minZ: 406.2, maxZ: 407.8, h: 5.8 },
];

/** V_65: 10 quần thể hoàn chỉnh (tường/hàng rào/cổng mở/nhà lân cận đồng bộ/nhân vật canh giữ). */
export const VIETNAM_PRECINCTS = [
  { id: 'hoan-kiem', name: 'Quần thể Hồ Hoàn Kiếm & Đền Ngọc Sơn', district: 'ha-noi', theme: 'hanoi', gate: { x: -146, z: 392 }, buildings: ['pho-thin-hn', 'bun-cha-hn', 'ca-phe-trung', 'banh-com-hn'] },
  { id: 'chua-mot-cot', name: 'Khu di tích Chùa Một Cột', district: 'ha-noi', theme: 'hanoi', gate: { x: -272, z: 483.5 }, buildings: ['nha-hat-lon-hn'] },
  { id: 'khue-van-cac', name: 'Văn Miếu — Quốc Tử Giám', district: 'ha-noi', theme: 'hanoi', gate: { x: -168, z: 481.5 }, buildings: ['hang-gai-silk'] },
  { id: 'ngo-mon-hue', name: 'Hoàng Thành Huế — Ngọ Môn', district: 'hue-hoi-an', theme: 'hue', gate: { x: -56, z: 353.5 }, buildings: ['bun-bo-hue', 'che-hue-royal', 'ao-dai-hue', 'tra-cung-dinh'] },
  { id: 'chua-cau-hoi-an', name: 'Phố Cổ Hội An & Chùa Cầu', district: 'hue-hoi-an', theme: 'hoian', gate: { x: -56, z: 463 }, buildings: ['cao-lau-hoian', 'banh-mi-phuong'] },
  { id: 'cho-ben-thanh', name: 'Quảng trường Chợ Bến Thành', district: 'sai-gon', theme: 'saigon_colonial', gate: { x: 56, z: 431 }, buildings: ['com-tam-sg', 'banh-mi-sg', 'ca-phe-bet-sg', 'hu-tieu-sg'] },
  { id: 'nha-tho-duc-ba', name: 'Công Trường Công Xã Paris — Đức Bà', district: 'sai-gon', theme: 'saigon_colonial', gate: { x: 140, z: 431 }, buildings: [] },
  { id: 'landmark-81', name: 'Công viên Landmark 81 SkyPark', district: 'sai-gon', theme: 'saigon_modern', gate: { x: 56, z: 466 }, buildings: ['banh-xeo-sg', 'saigon-sky-cafe'] },
  { id: 'bitexco-tower', name: 'Phố Đi Bộ Nguyễn Huệ — Bitexco', district: 'sai-gon', theme: 'saigon_modern', gate: { x: 140, z: 465 }, buildings: [] },
  { id: 'cau-vang-ha-long', name: 'Cổng Bà Nà Hills & Đảo Ti Tốp', district: 'ha-long', theme: 'halong', gate: { x: 194, z: 400 }, buildings: ['hai-san-ha-long', 'resort-ti-top'] },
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
 * 20 tòa nhà Việt Nam (cùng định dạng EXPANSION_SPECS + trường thứ 22 `vnTheme`).
 * V_65: đồng bộ kiến trúc, màu tường và mái ngói theo đúng chủ đề từng quần thể di tích!
 */
export const VIETNAM_BUILDING_SPECS = [
  // === PHỐ CỔ HÀ NỘI & HỒ GƯƠM (+6): tường vàng kem/vàng nghệ cổ + mái ngói đỏ thẫm ===
  ['pho-thin-hn', -302, 364, 14, 12, 12, '#f2cf74', '#b8432e', '#ff944d', 'PHỞ THÌN BỜ HỒ', 'ha-noi', 'cafe', 'villa', 'PHỞ HN', true, true, null, 41, '🍜 Phở Thìn Bờ Hồ', 'Kiên', 'Tô phở tái lăn thơm nức mùi gừng hành đúng chất Hà Nội!', 'hanoi'],
  ['bun-cha-hn', -302, 414, 14, 12, 11, '#ebd08a', '#c24832', '#ffe14d', 'BÚN CHẢ HÀNG MÀNH', 'ha-noi', 'cafe', 'villa', 'BÚN CHẢ', true, true, null, 42, '🥢 Bún Chả Hàng Mành', 'Hương', 'Chả nướng than hoa giòn rụm kèm nước mắm chua ngọt hết sảy!', 'hanoi'],
  ['ca-phe-trung', -132, 364, 14, 12, 13, '#e8c47c', '#b8432e', '#ffb36b', 'CÀ PHÊ TRỨNG', 'ha-noi', 'cafe', 'villa', 'CÀ PHÊ', true, true, null, 43, '☕ Cà Phê Trứng Phố Cổ', 'Giảng', 'Lớp kem trứng bông mịn béo ngậy trên tách cà phê nóng hổi!', 'hanoi'],
  ['banh-com-hn', -132, 414, 14, 12, 11, '#dbe0b4', '#b8432e', '#7cff6b', 'BÁNH CỐM HÀNG THAN', 'ha-noi', 'bakery', 'villa', 'CỐM', true, false, null, 44, '🍃 Bánh Cốm Hàng Than', 'Cúc', 'Bánh cốm xanh dẻo thơm mùi lá sen mùa thu Hà Nội!', 'hanoi'],
  ['nha-hat-lon-hn', -298, 472, 16, 14, 16, '#fff0b3', '#e8a838', '#ffe14d', 'NHÀ HÁT LỚN HN', 'ha-noi', 'cinema', 'civic', 'HÁT LỚN', true, false, 'garden', 0, '🎭 Nhà Hát Lớn Hà Nội', 'Hòa', 'Sân khấu vàng rực phong cách cổ điển giữa lòng Thủ đô!', 'hanoi'],
  ['hang-gai-silk', -132, 472, 14, 12, 13, '#f5dfb0', '#c24832', '#ff7eb6', 'LỤA HÀNG GAI', 'ha-noi', 'shop', 'villa', 'LỤA', true, false, null, 45, '🧣 Phố Lụa Hàng Gai', 'Thúy', 'Khăn lụa mềm mại và nón lá vẽ tay xinh xắn mang về làm quà!', 'hanoi'],

  // === CỐ ĐÔ HUẾ & HỘI AN (+6): Huế mái ngói đỏ/xanh ngọc cung đình; Hội An vàng nghệ + ngói rêu nâu ===
  ['bun-bo-hue', -93.5, 360, 14, 12, 11, '#f5dfb5', '#b83a2c', '#ff5d3a', 'BÚN BÒ HUẾ', 'hue-hoi-an', 'cafe', 'villa', 'BÚN BÒ', true, true, null, 46, '🌶️ Bún Bò Huế Cố Đô', 'Huệ', 'Nước dùng sả ớt cay nồng đậm đà hương vị miền Trung!', 'hue'],
  ['che-hue-royal', -18.5, 360, 14, 12, 11, '#f0d399', '#2e8b57', '#ffe14d', 'CHÈ HẺM HUẾ', 'hue-hoi-an', 'bakery', 'villa', 'CHÈ HUẾ', true, true, null, 47, '🍧 Chè Hẻm Cố Đô', 'Mơ', 'Chè bột lọc heo quay và chè hạt sen long nhãn ngọt thanh!', 'hue'],
  ['ao-dai-hue', -93.5, 426, 14, 12, 12, '#d8c2f0', '#b83a2c', '#d580ff', 'ÁO DÀI TÍM HUẾ', 'hue-hoi-an', 'shop', 'villa', 'ÁO DÀI', true, false, null, 48, '👘 Tiệm Áo Dài Tím Huế', 'Nga', 'Sắc tím mộng mơ xứ Huế lung linh bên bờ sông Hương!', 'hue'],
  ['tra-cung-dinh', -18.5, 426, 14, 12, 12, '#f5d489', '#2e8b57', '#ffe14d', 'TRÀ CUNG ĐÌNH', 'hue-hoi-an', 'cafe', 'villa', null, true, true, null, 0, '🍵 Trà Cung Đình Huế', 'Đình', 'Ấm trà thảo mộc hoàng cung giúp tinh thần sảng khoái ngay!', 'hue'],
  ['cao-lau-hoian', -92, 472, 14, 12, 11, '#f0c44d', '#8f4531', '#ffe14d', 'CAO LẦU HỘI AN', 'hue-hoi-an', 'cafe', 'villa', 'CAO LẦU', true, true, null, 49, '🏮 Cao Lầu Phố Hội', 'Thu', 'Mái ngói rêu phong và tô cao lầu đậm vị dưới ánh đèn lồng!', 'hoian'],
  ['banh-mi-phuong', -20, 472, 14, 12, 11, '#eab846', '#9e442f', '#ff944d', 'BÁNH MÌ PHƯỢNG', 'hue-hoi-an', 'bakery', 'villa', 'BÁNH MÌ', true, true, null, 50, '🥖 Bánh Mì Phượng Hội An', 'Phượng', 'Ổ bánh mì nóng giòn đầy ắp nhân nướng thơm lừng cả góc phố!', 'hoian'],

  // === TRUNG TÂM SÀI GÒN (+6): Bắc (Chợ Bến Thành) nhà phố Đông Dương vàng kem; Nam (Landmark/Bitexco) hiện đại ===
  ['com-tam-sg', 20, 360, 14, 12, 12, '#f5dca0', '#c9342b', '#ff944d', 'CƠM TẤM SÀI GÒN', 'sai-gon', 'cafe', 'shophouse', 'CƠM TẤM', true, true, 'ac_units', 51, '🍚 Cơm Tấm Sườn Bì Chả', 'Sơn', 'Dĩa cơm tấm sườn nướng mỡ hành ăn xong chạy siêu khỏe luôn!', 'saigon_colonial'],
  ['banh-mi-sg', 92, 360, 14, 12, 12, '#f7e29c', '#2e8b57', '#ffe14d', 'BÁNH MÌ SÀI GÒN', 'sai-gon', 'bakery', 'shophouse', 'BÁNH MÌ', true, true, null, 52, '🥖 Bánh Mì Chảo Sài Gòn', 'Tài', 'Nhanh gọn nóng giòn đúng nhịp sống sôi động Sài Gòn!', 'saigon_colonial'],
  ['ca-phe-bet-sg', 20, 426, 14, 12, 12, '#edd09c', '#2e8b57', '#4df5ff', 'CÀ PHÊ BỆT SG', 'sai-gon', 'cafe', 'shophouse', 'CÀ PHÊ', true, true, 'garden', 53, '🧋 Cà Phê Sữa Đá Bệt', 'Nhân', 'Ngồi vỉa hè ngắm Nhà Thờ Đức Bà và uống ly bạc xỉu mát lạnh!', 'saigon_colonial'],
  ['hu-tieu-sg', 92, 426, 14, 12, 12, '#f5c4a1', '#c9342b', '#ff7eb6', 'HỦ TIẾU GÕ SG', 'sai-gon', 'cafe', 'shophouse', 'HỦ TIẾU', true, true, 'ac_units', 54, '🍜 Hủ Tiếu Nam Vang SG', 'Hùng', 'Nước lèo ngọt thanh nghi ngút khói suốt đêm Sài Gòn!', 'saigon_colonial'],
  ['banh-xeo-sg', 20, 472, 14, 12, 13, '#9ad4f5', '#4df5ff', '#ffe14d', 'BÁNH XÈO NAM BỘ', 'sai-gon', 'cafe', 'art_deco', 'BÁNH XÈO', true, true, 'billboard', 55, '🥞 Bánh Xèo Nam Bộ', 'Vũ', 'Vành bánh vàng giòn rụm gói rau sống tươi ngon hết ý!', 'saigon_modern'],
  ['saigon-sky-cafe', 92, 472, 14, 12, 19, '#7ce8ff', '#4df5ff', '#4df5ff', 'SAIGON SKY BAR', 'sai-gon', 'rooftop_lounge', 'glass_tower', 'SKY SG', false, false, 'neon_crown', 0, '🌃 Saigon Sky Café', 'Khôi', 'Ngắm trọn Landmark 81 và Tháp Bitexco rực sáng về đêm!', 'saigon_modern'],

  // === VỊNH HẠ LONG & CẦU VÀNG (+2): nghỉ dưỡng gỗ/ngói nhiệt đới bên vịnh ===
  ['hai-san-ha-long', 280, 382, 16, 12, 11, '#7ce8c8', '#e8b85a', '#4df5ff', 'HẢI SẢN HẠ LONG', 'ha-long', 'beach', 'kiosk', null, false, true, null, 0, '🦀 Hải Sản Vịnh Hạ Long', 'Hải', 'Chả mực giã tay và ghẹ hấp nóng hổi ngay bên bờ vịnh xanh!', 'halong'],
  ['resort-ti-top', 326, 424, 18, 12, 12, '#ffe0b2', '#c95b3c', '#ff4fd8', 'RESORT ĐẢO TI TỐP', 'ha-long', 'beach', 'villa', null, true, false, null, 0, '🏝️ Resort Đảo Ti Tốp', 'Ngọc', 'Qua Cầu Vàng tới đảo nghỉ dưỡng ngắm Hòn Trống Mái cực chill!', 'halong'],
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

/**
 * V_65: Cấm vệ quân, nhà nho, người giữ phố cổ và bảo vệ túc trực tại cổng / tuần tra
 * trong từng quần thể. Toàn bộ tên là tên riêng thuần Việt (không tiền tố xưng hô/chức danh).
 */
export const VIETNAM_PRECINCT_NPCS = [
  // Hoàng Thành Huế (6 cấm vệ quân gác cổng Bắc, Ngọ Môn, cổng Nam + 1 tuần tra sân trong)
  { id: 'hue-gn-w', district: 'hue-hoi-an', x: -61.5, z: 350.2, yaw: Math.PI, role: 'guard', job: 'imperial_guard', name: 'Quân', line: 'Hoàng Thành Huế mở cổng chào đón! Đi giữa cổng nhé!' },
  { id: 'hue-gn-e', district: 'hue-hoi-an', x: -50.5, z: 350.2, yaw: Math.PI, role: 'guard', job: 'imperial_guard', name: 'Trọng', line: 'Giữ trật tự trong kinh thành để giữ nét trang nghiêm nha!' },
  { id: 'hue-nm-w', district: 'hue-hoi-an', x: -60.5, z: 379.8, yaw: Math.PI, role: 'guard', job: 'imperial_guard', name: 'Phúc', line: 'Đây là Ngọ Môn — cổng chính của Hoàng Thành Huế!' },
  { id: 'hue-nm-e', district: 'hue-hoi-an', x: -51.5, z: 379.8, yaw: Math.PI, role: 'guard', job: 'imperial_guard', name: 'Long', line: 'Hai bên có cầu thang đá lên lầu Ngũ Phụng ngắm toàn khu!' },
  { id: 'hue-gs-w', district: 'hue-hoi-an', x: -61.5, z: 435.5, yaw: 0, role: 'guard', job: 'imperial_guard', name: 'Hạo', line: 'Đi thẳng qua cổng Nam là tới Kỳ Đài và sân Ngọ Môn!' },
  { id: 'hue-gs-e', district: 'hue-hoi-an', x: -50.5, z: 435.5, yaw: 0, role: 'guard', job: 'imperial_guard', name: 'Nghĩa', line: 'Bún bò Huế và trà cung đình ở ngay hai bên tường thành!' },
  { id: 'hue-patrol', district: 'hue-hoi-an', x: -72, z: 412, yaw: Math.PI / 2, role: 'guard', job: 'imperial_guard', name: 'Kiệt', line: 'Cấm vệ đang đi tuần sân trong Hoàng Thành!', route: [[-72, 412], [-40, 412], [-40, 424], [-72, 424]] },

  // Phố Cổ Hội An (2 người giữ phố cổ ở cổng Bắc + 1 tuần tra chợ đêm đèn lồng)
  { id: 'ha-gn-w', district: 'hue-hoi-an', x: -62.5, z: 460.5, yaw: Math.PI, role: 'guard', job: 'heritage_keeper', name: 'Lành', line: 'Chào mừng tới Phố Cổ Hội An! Đợi tối đèn lồng đẹp lắm!' },
  { id: 'ha-gn-e', district: 'hue-hoi-an', x: -49.5, z: 460.5, yaw: Math.PI, role: 'guard', job: 'heritage_keeper', name: 'Tâm', line: 'Chùa Cầu bắc qua kênh hoa đăng ở ngay phía trong cổng!' },
  { id: 'ha-patrol', district: 'hue-hoi-an', x: -72, z: 524, yaw: Math.PI / 2, role: 'guard', job: 'heritage_keeper', name: 'Diệp', line: 'Đèn lồng hoa đăng tối nay thắp sáng cả dòng Sông Hoài!', route: [[-72, 524], [-40, 524], [-40, 538], [-72, 538]] },

  // Văn Miếu — Khuê Văn Các (cấm vệ + nhà nho ở cổng Văn Miếu Môn + nhà nho đi dạo sân trong)
  { id: 'vm-gn-w', district: 'ha-noi', x: -173.5, z: 478.8, yaw: Math.PI, role: 'guard', job: 'imperial_guard', name: 'Cường', line: 'Khu di tích Văn Miếu! Mời bước qua cổng Văn Miếu Môn!' },
  { id: 'vm-gn-e', district: 'ha-noi', x: -162.5, z: 478.8, yaw: Math.PI, role: 'guard', job: 'scholar', name: 'Trí', line: 'Hiền tài là nguyên khí của quốc gia — nhớ xem bia tiến sĩ!' },
  { id: 'vm-patrol', district: 'ha-noi', x: -184, z: 492, yaw: Math.PI / 2, role: 'guard', job: 'scholar', name: 'Văn', line: 'Giếng Thiên Quang soi bóng Khuê Văn Các thật thanh bình!', route: [[-184, 492], [-152, 492], [-152, 512], [-184, 512]] },

  // Chùa Một Cột (2 người giữ chùa ở cổng Tam Quan)
  { id: 'cmc-gn-w', district: 'ha-noi', x: -277.5, z: 481.0, yaw: Math.PI, role: 'guard', job: 'heritage_keeper', name: 'Sen', line: 'Tam Quan Chùa Một Cột — bước nhẹ chân giữ yên tĩnh nha!' },
  { id: 'cmc-gn-e', district: 'ha-noi', x: -266.5, z: 481.0, yaw: Math.PI, role: 'guard', job: 'heritage_keeper', name: 'Liên', line: 'Đài Liên Hoa nở giữa hồ sen quanh năm mát rượi!' },

  // Hồ Hoàn Kiếm — Cổng Đền Ngọc Sơn
  { id: 'hk-gn-n', district: 'ha-noi', x: -143.0, z: 385.5, yaw: Math.PI / 2, role: 'guard', job: 'scholar', name: 'Hiếu', line: 'Qua Cầu Thê Húc đỏ son là tới Đền Ngọc Sơn linh thiêng!' },
  { id: 'hk-gn-s', district: 'ha-noi', x: -143.0, z: 398.5, yaw: Math.PI / 2, role: 'guard', job: 'heritage_keeper', name: 'Hạnh', line: 'Dạo một vòng bờ hồ rồi ghé uống cà phê trứng nha!' },

  // Chợ Bến Thành (bảo vệ + tiểu thương ở cổng Nam)
  { id: 'bt-gs-w', district: 'sai-gon', x: 49.0, z: 433.8, yaw: 0, role: 'guard', job: 'security_guard', name: 'Tuấn', line: 'Chợ Bến Thành đông vui cả ngày — giữ kỹ đồ nhé!' },
  { id: 'bt-gs-e', district: 'sai-gon', x: 63.0, z: 433.8, yaw: 0, role: 'guard', job: 'vendor', name: 'Lan', line: 'Ghé vô mua quà lưu niệm và ăn cơm tấm nóng hổi đi!' },

  // Công Trường Công Xã Paris — Nhà Thờ Đức Bà
  { id: 'nd-gs-w', district: 'sai-gon', x: 134.0, z: 433.8, yaw: 0, role: 'guard', job: 'security_guard', name: 'Minh', line: 'Quảng trường Đức Bà có đàn bồ câu cực dễ thương nha!' },
  { id: 'nd-gs-e', district: 'sai-gon', x: 146.0, z: 433.8, yaw: 0, role: 'guard', job: 'security_guard', name: 'Nam', line: 'Nhớ chụp một tấm trước cửa sổ hoa hồng kính màu!' },

  // Landmark 81 SkyPark
  { id: 'l81-gn-w', district: 'sai-gon', x: 49.5, z: 463.4, yaw: Math.PI, role: 'guard', job: 'security_guard', name: 'Đạt', line: 'Công viên SkyPark Landmark 81 đón bạn ngắm toàn thành phố!' },
  { id: 'l81-gn-e', district: 'sai-gon', x: 62.5, z: 463.4, yaw: Math.PI, role: 'guard', job: 'security_guard', name: 'Tín', line: 'Bay lên đài ngắm tầng 66 để nhìn trọn Sài Gòn từ trên cao!' },

  // Tháp Bitexco — Phố Đi Bộ Nguyễn Huệ
  { id: 'bx-gn-w', district: 'sai-gon', x: 134.0, z: 488.5, yaw: Math.PI, role: 'guard', job: 'security_guard', name: 'Khoa', line: 'Phố đi bộ Nguyễn Huệ và đài sen ánh sáng ngay trước tháp!' },
  { id: 'bx-gn-e', district: 'sai-gon', x: 146.0, z: 488.5, yaw: Math.PI, role: 'guard', job: 'security_guard', name: 'Bảo', line: 'Trực thăng đậu sẵn trên sân đỗ vươn ngang tầng 36!' },

  // Cầu Vàng Bà Nà Hills & Đảo Ti Tốp — Vịnh Hạ Long
  { id: 'cv-gw-n', district: 'ha-long', x: 190.8, z: 392.2, yaw: -Math.PI / 2, role: 'guard', job: 'security_guard', name: 'Dũng', line: 'Chào mừng qua cổng Bà Nà Hills lên Cầu Vàng Đà Nẵng!' },
  { id: 'cv-gw-s', district: 'ha-long', x: 190.8, z: 407.8, yaw: -Math.PI / 2, role: 'guard', job: 'security_guard', name: 'Phong', line: 'Đôi bàn tay đá khổng lồ nâng trọn cây cầu vươn ra vịnh xanh!' },
  { id: 'tt-ge-n', district: 'ha-long', x: 267.0, z: 392.5, yaw: -Math.PI / 2, role: 'guard', job: 'heritage_keeper', name: 'Khánh', line: 'Tới Đảo Ti Tốp rồi! Lên đỉnh lầu đỏ ngắm Hòn Trống Mái nha!' },
  { id: 'hl-pier-w', district: 'ha-long', x: 295.0, z: 444.5, yaw: 0, role: 'guard', job: 'security_guard', name: 'Lâm', line: 'Thuyền Vịnh Hạ Long đậu ngay cầu tàu — nhớ mặc áo phao!' },
  { id: 'hl-pier-e', district: 'ha-long', x: 309.0, z: 444.5, yaw: 0, role: 'guard', job: 'security_guard', name: 'Sơn', line: 'Ra vịnh ngắm hai hòn Trống Mái và thuyền buồm cánh dơi đỏ!' },
];

/** V_92: one shared answer for a miss (see world3d-logic.js). */
const MISS = Object.freeze({ hit: false });

function pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ) {
  const cx = Math.max(minX, Math.min(rx, maxX));
  const cz = Math.max(minZ, Math.min(rz, maxZ));
  const dx = rx - cx;
  const dz = rz - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return MISS;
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

/** V_92: the box round all of them. Most of the city lies outside it. */
const VIETNAM_BOUNDS = [...VIETNAM_COLLIDERS, ...VIETNAM_WALL_COLLIDERS].reduce((b, c) => ({
  minX: Math.min(b.minX, c.minX), maxX: Math.max(b.maxX, c.maxX), minZ: Math.min(b.minZ, c.minZ), maxZ: Math.max(b.maxZ, c.maxZ),
}), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });

/** Va chạm với các công trình địa danh VÀ tường/trụ cổng quần thể Việt Nam. Bỏ qua hộp thấp hơn `y + 1.2`. */
export function resolveVietnamCollisions(x, z, radius, y = 0) {
  const B = VIETNAM_BOUNDS;
  if (x < B.minX - radius || x > B.maxX + radius || z < B.minZ - radius || z > B.maxZ + radius) return { x, z, hit: false };
  let rx = x;
  let rz = z;
  let hit = false;
  for (const list of [VIETNAM_COLLIDERS, VIETNAM_WALL_COLLIDERS]) {
    for (const box of list) {
      if (box.h && y >= box.h - 1.2) continue;
      const r = pushCircleOutBox(rx, rz, radius, box.minX, box.maxX, box.minZ, box.maxZ);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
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
