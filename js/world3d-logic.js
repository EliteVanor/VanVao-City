// Quy tắc thuần túy cho Thành Phố Mèowami 3D (705m x 620m, 12 khu vực, 58 tòa nhà, 12 quán đi thẳng vào,
// 46 cửa phòng riêng), vật lý 18 phương tiện đa ghế (2–6 chỗ), kinh tế Bút Sáp Cash,
// chu kỳ Ngày/Hoàng hôn/Đêm, hỗ trợ Co-Op nhiều ghế, và hệ thống 3 phần thưởng.
// Không phụ thuộc DOM hay Three.js để chạy unit test độc lập.

export const WORLD = {
  minX: -320,
  maxX: 205, // bờ biển đất liền; cầu gỗ, Đảo Đôi Mèo Con, Bến Giải Trí và Cảng vươn ra phía Đông
  oceanMaxX: 385,
  minZ: -310,
  maxZ: 310,
  roadWidth: 16,
  roadsX: [-224, -112, 0, 112, 168],
  roadsZ: [-224, -112, 0, 112, 224],
  beachStartX: 178,
  oceanStartX: 205,
  pier: { minX: 200, maxX: 252, minZ: -6, maxZ: 6 },
  keysNorth: { minX: 248, maxX: 348, minZ: -58, maxZ: 22 },
  keysBridge: { minX: 292, maxX: 308, minZ: 18, maxZ: 52 },
  keysSouth: { minX: 256, maxX: 352, minZ: 48, maxZ: 120 },
  keysIsland: { minX: 248, maxX: 348, minZ: -58, maxZ: 22 }, // giữ tương thích ngược cho Đảo Bắc
  amusementPier: { minX: 200, maxX: 292, minZ: -158, maxZ: -96 },
  portPier: { minX: 200, maxX: 296, minZ: 148, maxZ: 218 },
  swamp: { minX: -320, maxX: -120, minZ: 120, maxZ: 310 },
  airport: { minX: -175, maxX: 105, minZ: -296, maxZ: -248 },
  stuntPark: { minX: -215, maxX: -122, minZ: -215, maxZ: -122 },
  sunsetHills: { minX: -320, maxX: -234, minZ: -115, maxZ: 115 },
};

// 12 khu vực đặc trưng của Thành Phố Mèowami
export const DISTRICTS = [
  {
    id: 'san-bay',
    name: 'Sân Bay Meo Air',
    icon: '✈️',
    vibe: 'Đường băng Meo Air & tháp không lưu rực nắng',
    minX: -320, maxX: 168, minZ: -310, maxZ: -224,
  },
  {
    id: 'ben-giai-tri',
    name: 'Bến Tàu Giải Trí',
    icon: '🎢',
    vibe: 'Tàu lượn sáp màu, vòng đu quay & khu arcade ven biển',
    minX: 168, maxX: 385, minZ: -310, maxZ: -80,
  },
  {
    id: 'san-dua',
    name: 'Sân Đua & Công Viên Nhào Lộn',
    icon: '🏁',
    vibe: 'Cầu nhảy nhào lộn tốc độ & gara độ xe cực cháy',
    minX: -320, maxX: -112, minZ: -224, maxZ: -112,
  },
  {
    id: 'pho-dem',
    name: 'Phố Đêm Đèn Lồng',
    icon: '🏮',
    vibe: 'Đèn lồng đỏ vàng, quán phở nóng & phố ẩm thực đêm',
    minX: -112, maxX: 168, minZ: -224, maxZ: -112,
  },
  {
    id: 'doi-hoang-hon',
    name: 'Đồi Hoàng Hôn',
    icon: '🌅',
    vibe: 'Đài thiên văn ngắm sao & biệt thự trên sườn đồi',
    minX: -320, maxX: -224, minZ: -112, maxZ: 112,
  },
  {
    id: 'trung-tam',
    name: 'Trung Tâm Mèowami',
    icon: '🏙️',
    vibe: 'Khách sạn Meo, Công Viên Bút Sáp & tòa nhà chọc trời neon',
    minX: 0, maxX: 112, minZ: -112, maxZ: 112,
  },
  {
    id: 'khu-bu-sap',
    name: 'Phố Sắc Màu Bút Sáp',
    icon: '🖍️',
    vibe: 'Tranh tường bút sáp pastel, rạp phim 6D & xóm nhà xinh',
    minX: -224, maxX: 0, minZ: -112, maxZ: 112,
  },
  {
    id: 'bai-bien',
    name: 'Bãi Biển Mèo Vàng',
    icon: '🏖️',
    vibe: 'Bờ cát vàng rực, sân bóng rổ & bãi đáp trực thăng',
    minX: 112, maxX: 222, minZ: -112, maxZ: 135,
  },
  {
    id: 'dao-doi',
    name: 'Đảo Đôi Mèo Con',
    icon: '🏝️',
    vibe: 'Cầu treo hồng vàng nối hai hòn đảo nhiệt đới xanh mát',
    minX: 222, maxX: 385, minZ: -80, maxZ: 135,
  },
  {
    id: 'dam-lay',
    name: 'Đầm Lầy Cá Sấu Xanh',
    icon: '🐊',
    vibe: 'Đầm lầy sáp xanh, thuyền quạt gió & những chú cá sấu vui tính',
    minX: -320, maxX: -112, minZ: 112, maxZ: 310,
  },
  {
    id: 'dai-hoc',
    name: 'Khu Đại Học & Sân Vận Động',
    icon: '🎓',
    vibe: 'Giảng đường sáp màu, thư viện & sân vận động Mèowami',
    minX: -112, maxX: 168, minZ: 112, maxZ: 310,
  },
  {
    id: 'cang-meowami',
    name: 'Cảng Mèowami',
    icon: '🚢',
    vibe: 'Cần cẩu container sặc sỡ & Du Thuyền Meo khổng lồ',
    minX: 168, maxX: 385, minZ: 135, maxZ: 310,
  },
];

export function getDistrictAt(x, z) {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return { id: d.id, name: d.name, icon: d.icon, vibe: d.vibe };
    }
  }
  const center = DISTRICTS.find((d) => d.id === 'trung-tam') || DISTRICTS[0];
  return { id: center.id, name: center.name, icon: center.icon, vibe: center.vibe };
}

// 58 tòa nhà phân bố khắp 12 khu vực Mèowami:
// - 12 tòa trọng điểm `enterable: true` mở cửa hướng Nam đi thẳng vào trong
// - 46 tòa còn lại `doorEnterable: true` bấm F/🚪 trước cửa Nam để vào phòng riêng
export const BUILDINGS = [
  // === 1. TRUNG TÂM MÈOWAMI (7 tòa: 4 enterable + 3 doorEnterable) ===
  { id: 'hotel-meo', x: 28, z: -41, w: 28, d: 10, h: 22, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'KHÁCH SẠN MEO', style: 'deco', district: 'trung-tam', roomTheme: 'civic', enterable: true, doorW: 5.2, floorColor: '#ffe8f3' },
  { id: 'meo-boba', x: 20, z: -19, w: 14, d: 12, h: 13, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'TRÀ SỮA MEO', style: 'deco', district: 'trung-tam', roomTheme: 'cafe', enterable: true, doorW: 4.4, floorColor: '#e6fff7' },
  { id: 'palm-club', x: 44, z: -19, w: 14, d: 12, h: 15, color: '#ffd166', accent: '#6ec6ff', neon: '#ffe14d', label: 'CLB PALM MEO', style: 'deco', district: 'trung-tam', roomTheme: 'arcade', doorEnterable: true },
  { id: 'bank-meo', x: 80, z: -38, w: 22, d: 16, h: 28, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'NGÂN HÀNG MEO', style: 'tower', district: 'trung-tam', roomTheme: 'office', enterable: true, doorW: 5.2, floorColor: '#eef8ff' },
  { id: 'police-hq', x: 80, z: -80, w: 22, d: 16, h: 16, color: '#6ec6ff', accent: '#ffffff', neon: '#4da6ff', label: 'TRỤ SỞ CẢNH SÁT', style: 'civic', district: 'trung-tam', roomTheme: 'civic', enterable: true, doorW: 5.0, floorColor: '#e8f3ff' },
  { id: 'meowami-plaza', x: 32, z: -80, w: 24, d: 16, h: 32, color: '#ff9ebb', accent: '#7cc4f0', neon: '#ff4fd8', label: 'MÈOWAMI PLAZA', style: 'tower', district: 'trung-tam', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-hospital', x: 88, z: 22, w: 20, d: 14, h: 18, color: '#fff2f2', accent: '#ff5d73', neon: '#ff7eb6', label: 'BỆNH VIỆN MEO', style: 'deco', district: 'trung-tam', roomTheme: 'civic', doorEnterable: true },

  // === 2. PHỐ SẮC MÀU BÚT SÁP (9 tòa: 4 enterable + 5 doorEnterable) ===
  { id: 'cafe-van', x: -38, z: -34, w: 16, d: 14, h: 18, color: '#8fd3ff', accent: '#ffe14d', neon: '#6ec6ff', label: 'CÀ PHÊ VĂN NGU', style: 'graffiti', district: 'khu-bu-sap', roomTheme: 'cafe', enterable: true, doorW: 4.4, floorColor: '#fff8e6' },
  { id: 'crayon-mart', x: -18, z: -34, w: 14, d: 14, h: 11, color: '#ffb36b', accent: '#ff5d73', neon: '#ff944d', label: 'SIÊU THỊ BÚT SÁP', style: 'graffiti', district: 'khu-bu-sap', roomTheme: 'shop', enterable: true, doorW: 4.4, floorColor: '#fff2e6' },
  { id: 'cinema-6d', x: -28, z: -17, w: 24, d: 10, h: 14, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'RẠP PHIM 6D', style: 'graffiti', district: 'khu-bu-sap', roomTheme: 'arcade', enterable: true, doorW: 5.2, floorColor: '#f3ebff' },
  { id: 'pastel-tower', x: -74, z: -72, w: 22, d: 16, h: 28, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'THÁP SÁP MÀU', style: 'tower', district: 'khu-bu-sap', roomTheme: 'office', doorEnterable: true },
  { id: 'mint-garage', x: -22, z: 38, w: 18, d: 14, h: 10, color: '#6dd5b4', accent: '#ff7eb6', neon: '#4df5ff', label: 'GARA ĐỘ XE', style: 'shop', district: 'khu-bu-sap', roomTheme: 'shop', enterable: true, doorW: 6.0, floorColor: '#e4e8ec' },
  { id: 'pink-house', x: -48, z: 22, w: 14, d: 12, h: 9, color: '#f06bb4', accent: '#ff5d73', neon: '#ff7eb6', label: 'NHÀ HỒNG', style: 'house', district: 'khu-bu-sap', roomTheme: 'home', doorEnterable: true },
  { id: 'purple-house', x: -78, z: 22, w: 14, d: 12, h: 9, color: '#8f6ed5', accent: '#ffe14d', neon: '#d580ff', label: 'NHÀ TÍM', style: 'house', district: 'khu-bu-sap', roomTheme: 'home', doorEnterable: true },
  { id: 'sunny-bakery', x: -64, z: 48, w: 18, d: 14, h: 10, color: '#ffe14d', accent: '#6cc24a', neon: '#ffe14d', label: 'TIỆM BÁNH NẮNG', style: 'house', district: 'khu-bu-sap', roomTheme: 'cafe', doorEnterable: true },
  { id: 'crayon-gallery', x: -168, z: -48, w: 22, d: 16, h: 14, color: '#ff9ebb', accent: '#7ce8c8', neon: '#ff4fd8', label: 'PHÒNG TRANH SÁP', style: 'graffiti', district: 'khu-bu-sap', roomTheme: 'shop', doorEnterable: true },

  // === 3. PHỐ ĐÊM ĐÈN LỒNG (5 tòa: 1 enterable + 4 doorEnterable) ===
  { id: 'pho-beo', x: -34, z: -146, w: 20, d: 14, h: 12, color: '#ff8a80', accent: '#ffe14d', neon: '#ff5d73', label: 'PHỞ BÉO ĐÈN LỒNG', style: 'shop', district: 'pho-dem', roomTheme: 'cafe', enterable: true, doorW: 4.6, floorColor: '#fff2e8' },
  { id: 'lantern-tea', x: -76, z: -146, w: 18, d: 14, h: 11, color: '#ffd166', accent: '#ff5d73', neon: '#ffe14d', label: 'TRÀ ĐẠO ĐÈN LỒNG', style: 'shop', district: 'pho-dem', roomTheme: 'cafe', doorEnterable: true },
  { id: 'dimsum-house', x: -54, z: -190, w: 20, d: 14, h: 12, color: '#ffb36b', accent: '#ff4fd8', neon: '#ff944d', label: 'QUÁN HÁ CẢO MEO', style: 'deco', district: 'pho-dem', roomTheme: 'cafe', doorEnterable: true },
  { id: 'karaoke-meo', x: 34, z: -146, w: 20, d: 14, h: 15, color: '#b892ff', accent: '#4df5ff', neon: '#d580ff', label: 'KARAOKE ĐÈN LỒNG', style: 'deco', district: 'pho-dem', roomTheme: 'arcade', doorEnterable: true },
  { id: 'night-market-mall', x: 78, z: -158, w: 22, d: 16, h: 16, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'CHỢ ĐÊM ĐÈN LỒNG', style: 'shop', district: 'pho-dem', roomTheme: 'shop', doorEnterable: true },

  // === 4. KHU ĐẠI HỌC & SÂN VẬN ĐỘNG (5 tòa: 5 doorEnterable) ===
  { id: 'meo-uni-main', x: -56, z: 148, w: 32, d: 18, h: 18, color: '#c4a1ff', accent: '#ffe14d', neon: '#d580ff', label: 'ĐẠI HỌC MÈOWAMI', style: 'deco', district: 'dai-hoc', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-library', x: -56, z: 192, w: 26, d: 14, h: 14, color: '#8fd3ff', accent: '#ff7eb6', neon: '#4df5ff', label: 'THƯ VIỆN SÁP MÀU', style: 'deco', district: 'dai-hoc', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-dorm', x: -56, z: 268, w: 28, d: 16, h: 16, color: '#ff9ebb', accent: '#7ce8c8', neon: '#ff7eb6', label: 'KÝ TÚC XÁ MEO', style: 'house', district: 'dai-hoc', roomTheme: 'home', doorEnterable: true },
  { id: 'stadium-gate', x: 56, z: 134, w: 28, d: 12, h: 12, color: '#a3e47d', accent: '#ffe14d', neon: '#7cff6b', label: 'CỔNG SÂN VẬN ĐỘNG', style: 'deco', district: 'dai-hoc', roomTheme: 'civic', doorEnterable: true },
  { id: 'science-lab', x: 56, z: 268, w: 26, d: 16, h: 15, color: '#7ce8c8', accent: '#4df5ff', neon: '#4df5ff', label: 'VIỆN KHOA HỌC MEO', style: 'tower', district: 'dai-hoc', roomTheme: 'observatory', doorEnterable: true },

  // === 5. BÃI BIỂN MÈO VÀNG (4 tòa: 4 doorEnterable) ===
  { id: 'coral-hotel', x: 140, z: -56, w: 20, d: 18, h: 20, color: '#ff9ebb', accent: '#4df5ff', neon: '#ff4fd8', label: 'RESORT SAN HÔ', style: 'deco', district: 'bai-bien', roomTheme: 'beach', doorEnterable: true },
  { id: 'surf-shack', x: 140, z: -22, w: 18, d: 14, h: 9, color: '#7ce8c8', accent: '#ffe14d', neon: '#4df5ff', label: 'TIỆM LƯỚT SÓNG', style: 'shop', district: 'bai-bien', roomTheme: 'beach', doorEnterable: true },
  { id: 'ocean-mall', x: 140, z: 32, w: 20, d: 20, h: 16, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'TRUNG TÂM BIỂN VÀNG', style: 'deco', district: 'bai-bien', roomTheme: 'shop', doorEnterable: true },
  { id: 'gelato-bar', x: 140, z: 78, w: 18, d: 14, h: 10, color: '#ffb36b', accent: '#7ce8c8', neon: '#ff944d', label: 'QUÁN KEM MÈO VÀNG', style: 'shop', district: 'bai-bien', roomTheme: 'cafe', doorEnterable: true },

  // === 6. BẾN TÀU GIẢI TRÍ (4 tòa: 1 enterable + 3 doorEnterable) ===
  { id: 'pirate-photo', x: 188, z: -138, w: 12, d: 12, h: 9, color: '#f4a261', accent: '#ffe14d', neon: '#ffe14d', label: 'TRẠM CHỤP ẢNH BIỂN', style: 'house', district: 'ben-giai-tri', roomTheme: 'beach', doorEnterable: true },
  { id: 'arcade-pier', x: 220, z: -138, w: 20, d: 14, h: 11, color: '#b892ff', accent: '#4df5ff', neon: '#ff4fd8', label: 'ARCADE GIẢI TRÍ', style: 'deco', district: 'ben-giai-tri', roomTheme: 'arcade', enterable: true, doorW: 5.0, floorColor: '#efe6ff' },
  { id: 'cotton-candy-booth', x: 248, z: -138, w: 14, d: 12, h: 8, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff7eb6', label: 'QUẦY KẸO BÔNG', style: 'shop', district: 'ben-giai-tri', roomTheme: 'cafe', doorEnterable: true },
  { id: 'coaster-ticket', x: 274, z: -138, w: 14, d: 12, h: 9, color: '#7ce8c8', accent: '#ff5d73', neon: '#4df5ff', label: 'GA TÀU LƯỢN MEO', style: 'deco', district: 'ben-giai-tri', roomTheme: 'arcade', doorEnterable: true },

  // === 7. ĐẢO ĐÔI MÈO CON (5 tòa: 5 doorEnterable) ===
  { id: 'keys-tiki', x: 268, z: -34, w: 14, d: 12, h: 8, color: '#f4a261', accent: '#2a9d8f', neon: '#ffe14d', label: 'QUÁN TIKI ĐẢO BẮC', style: 'house', district: 'dao-doi', roomTheme: 'beach', doorEnterable: true },
  { id: 'cat-lighthouse', x: 298, z: -40, w: 12, d: 12, h: 22, color: '#fff8ee', accent: '#ff5d73', neon: '#ffe14d', label: 'HẢI ĐĂNG MÈO CON', style: 'tower', district: 'dao-doi', roomTheme: 'observatory', doorEnterable: true },
  { id: 'keys-resort', x: 326, z: -34, w: 18, d: 14, h: 12, color: '#ff9ebb', accent: '#4df5ff', neon: '#4df5ff', label: 'RESORT ĐẢO BẮC', style: 'deco', district: 'dao-doi', roomTheme: 'home', doorEnterable: true },
  { id: 'south-villa', x: 274, z: 78, w: 16, d: 14, h: 10, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'BIỆT THỰ ĐẢO NAM', style: 'house', district: 'dao-doi', roomTheme: 'home', doorEnterable: true },
  { id: 'coconut-bar', x: 328, z: 78, w: 16, d: 14, h: 9, color: '#7ce8c8', accent: '#ffe14d', neon: '#4df5ff', label: 'QUÁN DỪA ĐẢO NAM', style: 'house', district: 'dao-doi', roomTheme: 'beach', doorEnterable: true },

  // === 8. CẢNG MÈOWAMI (4 tòa: 4 doorEnterable) ===
  { id: 'port-customs', x: 188, z: 176, w: 14, d: 16, h: 12, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'TRẠM HẢI QUAN CẢNG', style: 'deco', district: 'cang-meowami', roomTheme: 'civic', doorEnterable: true },
  { id: 'cargo-warehouse', x: 224, z: 174, w: 22, d: 16, h: 13, color: '#ffb36b', accent: '#4da6ff', neon: '#ff944d', label: 'KHO HÀNG MÈOWAMI', style: 'shop', district: 'cang-meowami', roomTheme: 'office', doorEnterable: true },
  { id: 'harbor-cafe', x: 266, z: 166, w: 16, d: 12, h: 9, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'CÀ PHÊ BẾN CẢNG', style: 'shop', district: 'cang-meowami', roomTheme: 'cafe', doorEnterable: true },
  { id: 'yacht-club', x: 266, z: 196, w: 18, d: 14, h: 12, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff4fd8', label: 'CLB DU THUYỀN MEO', style: 'deco', district: 'cang-meowami', roomTheme: 'beach', doorEnterable: true },

  // === 9. SÂN BAY MEO AIR (4 tòa: 1 enterable + 3 doorEnterable) ===
  { id: 'airport-terminal', x: -30, z: -242, w: 32, d: 12, h: 12, color: '#e8f4ff', accent: '#4da6ff', neon: '#4df5ff', label: 'NHÀ GA MEO AIR', style: 'deco', district: 'san-bay', roomTheme: 'civic', enterable: true, doorW: 5.6, floorColor: '#eaf5ff' },
  { id: 'airport-tower', x: 24, z: -242, w: 12, d: 12, h: 28, color: '#ffe14d', accent: '#ff5d73', neon: '#ff5d73', label: 'THÁP KHÔNG LƯU MEO', style: 'tower', district: 'san-bay', roomTheme: 'observatory', doorEnterable: true },
  { id: 'meo-hangar', x: 136, z: -268, w: 24, d: 20, h: 13, color: '#dcd8cf', accent: '#4da6ff', neon: '#4df5ff', label: 'XƯỞNG MÁY BAY MEO', style: 'shop', district: 'san-bay', roomTheme: 'office', doorEnterable: true },
  { id: 'sky-fuel-hub', x: -196, z: -268, w: 18, d: 16, h: 10, color: '#ffb36b', accent: '#ffe14d', neon: '#ff944d', label: 'TRẠM NHIÊN LIỆU BAY', style: 'shop', district: 'san-bay', roomTheme: 'shop', doorEnterable: true },

  // === 10. SÂN ĐUA & CÔNG VIÊN NHÀO LỘN (4 tòa: 1 enterable + 3 doorEnterable) ===
  { id: 'turbo-garage', x: -252, z: -146, w: 20, d: 14, h: 10, color: '#4df5ff', accent: '#ff4fd8', neon: '#4df5ff', label: 'GARA TURBO SÁP MÀU', style: 'shop', district: 'san-dua', roomTheme: 'shop', enterable: true, doorW: 6.0, floorColor: '#e6f2f5' },
  { id: 'race-paddock', x: -286, z: -146, w: 18, d: 14, h: 11, color: '#ff5d73', accent: '#ffe14d', neon: '#ff5d73', label: 'TRẠM KỸ THUẬT ĐUA', style: 'deco', district: 'san-dua', roomTheme: 'office', doorEnterable: true },
  { id: 'stunt-club', x: -252, z: -186, w: 20, d: 14, h: 12, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'CLB NHÀO LỘN MEO', style: 'graffiti', district: 'san-dua', roomTheme: 'arcade', doorEnterable: true },
  { id: 'speed-diner', x: -286, z: -186, w: 18, d: 14, h: 9, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'QUÁN ĂN TỐC ĐỘ', style: 'shop', district: 'san-dua', roomTheme: 'cafe', doorEnterable: true },

  // === 11. ĐỒI HOÀNG HÔN (4 tòa: 4 doorEnterable) ===
  { id: 'sunset-observatory', x: -278, z: -68, w: 22, d: 18, h: 20, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'ĐÀI THIÊN VĂN MEO', style: 'tower', district: 'doi-hoang-hon', roomTheme: 'observatory', doorEnterable: true },
  { id: 'hilltop-mansion', x: -278, z: -26, w: 22, d: 16, h: 13, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff4fd8', label: 'DINH THỰ HOÀNG HÔN', style: 'house', district: 'doi-hoang-hon', roomTheme: 'home', doorEnterable: true },
  { id: 'horizon-cafe', x: -278, z: 30, w: 18, d: 14, h: 10, color: '#ffb36b', accent: '#ff7eb6', neon: '#ff944d', label: 'CÀ PHÊ CHÂN TRỜI', style: 'house', district: 'doi-hoang-hon', roomTheme: 'cafe', doorEnterable: true },
  { id: 'sunset-studio', x: -278, z: 74, w: 20, d: 16, h: 14, color: '#b892ff', accent: '#7ce8c8', neon: '#d580ff', label: 'STUDIO NHẠC MEO FM', style: 'graffiti', district: 'doi-hoang-hon', roomTheme: 'office', doorEnterable: true },

  // === 12. ĐẦM LẦY CÁ SẤU XANH (3 tòa: 3 doorEnterable) ===
  { id: 'gator-outpost', x: -166, z: 148, w: 16, d: 14, h: 9, color: '#7ce8c8', accent: '#f4a261', neon: '#7cff6b', label: 'TRẠM CÁ SẤU XANH', style: 'house', district: 'dam-lay', roomTheme: 'beach', doorEnterable: true },
  { id: 'swamp-boathouse', x: -166, z: 190, w: 18, d: 14, h: 9, color: '#f4a261', accent: '#4ea84e', neon: '#ffe14d', label: 'BẾN THUYỀN ĐẦM LẦY', style: 'house', district: 'dam-lay', roomTheme: 'shop', doorEnterable: true },
  { id: 'moss-cabin', x: -268, z: 166, w: 16, d: 14, h: 8, color: '#a3e47d', accent: '#ff9ebb', neon: '#7cff6b', label: 'NHÀ GỖ RÊU XANH', style: 'house', district: 'dam-lay', roomTheme: 'home', doorEnterable: true },
];

// 12 Quán/Tòa Nhà Mở Cửa Trực Tiếp (`enterable: true`) với NPC & Cửa Hàng!
export const SHOPS = [
  {
    id: 'hotel-meo',
    name: '🏨 Sảnh Khách Sạn Meo',
    workerName: 'Lễ Tân Meo VIP',
    workerQuote: 'Gom đủ Quà 1 & Quà 2 rồi leo cầu thang lên sân thượng nhé!',
    x: 28,
    z: -41,
    workerPos: { x: 28, z: -44.2 },
    items: [
      { id: 'vip-boost', name: '✨ Combo VIP (Chạy + Nhảy 30s)', price: 120, effect: 'vip' },
      { id: 'hotel-nap', name: '🛌 Nghỉ ngơi hồi sức VIP', price: 45, effect: 'heal' },
    ],
    helpLabel: '💼 Xách vali khách VIP (+💵 60)',
    helpReward: 60,
    specialAction: 'healRest',
  },
  {
    id: 'meo-boba',
    name: '🧋 Trà Sữa Mèo',
    workerName: 'Chị Mèo Pha Chế',
    workerQuote: 'Trà sữa full trân châu chạy siêu nhanh khắp Mèowami đê!',
    x: 20,
    z: -20.5,
    workerPos: { x: 20, z: -22.6 },
    items: [
      { id: 'boba-speed', name: '🧋 Trà Sữa Siêu Tốc (25s)', price: 50, effect: 'speed' },
      { id: 'boba-cheese', name: '🧀 Trà Sữa Kem Cheese (+Hồi lực)', price: 65, effect: 'vip' },
    ],
    helpLabel: '💼 Phụ pha trà sữa (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'cafe-van',
    name: '☕ Cà Phê Văn Ngu',
    workerName: 'Anh Đạt Barista',
    workerQuote: 'Làm ly cà phê nhảy cao tới nóc nhà Mèowami luôn!',
    x: -38,
    z: -36,
    workerPos: { x: -38, z: -38.5 },
    items: [
      { id: 'coffee-jump', name: '☕ Cà Phê Nhảy Cao (25s)', price: 50, effect: 'jump' },
      { id: 'espresso-run', name: '⚡ Espresso Bứt Tốc (25s)', price: 55, effect: 'speed' },
    ],
    helpLabel: '💼 Bưng bê cà phê (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'mint-garage',
    name: '🔧 Gara Độ Xe Mèowami',
    workerName: 'Chú Bảy Thợ Máy',
    workerQuote: 'Sơn xe neon cháy phố không bạn ơi?',
    x: -22,
    z: 36,
    workerPos: { x: -22, z: 33.8 },
    items: [
      { id: 'paint-pink', name: '🎨 Sơn Neon Hồng', price: 80, effect: 'paint', color: '#ff4fd8' },
      { id: 'paint-cyan', name: '🎨 Sơn Neon Xanh Băng', price: 80, effect: 'paint', color: '#4df5ff' },
      { id: 'paint-gold', name: '🎨 Sơn Vàng Hoàng Kim', price: 80, effect: 'paint', color: '#ffd84a' },
      { id: 'paint-lime', name: '🎨 Sơn Xanh Chuối Neon', price: 80, effect: 'paint', color: '#7cff6b' },
    ],
    helpLabel: '💼 Bơm lốp phụ gara (+💵 55)',
    helpReward: 55,
    specialAction: 'paint',
  },
  {
    id: 'crayon-mart',
    name: '🛍️ Siêu Thị Bút Sáp',
    workerName: 'Bé Na Thu Ngân',
    workerQuote: 'Đội mũ cá mập hay kính râm Mèowami cho ngầu đi!',
    x: -18,
    z: -36,
    workerPos: { x: -18, z: -38.5 },
    items: [
      { id: 'acc-shades', name: '🕶️ Kính Râm Mèowami', price: 100, effect: 'accessory', accessory: 'shades' },
      { id: 'acc-crown', name: '👑 Vương Miện Vàng', price: 120, effect: 'accessory', accessory: 'crown' },
      { id: 'acc-cowboy', name: '🤠 Mũ Cao Bồi Mèowami', price: 100, effect: 'accessory', accessory: 'cowboy' },
      { id: 'acc-shark', name: '🦈 Mũ Cá Mập Béo', price: 120, effect: 'accessory', accessory: 'shark' },
      { id: 'acc-none', name: '❌ Tháo phụ kiện', price: 0, effect: 'accessory', accessory: 'none' },
    ],
    helpLabel: '💼 Xếp hàng lên kệ (+💵 50)',
    helpReward: 50,
    specialAction: 'accessory',
  },
  {
    id: 'pho-beo',
    name: '🍜 Phở Béo Đèn Lồng',
    workerName: 'Bác Béo Đầu Bếp',
    workerQuote: 'Làm tô phở đặc biệt nóng hổi rồi vi vu Phố Đêm nào!',
    x: -34,
    z: -147.5,
    workerPos: { x: -34, z: -150.2 },
    items: [
      { id: 'pho-dac-biet', name: '🍜 Phở Đặc Biệt (Hồi lực + Chạy nhanh)', price: 60, effect: 'vip' },
      { id: 'pho-quay', name: '🥖 Quẩy Giòn Nhảy Cao (25s)', price: 40, effect: 'jump' },
    ],
    helpLabel: '💼 Rửa bát phụ bếp phở (+💵 55)',
    helpReward: 55,
  },
  {
    id: 'arcade-pier',
    name: '🕹️ Arcade Bến Giải Trí',
    workerName: 'Anh Bin Game Thủ',
    workerQuote: 'Phá đảo máy game thùng nhận xu siêu tốc ngay!',
    x: 220,
    z: -139.5,
    workerPos: { x: 220, z: -142.2 },
    items: [
      { id: 'arcade-soda', name: '🥤 Soda Neon Tăng Tốc (25s)', price: 50, effect: 'speed' },
      { id: 'arcade-shades', name: '🕶️ Kính Pixel Bến Tàu', price: 95, effect: 'accessory', accessory: 'shades' },
    ],
    helpLabel: '💼 Sửa máy gắp thú (+💵 65)',
    helpReward: 65,
    specialAction: 'accessory',
  },
  {
    id: 'bank-meo',
    name: '🏦 Ngân Hàng Mèowami',
    workerName: 'Giám Đốc Meo Vàng',
    workerQuote: 'Quản lý kho bạc Bút Sáp toàn thành phố! Cần việc lương cao không?',
    x: 80,
    z: -39.5,
    workerPos: { x: 80, z: -43.0 },
    items: [
      { id: 'gold-card', name: '💳 Thẻ VIP Kim Cương (30s Boost)', price: 130, effect: 'vip' },
      { id: 'lucky-coin', name: '🪙 Đồng Xu May Mắn', price: 70, effect: 'speed' },
    ],
    helpLabel: '💼 Đếm tiền két sắt VIP (+💵 90)',
    helpReward: 90,
    specialAction: 'megaCash',
  },
  {
    id: 'police-hq',
    name: '🚓 Trụ Sở Cảnh Sát Mèowami',
    workerName: 'Đội Trưởng Mèo Mun',
    workerQuote: 'Giữ trật tự đường phố nhé! Cần xóa sao truy nã thì vào đây!',
    x: 80,
    z: -81.5,
    workerPos: { x: 80, z: -85.0 },
    items: [
      { id: 'clear-wanted-ticket', name: '⭐ Giấy Bảo Lãnh (Xóa Sao Truy Nã)', price: 80, effect: 'clearWanted' },
      { id: 'police-donut', name: '🍩 Bánh Donut Tuần Tra (Chạy nhanh)', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Sắp hồ sơ tuần tra (+💵 65)',
    helpReward: 65,
    specialAction: 'clearWanted',
  },
  {
    id: 'cinema-6d',
    name: '🎬 Rạp Phim 6D Sáp Màu',
    workerName: 'Cô Vy Soát Vé',
    workerQuote: 'Bắp rang bơ thơm lừng, xem phim bay bổng như siêu anh hùng!',
    x: -28,
    z: -18.5,
    workerPos: { x: -28, z: -20.8 },
    items: [
      { id: 'popcorn-jump', name: '🍿 Bắp Rang Nhảy Bổng (25s)', price: 45, effect: 'jump' },
      { id: 'ticket-vip-6d', name: '🎟️ Vé 6D Combo (Chạy + Nhảy 30s)', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Quét bắp rang rạp 6D (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'turbo-garage',
    name: '🏎️ Gara Turbo Sân Đua',
    workerName: 'Chị Linh Kỹ Thuật',
    workerQuote: 'Độ màu sơn đua cực chiến trước khi phóng lên cầu nhảy!',
    x: -252,
    z: -147.5,
    workerPos: { x: -252, z: -150.2 },
    items: [
      { id: 'paint-ruby', name: '🎨 Sơn Đỏ Tia Chớp', price: 85, effect: 'paint', color: '#ff5252' },
      { id: 'paint-purple', name: '🎨 Sơn Tím Vô Cực', price: 85, effect: 'paint', color: '#b892ff' },
      { id: 'paint-mint', name: '🎨 Sơn Bạc Hà Neon', price: 85, effect: 'paint', color: '#4df5ff' },
    ],
    helpLabel: '💼 Cân chỉnh lốp xe đua (+💵 70)',
    helpReward: 70,
    specialAction: 'paint',
  },
  {
    id: 'airport-terminal',
    name: '🛫 Nhà Ga Meo Air',
    workerName: 'Cơ Trưởng Mèo Trắng',
    workerQuote: 'Chào mừng tới sân bay Meo Air! Chuẩn bị cất cánh chưa?',
    x: -30,
    z: -243.5,
    workerPos: { x: -30, z: -246.2 },
    items: [
      { id: 'jet-fuel-latte', name: '☕ Cà Phê Phản Lực (Chạy + Nhảy)', price: 110, effect: 'vip' },
      { id: 'pilot-shades', name: '🕶️ Kính Phi Công Meo Air', price: 100, effect: 'accessory', accessory: 'shades' },
    ],
    helpLabel: '💼 Kiểm tra hành lý sân bay (+💵 75)',
    helpReward: 75,
  },
];

// Chi tiết tương tác cho tất cả 46 tòa nhà `doorEnterable: true`
const DOOR_INTERACTION_SPECS = {
  'palm-club': {
    name: '🎶 CLB Palm Mèowami',
    workerName: 'DJ Mèo Cam',
    workerQuote: 'Lên nhạc xập xình cùng ánh đèn neon Mèowami nào!',
    items: [
      { id: 'palm-smoothie', name: '🍹 Sinh Tố Neon (Chạy nhanh)', price: 50, effect: 'speed' },
      { id: 'palm-vip', name: '🪩 Vé VIP Sàn Nhảy (30s Boost)', price: 115, effect: 'vip' },
    ],
    helpLabel: '💼 Chỉnh bàn DJ phụ CLB (+💵 60)',
    helpReward: 60,
  },
  'meowami-plaza': {
    name: '🏢 Tháp Mèowami Plaza',
    workerName: 'Thư Ký Bảo Ngọc',
    workerQuote: 'Tòa tháp trung tâm sầm uất nhất Mèowami, việc gì cũng có thưởng lớn!',
    items: [
      { id: 'plaza-espresso', name: '☕ Cà Phê Doanh Nhân', price: 55, effect: 'speed' },
      { id: 'plaza-crown', name: '👑 Huy Hiệu Chủ Tịch', price: 120, effect: 'accessory', accessory: 'crown' },
    ],
    helpLabel: '💼 Giao hợp đồng tầng thượng (+💵 85)',
    helpReward: 85,
    specialAction: 'megaCash',
  },
  'meo-hospital': {
    name: '🏥 Bệnh Viện Mèowami',
    workerName: 'Bác Sĩ Mèo Bông',
    workerQuote: 'Mệt rồi hả? Vào nghỉ một chút là khỏe re ngay!',
    items: [
      { id: 'med-bandage', name: '🩹 Băng Cá Nhân Bút Sáp (Hồi lực)', price: 35, effect: 'heal' },
      { id: 'med-vitamin', name: '💊 Vitamin Siêu Nhân (Chạy + Nhảy)', price: 95, effect: 'vip' },
    ],
    helpLabel: '💼 Phụ phát thuốc ngọt (+💵 60)',
    helpReward: 60,
    specialAction: 'healRest',
  },
  'pastel-tower': {
    name: '🖍️ Tháp Sáp Màu',
    workerName: 'Kiến Trúc Sư Tý',
    workerQuote: 'Cả thành phố Mèowami được vẽ từ những cây bút sáp ở đây đấy!',
    items: [
      { id: 'pastel-pack', name: '🖍️ Bộ Màu Tốc Độ', price: 55, effect: 'speed' },
      { id: 'pastel-jump', name: '🦘 Lò Xo Giấy Vẽ', price: 55, effect: 'jump' },
    ],
    helpLabel: '💼 Thiết kế bản vẽ mới (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  'pink-house': {
    name: '🏡 Nhà Hồng Pastel',
    workerName: 'Cô Tấm Nhà Hồng',
    workerQuote: 'Nhà lúc nào cũng thơm mùi bánh dâu, vào nghỉ cho mát nhé!',
    items: [
      { id: 'pink-milk', name: '🥛 Sữa Dâu Ngọt Ngào (Hồi lực)', price: 30, effect: 'heal' },
      { id: 'pink-cookie', name: '🍪 Bánh Quy Nhảy Vui', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Tưới chậu hoa hồng (+💵 45)',
    helpReward: 45,
    specialAction: 'healRest',
  },
  'purple-house': {
    name: '🏠 Nhà Tím Mộng Mơ',
    workerName: 'Chú Sáu Hàng Xóm',
    workerQuote: 'Ghế sofa êm lắm, ngồi nghỉ xíu rồi chạy tiếp nha!',
    items: [
      { id: 'purple-tea', name: '🍵 Trà Hoa Đậu Biếc (Hồi lực)', price: 35, effect: 'heal' },
      { id: 'purple-cake', name: '🧁 Bánh Cupcake Tím', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Quét sân nhà tím (+💵 45)',
    helpReward: 45,
    specialAction: 'healRest',
  },
  'sunny-bakery': {
    name: '🥐 Tiệm Bánh Nắng Mai',
    workerName: 'Cô Mai Thợ Bánh',
    workerQuote: 'Bánh sừng bò mới ra lò nóng giòn thơm phức đây!',
    items: [
      { id: 'sunny-croissant', name: '🥐 Bánh Sừng Bò Năng Lượng', price: 40, effect: 'speed' },
      { id: 'sunny-donut', name: '🍩 Donut Cầu Vồng Nhảy Cao', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Nướng mẻ bánh sáng (+💵 50)',
    helpReward: 50,
  },
  'crayon-gallery': {
    name: '🖼️ Phòng Tranh Sáp Màu',
    workerName: 'Họa Sĩ Mèo Mực',
    workerQuote: 'Ngắm tranh sáp rồi thử phụ kiện thời trang nghệ sĩ nào!',
    items: [
      { id: 'art-shades', name: '🕶️ Kính Nghệ Sĩ', price: 95, effect: 'accessory', accessory: 'shades' },
      { id: 'art-crown', name: '👑 Vương Miện Sáng Tạo', price: 120, effect: 'accessory', accessory: 'crown' },
    ],
    helpLabel: '💼 Treo tranh triển lãm (+💵 55)',
    helpReward: 55,
    specialAction: 'accessory',
  },
  'lantern-tea': {
    name: '🏮 Trà Đạo Đèn Lồng',
    workerName: 'Sư Phụ Trà Xanh',
    workerQuote: 'Uống chén trà sen cho tâm tịnh, bước chân nhẹ như bay!',
    items: [
      { id: 'zen-tea', name: '🍵 Trà Sen Nhẹ Nhàng (Nhảy cao)', price: 45, effect: 'jump' },
      { id: 'lotus-sweet', name: '🍡 Bánh Mochi Đèn Lồng', price: 50, effect: 'speed' },
    ],
    helpLabel: '💼 Thắp đèn lồng phố đêm (+💵 55)',
    helpReward: 55,
  },
  'dimsum-house': {
    name: '🥟 Quán Há Cảo Meo',
    workerName: 'Chị Lệ Hấp Bánh',
    workerQuote: 'Há cảo tôm tươi nóng hổi, ăn một xửng chạy hết bản đồ!',
    items: [
      { id: 'dimsum-combo', name: '🥟 Xửng Há Cảo Siêu Năng', price: 55, effect: 'speed' },
      { id: 'dimsum-vip', name: '🥢 Mâm Tiệc Đèn Lồng (Combo VIP)', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Bưng xửng dimsum (+💵 55)',
    helpReward: 55,
  },
  'karaoke-meo': {
    name: '🎤 Karaoke Đèn Lồng',
    workerName: 'Ca Sĩ Mèo Hoa',
    workerQuote: 'Hát một bài cháy hết mình nhận ngay năng lượng VIP!',
    items: [
      { id: 'mic-boost', name: '🎤 Kẹo Ngậm Giọng Vàng (Combo)', price: 95, effect: 'vip' },
      { id: 'kara-soda', name: '🍹 Nước Chanh Sôi Động', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Chỉnh micro phòng hát (+💵 60)',
    helpReward: 60,
  },
  'night-market-mall': {
    name: '🛍️ Chợ Đêm Đèn Lồng',
    workerName: 'Cô Ba Chợ Đêm',
    workerQuote: 'Đủ mọi món đồ dễ thương từ mũ cao bồi tới mũ cá mập nhé!',
    items: [
      { id: 'nm-cowboy', name: '🤠 Mũ Cao Bồi Phố Đêm', price: 95, effect: 'accessory', accessory: 'cowboy' },
      { id: 'nm-shark', name: '🦈 Mũ Cá Mập Phát Sáng', price: 115, effect: 'accessory', accessory: 'shark' },
      { id: 'nm-tea', name: '🧋 Trà Tắc Chợ Đêm', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Dọn quầy đèn lồng (+💵 60)',
    helpReward: 60,
    specialAction: 'accessory',
  },
  'meo-uni-main': {
    name: '🎓 Đại Học Mèowami',
    workerName: 'Giáo Sư Mèo Kính',
    workerQuote: 'Học giỏi có thưởng Bút Sáp Cash siêu hậu hĩnh nha!',
    items: [
      { id: 'uni-coffee', name: '☕ Cà Phê Ôn Thi (Chạy nhanh)', price: 40, effect: 'speed' },
      { id: 'uni-book', name: '📘 Sổ Tay Thiên Tài (Nhảy cao)', price: 50, effect: 'jump' },
    ],
    helpLabel: '💼 Chấm bài thi cuối kỳ (+💵 85)',
    helpReward: 85,
    specialAction: 'megaCash',
  },
  'meo-library': {
    name: '📚 Thư Viện Sáp Màu',
    workerName: 'Thủ Thư Mèo Xám',
    workerQuote: 'Yên tĩnh đọc sách hay phụ xếp sách kiếm xu lớn nè!',
    items: [
      { id: 'lib-tea', name: '🍵 Trà Bạc Hà Tập Trung', price: 40, effect: 'speed' },
      { id: 'lib-vip', name: '📖 Bách Khoa Toàn Thư VIP', price: 105, effect: 'vip' },
    ],
    helpLabel: '💼 Phân loại sách thư viện (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  'meo-dorm': {
    name: '🛏️ Ký Túc Xá Meo',
    workerName: 'Anh Ký Túc Sinh Viên',
    workerQuote: 'Về phòng làm giấc ngắn cho lại sức đi quẩy tiếp!',
    items: [
      { id: 'dorm-noodle', name: '🍜 Mì Ly Nửa Đêm (Hồi lực)', price: 30, effect: 'heal' },
      { id: 'dorm-energy', name: '⚡ Nước Tăng Lực Sinh Viên', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Trực phòng ký túc xá (+💵 50)',
    helpReward: 50,
    specialAction: 'healRest',
  },
  'stadium-gate': {
    name: '🏟️ Cổng Sân Vận Động Mèowami',
    workerName: 'Huấn Luyện Viên Tùng',
    workerQuote: 'Khởi động kỹ trước khi vào sân đá bóng nhé!',
    items: [
      { id: 'sport-drink', name: '🥤 Nước Điện Giải Thể Thao', price: 45, effect: 'speed' },
      { id: 'sport-jump', name: '👟 Giày Bật Nhảy Sân Cỏ', price: 60, effect: 'jump' },
    ],
    helpLabel: '💼 Bơm bóng sân vận động (+💵 60)',
    helpReward: 60,
  },
  'science-lab': {
    name: '🔬 Viện Khoa Học Mèo',
    workerName: 'Tiến Sĩ Râu Mèo',
    workerQuote: 'Thí nghiệm phản lực bút sáp đang chờ bạn kiểm chứng!',
    items: [
      { id: 'lab-potion', name: '🧪 Thuốc Nhảy Trọng Lực Thấp', price: 60, effect: 'jump' },
      { id: 'lab-serum', name: '⚗️ Huyết Thanh Siêu Tốc VIP', price: 120, effect: 'vip' },
    ],
    helpLabel: '💼 Hỗ trợ thí nghiệm sáp (+💵 85)',
    helpReward: 85,
    specialAction: 'megaCash',
  },
  'coral-hotel': {
    name: '🐚 Resort San Hô',
    workerName: 'Quản Lý San Hô',
    workerQuote: 'Nghe tiếng sóng biển Mèo Vàng và nghỉ dưỡng 5 sao thôi nào!',
    items: [
      { id: 'coral-spa', name: '🌺 Liệu Trình Spa Biển (Hồi lực)', price: 50, effect: 'heal' },
      { id: 'coral-vip', name: '🥂 Combo Nghỉ Dưỡng Sang Chảnh', price: 120, effect: 'vip' },
    ],
    helpLabel: '💼 Xếp khăn bãi biển resort (+💵 65)',
    helpReward: 65,
    specialAction: 'healRest',
  },
  'surf-shack': {
    name: '🏄 Tiệm Lướt Sóng Mèo Vàng',
    workerName: 'Anh Hải Lướt Sóng',
    workerQuote: 'Chọn kính mát và mũ ngầu ra đón sóng lớn nào!',
    items: [
      { id: 'surf-shades', name: '🕶️ Kính Biển Chống Nắng', price: 90, effect: 'accessory', accessory: 'shades' },
      { id: 'surf-soda', name: '🥥 Nước Dừa Mát Lạnh', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Đánh sáp ván lướt sóng (+💵 55)',
    helpReward: 55,
    specialAction: 'accessory',
  },
  'ocean-mall': {
    name: '🏬 Trung Tâm Biển Vàng',
    workerName: 'Chị Hà Thời Trang',
    workerQuote: 'Trung tâm mua sắm ven biển đầy đủ phụ kiện xịn nhất!',
    items: [
      { id: 'mall-crown', name: '👑 Vương Miện Biển Vàng', price: 120, effect: 'accessory', accessory: 'crown' },
      { id: 'mall-shark', name: '🦈 Mũ Cá Mập Đại Dương', price: 115, effect: 'accessory', accessory: 'shark' },
      { id: 'mall-cowboy', name: '🤠 Mũ Cao Bồi Nắng Vàng', price: 100, effect: 'accessory', accessory: 'cowboy' },
    ],
    helpLabel: '💼 Trưng bày tủ kính mới (+💵 60)',
    helpReward: 60,
    specialAction: 'accessory',
  },
  'gelato-bar': {
    name: '🍨 Quán Kem Mèo Vàng',
    workerName: 'Bé Kem Bạc Hà',
    workerQuote: 'Kem xoài mát lạnh giúp chạy nhanh nhảy khỏe cả ngày!',
    items: [
      { id: 'gelato-mango', name: '🍨 Kem Xoài Siêu Tốc', price: 45, effect: 'speed' },
      { id: 'gelato-berry', name: '🍧 Kem Dâu Bật Nhảy', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Múc kem cho khách biển (+💵 50)',
    helpReward: 50,
  },
  'pirate-photo': {
    name: '📸 Trạm Chụp Ảnh Biển',
    workerName: 'Thợ Ảnh Cướp Biển',
    workerQuote: 'Tạo dáng chụp hình kỷ niệm Bến Tàu Giải Trí cực chất!',
    items: [
      { id: 'pirate-hat', name: '🤠 Mũ Thám Hiểm Bến Tàu', price: 95, effect: 'accessory', accessory: 'cowboy' },
      { id: 'pirate-drink', name: '🍹 Nước Ép Dứa Tươi', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Chụp hình hộ du khách (+💵 55)',
    helpReward: 55,
    specialAction: 'accessory',
  },
  'cotton-candy-booth': {
    name: '🍭 Quầy Kẹo Bông Giải Trí',
    workerName: 'Chị Bông Hồng',
    workerQuote: 'Kẹo bông gòn to đùng bay bổng như mây hồng luôn!',
    items: [
      { id: 'candy-cloud', name: '🍭 Kẹo Bông Bay Bổng (Nhảy cao)', price: 40, effect: 'jump' },
      { id: 'candy-pop', name: '🍬 Kẹo Nổ Chạy Nhanh', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Quay kẹo bông cầu vồng (+💵 45)',
    helpReward: 45,
  },
  'coaster-ticket': {
    name: '🎢 Ga Tàu Lượn Meo',
    workerName: 'Anh Long Điều Hành',
    workerQuote: 'Chuẩn bị tinh thần leo tàu lượn siêu tốc chưa?',
    items: [
      { id: 'coaster-pass', name: '🎫 Vé Tàu Lượn VIP (Combo)', price: 100, effect: 'vip' },
      { id: 'coaster-cola', name: '🥤 Cola Lạnh Bến Tàu', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Kiểm tra ray tàu lượn (+💵 65)',
    helpReward: 65,
  },
  'keys-tiki': {
    name: '🥥 Quán Tiki Đảo Bắc',
    workerName: 'Chú Năm Tiki',
    workerQuote: 'Chào mừng tới Đảo Đôi Mèo Con! Làm trái dừa tươi mát rượi đi!',
    items: [
      { id: 'tiki-coconut', name: '🥥 Dừa Tươi Đảo Bắc (Chạy nhanh)', price: 45, effect: 'speed' },
      { id: 'tiki-punch', name: '🍹 Cocktail Trái Cây (Combo VIP)', price: 105, effect: 'vip' },
    ],
    helpLabel: '💼 Bổ dừa phục vụ đảo (+💵 60)',
    helpReward: 60,
  },
  'cat-lighthouse': {
    name: '🗼 Hải Đăng Mèo Con',
    workerName: 'Bác Gác Hải Đăng',
    workerQuote: 'Ánh đèn hải đăng dẫn đường cho cả tàu thuyền lẫn phi công đấy!',
    items: [
      { id: 'beacon-coffee', name: '☕ Cà Phê Canh Gác Đêm', price: 50, effect: 'speed' },
      { id: 'beacon-boost', name: '🌟 Đèn Pin Siêu Cấp (Nhảy cao)', price: 65, effect: 'jump' },
    ],
    helpLabel: '💼 Lau kính hải đăng (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  'keys-resort': {
    name: '🏝️ Resort Đảo Bắc',
    workerName: 'Cô Linh Đảo Ngọc',
    workerQuote: 'Bungalow nhìn thẳng ra biển xanh, nghỉ ngơi cực chill!',
    items: [
      { id: 'resort-rest', name: '🛏️ Giấc Ngủ Sóng Biển (Hồi lực)', price: 45, effect: 'heal' },
      { id: 'resort-vip', name: '✨ Gói Nghỉ Dưỡng Đảo Đôi', price: 115, effect: 'vip' },
    ],
    helpLabel: '💼 Dọn phòng hướng biển (+💵 65)',
    helpReward: 65,
    specialAction: 'healRest',
  },
  'south-villa': {
    name: '🏡 Biệt Thự Đảo Nam',
    workerName: 'Anh Quân Chủ Nhà',
    workerQuote: 'Qua cầu treo sang tận Đảo Nam rồi à? Vào uống trà nghỉ mệt nhé!',
    items: [
      { id: 'villa-tea', name: '🍵 Trà Thảo Mộc Đảo Nam (Hồi lực)', price: 40, effect: 'heal' },
      { id: 'villa-jump', name: '🩴 Dép Lào Siêu Nhảy', price: 55, effect: 'jump' },
    ],
    helpLabel: '💼 Quét lá vườn biệt thự (+💵 65)',
    helpReward: 65,
    specialAction: 'healRest',
  },
  'coconut-bar': {
    name: '🍹 Quán Dừa Đảo Nam',
    workerName: 'Chị Thảo Đảo Nam',
    workerQuote: 'Gió biển lồng lộng, thưởng thức kem dừa cực đã!',
    items: [
      { id: 'coco-cream', name: '🍨 Kem Dừa Đảo Nam', price: 45, effect: 'speed' },
      { id: 'coco-shades', name: '🕶️ Kính Râm Nhiệt Đới', price: 95, effect: 'accessory', accessory: 'shades' },
    ],
    helpLabel: '💼 Pha chế nước dừa (+💵 60)',
    helpReward: 60,
  },
  'port-customs': {
    name: '⚓ Trạm Hải Quan Cảng',
    workerName: 'Cán Bộ Hải Quan Hùng',
    workerQuote: 'Tàu thuyền ra vào Cảng Mèowami đều kiểm tra trật tự ở đây!',
    items: [
      { id: 'port-pass', name: '📜 Giấy Thông Hành Cảng (Xóa Sao)', price: 75, effect: 'clearWanted' },
      { id: 'port-coffee', name: '☕ Cà Phê Ca Trực', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Kiểm hàng tàu cập bến (+💵 70)',
    helpReward: 70,
    specialAction: 'clearWanted',
  },
  'cargo-warehouse': {
    name: '📦 Kho Hàng Mèowami',
    workerName: 'Bác Tư Thủ Kho',
    workerQuote: 'Container chất cao như núi, phụ một tay là thưởng đậm!',
    items: [
      { id: 'cargo-gloves', name: '🧤 Găng Tay Bốc Xếp (Nhảy cao)', price: 50, effect: 'jump' },
      { id: 'cargo-drink', name: '🥤 Nước Tăng Lực Cảng', price: 50, effect: 'speed' },
    ],
    helpLabel: '💼 Kiểm kê thùng container (+💵 75)',
    helpReward: 75,
  },
  'harbor-cafe': {
    name: '☕ Cà Phê Bến Cảng',
    workerName: 'Cô Lan Bến Tàu',
    workerQuote: 'Ngồi ngắm Du Thuyền Meo và nhâm nhi ly cà phê sữa đá!',
    items: [
      { id: 'harbor-iced', name: '☕ Cà Phê Sữa Đá Bến Cảng', price: 45, effect: 'speed' },
      { id: 'harbor-banhmi', name: '🥖 Bánh Mì Hải Sản', price: 55, effect: 'vip' },
    ],
    helpLabel: '💼 Phục vụ khách du thuyền (+💵 55)',
    helpReward: 55,
  },
  'yacht-club': {
    name: '🛥️ CLB Du Thuyền Meo',
    workerName: 'Thuyền Trưởng Bảo',
    workerQuote: 'Muốn lái Du Thuyền Đảo hay ra khơi hóng gió đều từ đây!',
    items: [
      { id: 'yacht-crown', name: '👑 Mũ Thuyền Trưởng Vàng', price: 120, effect: 'accessory', accessory: 'crown' },
      { id: 'yacht-vip', name: '🥂 Vé Du Thuyền VIP', price: 125, effect: 'vip' },
    ],
    helpLabel: '💼 Buộc dây neo du thuyền (+💵 75)',
    helpReward: 75,
  },
  'airport-tower': {
    name: '🗼 Tháp Không Lưu Meo Air',
    workerName: 'Kiểm Soát Viên Minh',
    workerQuote: 'Từ đây nhìn thấy toàn bộ đường băng và cả Đảo Đôi Mèo Con!',
    items: [
      { id: 'radar-brew', name: '☕ Cà Phê Trực Đài Radar', price: 50, effect: 'speed' },
      { id: 'sky-boost', name: '🚀 Gói Bay Cao Không Lưu', price: 115, effect: 'vip' },
    ],
    helpLabel: '💼 Điều phối chuyến bay (+💵 85)',
    helpReward: 85,
    specialAction: 'megaCash',
  },
  'meo-hangar': {
    name: '🛩️ Xưởng Máy Bay Meo',
    workerName: 'Kỹ Sư Hàng Không Phong',
    workerQuote: 'Muốn sơn lại phi cơ hay kiểm tra cánh quạt cứ mang tới xưởng!',
    items: [
      { id: 'hangar-paint-gold', name: '🎨 Sơn Phi Cơ Vàng Rực', price: 90, effect: 'paint', color: '#ffd84a' },
      { id: 'hangar-paint-pink', name: '🎨 Sơn Phi Cơ Hồng Neon', price: 90, effect: 'paint', color: '#ff4fd8' },
    ],
    helpLabel: '💼 Bảo dưỡng cánh máy bay (+💵 80)',
    helpReward: 80,
    specialAction: 'paint',
  },
  'sky-fuel-hub': {
    name: '⛽ Trạm Nhiên Liệu Bay',
    workerName: 'Chú Sáu Xăng Dầu',
    workerQuote: 'Đổ đầy bình xăng phản lực để bay vòng quanh Mèowami nhé!',
    items: [
      { id: 'fuel-boost', name: '⚡ Phụ Gia Tăng Tốc (25s)', price: 60, effect: 'speed' },
      { id: 'fuel-vip', name: '🔥 Nhiên Liệu Siêu Nhảy + Chạy', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Tiếp nhiên liệu đường băng (+💵 70)',
    helpReward: 70,
  },
  'race-paddock': {
    name: '🏁 Trạm Kỹ Thuật Đường Đua',
    workerName: 'Trưởng Đội Đua Tuấn',
    workerQuote: 'Lốp mới, sơn mới, chuẩn bị lập kỷ lục nhảy cầu nhé!',
    items: [
      { id: 'paddock-cyan', name: '🎨 Sơn Đua Xanh Băng', price: 80, effect: 'paint', color: '#4df5ff' },
      { id: 'paddock-lime', name: '🎨 Sơn Đua Xanh Chuối', price: 80, effect: 'paint', color: '#7cff6b' },
      { id: 'paddock-boost', name: '🏎️ Nước Tăng Lực Pitstop', price: 55, effect: 'speed' },
    ],
    helpLabel: '💼 Thay 4 lốp trong 3 giây (+💵 75)',
    helpReward: 75,
    specialAction: 'paint',
  },
  'stunt-club': {
    name: '🎪 CLB Nhào Lộn Mèo',
    workerName: 'Tay Đua Liều Lĩnh Bi',
    workerQuote: 'Phi qua 3 cầu nhảy ở Công Viên Nhào Lộn chưa bạn ơi?',
    items: [
      { id: 'stunt-jump', name: '🦘 Lò Xo Nhào Lộn (Nhảy cao)', price: 55, effect: 'jump' },
      { id: 'stunt-vip', name: '🏆 Combo Siêu Sao Nhào Lộn', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Dựng cờ hiệu cầu nhảy (+💵 65)',
    helpReward: 65,
  },
  'speed-diner': {
    name: '🍔 Quán Ăn Tốc Độ',
    workerName: 'Cô Út Burger',
    workerQuote: 'Burger phô mai hai tầng nạp năng lượng ngay tắp lự!',
    items: [
      { id: 'speed-burger', name: '🍔 Burger Tăng Tốc', price: 45, effect: 'speed' },
      { id: 'speed-shake', name: '🥤 Sữa Lắc Vani (Nhảy cao)', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Lật bánh burger nóng (+💵 50)',
    helpReward: 50,
  },
  'sunset-observatory': {
    name: '🔭 Đài Thiên Văn Đồi Hoàng Hôn',
    workerName: 'Nhà Thiên Văn Ánh',
    workerQuote: 'Ngắm hoàng hôn và bầu trời sao Mèowami đẹp mê ly từ đây!',
    items: [
      { id: 'astro-brew', name: '🌌 Trà Sao Đêm (Nhảy cao)', price: 55, effect: 'jump' },
      { id: 'astro-vip', name: '🌠 Kính Thiên Văn VIP (Combo)', price: 120, effect: 'vip' },
    ],
    helpLabel: '💼 Ghi chép chòm sao đêm (+💵 90)',
    helpReward: 90,
    specialAction: 'megaCash',
  },
  'hilltop-mansion': {
    name: '🏰 Dinh Thự Hoàng Hôn',
    workerName: 'Quản Gia Hoàng',
    workerQuote: 'Biệt thự sườn đồi thoáng mát, mời vào nghỉ ngơi dùng trà!',
    items: [
      { id: 'mansion-rest', name: '🛋️ Nghỉ Dưỡng Dinh Thự (Hồi lực)', price: 50, effect: 'heal' },
      { id: 'mansion-crown', name: '👑 Vương Miện Quý Tộc', price: 120, effect: 'accessory', accessory: 'crown' },
    ],
    helpLabel: '💼 Cắt tỉa vườn hoa đồi (+💵 70)',
    helpReward: 70,
    specialAction: 'healRest',
  },
  'horizon-cafe': {
    name: '🌅 Cà Phê Chân Trời',
    workerName: 'Anh Khang Pha Chế',
    workerQuote: 'View ngắm hoàng hôn đẹp nhất thành phố Mèowami là đây!',
    items: [
      { id: 'horizon-latte', name: '☕ Latte Hoàng Hôn (Chạy nhanh)', price: 50, effect: 'speed' },
      { id: 'horizon-toast', name: '🍞 Bánh Mì Bơ Mật Ong', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Lau bàn ban công ngắm đồi (+💵 55)',
    helpReward: 55,
  },
  'sunset-studio': {
    name: '📻 Studio Nhạc Meo FM',
    workerName: 'MC Mèo Nhạc Trẻ',
    workerQuote: 'Đài phát thanh Meo FM phát sóng 24/7 cho cả thành phố nhảy múa!',
    items: [
      { id: 'fm-shades', name: '🕶️ Kính Ngầu Phát Thanh Viên', price: 95, effect: 'accessory', accessory: 'shades' },
      { id: 'fm-vip', name: '🎧 Combo Mixtape Sôi Động', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Thu âm bản nhạc Meo FM (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  'gator-outpost': {
    name: '🐊 Trạm Cá Sấu Xanh',
    workerName: 'Kiểm Lâm Út Đầm',
    workerQuote: 'Mấy bé cá sấu sáp xanh ở đây hiền lắm, đừng giật mình nhé!',
    items: [
      { id: 'gator-hat', name: '🤠 Mũ Thám Hiểm Đầm Lầy', price: 95, effect: 'accessory', accessory: 'cowboy' },
      { id: 'gator-juice', name: '🍈 Nước Mía Đầm Lầy', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Cho cá sấu sáp ăn bánh (+💵 65)',
    helpReward: 65,
  },
  'swamp-boathouse': {
    name: '🛶 Bến Thuyền Đầm Lầy',
    workerName: 'Chú Ba Chèo Thuyền',
    workerQuote: 'Thuyền quạt gió đậu ngay kia, sẵn sàng lướt xuyên đầm lầy!',
    items: [
      { id: 'swamp-shark', name: '🦈 Mũ Cá Mập Đầm Lầy', price: 115, effect: 'accessory', accessory: 'shark' },
      { id: 'swamp-paint', name: '🎨 Sơn Thuyền Xanh Neon', price: 80, effect: 'paint', color: '#7cff6b' },
    ],
    helpLabel: '💼 Sửa cánh quạt thuyền (+💵 65)',
    helpReward: 65,
    specialAction: 'accessory',
  },
  'moss-cabin': {
    name: '🪵 Nhà Gỗ Rêu Xanh',
    workerName: 'Bà Sáu Đầm Lầy',
    workerQuote: 'Nhà gỗ giữa rừng đước mát rượi, vào uống ngụm trà gừng cho ấm!',
    items: [
      { id: 'moss-tea', name: '🍵 Trà Gừng Ấm Bụng (Hồi lực)', price: 35, effect: 'heal' },
      { id: 'moss-cake', name: '🍰 Bánh Lá Dứa Rêu Xanh', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Chẻ củi nhóm bếp gỗ (+💵 55)',
    helpReward: 55,
    specialAction: 'healRest',
  },
};

// Tất cả 58 tương tác tòa nhà (bao gồm 12 quán đi vào trực tiếp + 46 cửa vào phòng riêng)
export const BUILDING_INTERACTIONS = BUILDINGS.map((b) => {
  const doorPos = { x: b.x, z: Number((b.z + b.d / 2 + 1.4).toFixed(2)) };
  const shop = SHOPS.find((s) => s.id === b.id);
  if (shop) {
    return {
      id: shop.id,
      name: shop.name,
      buildingId: b.id,
      workerName: shop.workerName,
      workerQuote: shop.workerQuote,
      roomTheme: b.roomTheme,
      doorPos,
      items: shop.items,
      helpLabel: shop.helpLabel,
      helpReward: shop.helpReward,
      ...(shop.specialAction ? { specialAction: shop.specialAction } : {}),
    };
  }
  const spec = DOOR_INTERACTION_SPECS[b.id];
  return {
    id: b.id,
    name: spec.name,
    buildingId: b.id,
    workerName: spec.workerName,
    workerQuote: spec.workerQuote,
    roomTheme: b.roomTheme,
    doorPos,
    items: spec.items,
    helpLabel: spec.helpLabel,
    helpReward: spec.helpReward,
    ...(spec.specialAction ? { specialAction: spec.specialAction } : {}),
  };
});

export function getBuildingInteraction(buildingId) {
  return BUILDING_INTERACTIONS.find((entry) => entry.buildingId === buildingId || entry.id === buildingId) || null;
}

// Cầu thang, ban công & sân thượng Khách Sạn Meo (Quà 3)
export const HOTEL_PLATFORMS = [
  { id: 'hotel-ramp-1', minX: 15, maxX: 29, minZ: -36, maxZ: -32.2, y0: 0, y1: 6.5, axis: 'x', color: '#ffe14d' },
  { id: 'hotel-balc-1', minX: 29, maxX: 36, minZ: -36, maxZ: -29, y: 6.5, color: '#ff9ebb' },
  { id: 'hotel-ramp-2', minX: 21, maxX: 35, minZ: -32.2, maxZ: -29, y0: 13.5, y1: 6.5, axis: 'x', color: '#7ce8c8' },
  { id: 'hotel-balc-2', minX: 15, maxX: 21, minZ: -36, maxZ: -29, y: 13.5, color: '#ff9ebb' },
  { id: 'hotel-ramp-3', minX: 21, maxX: 36, minZ: -36, maxZ: -32.2, y0: 13.5, y1: 22, axis: 'x', color: '#ffe14d' },
  { id: 'hotel-roof-bridge', minX: 35, maxX: 41, minZ: -36.5, maxZ: -32.2, y: 22, color: '#ff9ebb' },
  { id: 'hotel-rooftop', minX: 14, maxX: 42, minZ: -46, maxZ: -36, y: 22, color: '#ffe14d' },
];

// 4 Cầu Nhảy Nhào Lộn tại Công Viên Nhào Lộn & Bãi Biển Mèo Vàng!
export const STUNT_RAMPS = [
  { id: 'stunt-ramp-north', minX: -196, maxX: -182, minZ: -198, maxZ: -176, w: 14, d: 22, y0: 0, y1: 6.5, axis: 'z', color: '#ff7eb6', label: 'Cầu Nhảy Hồng' },
  { id: 'stunt-ramp-east', minX: -170, maxX: -144, minZ: -176, maxZ: -162, w: 26, d: 14, y0: 0, y1: 7.5, axis: 'x', color: '#ffe14d', label: 'Cầu Nhảy Vàng' },
  { id: 'stunt-ramp-west', minX: -198, maxX: -174, minZ: -148, maxZ: -134, w: 24, d: 14, y0: 6.0, y1: 0, axis: 'x', color: '#4df5ff', label: 'Cầu Nhảy Xanh' },
  { id: 'beach-jump-ramp', minX: 182, maxX: 202, minZ: 18, maxZ: 28, w: 20, d: 10, y0: 0, y1: 4.8, axis: 'x', color: '#ff944d', label: 'Cầu Nhảy Biển Vàng' },
];

export const PLATFORMS = [...HOTEL_PLATFORMS, ...STUNT_RAMPS];

export const PRIZE_SPOTS = [
  {
    spotId: 'beach-pier',
    x: 226,
    y: 0,
    z: 0,
    beaconColor: '#ffd84a',
    landmark: 'Cầu Gỗ Đảo Mèo Con',
    hint: 'Đi thẳng ra Bãi Biển Mèo Vàng phía Đông, quà nằm trên Cầu Gỗ Đảo Mèo Con! 🏖️',
  },
  {
    spotId: 'park-fountain',
    x: 56,
    y: 0,
    z: 56,
    beaconColor: '#7ce8ff',
    landmark: 'Đài Phun Nước Công Viên',
    hint: 'Ngay giữa Công Viên Bút Sáp ở Trung Tâm Mèowami (cạnh đài phun nước)! ⛲',
  },
  {
    spotId: 'hotel-rooftop',
    x: 28,
    y: 22,
    z: -41,
    requiresOthers: true,
    beaconColor: '#ff7eb6',
    landmark: 'Sân Thượng Khách Sạn Meo',
    lockedHint: 'Tìm đủ 2 quà trước để mở khóa Khách Sạn Meo! 🏨',
    hint: 'Leo cầu thang zic-zac lên sân thượng Khách Sạn Meo phía Đông Bắc! 🏨⬆️',
  },
];

// 18 Phương Tiện Mèowami Đa Ghế (2–6 chỗ ngồi thực sự!):
const SEATS_2_CAR = [
  { role: 'driver', x: 0.45, y: 0.45, z: 0.15 },
  { role: 'passenger', x: -0.45, y: 0.45, z: 0.15 },
];
const SEATS_2_BIKE = [
  { role: 'driver', x: 0, y: 0.65, z: 0.15 },
  { role: 'passenger', x: 0, y: 0.68, z: -0.65 },
];
const SEATS_4_CAR = [
  { role: 'driver', x: 0.45, y: 0.4, z: 0.55 },
  { role: 'passenger', x: -0.45, y: 0.4, z: 0.55 },
  { role: 'passenger', x: 0.45, y: 0.4, z: -0.65 },
  { role: 'passenger', x: -0.45, y: 0.4, z: -0.65 },
];
const SEATS_4_LIMO = [
  { role: 'driver', x: 0.45, y: 0.4, z: 1.2 },
  { role: 'passenger', x: -0.45, y: 0.4, z: 1.2 },
  { role: 'passenger', x: 0.45, y: 0.4, z: -0.8 },
  { role: 'passenger', x: -0.45, y: 0.4, z: -0.8 },
];
const SEATS_6_BUS = [
  { role: 'driver', x: 0.5, y: 0.55, z: 1.6 },
  { role: 'passenger', x: -0.5, y: 0.55, z: 1.6 },
  { role: 'passenger', x: 0.5, y: 0.55, z: 0.1 },
  { role: 'passenger', x: -0.5, y: 0.55, z: 0.1 },
  { role: 'passenger', x: 0.5, y: 0.55, z: -1.4 },
  { role: 'passenger', x: -0.5, y: 0.55, z: -1.4 },
];
const SEATS_4_BOAT = [
  { role: 'driver', x: 0.45, y: 0.55, z: 0.5 },
  { role: 'passenger', x: -0.45, y: 0.55, z: 0.5 },
  { role: 'passenger', x: 0.45, y: 0.55, z: -0.8 },
  { role: 'passenger', x: -0.45, y: 0.55, z: -0.8 },
];
const SEATS_4_HELI = [
  { role: 'driver', x: 0.48, y: 0.85, z: 0.8 },
  { role: 'passenger', x: -0.48, y: 0.85, z: 0.8 },
  { role: 'passenger', x: 0.48, y: 0.85, z: -0.35 },
  { role: 'passenger', x: -0.48, y: 0.85, z: -0.35 },
];
const SEATS_4_PLANE = [
  { role: 'driver', x: 0.4, y: 1.15, z: 1.1 },
  { role: 'passenger', x: -0.4, y: 1.15, z: 1.1 },
  { role: 'passenger', x: 0.4, y: 1.15, z: -0.2 },
  { role: 'passenger', x: -0.4, y: 1.15, z: -0.2 },
];

function makeVehicleSpec(base, seats) {
  return {
    ...base,
    seats: seats.map((s) => ({ ...s })),
    seatCount: seats.length,
  };
}

export const VEHICLE_SPECS = [
  // 2 chỗ ngồi (6 chiếc)
  makeVehicleSpec({ id: 'pink-sports', kind: 'car', name: 'Siêu Xe Hồng', color: '#ff6fb5', accent: '#ffe14d', maxSpeed: 32, accel: 27, turnSpeed: 2.6, convertible: true, x: 7, z: 8, yaw: 0, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'red-coupe', kind: 'car', name: 'Xe Đỏ Thể Thao', color: '#ff5252', accent: '#ffe14d', maxSpeed: 30, accel: 25, turnSpeed: 2.55, x: -108.5, z: 24, yaw: Math.PI, loop: 'outerCCW' }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'purple-buggy', kind: 'car', name: 'Xe Bãi Biển Tím', color: '#b892ff', accent: '#ffe14d', maxSpeed: 26, accel: 22, turnSpeed: 2.7, convertible: true, x: 172, z: 18, yaw: Math.PI, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'garage-gt', kind: 'car', name: 'Siêu Xe Gara', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 33, accel: 28, turnSpeed: 2.65, convertible: true, x: -22, z: 52, yaw: Math.PI / 2, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'stunt-racer', kind: 'car', name: 'Xe Đua Nhào Lộn', color: '#ff944d', accent: '#ffe14d', maxSpeed: 35, accel: 30, turnSpeed: 2.8, convertible: true, x: -168, z: -150, yaw: 0, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'neon-bike', kind: 'bike', name: 'Mô Tô Neon', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 36, accel: 33, turnSpeed: 3.1, x: -9, z: 9, yaw: 0.4, parked: true }, SEATS_2_BIKE),

  // 4 chỗ ngồi (11 chiếc)
  makeVehicleSpec({ id: 'taxi', kind: 'car', name: 'Taxi Vàng', color: '#ffd84a', accent: '#26221f', maxSpeed: 24, accel: 20, turnSpeed: 2.4, taxi: true, x: -3.5, z: -30, yaw: Math.PI, loop: 'innerCW' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'police', kind: 'car', name: 'Xe Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 29, accel: 24, turnSpeed: 2.5, police: true, x: 108.5, z: -24, yaw: 0, loop: 'outerCCW' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'icecream', kind: 'car', name: 'Xe Kem Bạc Hà', color: '#7ce8c8', accent: '#ff7eb6', maxSpeed: 21, accel: 17, turnSpeed: 2.2, van: true, x: 3.5, z: 36, yaw: 0, loop: 'outerCW' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'family-suv', kind: 'car', name: 'Xe Gia Đình SUV', color: '#a3e47d', accent: '#ffe14d', maxSpeed: 25, accel: 21, turnSpeed: 2.35, suv: true, x: 115.5, z: 48, yaw: 0, loop: 'outerCW' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'pink-limo', kind: 'car', name: 'Limousine Hồng', color: '#ff8fc8', accent: '#ffe14d', maxSpeed: 27, accel: 22, turnSpeed: 2.1, limo: true, x: 56, z: -28, yaw: Math.PI / 2, parked: true }, SEATS_4_LIMO),
  makeVehicleSpec({ id: 'hills-jeep', kind: 'car', name: 'Xe Địa Hình Đồi', color: '#f4a261', accent: '#26221f', maxSpeed: 26, accel: 23, turnSpeed: 2.5, suv: true, x: -250, z: 0, yaw: Math.PI / 2, parked: true }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'ocean-boat', kind: 'boat', name: 'Ca Nô Biển', color: '#ff5d73', accent: '#ffffff', maxSpeed: 28, accel: 20, turnSpeed: 2.4, x: 215, z: 32, yaw: 0, parked: true }, SEATS_4_BOAT),
  makeVehicleSpec({ id: 'island-yacht', kind: 'boat', name: 'Du Thuyền Đảo', color: '#fbf7ec', accent: '#4df5ff', maxSpeed: 26, accel: 18, turnSpeed: 2.1, yacht: true, x: 270, z: 132, yaw: -Math.PI / 2, parked: true }, SEATS_4_BOAT),
  makeVehicleSpec({ id: 'swamp-airboat', kind: 'boat', name: 'Thuyền Quạt Đầm Lầy', color: '#f4a261', accent: '#26221f', maxSpeed: 24, accel: 22, turnSpeed: 2.8, airboat: true, x: -145, z: 160, yaw: -Math.PI / 2, parked: true }, SEATS_4_BOAT),
  makeVehicleSpec({ id: 'meo-heli', kind: 'heli', name: 'Trực Thăng Meo', color: '#ffe14d', accent: '#ff5d8f', maxSpeed: 34, accel: 24, turnSpeed: 2.2, x: 186, z: 70, yaw: -Math.PI / 2, parked: true }, SEATS_4_HELI),
  makeVehicleSpec({ id: 'meo-plane', kind: 'plane', name: 'Máy Bay Meo Air', color: '#ffffff', accent: '#ff5d8f', maxSpeed: 46, accel: 24, turnSpeed: 1.75, x: -110, z: -272, yaw: Math.PI / 2, parked: true }, SEATS_4_PLANE),

  // 6 chỗ ngồi (1 chiếc)
  makeVehicleSpec({ id: 'meowami-bus', kind: 'car', name: 'Xe Buýt Mèowami', color: '#ffe14d', accent: '#ff4fd8', maxSpeed: 22, accel: 16, turnSpeed: 1.95, bus: true, van: true, x: 3.5, z: -70, yaw: 0, parked: true }, SEATS_6_BUS),
];

export const PLAYER_RULES = {
  walkSpeed: 10.5,
  sprintSpeed: 16.5,
  jumpVel: 10.5,
  gravity: 28,
  radius: 0.72,
  enterCarRadius: 5.2,
  prizePickupRadius: 3.8,
  shopRadius: 6.0,
  wantedDecaySec: 12,
  startingCash: 500,
};

function inBox(x, z, box) {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

export function isWaterPoint(x, z) {
  if (x > WORLD.oceanStartX) {
    const onLandEast =
      inBox(x, z, WORLD.pier) ||
      inBox(x, z, WORLD.keysNorth) ||
      inBox(x, z, WORLD.keysBridge) ||
      inBox(x, z, WORLD.keysSouth) ||
      inBox(x, z, WORLD.amusementPier) ||
      inBox(x, z, WORLD.portPier);
    return !onLandEast;
  }
  if (inBox(x, z, WORLD.swamp)) return true;
  return false;
}

/** Giữ vị trí đi bộ trên đất liền (đất liền chính + cầu gỗ + Đảo Đôi Mèo Con + cầu treo + Bến Giải Trí + Cảng Mèowami). */
export function clampToWorld(x, z, radius = 0.72, { allowWater = false } = {}) {
  if (allowWater) {
    return {
      x: Math.max(WORLD.minX + radius, Math.min(WORLD.oceanMaxX - radius, x)),
      z: Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z)),
    };
  }

  const r = Math.max(0, radius);
  const landBoxes = [
    { minX: WORLD.minX + r, maxX: WORLD.maxX - r, minZ: WORLD.minZ + r, maxZ: WORLD.maxZ - r },
    { minX: WORLD.pier.minX, maxX: WORLD.pier.maxX, minZ: WORLD.pier.minZ + r, maxZ: WORLD.pier.maxZ - r },
    { minX: WORLD.keysNorth.minX + r, maxX: WORLD.keysNorth.maxX - r, minZ: WORLD.keysNorth.minZ + r, maxZ: WORLD.keysNorth.maxZ - r },
    { minX: WORLD.keysBridge.minX + r, maxX: WORLD.keysBridge.maxX - r, minZ: WORLD.keysBridge.minZ, maxZ: WORLD.keysBridge.maxZ },
    { minX: WORLD.keysSouth.minX + r, maxX: WORLD.keysSouth.maxX - r, minZ: WORLD.keysSouth.minZ + r, maxZ: WORLD.keysSouth.maxZ - r },
    { minX: WORLD.amusementPier.minX, maxX: WORLD.amusementPier.maxX - r, minZ: WORLD.amusementPier.minZ + r, maxZ: WORLD.amusementPier.maxZ - r },
    { minX: WORLD.portPier.minX, maxX: WORLD.portPier.maxX - r, minZ: WORLD.portPier.minZ + r, maxZ: WORLD.portPier.maxZ - r },
  ];

  let bestX = x;
  let bestZ = z;
  let bestDistSq = Infinity;

  for (const b of landBoxes) {
    if (b.minX > b.maxX || b.minZ > b.maxZ) continue;
    const cx = Math.max(b.minX, Math.min(b.maxX, x));
    const cz = Math.max(b.minZ, Math.min(b.maxZ, z));
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq === 0) return { x, z };
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }

  return { x: bestX, z: bestZ };
}

/** Tính độ cao mặt sàn đi được tại (x, y, z) trên đất, cầu thang Khách Sạn Meo và cầu nhảy nhào lộn. */
export function getGroundHeight(x, y, z, platforms = PLATFORMS) {
  let best = 0;
  for (const p of platforms) {
    if (x < p.minX - 0.35 || x > p.maxX + 0.35 || z < p.minZ - 0.35 || z > p.maxZ + 0.35) continue;
    let py = p.y ?? 0;
    if (p.axis === 'x') {
      const t = Math.max(0, Math.min(1, (x - p.minX) / (p.maxX - p.minX)));
      py = p.y0 + (p.y1 - p.y0) * t;
    } else if (p.axis === 'z') {
      const t = Math.max(0, Math.min(1, (z - p.minZ) / (p.maxZ - p.minZ)));
      py = p.y0 + (p.y1 - p.y0) * t;
    }
    if (py <= y + 1.6 && py > best) best = py;
  }
  return best;
}

/** Đẩy hình tròn ra khỏi một hộp AABB đặc. */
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

/**
 * Xử lý va chạm giữa người chơi/xe và các tòa nhà.
 * Tòa nhà `doorEnterable: true` hoặc tòa thường được xử lý như hộp đặc để người chơi bước tới cửa bấm F/🚪.
 * Tòa nhà `enterable: true` có 4 tường mỏng chừa cửa hướng Nam để đi thẳng vào bên trong.
 */
export function resolveBuildingCollisions(x, z, radius, buildings = BUILDINGS, y = 0, { allowWater = false, solidEnterable = false } = {}) {
  let rx = x;
  let rz = z;
  let hit = false;
  for (const b of buildings) {
    if (b.h && y >= b.h - 1.2) continue;
    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;

    if (b.enterable && !b.doorEnterable && !solidEnterable) {
      const t = 0.7; // độ dày tường
      const halfDoor = (b.doorW || 4.2) / 2;
      const walls = [
        [minX, maxX, minZ, minZ + t], // Tường Bắc
        [minX, minX + t, minZ, maxZ], // Tường Tây
        [maxX - t, maxX, minZ, maxZ], // Tường Đông
        [minX, b.x - halfDoor, maxZ - t, maxZ], // Tường Nam-trái
        [b.x + halfDoor, maxX, maxZ - t, maxZ], // Tường Nam-phải
      ];
      for (const [wMinX, wMaxX, wMinZ, wMaxZ] of walls) {
        if (wMaxX <= wMinX) continue;
        const r = pushCircleOutBox(rx, rz, radius, wMinX, wMaxX, wMinZ, wMaxZ);
        if (r.hit) { rx = r.x; rz = r.z; hit = true; }
      }
    } else {
      const r = pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
  }
  const clamped = clampToWorld(rx, rz, radius, { allowWater });
  return { x: clamped.x, z: clamped.z, hit };
}

/** Trả về tòa nhà `enterable: true` mà người chơi đang đứng bên trong, hoặc null. */
export function findInteriorBuilding(x, z, y = 0, buildings = BUILDINGS) {
  if (y > 6) return null;
  for (const b of buildings) {
    if (!b.enterable) continue;
    if (x >= b.x - b.w / 2 && x <= b.x + b.w / 2 && z >= b.z - b.d / 2 && z <= b.z + b.d / 2) {
      return b;
    }
  }
  return null;
}

/** Tìm nhân viên quán mở cửa trực tiếp gần nhất trong bán kính PLAYER_RULES.shopRadius. */
export function findNearestShop(px, pz, py = 0, shops = SHOPS) {
  if (py > 4) return null;
  let best = null;
  let bestD = PLAYER_RULES.shopRadius;
  for (const s of shops) {
    const d = Math.hypot(s.x - px, s.z - pz);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** Tìm tòa nhà `doorEnterable: true` gần cửa trước phía Nam nhất (<= 5.5m, py <= 4). */
export function findNearestDoorBuilding(px, pz, py = 0, buildings = BUILDINGS) {
  if (py > 4) return null;
  let best = null;
  let bestD = Infinity;
  for (const b of buildings) {
    if (!b.doorEnterable) continue;
    const doorX = b.x;
    const doorZ = b.z + b.d / 2 + 1.4;
    const d = Math.hypot(doorX - px, doorZ - pz);
    if (d <= 5.5 && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Cập nhật chuyển động đi bộ XZ + nhảy Y (hỗ trợ buff tốc độ/nhảy, cầu thang và nội thất). */
export function stepPlayer(player, input, dt, buildings = BUILDINGS, platforms = PLATFORMS) {
  const step = Math.min(dt, 0.05);
  const speedMul = input.speedMul || 1;
  const jumpMul = input.jumpMul || 1;
  const speed = (input.sprint ? PLAYER_RULES.sprintSpeed : PLAYER_RULES.walkSpeed) * speedMul;

  const sinY = Math.sin(input.cameraYaw || 0);
  const cosY = Math.cos(input.cameraYaw || 0);
  let mx = -sinY * (input.forward || 0) + cosY * (input.right || 0);
  let mz = -cosY * (input.forward || 0) - sinY * (input.right || 0);
  const mag = Math.hypot(mx, mz);

  let moving = false;
  let yaw = player.yaw;
  if (mag > 0.05) {
    mx /= mag;
    mz /= mag;
    moving = true;
    yaw = lerpAngle(yaw, Math.atan2(mx, mz), Math.min(1, step * 12));
  } else {
    mx = 0;
    mz = 0;
  }

  let vy = player.vy || 0;
  let y = player.y || 0;

  const col = resolveBuildingCollisions(player.x + mx * speed * step, player.z + mz * speed * step, PLAYER_RULES.radius, buildings, y);
  const floorY = getGroundHeight(col.x, y, col.z, platforms);
  const grounded = y <= floorY + 0.15 && vy <= 0.01;
  let jumped = false;
  if (input.jump && grounded) {
    vy = PLAYER_RULES.jumpVel * jumpMul;
    jumped = true;
  }
  vy -= PLAYER_RULES.gravity * step;
  y += vy * step;
  if (y <= floorY) {
    y = floorY;
    vy = 0;
  }

  return {
    ...player,
    x: col.x,
    y,
    z: col.z,
    vy,
    yaw,
    moving,
    speed: moving ? speed : 0,
    jumped,
  };
}

/**
 * Vật lý phương tiện Mèowami: ô tô, xe buýt, mô tô, ca nô/du thuyền/thuyền quạt, trực thăng và máy bay.
 */
export function stepVehicle(car, input, dt, buildings = BUILDINGS) {
  const step = Math.min(dt, 0.05);
  const kind = car.kind || 'car';
  const maxSpd = (car.maxSpeed || 26) * (input.boost ? 1.28 : 1);
  const accel = (car.accel || 22) * (input.boost ? 1.35 : 1);
  let speed = car.speed || 0;
  let y = car.y || 0;

  if (input.throttle > 0.05) {
    speed += accel * input.throttle * step;
  } else if (input.throttle < -0.05) {
    speed += accel * 0.85 * input.throttle * step;
  } else {
    const drag = Math.min(Math.abs(speed), (kind === 'boat' ? 8 : kind === 'plane' ? 5 : 14) * step);
    speed -= Math.sign(speed) * drag;
  }

  if (input.handbrake && kind !== 'heli' && kind !== 'plane') {
    const brake = Math.min(Math.abs(speed), 34 * step);
    speed -= Math.sign(speed) * brake;
  }

  speed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, speed));

  let yaw = car.yaw || 0;
  if (kind === 'heli') {
    yaw += (input.steer || 0) * (car.turnSpeed || 2.2) * step;
    const climb = input.climb || 0;
    y = Math.max(0, Math.min(54, y + climb * 16 * step));
    if (y < 0.4 && Math.abs(speed) > 2) speed *= 0.85;
  } else if (kind === 'plane') {
    if (Math.abs(speed) > 2) {
      yaw += (input.steer || 0) * (car.turnSpeed || 1.75) * Math.min(1, Math.abs(speed) / 14) * step;
    }
    const climb = input.climb || 0;
    if (Math.abs(speed) > 12 || y > 0.5) {
      y = Math.max(0, Math.min(62, y + climb * 18 * step));
    }
  } else if (Math.abs(speed) > 0.4) {
    const dir = speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(speed) / 6);
    const driftBoost = input.handbrake ? 1.35 : 1;
    yaw += (input.steer || 0) * (car.turnSpeed || 2.4) * speedFactor * driftBoost * dir * step;
  }

  const nx = car.x + Math.sin(yaw) * speed * step;
  const nz = car.z + Math.cos(yaw) * speed * step;
  const allowWater = kind === 'boat' || kind === 'heli' || kind === 'plane';
  const radius = kind === 'bike' ? 1.1 : 1.9;
  const col = resolveBuildingCollisions(nx, nz, radius, buildings, y, { allowWater, solidEnterable: true });

  let fx = col.x;
  let fz = col.z;
  let hitWall = col.hit;
  if (kind === 'boat' && !car.airboat && fx < WORLD.oceanStartX - 2) {
    fx = WORLD.oceanStartX - 2;
    hitWall = true;
  }
  if (hitWall) speed *= -0.25;

  return {
    ...car,
    x: fx,
    y,
    z: fz,
    yaw,
    speed,
    hitWall,
  };
}

export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function findNearestCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    if (car.remoteDriverId) continue; // Không cướp xe bạn đang lái (hãy ngồi ghế phụ!)
    if (Array.isArray(car.seatsState) && car.seatsState[0] != null) continue;
    const d = Math.hypot(car.x - px, car.z - pz);
    if (d < bestD) { bestD = d; best = car; }
  }
  return best;
}

// === HÀM HỖ TRỢ GHẾ NGỒI ĐA CHỖ (PURE HELPERS) ===

export function getVehicleSeats(spec) {
  if (Array.isArray(spec?.seats) && spec.seats.length) {
    return spec.seats.map((s) => ({ ...s }));
  }
  const y = spec?.kind === 'plane' ? 1.15 : spec?.kind === 'heli' ? 0.85 : spec?.kind === 'bike' ? 0.65 : spec?.convertible ? 0.5 : 0.4;
  return [
    { role: 'driver', x: 0.45, y, z: 0.15 },
    { role: 'passenger', x: -0.45, y, z: 0.15 },
  ];
}

export function assignVehicleSeat(seatsState, occupantId, preferDriver = false) {
  const next = Array.isArray(seatsState) && seatsState.length ? [...seatsState] : [null, null];
  if (occupantId == null) {
    return { ok: false, seatIndex: -1, seatsState: next };
  }
  const existing = next.indexOf(occupantId);
  if (existing !== -1) {
    return { ok: true, seatIndex: existing, seatsState: next };
  }
  if (preferDriver && next[0] == null) {
    next[0] = occupantId;
    return { ok: true, seatIndex: 0, seatsState: next };
  }
  for (let i = 1; i < next.length; i++) {
    if (next[i] == null) {
      next[i] = occupantId;
      return { ok: true, seatIndex: i, seatsState: next };
    }
  }
  return { ok: false, seatIndex: -1, seatsState: next };
}

export function releaseVehicleSeat(seatsState, occupantId) {
  const next = Array.isArray(seatsState) ? [...seatsState] : [];
  const seatIndex = occupantId == null ? -1 : next.indexOf(occupantId);
  if (seatIndex !== -1) next[seatIndex] = null;
  return { seatIndex, seatsState: next };
}

export function getSeatWorldPos(car, seatIndex = 0) {
  const seats = getVehicleSeats(car);
  const idx = Math.max(0, Math.min(seats.length - 1, Number(seatIndex) || 0));
  const seat = seats[idx] || { x: 0, y: 0.4, z: 0 };
  const yaw = car?.yaw || 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const sx = seat.x || 0;
  const sy = seat.y || 0;
  const sz = seat.z || 0;
  return {
    x: (car?.x || 0) + sx * cos + sz * sin,
    y: (car?.y || 0) + sy,
    z: (car?.z || 0) - sx * sin + sz * cos,
    yaw,
  };
}

export function findNearestBoardableCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius + 1.5) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    let hasOpenPassenger = false;
    if (Array.isArray(car.seatsState)) {
      hasOpenPassenger = car.seatsState.some((occ, idx) => idx >= 1 && occ == null);
    } else {
      const count = car.seatCount || getVehicleSeats(car).length;
      hasOpenPassenger = count >= 2;
    }
    if (!hasOpenPassenger) continue;
    const d = Math.hypot(car.x - px, car.z - pz);
    if (d < bestD) {
      bestD = d;
      best = car;
    }
  }
  return best;
}

export function createWorldPrizes(rewards = []) {
  return PRIZE_SPOTS.map((spot, i) => ({
    ...spot,
    index: i,
    reward: rewards[i] || {
      id: `prize-${i + 1}`,
      title: `Phần thưởng ${i + 1}`,
      message: '',
      emoji: ['✨', '💡', '🎬'][i] || '🎁',
      style: i === 1 ? 'night' : 'day',
    },
    collected: false,
  }));
}

export function isPrizeUnlocked(prize, prizes) {
  if (!prize.requiresOthers) return true;
  return prizes.every((other) => other === prize || other.collected);
}

export function checkPrizePickup(px, pz, prizes, radius = PLAYER_RULES.prizePickupRadius, py = 0) {
  for (const p of prizes) {
    if (p.collected) continue;
    if (!isPrizeUnlocked(p, prizes)) continue;
    const heightDiff = Math.abs((p.y || 0) - py);
    if (heightDiff <= 3.8 && Math.hypot(p.x - px, p.z - pz) <= radius) {
      p.collected = true;
      return p;
    }
  }
  return null;
}

export function getPrizeHints(px, pz, prizes) {
  return prizes.map((p) => {
    const dx = p.x - px;
    const dz = p.z - pz;
    const dist = Math.round(Math.hypot(dx, dz));
    const arrow = compassArrow(dx, dz);
    const unlocked = isPrizeUnlocked(p, prizes);
    return {
      spotId: p.spotId,
      index: p.index,
      title: p.reward.title,
      emoji: unlocked ? (p.reward.emoji || '🎁') : '🔒',
      landmark: p.landmark,
      hint: unlocked ? p.hint : (p.lockedHint || p.hint),
      collected: p.collected,
      locked: !unlocked,
      dist,
      arrow,
    };
  });
}

export function compassArrow(dx, dz) {
  if (Math.hypot(dx, dz) < 2) return '🎯';
  const deg = (Math.atan2(dz, dx) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return '➡️';
  if (deg >= 22.5 && deg < 67.5) return '↘️';
  if (deg >= 67.5 && deg < 112.5) return '⬇️';
  if (deg >= 112.5 && deg < 157.5) return '↙️';
  if (deg >= 157.5 || deg < -157.5) return '⬅️';
  if (deg >= -157.5 && deg < -112.5) return '↖️';
  if (deg >= -112.5 && deg < -67.5) return '⬆️';
  return '↗️';
}

export function stepWanted(wanted, dt) {
  if (wanted.stars <= 0) return { stars: 0, timer: 0 };
  const timer = wanted.timer - dt;
  if (timer <= 0) {
    const nextStars = wanted.stars - 1;
    return { stars: nextStars, timer: nextStars > 0 ? PLAYER_RULES.wantedDecaySec * 0.6 : 0 };
  }
  return { stars: wanted.stars, timer };
}

export function addWantedStar(wanted, maxStars = 3) {
  const stars = Math.min(maxStars, (wanted.stars || 0) + 1);
  return { stars, timer: PLAYER_RULES.wantedDecaySec };
}

export function getTimeOfDayPalette(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.45) {
    return {
      mode: 'day',
      label: '☀️ Ngày',
      skyTop: '#6bb8f5',
      skyHorizon: '#c9ecff',
      fog: '#c8e8ff',
      sunColor: '#fff6d6',
      sunIntensity: 1.3,
      hemiSky: '#fffdf5',
      hemiGround: '#7cc96b',
      hemiIntensity: 1.15,
      nightFactor: 0,
    };
  }
  if (p < 0.68) {
    const t = (p - 0.45) / 0.23;
    return {
      mode: 'sunset',
      label: '🌅 Hoàng hôn',
      skyTop: t < 0.5 ? '#7b68ee' : '#4a3580',
      skyHorizon: '#ff8da1',
      fog: '#ffb0b8',
      sunColor: '#ff9a52',
      sunIntensity: 1.05,
      hemiSky: '#ffc4b8',
      hemiGround: '#6b4c7a',
      hemiIntensity: 0.95,
      nightFactor: 0.4 + t * 0.35,
    };
  }
  return {
    mode: 'night',
    label: '🌃 Đêm Neon',
    skyTop: '#161436',
    skyHorizon: '#3a2468',
    fog: '#2d1e54',
    sunColor: '#b8d4ff',
    sunIntensity: 0.55,
    hemiSky: '#7c66c4',
    hemiGround: '#24223a',
    hemiIntensity: 0.68,
    nightFactor: 1,
  };
}

/** Ví Bút Sáp Cash thuần túy. */
export function spendCash(balance, price) {
  const p = Math.max(0, Number(price) || 0);
  if (balance < p) return { ok: false, balance };
  return { ok: true, balance: balance - p };
}

export function earnCash(balance, amount) {
  return Math.max(0, balance + Math.max(0, Number(amount) || 0));
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i++) code += ROOM_CHARS[Math.floor(rand() * ROOM_CHARS.length)];
  return code;
}

/** Danh sách khuôn mặt NPC (mặt bút sáp mặc định + 7 ảnh bạn bè). */
export const NPC_FACE_VARIANTS = [
  { id: 'default', src: null, tone: '#ffd6b0' },
  { id: 'npc-1', src: 'assets/npc-faces/npc-1.jpg', tone: '#c7896f' },
  { id: 'npc-2', src: 'assets/npc-faces/npc-2.jpg', tone: '#cc8961' },
  { id: 'npc-3', src: 'assets/npc-faces/npc-3.jpg', tone: '#c39086' },
  { id: 'npc-4', src: 'assets/npc-faces/npc-4.jpg', tone: '#ba7b62' },
  { id: 'npc-5', src: 'assets/npc-faces/npc-5.jpg', tone: '#c88a6d' },
  { id: 'npc-6', src: 'assets/npc-faces/npc-6.jpg', tone: '#b5755a' },
  { id: 'npc-7', src: 'assets/npc-faces/npc-7.jpg', tone: '#cf9085' },
];

export function pickNpcFaceVariant(key = 0) {
  const len = NPC_FACE_VARIANTS.length;
  if (key && typeof key === 'object' && typeof key.id === 'string') {
    const found = NPC_FACE_VARIANTS.find((v) => v.id === key.id);
    if (found) return found;
    if ('src' in key) return key;
  }
  if (typeof key === 'string') {
    let h = 7;
    for (let i = 0; i < key.length; i++) {
      h = (Math.imul(h, 31) + key.charCodeAt(i)) >>> 0;
    }
    return NPC_FACE_VARIANTS[h % len];
  }
  if (typeof key === 'number' && Number.isFinite(key)) {
    return NPC_FACE_VARIANTS[((Math.trunc(key) % len) + len) % len];
  }
  return NPC_FACE_VARIANTS[0];
}

