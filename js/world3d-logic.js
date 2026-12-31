// Quy tắc thuần túy cho Thành Phố Mèowami 3D (705m x 620m, 12 khu vực, 180 tòa nhà — 12 quán đi thẳng vào,
// 168 cửa phòng riêng với 14 chủ đề nội thất), hệ thống tra cứu không gian siêu nhanh, vật lý 18 phương tiện đa ghế
// (2–6 chỗ) kèm Nitro & Drift, kinh tế Bút Sáp Cash, chu kỳ Ngày/Hoàng hôn/Đêm, hỗ trợ Co-Op, và hệ thống 3 phần thưởng.
// Không phụ thuộc DOM hay Three.js để chạy unit test độc lập.

import { BOOST } from './world3d-drift-logic.js?v=137';
import { HANDBRAKE, STEPS, WALL, ease, hitWall as touchWall, stepJump } from './world3d-feel-logic.js?v=137';
import { ARMOR_ITEM } from './world3d-combat-logic.js?v=137';
import {
  assignFacings, doorPoint, buildingColliders, localDims, localToWorld, STATION_KINDS, FACING_YAW, bayParkingSpots, roofPlatform,
} from './world3d-city-logic.js?v=137';
import {
  VIETNAM_WORLD_BOXES, VIETNAM_DISTRICTS, VIETNAM_PLATFORMS, VIETNAM_BUILDING_SPECS, resolveVietnamCollisions,
} from './world3d-vietnam-logic.js?v=137';
import { MISS, pushCircleOutBox } from './world3d-box-logic.js?v=137';

export const WORLD = {
  minX: -320,
  maxX: 205, // bờ biển đất liền; cầu gỗ, Đảo Đôi Mèo Con, Bến Giải Trí, Cảng và Vịnh Hạ Long vươn ra phía Đông
  oceanMaxX: 385,
  minZ: -310,
  maxZ: 810,
  roadWidth: 16,
  roadsX: [-224, -112, 0, 112, 168],
  roadsZ: [-224, -112, 0, 112, 224, 336, 448, 560, 672],
  beachStartX: 178,
  oceanStartX: 205,
  ...VIETNAM_WORLD_BOXES,
  pier: { minX: 200, maxX: 252, minZ: -6, maxZ: 6 },
  keysNorth: { minX: 248, maxX: 348, minZ: -58, maxZ: 22 },
  keysBridge: { minX: 292, maxX: 308, minZ: 18, maxZ: 52 },
  keysSouth: { minX: 256, maxX: 352, minZ: 48, maxZ: 120 },
  keysIsland: { minX: 248, maxX: 348, minZ: -58, maxZ: 22 }, // giữ tương thích ngược cho Đảo Bắc
  amusementPier: { minX: 200, maxX: 292, minZ: -158, maxZ: -96 },
  portPier: { minX: 200, maxX: 296, minZ: 148, maxZ: 218 },
  swamp: { minX: -320, maxX: -120, minZ: 120, maxZ: 310 },
  swampDecks: [
    { minX: -177, maxX: -155, minZ: 138, maxZ: 158 }, // sàn gỗ Trạm Cá Sấu Xanh
    { minX: -178, maxX: -154, minZ: 180, maxZ: 200 }, // sàn gỗ Bến Thuyền Đầm Lầy
    { minX: -279, maxX: -257, minZ: 156, maxZ: 176 }, // sàn gỗ Nhà Gỗ Rêu Xanh
    { minX: -151, maxX: -133, minZ: 126, maxZ: 138 }, // bến gỗ đầm lầy
  ],
  airport: { minX: -175, maxX: 105, minZ: -296, maxZ: -248 },
  stuntPark: { minX: -215, maxX: -122, minZ: -215, maxZ: -122 },
  sunsetHills: { minX: -320, maxX: -234, minZ: -115, maxZ: 115 },
};

// 14 chủ đề nội thất 3D của Thành Phố Mèowami
export const INTERIOR_THEMES = [
  'cafe',
  'shop',
  'home',
  'office',
  'arcade',
  'civic',
  'beach',
  'observatory',
  'bakery',
  'gym',
  'cinema',
  'studio',
  'rooftop_lounge',
  'clinic',
];

// 8 phong cách kiến trúc đô thị sáp màu
export const ARCH_TYPES = [
  'art_deco',
  'glass_tower',
  'shophouse',
  'villa',
  'loft',
  'civic',
  'industrial',
  'kiosk',
];

// Danh sách 48 tên thuần sạch cho cư dân phố Mèowami (không xưng hô, không chức danh)
export const STREET_NPC_NAMES = [
  'Bảy', 'Na', 'Đạt', 'Vy', 'Tý', 'Tấm', 'Sáu', 'Mai',
  'Lệ', 'Ba', 'Tùng', 'Bảo Ngọc', 'Hải', 'Hà', 'Kem', 'Bin',
  'Bông', 'Long', 'Năm', 'Linh', 'Quân', 'Thảo', 'Hùng', 'Tư',
  'Lan', 'Bảo', 'Minh', 'Phong', 'Tuấn', 'Bi', 'Út', 'Ánh',
  'Hoàng', 'Khang', 'Tèo', 'Đức Anh', 'Văn', 'Chim Béo', 'Mim', 'Dak',
  'Mèo Cam', 'Mèo Mun', 'Mèo Vàng', 'Mèo Hoa', 'Mèo Xám', 'Mèo Trắng', 'Mèo Bông', 'San Hô',
];

// Các tiền tố xưng hô và chức danh bị cấm tuyệt đối trên tên NPC & nhân viên
export const FORBIDDEN_NPC_PREFIXES = [
  'Chú', 'Cô', 'Chị', 'Anh', 'Cậu', 'Bác', 'Bà', 'Ông', 'Bé', 'Bạn',
  'Lễ Tân', 'DJ', 'MC', 'Giám Đốc', 'Đội Trưởng', 'Thư Ký', 'Bác Sĩ',
  'Kiến Trúc Sư', 'Họa Sĩ', 'Sư Phụ', 'Ca Sĩ', 'Giáo Sư', 'Thủ Thư',
  'Huấn Luyện Viên', 'Tiến Sĩ', 'Quản Lý', 'Thợ Ảnh', 'Cán Bộ',
  'Thuyền Trưởng', 'Cơ Trưởng', 'Kiểm Soát Viên', 'Kỹ Sư', 'Trưởng Đội',
  'Tay Đua', 'Nhà Thiên Văn', 'Quản Gia', 'Kiểm Lâm', 'Barista',
  'Thu Ngân', 'Thợ Máy', 'Đầu Bếp', 'Soát Vé', 'Chủ Nhà', 'Thủ Kho',
  'Hàng Xóm', 'Kỹ Thuật', 'Sinh Viên', 'Khách', 'Cư Dân', 'Chủ Quán',
  'Thợ Bánh', 'Pha Chế', 'Game Thủ', 'Điều Hành',
];

const FORBIDDEN_JOB_TOKENS = FORBIDDEN_NPC_PREFIXES.slice(10);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const FORBIDDEN_NPC_PREFIX_REGEX = new RegExp(
  `^(?:${FORBIDDEN_NPC_PREFIXES.map(escapeRegex).join('|')})(?:\\s|$)`,
  'i',
);

const FORBIDDEN_JOB_ANYWHERE_REGEX = new RegExp(
  `(?:^|\\s)(?:${FORBIDDEN_JOB_TOKENS.map(escapeRegex).join('|')})(?:\\s|$)`,
  'i',
);

export function hasForbiddenNpcPrefix(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return true;
  return FORBIDDEN_NPC_PREFIX_REGEX.test(cleaned) || FORBIDDEN_JOB_ANYWHERE_REGEX.test(cleaned);
}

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
  ...VIETNAM_DISTRICTS,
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

// 58 tòa nhà cốt lõi (12 enterable + 46 doorEnterable) được giữ nguyên vị trí & ID, bổ sung siêu dữ liệu kiến trúc
const CORE_BUILDINGS = [
  // === 1. TRUNG TÂM MÈOWAMI (7 lõi: 4 enterable + 3 doorEnterable) ===
  { id: 'hotel-meo', x: 28, z: -41, w: 28, d: 10, h: 22, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'KHÁCH SẠN MEO', style: 'deco', arch: 'art_deco', verticalSign: 'HOTEL MEO', hasBalcony: true, hasPatio: false, roofFeature: null, muralSeed: 0, district: 'trung-tam', roomTheme: 'civic', enterable: true, doorW: 5.2, floorColor: '#ffe8f3' },
  { id: 'meo-boba', x: 20, z: -19, w: 14, d: 12, h: 13, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'TRÀ SỮA MEO', style: 'deco', arch: 'shophouse', verticalSign: 'BOBA', hasBalcony: true, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'trung-tam', roomTheme: 'cafe', enterable: true, doorW: 4.4, floorColor: '#e6fff7' },
  { id: 'palm-club', x: 44, z: -19, w: 14, d: 12, h: 15, color: '#ffd166', accent: '#6ec6ff', neon: '#ffe14d', label: 'CLB PALM MEO', style: 'deco', arch: 'art_deco', verticalSign: 'PALM', hasBalcony: true, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'trung-tam', roomTheme: 'rooftop_lounge', doorEnterable: true },
  { id: 'bank-meo', x: 80, z: -38, w: 22, d: 16, h: 28, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'NGÂN HÀNG MEO', style: 'tower', arch: 'glass_tower', verticalSign: 'BANK', hasBalcony: false, hasPatio: false, roofFeature: 'helipad', muralSeed: 0, district: 'trung-tam', roomTheme: 'office', enterable: true, doorW: 5.2, floorColor: '#eef8ff' },
  { id: 'police-hq', x: 80, z: -80, w: 22, d: 16, h: 16, color: '#6ec6ff', accent: '#ffffff', neon: '#4da6ff', label: 'TRỤ SỞ CẢNH SÁT', style: 'civic', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'helipad', muralSeed: 0, district: 'trung-tam', roomTheme: 'civic', enterable: true, doorW: 5.0, floorColor: '#e8f3ff' },
  { id: 'meowami-plaza', x: 32, z: -80, w: 24, d: 16, h: 32, color: '#ff9ebb', accent: '#7cc4f0', neon: '#ff4fd8', label: 'MÈOWAMI PLAZA', style: 'tower', arch: 'glass_tower', verticalSign: 'PLAZA', hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'trung-tam', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-hospital', x: 88, z: 22, w: 20, d: 14, h: 18, color: '#fff2f2', accent: '#ff5d73', neon: '#ff7eb6', label: 'BỆNH VIỆN MEO', style: 'deco', arch: 'civic', verticalSign: 'Y TẾ', hasBalcony: true, hasPatio: false, roofFeature: 'helipad', muralSeed: 0, district: 'trung-tam', roomTheme: 'clinic', doorEnterable: true },

  // === 2. PHỐ SẮC MÀU BÚT SÁP (9 lõi: 4 enterable + 5 doorEnterable) ===
  { id: 'cafe-van', x: -38, z: -34, w: 16, d: 14, h: 18, color: '#8fd3ff', accent: '#ffe14d', neon: '#6ec6ff', label: 'CÀ PHÊ VĂN NGU', style: 'graffiti', arch: 'art_deco', verticalSign: 'CAFE', hasBalcony: true, hasPatio: false, roofFeature: 'garden', muralSeed: 33, district: 'khu-bu-sap', roomTheme: 'cafe', enterable: true, doorW: 4.4, floorColor: '#fff8e6' },
  { id: 'crayon-mart', x: -18, z: -34, w: 14, d: 14, h: 11, color: '#ffb36b', accent: '#ff5d73', neon: '#ff944d', label: 'SIÊU THỊ BÚT SÁP', style: 'graffiti', arch: 'shophouse', verticalSign: 'MART', hasBalcony: false, hasPatio: false, roofFeature: 'billboard', muralSeed: 34, district: 'khu-bu-sap', roomTheme: 'shop', enterable: true, doorW: 4.4, floorColor: '#fff2e6' },
  { id: 'cinema-6d', x: -28, z: -17, w: 24, d: 10, h: 14, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'RẠP PHIM 6D', style: 'graffiti', arch: 'art_deco', verticalSign: 'PHIM 6D', hasBalcony: false, hasPatio: false, roofFeature: 'billboard', muralSeed: 35, district: 'khu-bu-sap', roomTheme: 'cinema', enterable: true, doorW: 5.2, floorColor: '#f3ebff' },
  { id: 'pastel-tower', x: -74, z: -72, w: 22, d: 16, h: 28, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'THÁP SÁP MÀU', style: 'tower', arch: 'glass_tower', verticalSign: 'SÁP MÀU', hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 36, district: 'khu-bu-sap', roomTheme: 'office', doorEnterable: true },
  { id: 'mint-garage', x: -22, z: 38, w: 18, d: 14, h: 10, color: '#6dd5b4', accent: '#ff7eb6', neon: '#4df5ff', label: 'GARA ĐỘ XE', style: 'shop', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'khu-bu-sap', roomTheme: 'shop', enterable: true, doorW: 6.0, floorColor: '#e4e8ec' },
  { id: 'pink-house', x: -48, z: 22, w: 14, d: 12, h: 9, color: '#f06bb4', accent: '#ff5d73', neon: '#ff7eb6', label: 'NHÀ HỒNG', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'garden', muralSeed: 0, district: 'khu-bu-sap', roomTheme: 'home', doorEnterable: true },
  { id: 'purple-house', x: -78, z: 22, w: 14, d: 12, h: 9, color: '#8f6ed5', accent: '#ffe14d', neon: '#d580ff', label: 'NHÀ TÍM', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'water_tower', muralSeed: 0, district: 'khu-bu-sap', roomTheme: 'home', doorEnterable: true },
  { id: 'sunny-bakery', x: -64, z: 48, w: 18, d: 14, h: 10, color: '#ffe14d', accent: '#6cc24a', neon: '#ffe14d', label: 'TIỆM BÁNH NẮNG', style: 'house', arch: 'shophouse', verticalSign: null, hasBalcony: true, hasPatio: true, roofFeature: 'garden', muralSeed: 0, district: 'khu-bu-sap', roomTheme: 'bakery', doorEnterable: true },
  { id: 'crayon-gallery', x: -168, z: -48, w: 22, d: 16, h: 14, color: '#ff9ebb', accent: '#7ce8c8', neon: '#ff4fd8', label: 'PHÒNG TRANH SÁP', style: 'graffiti', arch: 'loft', verticalSign: 'TRANH', hasBalcony: true, hasPatio: true, roofFeature: 'garden', muralSeed: 37, district: 'khu-bu-sap', roomTheme: 'shop', doorEnterable: true },

  // === 3. PHỐ ĐÊM ĐÈN LỒNG (5 lõi: 1 enterable + 4 doorEnterable) ===
  { id: 'pho-beo', x: -34, z: -146, w: 20, d: 14, h: 12, color: '#ff8a80', accent: '#ffe14d', neon: '#ff5d73', label: 'PHỞ BÉO ĐÈN LỒNG', style: 'shop', arch: 'shophouse', verticalSign: 'PHỞ BÉO', hasBalcony: true, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'pho-dem', roomTheme: 'cafe', enterable: true, doorW: 4.6, floorColor: '#fff2e8' },
  { id: 'lantern-tea', x: -76, z: -146, w: 18, d: 14, h: 11, color: '#ffd166', accent: '#ff5d73', neon: '#ffe14d', label: 'TRÀ ĐẠO ĐÈN LỒNG', style: 'shop', arch: 'shophouse', verticalSign: 'TRÀ ĐẠO', hasBalcony: true, hasPatio: true, roofFeature: 'garden', muralSeed: 0, district: 'pho-dem', roomTheme: 'cafe', doorEnterable: true },
  { id: 'dimsum-house', x: -54, z: -190, w: 20, d: 14, h: 12, color: '#ffb36b', accent: '#ff4fd8', neon: '#ff944d', label: 'QUÁN HÁ CẢO MEO', style: 'deco', arch: 'shophouse', verticalSign: 'HÁ CẢO', hasBalcony: true, hasPatio: true, roofFeature: 'ac_units', muralSeed: 0, district: 'pho-dem', roomTheme: 'cafe', doorEnterable: true },
  { id: 'karaoke-meo', x: 34, z: -146, w: 20, d: 14, h: 15, color: '#b892ff', accent: '#4df5ff', neon: '#d580ff', label: 'KARAOKE ĐÈN LỒNG', style: 'deco', arch: 'art_deco', verticalSign: 'KARAOKE', hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 38, district: 'pho-dem', roomTheme: 'arcade', doorEnterable: true },
  { id: 'night-market-mall', x: 78, z: -158, w: 22, d: 16, h: 16, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'CHỢ ĐÊM ĐÈN LỒNG', style: 'shop', arch: 'art_deco', verticalSign: 'CHỢ ĐÊM', hasBalcony: true, hasPatio: false, roofFeature: 'billboard', muralSeed: 0, district: 'pho-dem', roomTheme: 'shop', doorEnterable: true },

  // === 4. KHU ĐẠI HỌC & SÂN VẬN ĐỘNG (5 lõi: 5 doorEnterable) ===
  { id: 'meo-uni-main', x: -56, z: 148, w: 32, d: 18, h: 18, color: '#c4a1ff', accent: '#ffe14d', neon: '#d580ff', label: 'ĐẠI HỌC MÈOWAMI', style: 'deco', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'garden', muralSeed: 0, district: 'dai-hoc', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-library', x: -56, z: 192, w: 26, d: 14, h: 14, color: '#8fd3ff', accent: '#ff7eb6', neon: '#4df5ff', label: 'THƯ VIỆN SÁP MÀU', style: 'deco', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'garden', muralSeed: 0, district: 'dai-hoc', roomTheme: 'office', doorEnterable: true },
  { id: 'meo-dorm', x: -56, z: 268, w: 28, d: 16, h: 16, color: '#ff9ebb', accent: '#7ce8c8', neon: '#ff7eb6', label: 'KÝ TÚC XÁ MEO', style: 'house', arch: 'loft', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'water_tower', muralSeed: 0, district: 'dai-hoc', roomTheme: 'home', doorEnterable: true },
  { id: 'stadium-gate', x: 56, z: 134, w: 28, d: 12, h: 12, color: '#a3e47d', accent: '#ffe14d', neon: '#7cff6b', label: 'CỔNG SÂN VẬN ĐỘNG', style: 'deco', arch: 'civic', verticalSign: 'SVĐ', hasBalcony: false, hasPatio: false, roofFeature: 'billboard', muralSeed: 0, district: 'dai-hoc', roomTheme: 'civic', doorEnterable: true },
  { id: 'science-lab', x: 56, z: 268, w: 26, d: 16, h: 15, color: '#7ce8c8', accent: '#4df5ff', neon: '#4df5ff', label: 'VIỆN KHOA HỌC MEO', style: 'tower', arch: 'glass_tower', verticalSign: 'LAB', hasBalcony: false, hasPatio: false, roofFeature: 'helipad', muralSeed: 0, district: 'dai-hoc', roomTheme: 'observatory', doorEnterable: true },

  // === 5. BÃI BIỂN MÈO VÀNG (4 lõi: 4 doorEnterable) ===
  { id: 'coral-hotel', x: 140, z: -56, w: 20, d: 18, h: 20, color: '#ff9ebb', accent: '#4df5ff', neon: '#ff4fd8', label: 'RESORT SAN HÔ', style: 'deco', arch: 'art_deco', verticalSign: 'SAN HÔ', hasBalcony: true, hasPatio: false, roofFeature: 'pool', muralSeed: 0, district: 'bai-bien', roomTheme: 'beach', doorEnterable: true },
  { id: 'surf-shack', x: 140, z: -22, w: 18, d: 14, h: 9, color: '#7ce8c8', accent: '#ffe14d', neon: '#4df5ff', label: 'TIỆM LƯỚT SÓNG', style: 'shop', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'bai-bien', roomTheme: 'beach', doorEnterable: true },
  { id: 'ocean-mall', x: 140, z: 32, w: 20, d: 20, h: 16, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'TRUNG TÂM BIỂN VÀNG', style: 'deco', arch: 'art_deco', verticalSign: 'BIỂN VÀNG', hasBalcony: true, hasPatio: false, roofFeature: 'billboard', muralSeed: 0, district: 'bai-bien', roomTheme: 'shop', doorEnterable: true },
  { id: 'gelato-bar', x: 140, z: 78, w: 18, d: 14, h: 10, color: '#ffb36b', accent: '#7ce8c8', neon: '#ff944d', label: 'QUÁN KEM MÈO VÀNG', style: 'shop', arch: 'shophouse', verticalSign: 'KEM', hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'bai-bien', roomTheme: 'cafe', doorEnterable: true },

  // === 6. BẾN TÀU GIẢI TRÍ (4 lõi: 1 enterable + 3 doorEnterable) ===
  { id: 'pirate-photo', x: 188, z: -138, w: 12, d: 12, h: 9, color: '#f4a261', accent: '#ffe14d', neon: '#ffe14d', label: 'TRẠM CHỤP ẢNH BIỂN', style: 'house', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: null, muralSeed: 0, district: 'ben-giai-tri', roomTheme: 'beach', doorEnterable: true },
  { id: 'arcade-pier', x: 220, z: -138, w: 20, d: 14, h: 11, color: '#b892ff', accent: '#4df5ff', neon: '#ff4fd8', label: 'ARCADE GIẢI TRÍ', style: 'deco', arch: 'art_deco', verticalSign: 'ARCADE', hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'ben-giai-tri', roomTheme: 'arcade', enterable: true, doorW: 5.0, floorColor: '#efe6ff' },
  { id: 'cotton-candy-booth', x: 248, z: -138, w: 14, d: 12, h: 8, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff7eb6', label: 'QUẦY KẸO BÔNG', style: 'shop', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'ben-giai-tri', roomTheme: 'cafe', doorEnterable: true },
  { id: 'coaster-ticket', x: 274, z: -138, w: 14, d: 12, h: 9, color: '#7ce8c8', accent: '#ff5d73', neon: '#4df5ff', label: 'GA TÀU LƯỢN MEO', style: 'deco', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'billboard', muralSeed: 0, district: 'ben-giai-tri', roomTheme: 'arcade', doorEnterable: true },

  // === 7. ĐẢO ĐÔI MÈO CON (5 lõi: 5 doorEnterable) ===
  { id: 'keys-tiki', x: 268, z: -34, w: 14, d: 12, h: 8, color: '#f4a261', accent: '#2a9d8f', neon: '#ffe14d', label: 'QUÁN TIKI ĐẢO BẮC', style: 'house', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'dao-doi', roomTheme: 'beach', doorEnterable: true },
  { id: 'cat-lighthouse', x: 298, z: -40, w: 12, d: 12, h: 22, color: '#fff8ee', accent: '#ff5d73', neon: '#ffe14d', label: 'HẢI ĐĂNG MÈO CON', style: 'tower', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'dao-doi', roomTheme: 'observatory', doorEnterable: true },
  { id: 'keys-resort', x: 326, z: -34, w: 18, d: 14, h: 12, color: '#ff9ebb', accent: '#4df5ff', neon: '#4df5ff', label: 'RESORT ĐẢO BẮC', style: 'deco', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'pool', muralSeed: 0, district: 'dao-doi', roomTheme: 'home', doorEnterable: true },
  { id: 'south-villa', x: 274, z: 78, w: 16, d: 14, h: 10, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'BIỆT THỰ ĐẢO NAM', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'garden', muralSeed: 0, district: 'dao-doi', roomTheme: 'home', doorEnterable: true },
  { id: 'coconut-bar', x: 328, z: 78, w: 16, d: 14, h: 9, color: '#7ce8c8', accent: '#ffe14d', neon: '#4df5ff', label: 'QUÁN DỪA ĐẢO NAM', style: 'house', arch: 'kiosk', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'dao-doi', roomTheme: 'beach', doorEnterable: true },

  // === 8. CẢNG MÈOWAMI (4 lõi: 4 doorEnterable) ===
  { id: 'port-customs', x: 188, z: 176, w: 14, d: 16, h: 12, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'TRẠM HẢI QUAN CẢNG', style: 'deco', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'cang-meowami', roomTheme: 'civic', doorEnterable: true },
  { id: 'cargo-warehouse', x: 224, z: 174, w: 22, d: 16, h: 13, color: '#ffb36b', accent: '#4da6ff', neon: '#ff944d', label: 'KHO HÀNG MÈOWAMI', style: 'shop', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'cang-meowami', roomTheme: 'office', doorEnterable: true },
  { id: 'harbor-cafe', x: 266, z: 166, w: 16, d: 12, h: 9, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'CÀ PHÊ BẾN CẢNG', style: 'shop', arch: 'shophouse', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'cang-meowami', roomTheme: 'cafe', doorEnterable: true },
  { id: 'yacht-club', x: 266, z: 196, w: 18, d: 14, h: 12, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff4fd8', label: 'CLB DU THUYỀN MEO', style: 'deco', arch: 'art_deco', verticalSign: 'YACHT', hasBalcony: true, hasPatio: false, roofFeature: 'pool', muralSeed: 0, district: 'cang-meowami', roomTheme: 'beach', doorEnterable: true },

  // === 9. SÂN BAY MEO AIR (4 lõi: 1 enterable + 3 doorEnterable) ===
  { id: 'airport-terminal', x: -30, z: -242, w: 32, d: 12, h: 12, color: '#e8f4ff', accent: '#4da6ff', neon: '#4df5ff', label: 'NHÀ GA MEO AIR', style: 'deco', arch: 'glass_tower', verticalSign: 'AIR', hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'san-bay', roomTheme: 'civic', enterable: true, doorW: 5.6, floorColor: '#eaf5ff' },
  { id: 'airport-tower', x: 24, z: -242, w: 12, d: 12, h: 28, color: '#ffe14d', accent: '#ff5d73', neon: '#ff5d73', label: 'THÁP KHÔNG LƯU MEO', style: 'tower', arch: 'glass_tower', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'helipad', muralSeed: 0, district: 'san-bay', roomTheme: 'observatory', doorEnterable: true },
  { id: 'meo-hangar', x: 136, z: -268, w: 24, d: 20, h: 13, color: '#dcd8cf', accent: '#4da6ff', neon: '#4df5ff', label: 'XƯỞNG MÁY BAY MEO', style: 'shop', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'san-bay', roomTheme: 'office', doorEnterable: true },
  { id: 'sky-fuel-hub', x: -196, z: -268, w: 18, d: 16, h: 10, color: '#ffb36b', accent: '#ffe14d', neon: '#ff944d', label: 'TRẠM NHIÊN LIỆU BAY', style: 'shop', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'water_tower', muralSeed: 0, district: 'san-bay', roomTheme: 'shop', doorEnterable: true },

  // === 10. SÂN ĐUA & CÔNG VIÊN NHÀO LỘN (4 lõi: 1 enterable + 3 doorEnterable) ===
  { id: 'turbo-garage', x: -252, z: -146, w: 20, d: 14, h: 10, color: '#4df5ff', accent: '#ff4fd8', neon: '#4df5ff', label: 'GARA TURBO SÁP MÀU', style: 'shop', arch: 'industrial', verticalSign: 'TURBO', hasBalcony: false, hasPatio: false, roofFeature: 'billboard', muralSeed: 0, district: 'san-dua', roomTheme: 'shop', enterable: true, doorW: 6.0, floorColor: '#e6f2f5' },
  { id: 'race-paddock', x: -286, z: -146, w: 18, d: 14, h: 11, color: '#ff5d73', accent: '#ffe14d', neon: '#ff5d73', label: 'TRẠM KỸ THUẬT ĐUA', style: 'deco', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'ac_units', muralSeed: 0, district: 'san-dua', roomTheme: 'office', doorEnterable: true },
  { id: 'stunt-club', x: -252, z: -186, w: 20, d: 14, h: 12, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'CLB NHÀO LỘN MEO', style: 'graffiti', arch: 'loft', verticalSign: 'STUNT', hasBalcony: true, hasPatio: false, roofFeature: 'billboard', muralSeed: 39, district: 'san-dua', roomTheme: 'arcade', doorEnterable: true },
  { id: 'speed-diner', x: -286, z: -186, w: 18, d: 14, h: 9, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'QUÁN ĂN TỐC ĐỘ', style: 'shop', arch: 'shophouse', verticalSign: null, hasBalcony: false, hasPatio: true, roofFeature: null, muralSeed: 0, district: 'san-dua', roomTheme: 'cafe', doorEnterable: true },

  // === 11. ĐỒI HOÀNG HÔN (4 lõi: 4 doorEnterable) ===
  { id: 'sunset-observatory', x: -278, z: -68, w: 22, d: 18, h: 20, color: '#8fd3ff', accent: '#ffe14d', neon: '#4df5ff', label: 'ĐÀI THIÊN VĂN MEO', style: 'tower', arch: 'civic', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: 'neon_crown', muralSeed: 0, district: 'doi-hoang-hon', roomTheme: 'observatory', doorEnterable: true },
  { id: 'hilltop-mansion', x: -278, z: -26, w: 22, d: 16, h: 13, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff4fd8', label: 'DINH THỰ HOÀNG HÔN', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'pool', muralSeed: 0, district: 'doi-hoang-hon', roomTheme: 'home', doorEnterable: true },
  { id: 'horizon-cafe', x: -278, z: 30, w: 18, d: 14, h: 10, color: '#ffb36b', accent: '#ff7eb6', neon: '#ff944d', label: 'CÀ PHÊ CHÂN TRỜI', style: 'house', arch: 'shophouse', verticalSign: null, hasBalcony: true, hasPatio: true, roofFeature: 'garden', muralSeed: 0, district: 'doi-hoang-hon', roomTheme: 'cafe', doorEnterable: true },
  { id: 'sunset-studio', x: -278, z: 74, w: 20, d: 16, h: 14, color: '#b892ff', accent: '#7ce8c8', neon: '#d580ff', label: 'STUDIO NHẠC MEO FM', style: 'graffiti', arch: 'loft', verticalSign: 'MEO FM', hasBalcony: true, hasPatio: false, roofFeature: 'ac_units', muralSeed: 40, district: 'doi-hoang-hon', roomTheme: 'studio', doorEnterable: true },

  // === 12. ĐẦM LẦY CÁ SẤU XANH (3 lõi trên sàn gỗ đầm lầy: 3 doorEnterable) ===
  { id: 'gator-outpost', x: -166, z: 148, w: 16, d: 14, h: 9, color: '#7ce8c8', accent: '#f4a261', neon: '#7cff6b', label: 'TRẠM CÁ SẤU XANH', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: null, muralSeed: 0, district: 'dam-lay', roomTheme: 'beach', doorEnterable: true },
  { id: 'swamp-boathouse', x: -166, z: 190, w: 18, d: 14, h: 9, color: '#f4a261', accent: '#4ea84e', neon: '#ffe14d', label: 'BẾN THUYỀN ĐẦM LẦY', style: 'house', arch: 'industrial', verticalSign: null, hasBalcony: false, hasPatio: false, roofFeature: null, muralSeed: 0, district: 'dam-lay', roomTheme: 'shop', doorEnterable: true },
  { id: 'moss-cabin', x: -268, z: 166, w: 16, d: 14, h: 8, color: '#a3e47d', accent: '#ff9ebb', neon: '#7cff6b', label: 'NHÀ GỖ RÊU XANH', style: 'house', arch: 'villa', verticalSign: null, hasBalcony: true, hasPatio: false, roofFeature: 'garden', muralSeed: 0, district: 'dam-lay', roomTheme: 'home', doorEnterable: true },
];

// Ánh xạ arch -> legacy style để giữ tương thích hoàn hảo
const ARCH_TO_STYLE = {
  art_deco: 'deco',
  glass_tower: 'tower',
  shophouse: 'shop',
  villa: 'house',
  loft: 'graffiti',
  civic: 'civic',
  industrial: 'shop',
  kiosk: 'shop',
};

// 122 tòa nhà đô thị mới phủ dày mọi ô phố across toàn bộ Mèowami (tổng 180 tòa nhà = 12 enterable + 168 doorEnterable)
// Mỗi mục: [id, x, z, w, d, h, color, accent, neon, label, district, roomTheme, arch, verticalSign, hasBalcony, hasPatio, roofFeature, muralSeed, title, workerName, workerQuote]
const EXPANSION_SPECS = [
  // === TRUNG TÂM MÈOWAMI — NE Downtown (+7) & Parkfront (+11) = +18 ===
  ['skyline-apex', 56, -80, 16, 14, 36, '#7ce8ff', '#ff7eb6', '#4df5ff', 'THÁP ĐỈNH MÂY', 'trung-tam', 'rooftop_lounge', 'glass_tower', 'SKY VIP', false, false, 'helipad', 0, '🌃 Tháp Đỉnh Mây Mèowami', 'An', 'Lên tầng thượng ngắm toàn cảnh thành phố sáp màu rực rỡ!'],
  ['neon-gym-dt', 56, -58, 16, 12, 19, '#ff9ebb', '#ffe14d', '#ff4fd8', 'PHÒNG GYM NEON', 'trung-tam', 'gym', 'art_deco', 'GYM MEO', true, false, 'neon_crown', 1, '💪 Phòng Gym Neon Trung Tâm', 'Bình', 'Tập tạ bút sáp 5 phút là chạy nhanh như siêu xe liền!'],
  ['downtown-bakery', 26, -60, 18, 12, 14, '#ffe184', '#ff7eb6', '#ffe14d', 'TIỆM BÁNH MÈO BƠ', 'trung-tam', 'bakery', 'shophouse', 'BÁNH BƠ', true, true, 'garden', 2, '🥐 Tiệm Bánh Mèo Bơ', 'Chi', 'Bánh sừng bò phô mai mới nướng nóng hổi giữa lòng phố!'],
  ['crystal-tower', 96, -58, 12, 16, 34, '#a6d8ff', '#4df5ff', '#4df5ff', 'THÁP PHA LÊ MEO', 'trung-tam', 'office', 'glass_tower', 'CRYSTAL', false, false, 'neon_crown', 0, '🏢 Tháp Pha Lê Meo', 'Dũng', 'Cao ốc kính xanh lấp lánh nhất đại lộ trung tâm đây!'],
  ['metro-cinema', 70, -17, 16, 12, 17, '#c4a1ff', '#ffe14d', '#d580ff', 'RẠP METRO MEO', 'trung-tam', 'cinema', 'art_deco', 'PHIM VIP', false, false, 'billboard', 0, '🎬 Rạp Chiếu Phim Metro', 'Dương', 'Ghế nhung đỏ êm ru, bắp rang mật ong thơm lừng cả dãy phố!'],
  ['velvet-lounge', 92, -17, 16, 12, 24, '#ff7eb6', '#4df5ff', '#ff4fd8', 'SẢNH NHUNG NEON', 'trung-tam', 'rooftop_lounge', 'art_deco', 'LOUNGE', true, false, 'pool', 0, '🥂 Sảnh Nhung Neon', 'Giang', 'Hồ bơi tầng thượng mát rượi dưới ánh đèn hoàng hôn Mèowami!'],
  ['pastel-studio-dt', 80, -97, 20, 10, 16, '#b892ff', '#7ce8c8', '#d580ff', 'STUDIO SÁP PHỐ', 'trung-tam', 'studio', 'loft', 'NHẠC', true, false, 'ac_units', 3, '🎹 Studio Nhạc Sáp Phố', 'Hiền', 'Thu âm giai điệu mới cực bắt tai cho cả khu trung tâm!'],

  // Công Viên Bút Sáp Perimeter (SE Trung Tâm — bao quanh bãi cỏ xanh & đài phun nước (56, 56))
  ['park-bistro', 22, 19, 14, 12, 12, '#7ce8c8', '#ffe14d', '#4df5ff', 'BISTRO CÔNG VIÊN', 'trung-tam', 'cafe', 'shophouse', null, true, true, 'garden', 0, '☕ Bistro Công Viên Bút Sáp', 'Hiếu', 'Ngồi hiên nhà nhìn ra đài phun nước công viên cực chill!'],
  ['ambulance-115', 42, 19, 16, 12, 11, '#fbf7ec', '#e5322d', '#ff5d73', 'TRẠM CẤP CỨU 115', 'trung-tam', 'clinic', 'civic', '115', false, false, 'helipad', 0, '🚑 Trạm Cấp Cứu 115', 'Hạnh Nhân', 'Xe cấp cứu đỗ sẵn, gọi 115 là tới liền trong vài phút!'],
  ['post-office', 64, 19, 16, 12, 13, '#ffe14d', '#2e8b57', '#ffe14d', 'BƯU ĐIỆN MÈOWAMI', 'trung-tam', 'shop', 'civic', 'BƯU ĐIỆN', false, false, null, 0, '📮 Bưu Điện Mèowami', 'Thư Thư', 'Gửi thư, gửi quà đi khắp 12 khu vực Mèowami ở đây nha!'],
  ['emerald-tower', 19, 44, 14, 16, 29, '#6dd5b4', '#ffe14d', '#4df5ff', 'THÁP NGỌC LỤC', 'trung-tam', 'office', 'glass_tower', 'EMERALD', false, false, 'pool', 0, '🏙️ Tháp Ngọc Lục Bảo', 'Huyền', 'View công viên 360 độ đẹp mê hồn từ tầng thượng!'],
  ['park-gym', 19, 66, 14, 14, 16, '#ffb36b', '#4df5ff', '#ff944d', 'GYM CÔNG VIÊN', 'trung-tam', 'gym', 'art_deco', 'FIT', true, false, 'ac_units', 4, '🏋️ Gym Công Viên Xanh', 'Khánh', 'Đấm bao cát vài nhịp cho cơ tay dẻo dai nào!'],
  ['breeze-loft', 19, 88, 14, 14, 22, '#ff9ebb', '#7ce8c8', '#ff7eb6', 'CĂN HỘ GIÓ MÁT', 'trung-tam', 'home', 'loft', null, true, false, 'garden', 0, '🏡 Căn Hộ Gió Mát', 'Khoa', 'Ban công ngập hoa giấy, gió công viên thổi mát rượi!'],
  ['bayfront-deco', 93, 46, 14, 16, 27, '#ff85b3', '#ffe14d', '#ff4fd8', 'THÁP HƯỚNG BIỂN', 'trung-tam', 'rooftop_lounge', 'art_deco', 'BAYVIEW', true, false, 'neon_crown', 0, '🌴 Tháp Hướng Biển Mèowami', 'Kiên', 'Nhìn thẳng ra Bãi Biển Mèo Vàng lấp lánh ánh nắng!'],
  ['mint-studio-pk', 93, 68, 14, 14, 18, '#8fd3ff', '#b892ff', '#4df5ff', 'STUDIO BẠC HÀ', 'trung-tam', 'studio', 'loft', 'BEAT', true, false, 'ac_units', 5, '🎸 Studio Bạc Hà', 'Lâm', 'Đàn synth sáng rực, ghé chơi một đoạn nhạc vui nhé!'],
  ['golden-cinema', 93, 90, 14, 14, 16, '#ffd166', '#ff5d73', '#ffe14d', 'RẠP VÀNG CÔNG VIÊN', 'trung-tam', 'cinema', 'art_deco', 'RẠP MEO', false, false, 'billboard', 0, '🎥 Rạp Vàng Công Viên', 'Ly', 'Suất chiếu hoạt hình sáp màu đặc biệt sắp bắt đầu rồi!'],
  ['fountain-cafe', 42, 92, 16, 12, 12, '#7ce8c8', '#ff9ebb', '#4df5ff', 'CÀ PHÊ ĐÀI PHUN', 'trung-tam', 'cafe', 'shophouse', null, true, true, 'garden', 0, '🧋 Cà Phê Đài Phun Nước', 'My', 'Ngồi nhâm nhi trà đào nhìn mọi người dạo công viên thích lắm!'],
  ['parkside-villa', 66, 92, 18, 12, 15, '#ffe8b6', '#ff7eb6', '#ffe14d', 'BIỆT THỰ VEN VIÊN', 'trung-tam', 'home', 'villa', null, true, false, 'pool', 0, '🏠 Biệt Thự Ven Viên', 'Nam', 'Ngôi nhà mái ngói ấm cúng ngay sát vườn hoa công viên!'],

  // === PHỐ SẮC MÀU BÚT SÁP — 4 ô phố 92x92 (+33) ===
  // NW-Inner (+8)
  ['graffiti-loft-nw', -94, -44, 14, 16, 18, '#b892ff', '#ffe14d', '#d580ff', 'XƯỞNG VẼ SÁP', 'khu-bu-sap', 'studio', 'loft', 'ART', true, false, 'water_tower', 6, '🎨 Xưởng Vẽ Bút Sáp', 'Nga', 'Mỗi bức tường ở đây là một bức tranh cầu vồng siêu chất!'],
  ['rainbow-bakery', -66, -44, 16, 14, 12, '#ff9ebb', '#ffe14d', '#ff7eb6', 'BÁNH CẦU VỒNG', 'khu-bu-sap', 'bakery', 'shophouse', 'BÁNH', true, true, 'garden', 7, '🍩 Tiệm Bánh Cầu Vồng', 'Ngân', 'Donut phủ cốm bảy sắc giòn tan thơm nức mũi luôn!'],
  ['sketch-cafe', -94, -18, 14, 14, 11, '#8fd3ff', '#ff7eb6', '#4df5ff', 'CÀ PHÊ PHÁC THẢO', 'khu-bu-sap', 'cafe', 'shophouse', null, true, true, null, 0, '☕ Cà Phê Phác Thảo', 'Ngọc', 'Vừa uống sữa tươi vừa vẽ nguệch ngoạc cực vui!'],
  ['fire-station', -64, -18, 18, 14, 13, '#e5322d', '#ffd84a', '#ff5d3a', 'TRẠM CỨU HỎA 114', 'khu-bu-sap', 'civic', 'civic', '114', false, false, 'ac_units', 0, '🚒 Trạm Cứu Hỏa Mèowami', 'Hỏa Long', 'Xe cứu hỏa luôn đỗ sẵn trong gara, có cháy là xuất phát liền!'],
  ['crayon-clinic-nw', -40, -68, 16, 14, 14, '#e6fff7', '#4df5ff', '#7ce8c8', 'TRẠM KHỎE SÁP', 'khu-bu-sap', 'clinic', 'civic', null, false, false, 'garden', 0, '💚 Trạm Khỏe Bút Sáp', 'Nhi', 'Nghỉ ngơi thư giãn uống trà thảo mộc cho khỏe re nha!'],
  ['neon-tower-nw', -18, -68, 14, 14, 26, '#ff7eb6', '#4df5ff', '#ff4fd8', 'THÁP NEON SÁP', 'khu-bu-sap', 'office', 'glass_tower', 'SÁP VIP', false, false, 'neon_crown', 0, '🏢 Tháp Neon Bút Sáp', 'Nhung', 'Tòa tháp kính hồng neon rực sáng cả ngã tư phía Tây!'],
  ['art-rooftop-nw', -38, -94, 22, 12, 22, '#ffd166', '#b892ff', '#ffe14d', 'SẢNH TRỜI NGHỆ SĨ', 'khu-bu-sap', 'rooftop_lounge', 'art_deco', 'SKY ART', true, false, 'pool', 0, '✨ Sảnh Trời Nghệ Sĩ', 'Oanh', 'Tầng thượng đầy đèn dây lung linh ngắm Phố Đêm đẹp tuyệt!'],
  ['comic-shop-nw', -74, -94, 18, 12, 13, '#ffb36b', '#ff5d73', '#ff944d', 'TIỆM TRUYỆN TRANH', 'khu-bu-sap', 'shop', 'shophouse', 'TRUYỆN', true, false, 'billboard', 9, '📚 Tiệm Truyện Tranh Sáp', 'Phúc', 'Đủ bộ truyện tranh mèo siêu anh hùng hiếm nhất thành phố!'],

  // SW-Inner (+8)
  ['mint-villa', -94, 48, 14, 14, 11, '#7ce8c8', '#ffe14d', '#4df5ff', 'BIỆT THỰ BẠC HÀ', 'khu-bu-sap', 'home', 'villa', null, true, false, 'garden', 0, '🏡 Biệt Thự Bạc Hà', 'Phương', 'Ngôi nhà xanh bạc hà mát mắt có giàn hoa giấy siêu xinh!'],
  ['crayon-studio-sw', -92, 74, 16, 14, 15, '#c4a1ff', '#ff7eb6', '#d580ff', 'PHÒNG THU SÁP MÀU', 'khu-bu-sap', 'studio', 'loft', 'STUDIO', true, false, 'water_tower', 10, '🎙️ Phòng Thu Sáp Màu', 'Quang', 'Bật beat sôi động cả xóm cùng nhún nhảy nào!'],
  ['school-park', -64, 74, 18, 14, 13, '#ffd0a0', '#3fa34d', '#ffe14d', 'TRƯỜNG THCS CÔNG VIÊN', 'khu-bu-sap', 'office', 'civic', null, false, false, 'garden', 0, '🏫 Trường THCS Công Viên', 'Bình An', 'Giờ ra chơi sân trường rộn ràng nhất phố đó!'],
  ['turbo-clinic-sw', -34, 74, 16, 14, 13, '#f0fff8', '#6dd5b4', '#4df5ff', 'PHÒNG Y TẾ XÓM', 'khu-bu-sap', 'clinic', 'civic', null, false, false, 'ac_units', 0, '🩺 Phòng Y Tế Xóm Sáp', 'Sơn', 'Sơ cứu nhanh gọn, uống ly nước cam là sung sức ngay!'],
  ['boba-corner-sw', -16, 74, 10, 14, 10, '#ffd166', '#ff7eb6', '#ffe14d', 'QUẦY TRÀ GÓC PHỐ', 'khu-bu-sap', 'cafe', 'kiosk', null, false, true, null, 0, '🧋 Quầy Trà Góc Phố', 'Tâm', 'Trà sữa trân châu đường đen pha nhanh trong nháy mắt!'],
  ['candy-row-sw', -50, 94, 24, 12, 14, '#ff8a80', '#ffe14d', '#ff5d73', 'PHỐ KẸO NGỌT SÁP', 'khu-bu-sap', 'shop', 'shophouse', 'KẸO', true, false, 'ac_units', 11, '🍬 Phố Kẹo Ngọt Sáp Màu', 'Tân', 'Kẹo dẻo ngũ sắc và phụ kiện siêu dễ thương đầy kệ!'],
  ['sunset-gym-sw', -86, 94, 18, 12, 15, '#8fd3ff', '#ff944d', '#4df5ff', 'CLB THỂ HÌNH SÁP', 'khu-bu-sap', 'gym', 'loft', null, false, false, 'ac_units', 0, '🏃 CLB Thể Hình Sáp', 'Thắng', 'Chạy máy chạy bộ tăng tốc độ chạy dạo phố nhé!'],
  ['dream-villa-sw', -20, 94, 16, 12, 12, '#ffe184', '#ff7eb6', '#ffe14d', 'NHÀ MƠ MÀNG', 'khu-bu-sap', 'home', 'villa', null, true, false, 'garden', 0, '🏠 Nhà Mơ Màng', 'Thanh', 'Vào ngồi ghế mây nghe nhạc nhẹ nghỉ chân chút nào!'],

  // NW-Outer (xung quanh crayon-gallery, +8)
  ['mural-tower-w', -198, -84, 18, 16, 24, '#ff7eb6', '#4df5ff', '#ff4fd8', 'THÁP TRANH TƯỜNG', 'khu-bu-sap', 'rooftop_lounge', 'art_deco', 'MURAL', true, false, 'pool', 12, '🎨 Tháp Tranh Tường Mèowami', 'Thịnh', 'Ngắm cả khu phố nghệ thuật từ hồ bơi tầng thượng!'],
  ['indigo-loft', -168, -84, 20, 16, 18, '#8f6ed5', '#ffe14d', '#d580ff', 'GÁC XÉP CHÀM', 'khu-bu-sap', 'studio', 'loft', 'LOFT', true, false, 'water_tower', 13, '🎧 Gác Xép Nhạc Chàm', 'Thư', 'Không gian sáng tạo đầy màu sắc cho dân yêu nhạc!'],
  ['atelier-glass', -136, -84, 18, 16, 26, '#8fd3ff', '#ff9ebb', '#4df5ff', 'THÁP KÍNH MỸ THUẬT', 'khu-bu-sap', 'office', 'glass_tower', 'DESIGN', false, false, 'neon_crown', 0, '🏙️ Tháp Kính Mỹ Thuật', 'Thủy', 'Nơi thiết kế những món đồ chơi bút sáp độc nhất vô nhị!'],
  ['gas-station', -198, -48, 18, 14, 7, '#fbf7ec', '#e5322d', '#ffe14d', 'CÂY XĂNG MEO', 'khu-bu-sap', 'shop', 'kiosk', 'XĂNG', false, false, null, 0, '⛽ Cây Xăng Meo', 'Tài Lộc', 'Đổ đầy bình rồi lái đi khám phá cả thành phố nào!'],
  ['canvas-shop-w', -136, -48, 18, 14, 13, '#7ce8c8', '#ff7eb6', '#4df5ff', 'CỬA HÀNG KHUNG VẼ', 'khu-bu-sap', 'shop', 'shophouse', null, true, false, 'ac_units', 14, '🖌️ Cửa Hàng Khung Vẽ', 'Toàn', 'Chọn ngay chiếc kính râm nghệ sĩ siêu ngầu tại đây!'],
  ['crayon-arcade-w', -198, -20, 18, 14, 14, '#b892ff', '#4df5ff', '#d580ff', 'ARCADE SÁP MÀU', 'khu-bu-sap', 'arcade', 'art_deco', 'ARCADE', false, false, 'billboard', 15, '🕹️ Arcade Sáp Màu Phố Tây', 'Trang', 'Hàng chục máy game thùng neon đang chờ phá kỷ lục!'],
  ['palette-cafe-w', -168, -20, 20, 14, 12, '#ffd166', '#7ce8c8', '#ffe14d', 'CÀ PHÊ BẢNG MÀU', 'khu-bu-sap', 'cafe', 'shophouse', null, true, true, null, 0, '☕ Cà Phê Bảng Màu', 'Trí', 'Ly latte vẽ hình mèo sáp siêu dễ thương mời bạn thưởng thức!'],
  ['wellness-spa-w', -136, -20, 18, 14, 14, '#e6fff2', '#a3e47d', '#7cff6b', 'TRẠM DƯỠNG SINH', 'khu-bu-sap', 'clinic', 'civic', null, false, false, 'garden', 0, '🌿 Trạm Dưỡng Sinh Phố Sáp', 'Trinh', 'Thư giãn gân cốt hồi sức 100% chỉ trong tích tắc!'],

  // SW-Outer (ô phố hoàn toàn mới, +9)
  ['lavender-villa', -198, 22, 18, 14, 11, '#c8a8ff', '#ffe14d', '#d580ff', 'BIỆT THỰ OẢI HƯƠNG', 'khu-bu-sap', 'home', 'villa', null, true, false, 'garden', 0, '💜 Biệt Thự Oải Hương', 'Trúc', 'Hương oải hương dịu nhẹ khắp sân vườn, vào chơi nha!'],
  ['lemon-bakery', -168, 22, 20, 14, 12, '#ffe866', '#7ce8c8', '#ffe14d', 'TIỆM NAIL CHANH', 'khu-bu-sap', 'clinic', 'shophouse', 'NAIL', true, true, null, 16, '💅 Tiệm Nail Chanh', 'Trung', 'Chọn màu sơn móng đi, hôm nay có màu chanh mới!'],
  ['police-west', -136, 22, 18, 14, 12, '#6ec6ff', '#ffffff', '#4da6ff', 'ĐỒN CẢNH SÁT TÂY', 'khu-bu-sap', 'civic', 'civic', '113', false, false, 'helipad', 0, '🚓 Đồn Cảnh Sát Phía Tây', 'Mèo Xám', 'Xe tuần tra đỗ trong gara, sẵn sàng giữ bình yên phố sáp!'],
  ['retro-cinema-w', -198, 56, 18, 16, 17, '#ff8a80', '#ffe14d', '#ff5d73', 'RẠP PHIM CỔ ĐIỂN', 'khu-bu-sap', 'cinema', 'art_deco', 'CINEMA', false, false, 'billboard', 17, '🎞️ Rạp Phim Cổ Điển', 'Uyên', 'Ánh đèn bảng hiệu cổ điển lung linh mỗi buổi tối!'],
  ['pastel-plaza-w', -168, 56, 20, 16, 24, '#ff9ebb', '#8fd3ff', '#ff4fd8', 'CAO ỐC HỒNG PHẤN', 'khu-bu-sap', 'rooftop_lounge', 'glass_tower', 'PASTEL', false, false, 'billboard', 0, '🌃 Cao Ốc Hồng Phấn', 'Vân', 'Trung tâm giải trí tầng cao rực rỡ nhất khu Tây Nam!'],
  ['beat-studio-w', -136, 56, 18, 16, 16, '#7ce8c8', '#b892ff', '#4df5ff', 'STUDIO NHỊP ĐIỆU', 'khu-bu-sap', 'studio', 'loft', 'BEAT', true, false, 'ac_units', 18, '🥁 Studio Nhịp Điệu', 'Việt', 'Gõ trống điện tử và mix nhạc đường phố cực cuốn!'],
  ['coral-villa-sw', -198, 88, 18, 14, 11, '#ff9f80', '#ffe14d', '#ff944d', 'NHÀ SAN HÔ TÂY', 'khu-bu-sap', 'home', 'villa', null, true, false, 'garden', 0, '🏡 Nhà San Hô Tây', 'Vinh', 'Mái ngói cam ấm áp, lúc nào cũng có nước mát đãi bạn!'],
  ['school-meo', -168, 88, 20, 14, 12, '#ffe184', '#e5322d', '#ffe14d', 'TRƯỜNG TIỂU HỌC MEO', 'khu-bu-sap', 'office', 'civic', null, false, false, 'garden', 0, '🏫 Trường Tiểu Học Meo', 'Hiền Mi', 'Các bạn nhỏ vào lớp đúng giờ nha, ra chơi được đá cầu!'],
  ['corner-kiosk-sw', -136, 88, 16, 14, 10, '#ffd166', '#ff4fd8', '#ffe14d', 'KIỐT ĐỒ CHƠI SÁP', 'khu-bu-sap', 'shop', 'kiosk', null, false, true, null, 19, '🧸 Kiốt Đồ Chơi Sáp', 'Xuân', 'Đầy ắp phụ kiện ngộ nghĩnh từ kính mát tới vương miện!'],

  // === PHỐ ĐÊM ĐÈN LỒNG — Tây (+7), Đông (+7), Dải Đông (+3) = +17 ===
  ['lantern-bakery', -92, -190, 16, 14, 12, '#ff9472', '#ffe14d', '#ff5d73', 'TIỆM BÁNH ĐÈN LỒNG', 'pho-dem', 'bakery', 'shophouse', 'BÁNH ĐÊM', true, true, 'garden', 20, '🥮 Tiệm Bánh Đèn Lồng', 'Yến', 'Bánh trung thu nhân trứng chảy và bánh bao kim sa nóng hổi!'],
  ['red-lantern-inn', -20, -190, 16, 14, 22, '#ff6b6b', '#ffe14d', '#ff4fd8', 'LẦU ĐÈN LỒNG ĐỎ', 'pho-dem', 'rooftop_lounge', 'art_deco', 'ĐÈN LỒNG', true, false, 'neon_crown', 0, '🏮 Lầu Đèn Lồng Đỏ', 'Hân', 'Ngắm hàng trăm chiếc đèn lồng đỏ vàng rực rỡ từ sân thượng!'],
  ['noodle-kiosk', -16, -146, 10, 14, 9, '#ffd166', '#ff5d73', '#ffe14d', 'QUẦY MÌ KÉO TAY', 'pho-dem', 'cafe', 'kiosk', null, false, true, null, 0, '🍜 Quầy Mì Kéo Tay', 'Kỳ', 'Tô mì kéo tay thơm mùi hành phi ăn xong chạy vù vù!'],
  ['night-arcade-w', -56, -129, 18, 10, 13, '#b892ff', '#ff4fd8', '#d580ff', 'TRẠM GAME ĐÊM', 'pho-dem', 'arcade', 'shophouse', 'GAME ĐÊM', false, false, 'ac_units', 0, '🕹️ Trạm Game Phố Đêm', 'Đức', 'Máy gắp thú bông phát sáng giữa phố đèn lồng nhộn nhịp!'],
  ['moon-clinic', -92, -129, 14, 10, 12, '#fff5e6', '#ff7eb6', '#ffe14d', 'TIỆM THUỐC TRĂNG', 'pho-dem', 'clinic', 'civic', null, true, false, null, 0, '🍵 Tiệm Thảo Mộc Ánh Trăng', 'Hào', 'Chén trà thảo mộc ấm bụng giúp hồi sức siêu tốc!'],
  ['silk-shop-pd', -54, -208, 20, 10, 14, '#ff9ebb', '#ffe14d', '#ff7eb6', 'TIỆM LỤA PHỐ ĐÊM', 'pho-dem', 'shop', 'shophouse', null, true, false, 'water_tower', 0, '🎀 Tiệm Lụa Phố Đêm', 'Lộc', 'Khăn lụa sáp màu và mũ thời trang cực nổi bật ban đêm!'],
  ['jade-gym-pd', -92, -168, 16, 14, 15, '#6dd5b4', '#ffe14d', '#7cff6b', 'VÕ ĐƯỜNG NGỌC BÍCH', 'pho-dem', 'gym', 'loft', 'VÕ ĐƯỜNG', true, false, 'water_tower', 21, '🥋 Võ Đường Ngọc Bích', 'Phát', 'Luyện thân pháp nhẹ như gió giữa phố đèn lồng!'],

  ['dragon-tower', 30, -192, 20, 16, 27, '#ff7eb6', '#ffe14d', '#ff4fd8', 'THÁP RỒNG ĐÈN LỒNG', 'pho-dem', 'office', 'glass_tower', 'PHỐ ĐÊM', false, false, 'neon_crown', 0, '🐉 Tháp Rồng Đèn Lồng', 'Tài', 'Tòa tháp rực rỡ nhất phía Bắc Mèowami với đỉnh đèn neon!'],
  ['lantern-cinema', 76, -194, 22, 16, 18, '#ff8a80', '#4df5ff', '#ff5d73', 'RẠP PHIM ĐÈN LỒNG', 'pho-dem', 'cinema', 'art_deco', 'PHIM ĐÊM', false, false, 'billboard', 0, '🎬 Rạp Phim Đèn Lồng', 'Đông', 'Chiếu toàn phim hành động vui nhộn xuyên đêm không nghỉ!'],
  ['boba-stall-pd', 16, -168, 12, 12, 9, '#7ce8c8', '#ffe14d', '#4df5ff', 'QUẦY TRÀ SỮA ĐÊM', 'pho-dem', 'cafe', 'kiosk', null, false, true, null, 0, '🧋 Quầy Trà Sữa Phố Đêm', 'Bắc', 'Trà sữa nướng mật ong thơm lừng góc phố đèn lồng!'],
  ['music-loft-pd', 54, -172, 14, 14, 16, '#c4a1ff', '#ffe14d', '#d580ff', 'GÁC NHẠC ĐÈN LỒNG', 'pho-dem', 'studio', 'loft', 'NHẠC', true, false, 'ac_units', 22, '🎵 Gác Nhạc Đèn Lồng', 'Tiến', 'Giai điệu phố đêm pha trộn nhạc điện tử nghe là mê!'],
  ['lotus-bakery-pd', 22, -128, 18, 10, 11, '#ffd166', '#ff7eb6', '#ffe14d', 'TIỆM BÁNH HOA SEN', 'pho-dem', 'bakery', 'shophouse', null, true, true, null, 0, '🪷 Tiệm Bánh Hoa Sen', 'Đình', 'Bánh pía và bánh bông lan hoa sen mềm xốp thơm phức!'],
  ['neon-club-pd', 56, -128, 18, 10, 15, '#ff7eb6', '#4df5ff', '#ff4fd8', 'SẢNH NHẠC VIP ĐÊM', 'pho-dem', 'rooftop_lounge', 'art_deco', 'VIP ĐÊM', false, false, 'neon_crown', 0, '🪩 Sảnh Nhạc VIP Đêm', 'Châu', 'Đèn laser đủ sắc màu rọi sáng cả quảng trường Phố Đêm!'],
  ['souvenir-mart-pd', 88, -132, 18, 14, 13, '#ffb36b', '#7ce8c8', '#ff944d', 'QUÀ LƯU NIỆM ĐÊM', 'pho-dem', 'shop', 'shophouse', null, true, false, 'ac_units', 23, '🏮 Quà Lưu Niệm Đèn Lồng', 'Diễm', 'Chọn ngay lồng đèn mini và phụ kiện cực lung linh!'],

  ['east-lantern-hotel', 140, -196, 22, 16, 21, '#ff9ebb', '#ffe14d', '#ff4fd8', 'KHÁCH SẠN BIỂN ĐÊM', 'pho-dem', 'rooftop_lounge', 'art_deco', 'BIỂN ĐÊM', true, false, 'pool', 0, '🏨 Khách Sạn Biển Đêm', 'Kiều', 'Gió biển mát rượi hòa cùng ánh đèn lồng lung linh!'],
  ['seafood-lantern', 140, -164, 22, 16, 13, '#7ce8c8', '#ff8a80', '#4df5ff', 'HẢI SẢN ĐÈN LỒNG', 'pho-dem', 'cafe', 'shophouse', null, true, true, 'garden', 0, '🦐 Quán Hải Sản Đèn Lồng', 'Lành', 'Ốc nướng mỡ hành và nước dừa mát lạnh ngay sát biển!'],
  ['pier-gate-kiosk', 140, -134, 20, 14, 10, '#ffd166', '#b892ff', '#ffe14d', 'TRẠM CỔNG BẾN TÀU', 'pho-dem', 'shop', 'kiosk', null, false, false, null, 24, '🎟️ Trạm Cổng Bến Tàu', 'Liên', 'Ghé mua kính mát trước khi tiến ra Bến Tàu Giải Trí nhé!'],

  // === KHU ĐẠI HỌC & SÂN VẬN ĐỘNG (+20) ===
  // Campus West (+6)
  ['campus-gym', -90, 148, 18, 16, 15, '#a3e47d', '#4da6ff', '#7cff6b', 'NHÀ THI ĐẤU UNI', 'dai-hoc', 'gym', 'civic', null, false, false, 'ac_units', 0, '🏀 Nhà Thi Đấu Đại Học', 'Mẫn', 'Sân tập bóng rổ và máy chạy hiện đại nhất khu học xá!'],
  ['campus-cafe', -22, 148, 18, 16, 12, '#ffd166', '#ff7eb6', '#ffe14d', 'CÀ PHÊ GIẢNG ĐƯỜNG', 'dai-hoc', 'cafe', 'shophouse', null, true, true, 'garden', 0, '☕ Cà Phê Giảng Đường', 'Nghi', 'Cà phê sữa đá tỉnh táo chạy deadline khắp thành phố!'],
  ['music-hall-uni', -90, 192, 18, 16, 16, '#c4a1ff', '#ffe14d', '#d580ff', 'HỘI TRƯỜNG ÂM NHẠC', 'dai-hoc', 'studio', 'loft', 'NHẠC', true, false, 'garden', 25, '🎻 Hội Trường Âm Nhạc', 'Thắm', 'Ban nhạc sinh viên lúc nào cũng tập luyện siêu sôi động!'],
  ['uni-clinic', -22, 192, 18, 16, 14, '#eefcff', '#ff7eb6', '#4df5ff', 'TRẠM Y TẾ ĐẠI HỌC', 'dai-hoc', 'clinic', 'civic', null, false, false, 'garden', 0, '🩺 Trạm Y Tế Đại Học', 'Trâm', 'Chăm sóc sức khỏe tận tình, vào nghỉ ngơi nạp lực nhé!'],
  ['study-bakery', -56, 171, 22, 10, 11, '#ffe184', '#7ce8c8', '#ffe14d', 'TIỆM BÁNH ÔN THI', 'dai-hoc', 'bakery', 'shophouse', null, false, true, null, 0, '🥐 Tiệm Bánh Ôn Thi', 'Mèo Mướp', 'Bánh mì bơ sữa nóng giòn tiếp sức giữa hai tòa giảng đường!'],
  ['student-cinema', -56, 207, 24, 10, 14, '#b892ff', '#4df5ff', '#d580ff', 'RẠP PHIM HỌC XÁ', 'dai-hoc', 'cinema', 'art_deco', 'UNI PHIM', false, false, 'billboard', 0, '🎬 Rạp Phim Học Xá', 'Mèo Kem', 'Cuối tuần chiếu phim hài sáp màu miễn phí bắp rang luôn!'],

  // Stadium Block (tránh hoàn toàn Sân Vận Động tại (56, 180) x[30..82] z[158..202], +5)
  ['police-uni', 20, 140, 16, 16, 12, '#6ec6ff', '#ffffff', '#4da6ff', 'ĐỒN CẢNH SÁT ĐẠI HỌC', 'dai-hoc', 'civic', 'civic', '113', false, false, 'ac_units', 0, '🚓 Đồn Cảnh Sát Khu Đại Học', 'Mun Mun', 'Tụi mình tuần tra quanh trường mỗi ngày, các bạn yên tâm học nhé!'],
  ['trophy-shop', 92, 140, 16, 16, 14, '#ffd166', '#ff5d73', '#ffe14d', 'TIỆM ÁO ĐẤU MEO', 'dai-hoc', 'shop', 'shophouse', null, true, false, 'billboard', 26, '🏆 Tiệm Áo Đấu & Cúp Vàng', 'Mèo Sữa', 'Sắm phụ kiện cổ vũ đội bóng Mèowami siêu rực rỡ!'],
  ['sports-clinic', 19, 178, 14, 18, 15, '#e8fff5', '#6ec6ff', '#7cff6b', 'Y KHOA THỂ THAO', 'dai-hoc', 'clinic', 'civic', null, false, false, 'ac_units', 0, '🩹 Trung Tâm Y Khoa Thể Thao', 'Bơ', 'Chườm mát hồi sức ngay sau mỗi trận cầu nảy lửa!'],
  ['fan-cafe', 93, 178, 14, 18, 13, '#ffb36b', '#ffe14d', '#ff944d', 'CÀ PHÊ CỔ ĐỘNG VIÊN', 'dai-hoc', 'cafe', 'shophouse', null, true, true, null, 0, '🥤 Cà Phê Cổ Động Viên', 'Xoài', 'Nước ép mát lạnh vừa xem bóng đá vừa reo hò hết cỡ!'],
  ['stadium-kiosk', 20, 206, 16, 10, 10, '#ff9ebb', '#ffe14d', '#ff7eb6', 'QUẦY BÁNH SÂN BÓNG', 'dai-hoc', 'bakery', 'kiosk', null, false, true, null, 0, '🌭 Quầy Bánh Sân Bóng', 'Dâu', 'Bánh hotdog sáp màu nóng giòn ngay cổng Tây sân vận động!'],

  // South Campus West (+3)
  ['dorm-east', -22, 268, 18, 16, 17, '#8fd3ff', '#ffe14d', '#4df5ff', 'KÝ TÚC XÁ ĐÔNG', 'dai-hoc', 'home', 'loft', null, true, false, 'water_tower', 0, '🏘️ Ký Túc Xá Khu Đông', 'Mít', 'Phòng sáng sủa thoáng mát nhìn ra đại lộ phía Nam!'],
  ['dorm-west', -90, 268, 18, 16, 17, '#ffd166', '#ff7eb6', '#ffe14d', 'KÝ TÚC XÁ TÂY', 'dai-hoc', 'home', 'loft', null, true, false, 'garden', 27, '🏠 Ký Túc Xá Khu Tây', 'Cốm', 'Gần công viên cây xanh, lúc nào cũng rộn ràng tiếng cười!'],
  ['campus-arcade-s', -56, 245, 22, 12, 13, '#b892ff', '#7ce8c8', '#d580ff', 'CLB GIẢI TRÍ SV', 'dai-hoc', 'arcade', 'art_deco', 'CLB SV', false, false, 'neon_crown', 0, '🎮 CLB Giải Trí Sinh Viên', 'Sóc', 'Sau giờ học ghé bấm máy game thùng cực vui nha!'],

  // South Campus East (+3)
  ['astro-dome-s', 22, 268, 18, 16, 22, '#6ec6ff', '#ffe14d', '#4df5ff', 'ĐÀI THIÊN VĂN UNI', 'dai-hoc', 'observatory', 'glass_tower', 'ASTRO', false, false, 'helipad', 0, '🔭 Đài Thiên Văn Đại Học', 'Gấu', 'Kính viễn vọng công suất lớn ngắm trăng sao cực rõ!'],
  ['robo-studio-s', 90, 268, 18, 16, 19, '#7ce8c8', '#b892ff', '#4df5ff', 'XƯỞNG ROBOT SÁP', 'dai-hoc', 'studio', 'glass_tower', 'ROBO', false, false, 'neon_crown', 0, '🤖 Xưởng Robot & Âm Thanh', 'Cáo', 'Chế tạo máy phát nhạc mini và đồ chơi công nghệ cao!'],
  ['tech-tower-s', 56, 245, 22, 12, 25, '#8fd3ff', '#ff7eb6', '#4df5ff', 'THÁP CÔNG NGHỆ MEO', 'dai-hoc', 'office', 'glass_tower', 'TECH', false, false, 'billboard', 0, '💻 Tháp Công Nghệ Meo', 'Thỏ', 'Trung tâm sáng tạo ứng dụng MeoOS của cả thành phố!'],

  // East Campus Strips (+3)
  ['seaside-dorm', 140, 154, 22, 16, 18, '#ff9ebb', '#4df5ff', '#ff7eb6', 'KÝ TÚC VEN BIỂN', 'dai-hoc', 'home', 'loft', null, true, false, 'garden', 0, '🏖️ Ký Túc Xá Ven Biển', 'Bắp', 'Mở cửa sổ ra là nghe tiếng sóng biển Cảng Mèowami vỗ rì rào!'],
  ['harbor-uni-hall', 140, 192, 22, 16, 16, '#a6d8ff', '#ffe14d', '#4df5ff', 'VIỆN HÀNG HẢI MEO', 'dai-hoc', 'civic', 'civic', null, false, false, 'ac_units', 0, '⚓ Viện Hàng Hải Mèowami', 'Khoai', 'Đào tạo những thủy thủ giỏi nhất vùng biển Mèo Vàng!'],
  ['south-breeze-cafe', 140, 266, 22, 16, 12, '#ffe184', '#7ce8c8', '#ffe14d', 'TIỆM BÁNH GIÓ NAM', 'dai-hoc', 'bakery', 'shophouse', null, true, true, 'garden', 0, '🥐 Tiệm Bánh Gió Nam', 'Đậu', 'Bánh su kem mát lạnh thơm mùi vani ngay góc biển Nam!'],

  // === BÃI BIỂN MÈO VÀNG — Ocean Drive Art Deco Skyline (+6) ===
  ['ocean-deco-palace', 140, -91, 22, 16, 26, '#ff7eb6', '#4df5ff', '#ff4fd8', 'CUNG ĐIỆN ĐẠI DƯƠNG', 'bai-bien', 'rooftop_lounge', 'art_deco', 'OCEAN', true, false, 'pool', 0, '🌴 Cung Điện Đại Dương', 'Mè', 'Biểu tượng Art Deco rực hồng trên đại lộ Bãi Biển Mèo Vàng!'],
  ['flamingo-bakery', 140, -73, 18, 10, 12, '#ffb8d2', '#ffe14d', '#ff7eb6', 'TIỆM BÁNH HỒNG HẠC', 'bai-bien', 'bakery', 'shophouse', null, true, true, null, 0, '🦩 Tiệm Bánh Hồng Hạc', 'Mochi', 'Bánh macaron hồng hạc ngọt dịu nhìn ra hàng dừa xanh!'],
  ['wave-gym-beach', 140, -38, 18, 10, 14, '#6dd5b4', '#ffe14d', '#4df5ff', 'GYM SÓNG BIỂN', 'bai-bien', 'gym', 'art_deco', 'WAVE', false, false, 'ac_units', 28, '🌊 Gym Sóng Biển', 'Matcha', 'Tập thể lực đón gió biển cực sảng khoái mỗi sáng!'],
  ['sunrise-boba-bb', 140, 14.5, 18, 9, 11, '#7ce8ff', '#ff7eb6', '#4df5ff', 'QUẦY BÌNH MINH', 'bai-bien', 'beach', 'kiosk', null, false, true, null, 0, '🌅 Quầy Nước Bình Minh', 'Boba', 'Nước dừa dứa mát lạnh nạp năng lượng ra bãi cát vàng!'],
  ['mermaid-lounge', 140, 56, 20, 16, 22, '#c4a1ff', '#4df5ff', '#ff4fd8', 'SẢNH TIÊN CÁ BIỂN', 'bai-bien', 'rooftop_lounge', 'art_deco', 'SUNSET', true, false, 'pool', 0, '🐚 Sảnh Tiên Cá Biển Vàng', 'Mèo Biển', 'Hồ bơi vô cực trên mái nhìn thẳng ra Cầu Gỗ Đảo Mèo Con!'],
  ['beach-cinema', 140, 95, 20, 10, 15, '#ffd166', '#ff5d73', '#ffe14d', 'RẠP PHIM BỜ BIỂN', 'bai-bien', 'cinema', 'art_deco', 'PHIM BIỂN', false, false, 'billboard', 0, '🎬 Rạp Phim Bờ Biển', 'Mèo Nắng', 'Thưởng thức phim biển xanh trong phòng máy lạnh mát rượi!'],

  // === BẾN TÀU GIẢI TRÍ — dải bờ biển phía Bắc Bến (+3) ===
  ['carnival-hotel', 190, -184, 18, 16, 20, '#ff85b3', '#ffe14d', '#ff4fd8', 'KHÁCH SẠN LỄ HỘI', 'ben-giai-tri', 'beach', 'art_deco', 'LỄ HỘI', true, false, 'billboard', 0, '🎡 Khách Sạn Lễ Hội Biển', 'An', 'Nhìn thẳng ra Vòng Đu Quay và Tàu Lượn siêu lung linh!'],
  ['churro-kiosk', 190, -206, 16, 12, 9, '#ffd166', '#ff7eb6', '#ffe14d', 'QUẦY BÁNH QUẨY ĐƯỜNG', 'ben-giai-tri', 'bakery', 'kiosk', null, false, true, null, 0, '🥨 Quầy Bánh Quẩy Đường', 'Chi', 'Bánh quẩy quế nóng giòn chấm sốt socola ngon quên lối về!'],
  ['lighthouse-cinema', 190, -256, 18, 16, 16, '#8fd3ff', '#ff9ebb', '#4df5ff', 'RẠP PHIM HẢI ÂU', 'ben-giai-tri', 'cinema', 'art_deco', 'HẢI ÂU', false, false, 'neon_crown', 0, '🎞️ Rạp Phim Hải Âu', 'Huy', 'Rạp phim ven biển cực chill nằm ở góc Đông Bắc thành phố!'],

  // === ĐẢO ĐÔI MÈO CON — Đảo Bắc (+3) & Đảo Nam (+2) = +5 ===
  ['lagoon-villa-n', 268, -16, 14, 10, 10, '#7ce8c8', '#ffe14d', '#4df5ff', 'BIỆT THỰ PHÁ XANH', 'dao-doi', 'home', 'villa', null, true, false, 'garden', 0, '🏝️ Biệt Thự Phá Xanh', 'Ngọc', 'Vừa bước qua Cầu Gỗ là thấy ngôi nhà đảo nhiệt đới này ngay!'],
  ['pearl-lounge-n', 328, -16, 16, 10, 13, '#ff9ebb', '#4df5ff', '#ff4fd8', 'SẢNH NGỌC ĐẢO BẮC', 'dao-doi', 'rooftop_lounge', 'art_deco', 'ĐẢO NGỌC', true, false, 'pool', 0, '🦪 Sảnh Ngọc Đảo Bắc', 'Vy', 'Hồ bơi trên mái ngắm toàn cảnh Cầu Treo hồng vàng!'],
  ['star-deck-n', 298, -19, 14, 10, 12, '#8fd3ff', '#ffe14d', '#4df5ff', 'ĐÀI NGẮM SAO ĐẢO', 'dao-doi', 'observatory', 'loft', null, true, false, null, 0, '🌟 Đài Ngắm Sao Đảo Đôi', 'Minh', 'Giữa biển đêm nhìn bầu trời sao sáng rõ mồn một luôn!'],
  ['tropical-spa-s', 274, 58, 16, 10, 11, '#e8fff6', '#7ce8c8', '#4df5ff', 'SPA NHIỆT ĐỚI NAM', 'dao-doi', 'clinic', 'villa', null, true, false, 'garden', 0, '🌺 Spa Nhiệt Đới Đảo Nam', 'Lan', 'Thư giãn cùng hương dừa biển nạp đầy năng lượng tươi mới!'],
  ['palm-bakery-s', 328, 58, 16, 10, 10, '#ffd166', '#ff7eb6', '#ffe14d', 'TIỆM BÁNH DỪA NAM', 'dao-doi', 'bakery', 'shophouse', null, false, true, null, 0, '🥥 Tiệm Bánh Dừa Đảo Nam', 'Mai', 'Bánh nướng dừa non thơm lừng cả bờ cát Đảo Nam!'],

  // === CẢNG MÈOWAMI (+4) ===
  ['container-depot', 190, 202, 16, 14, 14, '#ffb36b', '#4da6ff', '#ff944d', 'TRẠM CONTAINER CẢNG', 'cang-meowami', 'office', 'industrial', null, false, false, 'ac_units', 29, '📦 Trạm Container Cảng', 'Long', 'Điều phối hàng trăm thùng container rực rỡ cập bến mỗi ngày!'],
  ['anchor-bakery', 190, 148, 16, 14, 11, '#ffe184', '#ff7eb6', '#ffe14d', 'SALON TÓC MỎ NEO', 'cang-meowami', 'shop', 'shophouse', null, false, true, null, 0, '✂️ Salon Tóc Mỏ Neo', 'Thảo', 'Ngồi đi, cắt kiểu thủy thủ cho thật ngầu nha!'],
  ['shipyard-loft', 190, 250, 18, 16, 15, '#8fd3ff', '#ff944d', '#4df5ff', 'XƯỞNG NHẠC XƯỞNG TÀU', 'cang-meowami', 'studio', 'industrial', null, false, false, 'water_tower', 30, '🎸 Xưởng Nhạc Bến Tàu', 'Tuấn', 'Xưởng gạch cũ cải tạo thành phòng tập ban nhạc siêu ngầu!'],
  ['marina-gym', 190, 282, 18, 16, 14, '#7ce8c8', '#ffe14d', '#7cff6b', 'PHÒNG GYM THỦY THỦ', 'cang-meowami', 'gym', 'industrial', null, false, false, 'ac_units', 0, '💪 Phòng Gym Thủy Thủ', 'Hùng', 'Rèn đôi tay khỏe như thủy thủ kéo dây neo du thuyền!'],

  // === SÂN BAY MEO AIR (+7) ===
  ['duty-free-gate', -78, -242, 24, 12, 13, '#8fd3ff', '#ffe14d', '#4df5ff', 'SIÊU THỊ MIỄN THUẾ', 'san-bay', 'shop', 'glass_tower', 'DUTY', false, false, 'billboard', 0, '🛍️ Siêu Thị Miễn Thuế Bay', 'Hà', 'Mua ngay phụ kiện du lịch xịn trước giờ máy bay cất cánh!'],
  ['pilot-lounge', 64, -242, 22, 12, 14, '#ff9ebb', '#4df5ff', '#ff4fd8', 'PHÒNG CHỜ PHI CÔNG', 'san-bay', 'rooftop_lounge', 'glass_tower', 'MEO AIR', false, false, 'neon_crown', 0, '✈️ Phòng Chờ Phi Công VIP', 'Phong', 'Nhìn thẳng ra đường băng xem Máy Bay Meo Air cất cánh!'],
  ['sky-clinic', 92, -242, 16, 12, 12, '#eefcff', '#ff5d73', '#4df5ff', 'TRẠM Y TẾ SÂN BAY', 'san-bay', 'clinic', 'civic', null, false, false, 'helipad', 0, '🩺 Trạm Y Tế Sân Bay', 'Linh', 'Chăm sóc hành khách và phi hành đoàn 24/7 luôn sẵn sàng!'],
  ['west-hangar-1', -252, -268, 22, 20, 14, '#dcd8cf', '#ff7eb6', '#4df5ff', 'NHÀ CHỨA PHI CƠ TÂY', 'san-bay', 'office', 'industrial', null, false, false, 'ac_units', 0, '🛩️ Nhà Chứa Phi Cơ Tây', 'Quân', 'Bảo dưỡng cánh quạt và kiểm tra động cơ trước mỗi chuyến bay!'],
  ['west-hangar-2', -288, -268, 22, 20, 14, '#b892ff', '#ffe14d', '#d580ff', 'XƯỞNG SƠN MÁY BAY', 'san-bay', 'studio', 'industrial', null, false, false, 'water_tower', 31, '🎨 Xưởng Sơn Máy Bay', 'Khang', 'Phối màu cầu vồng cực nổi bật cho đội bay Meo Air!'],
  ['aero-hotel', -264, -242, 24, 12, 18, '#ffd166', '#4da6ff', '#ffe14d', 'KHÁCH SẠN PHI TRƯỜNG', 'san-bay', 'home', 'art_deco', 'AERO', true, false, 'garden', 0, '🏨 Khách Sạn Phi Trường', 'Bảo', 'Nghỉ ngơi thật êm ái ngay cạnh cổng Tây Sân Bay Meo Air!'],
  ['cargo-air-hub', 140, -242, 22, 12, 13, '#ffb36b', '#4df5ff', '#ff944d', 'TRẠM HÀNG KHÔNG ĐÔNG', 'san-bay', 'shop', 'industrial', null, false, false, 'ac_units', 0, '📦 Trạm Hàng Không Đông', 'Tùng', 'Vận chuyển kiện hàng sáp màu thần tốc khắp thành phố!'],

  // === SÂN ĐUA & CÔNG VIÊN NHÀO LỘN (+4) ===
  ['drift-gym', -252, -207, 20, 10, 14, '#ff7eb6', '#ffe14d', '#ff4fd8', 'GYM TAY LÁI LỤA', 'san-dua', 'gym', 'industrial', null, false, false, 'billboard', 32, '🏎️ Gym Tay Lái Lụa', 'Bi', 'Tập phản xạ đánh lái drift mượt mà quanh từng khúc cua!'],
  ['pit-clinic', -286, -207, 18, 10, 12, '#e8fff5', '#ff5d73', '#7cff6b', 'TRẠM Y TẾ ĐƯỜNG ĐUA', 'san-dua', 'clinic', 'civic', null, false, false, 'ac_units', 0, '🚑 Trạm Y Tế Đường Đua', 'Út', 'Hồi phục tinh thần ngay để tiếp tục chinh phục cầu nhảy!'],
  ['trophy-lounge', -268, -128, 22, 10, 13, '#ffd166', '#4df5ff', '#ffe14d', 'PHÒNG CÚP TỐC ĐỘ', 'san-dua', 'rooftop_lounge', 'art_deco', 'TURBO', true, false, 'neon_crown', 0, '🏆 Phòng Cúp Tốc Độ', 'Đạt', 'Trưng bày bộ sưu tập cúp vàng nhào lộn hoành tráng nhất!'],
  ['stunt-watch-kiosk', -134, -202, 16, 14, 12, '#7ce8c8', '#ff4fd8', '#4df5ff', 'ĐÀI QUAN SÁT NHÀO LỘN', 'san-dua', 'observatory', 'kiosk', null, false, false, 'billboard', 33, '🔭 Đài Quan Sát Nhào Lộn', 'Bin', 'Góc nhìn hoàn hảo để chấm điểm mọi cú bay qua cầu nhảy!'],

  // === ĐỒI HOÀNG HÔN (+5) ===
  ['starlight-villa', -248, -46, 16, 14, 12, '#ff9ebb', '#ffe14d', '#ff7eb6', 'BIỆT THỰ ÁNH SAO', 'doi-hoang-hon', 'home', 'villa', null, true, false, 'pool', 0, '✨ Biệt Thự Ánh Sao', 'Ánh', 'Hồ bơi trên mái phản chiếu ánh sao Đồi Hoàng Hôn cực đẹp!'],
  ['golden-hour-lounge', -248, -20, 16, 14, 15, '#ffb36b', '#ff4fd8', '#ffe14d', 'SẢNH HOÀNG HÔN', 'doi-hoang-hon', 'rooftop_lounge', 'art_deco', 'HOÀNG HÔN', true, false, 'garden', 0, '🌅 Sảnh Ngắm Hoàng Hôn', 'Hoàng', 'Nơi ngắm mặt trời lặn nhuộm hồng cả bầu trời Mèowami!'],
  ['hill-bakery', -248, 26, 16, 14, 11, '#ffe184', '#7ce8c8', '#ffe14d', 'TIỆM BÁNH SƯỜN ĐỒI', 'doi-hoang-hon', 'bakery', 'shophouse', null, true, true, 'garden', 0, '🥐 Tiệm Bánh Sườn Đồi', 'Tấm', 'Bánh ngọt nướng củi thơm lừng giữa làn gió đồi mát dịu!'],
  ['skyline-villa-hh', -248, 56, 16, 14, 13, '#8fd3ff', '#ffe14d', '#4df5ff', 'ĐÀI NGẮM PHỐ ĐỒI', 'doi-hoang-hon', 'observatory', 'villa', null, true, false, 'pool', 0, '🔭 Đài Ngắm Phố Đồi Tây', 'Bảo Ngọc', 'Thu trọn đường chân trời rực rỡ Mèowami trong tầm mắt!'],
  ['acoustic-cinema', -248, 86, 16, 14, 15, '#c4a1ff', '#ff7eb6', '#d580ff', 'RẠP PHIM TRÊN ĐỒI', 'doi-hoang-hon', 'cinema', 'loft', 'PHIM ĐỒI', true, false, 'garden', 34, '🎬 Rạp Phim Trên Đồi', 'Lệ', 'Rạp chiếu phim ấm cúng có ban công hoa nhìn xuống thung lũng!'],
  ...VIETNAM_BUILDING_SPECS,
];

const EXPANSION_BUILDINGS = EXPANSION_SPECS.map(([
  id, x, z, w, d, h, color, accent, neon, label, district, roomTheme,
  arch, verticalSign, hasBalcony, hasPatio, roofFeature, muralSeed,
  _title, _workerName, _workerQuote, vnTheme,
]) => ({
  id,
  x,
  z,
  w,
  d,
  h,
  color,
  accent,
  neon,
  label,
  style: ARCH_TO_STYLE[arch] || 'deco',
  arch,
  verticalSign,
  hasBalcony: Boolean(hasBalcony),
  hasPatio: Boolean(hasPatio),
  roofFeature: roofFeature || null,
  muralSeed: muralSeed || 0,
  district,
  roomTheme,
  vnTheme: vnTheme || null,
  doorEnterable: true,
}));

// Công trình công cộng V_16: trạm cứu hỏa, đồn cảnh sát, cấp cứu 115, trường học, bưu điện, cây xăng.
// Trạm có gara mở (`bays`) để xe cứu hỏa / cảnh sát / cấp cứu đỗ bên trong.
export const CIVIC_BUILDINGS = {
  'fire-station': 'fire',
  'police-west': 'police',
  'police-uni': 'police',
  'ambulance-115': 'ambulance',
  'gas-station': 'gas',
  'school-meo': 'school',
  'school-park': 'school',
  'post-office': 'post',
  'police-hq': 'police',
  'meo-hospital': 'hospital',
};

// Tất cả 180 tòa nhà phân bố khắp 12 khu vực Mèowami:
// - 12 tòa trọng điểm `enterable: true` đi thẳng vào trong qua cửa trước
// - 168 tòa `doorEnterable: true` bấm F/🚪 trước cửa để vào phòng 3D theo 14 chủ đề
// V_16: mỗi tòa quay mặt ra con đường gần nhất (`facing`: S/N/E/W) như phố thật.
// Khách Sạn Meo giữ hướng Nam vì cầu thang lên Quà 3 dựa vào hướng đó.
export const BUILDINGS = [...CORE_BUILDINGS, ...EXPANSION_BUILDINGS];
export const BUILDING_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));
for (const b of BUILDINGS) {
  const civic = CIVIC_BUILDINGS[b.id];
  if (civic) {
    b.civic = civic;
    if (STATION_KINDS[civic]?.bays && !b.enterable) b.bays = { ...STATION_KINDS[civic].bays };
  }
}
BUILDINGS.find((b) => b.id === 'hotel-meo').facing = 'S';
assignFacings(BUILDINGS, WORLD);

// 12 Quán/Tòa Nhà Mở Cửa Trực Tiếp (`enterable: true`) với tên nhân viên thuần sạch & cửa hàng
export const SHOPS = [
  {
    id: 'hotel-meo',
    name: '🏨 Sảnh Khách Sạn Meo',
    workerName: 'Mèo Nắng',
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
    workerName: 'Mèo Sữa',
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
    workerName: 'Đạt',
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
    workerName: 'Bảy',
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
    workerName: 'Na',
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
    workerName: 'Béo',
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
    workerName: 'Bin',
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
    workerName: 'Mèo Vàng',
    workerQuote: 'Quản lý kho bạc Bút Sáp toàn thành phố! Cần việc lương cao không?',
    x: 80,
    z: -39.5,
    workerPos: { x: 80, z: -43.0 },
    items: [
      { id: 'gold-card', name: '💳 Thẻ VIP Kim Cương (Tăng tốc 30s)', price: 130, effect: 'vip' },
      { id: 'lucky-coin', name: '🪙 Đồng Xu May Mắn', price: 70, effect: 'speed' },
    ],
    helpLabel: '💼 Đếm tiền két sắt VIP (+💵 90)',
    helpReward: 90,
    specialAction: 'megaCash',
  },
  {
    id: 'police-hq',
    name: '🚓 Trụ Sở Cảnh Sát Mèowami',
    workerName: 'Mèo Mun',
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
    workerName: 'Vy',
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
    workerName: 'Linh',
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
    workerName: 'Mèo Trắng',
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

// Chi tiết tương tác cho 46 tòa nhà `doorEnterable: true` cốt lõi (tên thuần sạch 100%)
const CORE_DOOR_INTERACTION_SPECS = {
  'palm-club': {
    name: '🎶 CLB Palm Mèowami',
    workerName: 'Mèo Cam',
    workerQuote: 'Lên nhạc xập xình cùng ánh đèn neon Mèowami nào!',
    items: [
      { id: 'palm-smoothie', name: '🍹 Sinh Tố Neon (Chạy nhanh)', price: 50, effect: 'speed' },
      { id: 'palm-vip', name: '🪩 Vé VIP Sàn Nhảy (Tăng tốc 30s)', price: 115, effect: 'vip' },
    ],
    helpLabel: '💼 Chỉnh bàn nhạc phụ CLB (+💵 60)',
    helpReward: 60,
  },
  'meowami-plaza': {
    name: '🏢 Tháp Mèowami Plaza',
    workerName: 'Bảo Ngọc',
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
    workerName: 'Mèo Bông',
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
    workerName: 'Tý',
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
    workerName: 'Tấm',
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
    workerName: 'Sáu',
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
    workerName: 'Mai',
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
    workerName: 'Mèo Mực',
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
    workerName: 'Tâm',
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
    workerName: 'Lệ',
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
    workerName: 'Mèo Hoa',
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
    workerName: 'Ba',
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
    workerName: 'Mèo Mướp',
    workerQuote: 'Học giỏi có thưởng Tiền bút sáp siêu hậu hĩnh nha!',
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
    workerName: 'Mèo Xám',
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
    workerName: 'Khoa',
    workerQuote: 'Về phòng làm giấc ngắn cho lại sức đi quẩy tiếp!',
    items: [
      { id: 'dorm-noodle', name: '🍜 Mì Ly Nửa Đêm (Hồi lực)', price: 30, effect: 'heal' },
      { id: 'dorm-energy', name: '⚡ Nước Tăng Lực Học Xá', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Trực phòng ký túc xá (+💵 50)',
    helpReward: 50,
    specialAction: 'healRest',
  },
  'stadium-gate': {
    name: '🏟️ Cổng Sân Vận Động Mèowami',
    workerName: 'Tùng',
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
    workerName: 'Mèo Đốm',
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
    workerName: 'San Hô',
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
    workerName: 'Hải',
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
    workerName: 'Hà',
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
    workerName: 'Kem',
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
    workerName: 'Kiên',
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
    workerName: 'Bông',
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
    workerName: 'Long',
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
    workerName: 'Năm',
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
    workerName: 'Sơn',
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
    workerName: 'Ngọc',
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
    workerName: 'Quân',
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
    workerName: 'Thảo',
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
    workerName: 'Hùng',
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
    workerName: 'Tư',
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
    workerName: 'Lan',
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
    workerName: 'Bảo',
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
    workerName: 'Minh',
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
    workerName: 'Phong',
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
    workerName: 'Quang',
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
    workerName: 'Tuấn',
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
    workerName: 'Bi',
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
    workerName: 'Út',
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
    workerName: 'Ánh',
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
    workerName: 'Hoàng',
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
    workerName: 'Khang',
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
    workerName: 'Mèo Sao',
    workerQuote: 'Đài phát thanh Meo FM phát sóng 24/7 cho cả thành phố nhảy múa!',
    items: [
      { id: 'fm-shades', name: '🕶️ Kính Ngầu Âm Nhạc', price: 95, effect: 'accessory', accessory: 'shades' },
      { id: 'fm-vip', name: '🎧 Combo Mixtape Sôi Động', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Thu âm bản nhạc Meo FM (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  'gator-outpost': {
    name: '🐊 Trạm Cá Sấu Xanh',
    workerName: 'Tèo',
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
    workerName: 'Đức Anh',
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
    workerName: 'Văn',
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

// Mẫu vật phẩm & việc làm nhỏ theo từng trong 14 chủ đề nội thất cho 122 tòa mở rộng
const THEME_TEMPLATES = {
  cafe: {
    items: [
      { suffix: 'latte', name: '☕ Latte Sáp Màu (Chạy nhanh)', price: 45, effect: 'speed' },
      { suffix: 'tea', name: '🧋 Trà Trái Cây Nhảy Cao', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Phục vụ bàn cà phê (+💵 55)',
    helpReward: 55,
  },
  bakery: {
    items: [
      { suffix: 'pastry', name: '🥐 Bánh Sừng Bò Nóng (Chạy nhanh)', price: 40, effect: 'speed' },
      { suffix: 'donut', name: '🍩 Donut Cầu Vồng (Nhảy cao)', price: 45, effect: 'jump' },
      { suffix: 'cake', name: '🍰 Bánh Kem Hồi Lực', price: 35, effect: 'heal' },
    ],
    helpLabel: '💼 Nướng mẻ bánh thơm lừng (+💵 55)',
    helpReward: 55,
  },
  gym: {
    items: [
      { suffix: 'shake', name: '🥤 Sinh Tố Thể Lực (Chạy nhanh)', price: 50, effect: 'speed' },
      { suffix: 'spring', name: '👟 Giày Bật Nhảy Siêu Đàn Hồi', price: 55, effect: 'jump' },
      { suffix: 'vip', name: '💪 Combo Siêu Thể Lực (30s)', price: 110, effect: 'vip' },
    ],
    helpLabel: '💼 Xếp tạ & lau máy tập (+💵 65)',
    helpReward: 65,
  },
  cinema: {
    items: [
      { suffix: 'popcorn', name: '🍿 Bắp Rang Bơ Mật Ong (Nhảy cao)', price: 45, effect: 'jump' },
      { suffix: 'vip', name: '🎟️ Vé Ghế Đôi VIP (Chạy + Nhảy)', price: 105, effect: 'vip' },
    ],
    helpLabel: '💼 Xếp vé & kiểm tra máy chiếu (+💵 60)',
    helpReward: 60,
  },
  studio: {
    items: [
      { suffix: 'beat', name: '🎧 Mixtape Tăng Tốc (25s)', price: 50, effect: 'speed' },
      { suffix: 'shades', name: '🕶️ Kính Râm Nghệ Sĩ', price: 95, effect: 'accessory', accessory: 'shades' },
    ],
    helpLabel: '💼 Chỉnh âm thanh phòng thu (+💵 75)',
    helpReward: 75,
    specialAction: 'megaCash',
  },
  rooftop_lounge: {
    items: [
      { suffix: 'mocktail', name: '🍹 Mocktail Hoàng Hôn (Chạy nhanh)', price: 55, effect: 'speed' },
      { suffix: 'vip', name: '✨ Gói Tầng Thượng VIP (Tăng tốc 30s)', price: 120, effect: 'vip' },
    ],
    helpLabel: '💼 Chuẩn bị tiệc tầng thượng (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  clinic: {
    items: [
      { suffix: 'rest', name: '🩹 Gói Hồi Sức Sáp Xanh', price: 35, effect: 'heal' },
      { suffix: 'vit', name: '💊 Vitamin Năng Lượng VIP', price: 95, effect: 'vip' },
    ],
    helpLabel: '💼 Sắp xếp hộp thuốc ngọt (+💵 60)',
    helpReward: 60,
    specialAction: 'healRest',
  },
  shop: {
    items: [
      { suffix: 'cowboy', name: '🤠 Mũ Cao Bồi Sáp Màu', price: 95, effect: 'accessory', accessory: 'cowboy' },
      { suffix: 'shark', name: '🦈 Mũ Cá Mập Mèowami', price: 115, effect: 'accessory', accessory: 'shark' },
      { suffix: 'soda', name: '🥤 Nước Ép Nhanh Nhẹn', price: 40, effect: 'speed' },
    ],
    helpLabel: '💼 Trưng bày gian hàng mới (+💵 60)',
    helpReward: 60,
    specialAction: 'accessory',
  },
  home: {
    items: [
      { suffix: 'tea', name: '🍵 Trà Thảo Mộc Hồi Lực', price: 30, effect: 'heal' },
      { suffix: 'cookie', name: '🍪 Bánh Quy Nhà Làm (Nhảy cao)', price: 45, effect: 'jump' },
    ],
    helpLabel: '💼 Tưới hoa ban công (+💵 50)',
    helpReward: 50,
    specialAction: 'healRest',
  },
  office: {
    items: [
      { suffix: 'coffee', name: '☕ Espresso Cao Ốc (Chạy nhanh)', price: 50, effect: 'speed' },
      { suffix: 'crown', name: '👑 Vương Miện Sáng Tạo', price: 120, effect: 'accessory', accessory: 'crown' },
    ],
    helpLabel: '💼 Giao hồ sơ tầng cao (+💵 80)',
    helpReward: 80,
    specialAction: 'megaCash',
  },
  arcade: {
    items: [
      { suffix: 'soda', name: '🥤 Soda Pixel Tăng Tốc', price: 45, effect: 'speed' },
      { suffix: 'vip', name: '🕹️ Thẻ Xu Game Không Giới Hạn', price: 105, effect: 'vip' },
    ],
    helpLabel: '💼 Nạp xu máy game thùng (+💵 65)',
    helpReward: 65,
  },
  civic: {
    items: [
      { suffix: 'pass', name: '📜 Giấy Bảo Lãnh Trật Tự (Xóa Sao)', price: 75, effect: 'clearWanted' },
      { suffix: 'tea', name: '☕ Trà Sáng Năng Lượng', price: 45, effect: 'speed' },
    ],
    helpLabel: '💼 Hỗ trợ thủ tục cộng đồng (+💵 70)',
    helpReward: 70,
    specialAction: 'clearWanted',
  },
  beach: {
    items: [
      { suffix: 'coco', name: '🥥 Nước Dừa Bờ Biển (Chạy nhanh)', price: 45, effect: 'speed' },
      { suffix: 'shades', name: '🕶️ Kính Mát Bãi Biển', price: 90, effect: 'accessory', accessory: 'shades' },
    ],
    helpLabel: '💼 Xếp dù che nắng bãi biển (+💵 60)',
    helpReward: 60,
    specialAction: 'accessory',
  },
  observatory: {
    items: [
      { suffix: 'star', name: '🌌 Trà Ánh Sao (Nhảy cao)', price: 55, effect: 'jump' },
      { suffix: 'vip', name: '🌠 Gói Thiên Văn VIP (Combo)', price: 115, effect: 'vip' },
    ],
    helpLabel: '💼 Ghi chép bản đồ sao (+💵 85)',
    helpReward: 85,
    specialAction: 'megaCash',
  },
};

const DOOR_INTERACTION_SPECS = { ...CORE_DOOR_INTERACTION_SPECS };
for (const spec of EXPANSION_SPECS) {
  const [id, , , , , , , , , , , roomTheme, , , , , , , title, workerName, workerQuote] = spec;
  const tpl = THEME_TEMPLATES[roomTheme] || THEME_TEMPLATES.shop;
  DOOR_INTERACTION_SPECS[id] = {
    name: title,
    workerName,
    workerQuote,
    items: tpl.items.map((item) => ({
      id: `${id}-${item.suffix}`,
      name: item.name,
      price: item.price,
      effect: item.effect,
      ...(item.accessory ? { accessory: item.accessory } : {}),
      ...(item.color ? { color: item.color } : {}),
    })),
    helpLabel: tpl.helpLabel,
    helpReward: tpl.helpReward,
    ...(tpl.specialAction ? { specialAction: tpl.specialAction } : {}),
  };
}

// Tất cả 180 tương tác tòa nhà (bao gồm 12 quán đi vào trực tiếp + 168 cửa vào phòng riêng)
// V_16: walk-in shops that now face E/W/N carry their counter and worker with them.
// Positions were authored for a south-facing room, so scale the offset into the turned room.
for (const shop of SHOPS) {
  const b = BUILDINGS.find((bb) => bb.id === shop.id);
  if (!b || !b.facing || b.facing === 'S') continue;
  const { lw, ld } = localDims(b);
  const turn = (p) => {
    const lx = ((p.x - b.x) / b.w) * lw;
    const lz = ((p.z - b.z) / b.d) * ld;
    return localToWorld(b, lx, lz);
  };
  if (shop.workerPos) {
    const wp = turn(shop.workerPos);
    shop.workerPos = { ...shop.workerPos, x: wp.x, z: wp.z, yaw: FACING_YAW[b.facing] };
  }
}

const SHOP_BY_ID = new Map(SHOPS.map((s) => [s.id, s]));

export const BUILDING_INTERACTIONS = BUILDINGS.map((b) => withPostItems(baseInteraction(b)));

function baseInteraction(b) {
  const dp = doorPoint(b, 1.4);
  const doorPos = { x: Number(dp.x.toFixed(2)), z: Number(dp.z.toFixed(2)) };
  const shop = SHOP_BY_ID.get(b.id);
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
}

// V_23: every police post (any interaction that clears stars) also sells the armor vest.
function withPostItems(it) {
  if (it?.specialAction !== 'clearWanted' || it.items.some((x) => x.id === ARMOR_ITEM.id)) return it;
  return { ...it, items: [...it.items, ARMOR_ITEM] };
}


const INTERACTION_BY_ID = new Map();
for (const entry of BUILDING_INTERACTIONS) {
  INTERACTION_BY_ID.set(entry.buildingId, entry);
  INTERACTION_BY_ID.set(entry.id, entry);
}

export function getBuildingInteraction(buildingId) {
  return INTERACTION_BY_ID.get(buildingId) || null;
}

// === LƯỚI BĂM KHÔNG GIAN (SPATIAL HASH GRID 40m) CHO 180 TÒA NHÀ ===
export const SPATIAL_CELL_SIZE = 40;

function cellKey(cx, cz) {
  return ((cx + 1024) << 12) | ((cz + 1024) & 0xfff);
}

const SPATIAL_INDEX_CACHE = new WeakMap();
const SHARED_CANDIDATES = [];

function getSpatialIndex(buildings) {
  let entry = SPATIAL_INDEX_CACHE.get(buildings);
  if (entry) return entry;

  const buildingGrid = new Map();
  const doorGrid = new Map();

  for (let idx = 0; idx < buildings.length; idx++) {
    const b = buildings[idx];
    const minCx = Math.floor((b.x - b.w / 2) / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((b.x + b.w / 2) / SPATIAL_CELL_SIZE);
    const minCz = Math.floor((b.z - b.d / 2) / SPATIAL_CELL_SIZE);
    const maxCz = Math.floor((b.z + b.d / 2) / SPATIAL_CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = cellKey(cx, cz);
        let bucket = buildingGrid.get(k);
        if (!bucket) {
          bucket = [];
          buildingGrid.set(k, bucket);
        }
        bucket.push(idx);
      }
    }

    if (b.doorEnterable) {
      const { x: doorX, z: doorZ } = doorPoint(b, 1.4);
      const dcx = Math.floor(doorX / SPATIAL_CELL_SIZE);
      const dcz = Math.floor(doorZ / SPATIAL_CELL_SIZE);
      const dk = cellKey(dcx, dcz);
      let dBucket = doorGrid.get(dk);
      if (!dBucket) {
        dBucket = [];
        doorGrid.set(dk, dBucket);
      }
      dBucket.push(idx);
    }
  }

  entry = {
    buildingGrid,
    doorGrid,
    seen: new Uint32Array(buildings.length),
    stamp: 1,
  };
  SPATIAL_INDEX_CACHE.set(buildings, entry);
  return entry;
}

function nextSpatialStamp(index) {
  index.stamp += 1;
  if (index.stamp >= 0xffffffff) {
    index.seen.fill(0);
    index.stamp = 1;
  }
  return index.stamp;
}

// Cầu thang, ban công & sân thượng Khách Sạn Meo (Quà 3)
export const HOTEL_PLATFORMS = [
  { id: 'hotel-ramp-1', minX: 15, maxX: 29, minZ: -36, maxZ: -32.2, y0: 0, y1: 6.5, axis: 'x', color: '#ffe14d', isHotelStair: true },
  { id: 'hotel-balc-1', minX: 29, maxX: 36, minZ: -36, maxZ: -29, y: 6.5, color: '#ff9ebb', isHotelStair: true },
  { id: 'hotel-ramp-2', minX: 21, maxX: 35, minZ: -32.2, maxZ: -29, y0: 13.5, y1: 6.5, axis: 'x', color: '#7ce8c8', isHotelStair: true },
  { id: 'hotel-balc-2', minX: 15, maxX: 21, minZ: -36, maxZ: -29, y: 13.5, color: '#ff9ebb', isHotelStair: true },
  { id: 'hotel-ramp-3', minX: 21, maxX: 36, minZ: -36, maxZ: -32.2, y0: 13.5, y1: 22, axis: 'x', color: '#ffe14d', isHotelStair: true },
  { id: 'hotel-roof-bridge', minX: 35, maxX: 41, minZ: -36.5, maxZ: -32.2, y: 22, color: '#ff9ebb', isHotelStair: true },
  { id: 'hotel-rooftop', minX: 14, maxX: 42, minZ: -46, maxZ: -36, y: 22, color: '#ffe14d', isHotelStair: true },
];

// 4 Cầu Nhảy Nhào Lộn tại Công Viên Nhào Lộn & Bãi Biển Mèo Vàng!
export const STUNT_RAMPS = [
  { id: 'stunt-ramp-north', minX: -196, maxX: -182, minZ: -198, maxZ: -176, w: 14, d: 22, y0: 0, y1: 6.5, axis: 'z', color: '#ff7eb6', label: 'Cầu Nhảy Hồng', isStuntRamp: true },
  { id: 'stunt-ramp-east', minX: -170, maxX: -144, minZ: -176, maxZ: -162, w: 26, d: 14, y0: 0, y1: 7.5, axis: 'x', color: '#ffe14d', label: 'Cầu Nhảy Vàng', isStuntRamp: true },
  { id: 'stunt-ramp-west', minX: -198, maxX: -174, minZ: -148, maxZ: -134, w: 24, d: 14, y0: 6.0, y1: 0, axis: 'x', color: '#4df5ff', label: 'Cầu Nhảy Xanh', isStuntRamp: true },
  { id: 'beach-jump-ramp', minX: 184, maxX: 194, minZ: 16, maxZ: 36, w: 10, d: 20, y0: 0, y1: 4.8, axis: 'z', color: '#ff944d', label: 'Cầu Nhảy Biển Vàng', isStuntRamp: true },
];

// V_18: every building roof is a platform too (see roofPlatform in world3d-city-logic.js).
export const ROOF_PLATFORMS = BUILDINGS.map(roofPlatform).filter(Boolean);
export const PLATFORMS = [...HOTEL_PLATFORMS, ...STUNT_RAMPS, ...ROOF_PLATFORMS, ...VIETNAM_PLATFORMS];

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
  makeVehicleSpec({ id: 'pink-sports', kind: 'car', name: 'Siêu Xe Hồng', color: '#ff6fb5', accent: '#ffe14d', maxSpeed: 32, accel: 27, turnSpeed: 2.6, convertible: true, x: 7, z: 8, yaw: Math.PI, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'red-coupe', kind: 'car', name: 'Xe Đỏ Thể Thao', color: '#ff5252', accent: '#ffe14d', maxSpeed: 30, accel: 25, turnSpeed: 2.55, x: -108.5, z: 24, yaw: Math.PI, loop: 'outerCCW' }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'purple-buggy', kind: 'car', name: 'Xe Bãi Biển Tím', color: '#b892ff', accent: '#ffe14d', maxSpeed: 26, accel: 22, turnSpeed: 2.7, convertible: true, x: 172, z: 18, yaw: Math.PI, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'garage-gt', kind: 'car', name: 'Siêu Xe Gara', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 33, accel: 28, turnSpeed: 2.65, convertible: true, x: -22, z: 52, yaw: Math.PI / 2, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'stunt-racer', kind: 'car', name: 'Xe Đua Nhào Lộn', color: '#ff944d', accent: '#ffe14d', maxSpeed: 35, accel: 30, turnSpeed: 2.8, convertible: true, x: -168, z: -150, yaw: 0, parked: true }, SEATS_2_CAR),
  makeVehicleSpec({ id: 'neon-bike', kind: 'bike', name: 'Mô Tô Neon', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 36, accel: 33, turnSpeed: 3.1, x: -14.5, z: 10.5, yaw: 0.4, parked: true }, SEATS_2_BIKE),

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

  // V_16: two more police cars patrol the west and beach loops (with an officer at the wheel)
  makeVehicleSpec({ id: 'police-patrol-w', kind: 'car', name: 'Xe Tuần Tra Phía Tây', color: '#4da6ff', accent: '#ffffff', maxSpeed: 27, accel: 22, turnSpeed: 2.5, police: true, patrol: true, x: -115.5, z: -60, yaw: Math.PI, loop: 'westLoop' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'police-patrol-b', kind: 'car', name: 'Xe Tuần Tra Bãi Biển', color: '#4da6ff', accent: '#ffffff', maxSpeed: 27, accel: 22, turnSpeed: 2.5, police: true, patrol: true, x: 171.5, z: 40, yaw: 0, loop: 'beachLoop' }, SEATS_4_CAR),

  // V_21: scooters (xe máy) ride the right edge of the road, like in Vietnam, each with a rider
  makeVehicleSpec({ id: 'scooter-red', kind: 'bike', name: 'Xe Máy Đỏ', color: '#ff5252', accent: '#fbf7ec', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: -60, z: -110, yaw: Math.PI / 2, loop: 'outerCCW' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'scooter-mint', kind: 'bike', name: 'Xe Máy Bạc Hà', color: '#7ce8c8', accent: '#26221f', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: 60, z: -110, yaw: Math.PI / 2, loop: 'innerCW' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'scooter-sun', kind: 'bike', name: 'Xe Máy Vàng', color: '#ffd84a', accent: '#26221f', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: -60, z: 110, yaw: -Math.PI / 2, loop: 'southLoop' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'scooter-pink', kind: 'bike', name: 'Xe Máy Hồng', color: '#ff8fc8', accent: '#fbf7ec', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: 2, z: -60, yaw: Math.PI, loop: 'hotelLoop' }, SEATS_2_BIKE),

  // V_56: twice the moving traffic: 9 more cars and 6 more scooters, spread over every loop
  ...[
    ['taxi-green', 'car', 'Taxi Xanh Lá', '#3fbf6a', '#fbf7ec', 'innerCW', 112, -56, { taxi: true }],
    ['blue-sedan', 'car', 'Xe Con Xanh Dương', '#4f7fff', '#fbf7ec', 'outerCW', 56, 112, {}],
    ['orange-van', 'car', 'Xe Tải Nhỏ Cam', '#ff944d', '#26221f', 'outerCCW', -50, -112, { van: true }],
    ['white-hatch', 'car', 'Xe Nhỏ Trắng', '#f4f1ea', '#ff5d73', 'outerCCW', -112, 60, {}],
    ['lime-coupe', 'car', 'Xe Chanh Thể Thao', '#c6f25a', '#26221f', 'southLoop', -112, 56, {}],
    ['brown-pickup', 'car', 'Xe Bán Tải Nâu', '#a0703c', '#ffe14d', 'westLoop', -170, 0, { suv: true }],
    ['teal-sedan', 'car', 'Xe Con Xanh Ngọc', '#2fbfb2', '#fbf7ec', 'beachLoop', 168, -60, {}],
    ['cherry-hatch', 'car', 'Xe Nhỏ Anh Đào', '#d7263d', '#ffe14d', 'hotelLoop', 40, -112, {}],
    ['navy-suv', 'car', 'Xe SUV Xanh Đậm', '#2c3e8f', '#ffe14d', 'westLoop', -224, -56, { suv: true }],
    ['scooter-blue', 'bike', 'Xe Máy Xanh', '#4f7fff', '#fbf7ec', 'outerCW', 0, 80, { scooter: true }],
    ['scooter-lime', 'bike', 'Xe Máy Chanh', '#c6f25a', '#26221f', 'outerCCW', 112, 90, { scooter: true }],
    ['scooter-violet', 'bike', 'Xe Máy Tím', '#b892ff', '#fbf7ec', 'beachLoop', 140, 112, { scooter: true }],
    ['scooter-orange', 'bike', 'Xe Máy Cam', '#ff944d', '#26221f', 'westLoop', -112, -80, { scooter: true }],
    ['scooter-white', 'bike', 'Xe Máy Trắng', '#f4f1ea', '#ff5d73', 'southLoop', -56, 0, { scooter: true }],
    ['scooter-teal', 'bike', 'Xe Máy Xanh Ngọc', '#2fbfb2', '#26221f', 'hotelLoop', 0, -80, { scooter: true }],
  ].map(([id, kind, name, color, accent, loop, x, z, extra]) => makeVehicleSpec({
    id, kind, name, color, accent, x, z, yaw: 0, loop,
    ...(kind === 'bike' ? { maxSpeed: 26, accel: 24, turnSpeed: 3 } : { maxSpeed: 25, accel: 21, turnSpeed: 2.4 }),
    ...extra,
  }, kind === 'bike' ? SEATS_2_BIKE : SEATS_4_CAR)),

  // V_16: emergency vehicles parked inside their stations' garage bays, nose out, ready to drive
  ...stationVehicleSpecs(),

  // V_59: the police helicopter waits on the helipad of the police HQ and takes off at 4 stars
  makeVehicleSpec({ id: 'police-heli', kind: 'heli', name: 'Trực Thăng Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 34, accel: 24, turnSpeed: 2.2, police: true, policeHeli: true, heliRank: 0, x: 80, z: -80, y: 16.22, yaw: 0, parked: true }, SEATS_4_HELI),
  // V_60: a second one on the West police station roof joins at 5 stars
  makeVehicleSpec({ id: 'police-heli-2', kind: 'heli', name: 'Trực Thăng Cảnh Sát Tây', color: '#4da6ff', accent: '#ffffff', maxSpeed: 34, accel: 24, turnSpeed: 2.2, police: true, policeHeli: true, heliRank: 1, x: -136, z: 22, y: 12, yaw: 0, parked: true }, SEATS_4_HELI),

  // V_64: Vietnamese district traffic, Ha Long bay boat, and Bitexco rooftop helicopter
  makeVehicleSpec({ id: 'taxi-saigon', kind: 'car', name: 'Taxi Xanh Sài Gòn', color: '#2ecc71', accent: '#ffe14d', maxSpeed: 26, accel: 22, turnSpeed: 2.45, taxi: true, x: 56, z: 336, yaw: Math.PI / 2, loop: 'saigonLoop' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'scooter-hanoi', kind: 'bike', name: 'Xe Máy Phố Cổ', color: '#e5322d', accent: '#ffd84a', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: -56, z: 224, yaw: Math.PI / 2, loop: 'heritageLoop' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'scooter-saigon', kind: 'bike', name: 'Xe Máy Sài Gòn', color: '#4df5ff', accent: '#26221f', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: 140, z: 224, yaw: Math.PI / 2, loop: 'coastalSouthLoop' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'thuyen-ha-long', kind: 'boat', name: 'Thuyền Vịnh Hạ Long', color: '#c0392b', accent: '#ffd84a', maxSpeed: 25, accel: 19, turnSpeed: 2.2, yacht: true, x: 302, z: 468, yaw: Math.PI, parked: true }, SEATS_4_BOAT),
  makeVehicleSpec({ id: 'heli-bitexco', kind: 'heli', name: 'Trực Thăng Bitexco', color: '#ffe14d', accent: '#2f6fd6', maxSpeed: 35, accel: 25, turnSpeed: 2.25, x: 128, y: 36.2, z: 504, yaw: -Math.PI / 2, parked: true }, SEATS_4_HELI),

  // V_137: Western Highlands, Đà Lạt, Mekong & Phú Quốc vehicles
  makeVehicleSpec({ id: 'jeep-sapa', kind: 'car', name: 'Xe Jeep Sa Pa', color: '#5a7d4c', accent: '#e8b84b', maxSpeed: 26, accel: 22, turnSpeed: 2.4, x: -56, z: 560, yaw: Math.PI / 2, loop: 'highlandSouthLoop' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'convertible-dalat', kind: 'car', name: 'Mui Trần Hoa Đà Lạt', color: '#ff94c2', accent: '#ffe14d', maxSpeed: 27, accel: 23, turnSpeed: 2.5, x: -112, z: 616, yaw: 0, loop: 'highlandSouthLoop' }, SEATS_4_CAR),
  makeVehicleSpec({ id: 'scooter-mekong', kind: 'bike', name: 'Xe Máy Miền Tây', color: '#34c77b', accent: '#ffe14d', maxSpeed: 26, accel: 24, turnSpeed: 3, scooter: true, x: 56, z: 560, yaw: Math.PI / 2, loop: 'mekongLoop' }, SEATS_2_BIKE),
  makeVehicleSpec({ id: 'du-thuyen-phu-quoc', kind: 'boat', name: 'Du Thuyền Phú Quốc', color: '#ff7a59', accent: '#ffe14d', maxSpeed: 26, accel: 20, turnSpeed: 2.2, yacht: true, x: 306, z: 794, yaw: Math.PI, parked: true }, SEATS_4_BOAT),
];

function stationVehicleSpecs() {
  // fire trucks are cab-forward: the seats sit near the front
  const SEATS_FIRE = SEATS_4_CAR.map((st) => ({ ...st, z: st.z + 1.9 }));
  const KINDS = {
    firetruck: { name: 'Xe Cứu Hỏa', color: '#e5322d', accent: '#fbf7ec', maxSpeed: 24, accel: 17, turnSpeed: 2.0, firetruck: true, seats: SEATS_FIRE },
    ambulance: { name: 'Xe Cấp Cứu 115', color: '#fbf7ec', accent: '#e5322d', maxSpeed: 27, accel: 20, turnSpeed: 2.3, ambulance: true, van: true, seats: SEATS_4_CAR },
    police: { name: 'Xe Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 29, accel: 24, turnSpeed: 2.5, police: true, seats: SEATS_4_CAR },
  };
  const out = [];
  for (const b of BUILDINGS) {
    const vehicle = STATION_KINDS[b.civic]?.vehicle;
    if (!vehicle || !b.bays) continue;
    const { seats, ...kind } = KINDS[vehicle];
    bayParkingSpots(b).forEach((spot, i) => {
      out.push(makeVehicleSpec({
        id: `${b.id}-${vehicle}-${i + 1}`, kind: 'car', ...kind,
        x: Number(spot.x.toFixed(2)), z: Number(spot.z.toFixed(2)), yaw: spot.yaw,
        parked: true, station: b.id,
      }, seats));
    });
  }
  return out;
}

export const PLAYER_RULES = {
  walkSpeed: 10.5,
  sprintSpeed: 16.5,
  jumpVel: 10.5,
  gravity: 28,
  radius: 0.72,
  enterCarRadius: 5.2,
  swimSpeedMul: 0.55,
  swimSinkY: 0.92,
  prizePickupRadius: 3.8,
  shopRadius: 6.0,
  wantedDecaySec: 12,
  startingCash: 500,
  // V_11 parachute: opens by itself when you fall from high up (aircraft exit, hotel roof).
  parachuteOpenHeight: 7,
  parachuteOpenFallSpeed: 6,
  parachuteFallSpeed: 3.2,
  // Shift (the ⚡ toggle on touch) under the canopy: dive down about three times faster.
  parachuteDiveFallSpeed: 10,
  parachuteGlideSpeed: 9,
};

/**
 * Small static props (lamps, benches, signs, edge outlines) stop drawing past this distance.
 * Fog starts at 280 m, so a 2.5 m prop past ~150 m is only a few pixels. Phones cut sooner.
 */
/**
 * V_31: an NPC past the people draw distance is hidden, so it moves only every NPC_HIDDEN_STEP_S
 * with the time it saved up (capped at 0.5 s so a long pause never throws it through a wall).
 * Returns whether it runs this frame, the dt to use and the saved time to keep.
 */
export const NPC_HIDDEN_STEP_S = 0.2;
export function hiddenNpcStep(saved, dt, hidden) {
  dt = Math.max(0, Number(dt) || 0);
  if (!hidden) return { run: true, dt, saved: 0 };
  const total = (Number(saved) || 0) + dt;
  if (total < NPC_HIDDEN_STEP_S - 1e-9) return { run: false, dt: 0, saved: total };
  return { run: true, dt: Math.min(total, 0.5), saved: 0 };
}

export const DETAIL_CULL = {
  maxRadius: 2.5,
  midRadius: 9, // V_86: up to here a piece twice as big is drawn twice as far
  maxGroupM: 16, // V_72: a prop or scenery group this big or smaller merges its small parts
};

/**
 * Adaptive resolution: when frames stay slow, render fewer pixels; when they stay fast, go back up.
 * Frames longer than `ignoreMs` (tab switch, GC hitch) are ignored.
 */
export const ADAPTIVE_RES = {
  slowMs: 26,
  fastMs: 15,
  slowHoldSec: 1.5,
  fastHoldSec: 5,
  step: 0.25,
  minRatio: 0.75,
  ignoreMs: 250,
  // V_72: fewer pixels must buy at least this much time, else pixels are not what is slow.
  gain: 0.92,
  worse: 1.25,
  capMs: [31.5, 35], // ... which is only sure at a steady 30 a second
};

export function createAdaptiveRes(maxRatio, minRatio = ADAPTIVE_RES.minRatio) {
  return { ratio: maxRatio, maxRatio, minRatio: Math.min(minRatio, maxRatio), avgMs: 16.7, slowT: 0, fastT: 0, slowMs: 0, capMs: 0 };
}

export function stepAdaptiveRes(state, frameMs, rules = ADAPTIVE_RES) {
  if (state.locked || !(frameMs > 0) || frameMs > rules.ignoreMs) return { ...state, changed: false };
  const avgMs = state.avgMs + (frameMs - state.avgMs) * 0.08;
  const sec = frameMs / 1000;
  let { ratio, slowT, fastT } = state;
  slowT = avgMs > rules.slowMs ? slowT + sec : 0;
  fastT = avgMs < rules.fastMs ? fastT + sec : 0;
  let changed = false;
  const minRatio = state.minRatio ?? rules.minRatio;
  // slowMs: the frame time that started the drops. capMs: set once the lowest ratio did not help (an
  // iPhone in Low Power Mode draws 30 frames a second whatever the size): full sharpness comes back
  // and stays, until frames get clearly slower than that or fast again.
  let slowMs = state.slowMs || 0;
  let capMs = state.capMs || 0;
  if (capMs && (avgMs > capMs * rules.worse || avgMs < rules.fastMs)) capMs = 0;
  if (slowT >= rules.slowHoldSec && !capMs) {
    slowT = 0;
    if (ratio > minRatio) {
      if (ratio === state.maxRatio) slowMs = avgMs;
      ratio = Math.max(minRatio, +(ratio - rules.step).toFixed(2));
      changed = true;
    } else if (slowMs && avgMs > slowMs * rules.gain && avgMs > rules.capMs[0] && avgMs < rules.capMs[1] && ratio < state.maxRatio) {
      ratio = state.maxRatio;
      capMs = avgMs;
      changed = true;
    }
  } else if (fastT >= rules.fastHoldSec && ratio < state.maxRatio) {
    ratio = Math.min(state.maxRatio, +(ratio + rules.step).toFixed(2));
    fastT = 0;
    changed = true;
  }
  return { ...state, ratio, avgMs, slowT, fastT, slowMs, capMs, changed };
}

/**
 * V_72: draw half as often while nobody plays: the prize film runs, or no key, finger or mouse did anything for a while
 * and nothing the player steers moves. Saves battery and heat, and a cool phone keeps its speed.
 * V_125: an open window (the in-game phone, a shop, a game table) does it only on a touch device, and only while you
 * stand still. On a computer you see the city beside it, and the drop looked like a broken game.
 * V_126: a computer waits five minutes, not one: someone who sits and watches the city is still looking.
 * Returns the least time between two frames in ms (0: every frame).
 */
export const FRAME_REST = { idleS: 60, computerIdleS: 300, frameMs: 30 };

export function restFrameMs({ film = false, windowOpen = false, touch = false, idleS = 0, moving = false, measuring = false } = {}, rules = FRAME_REST) {
  if (measuring) return 0;
  return film || (!moving && (idleS >= (touch ? rules.idleS : rules.computerIdleS) || (windowOpen && touch))) ? rules.frameMs : 0;
}

/**
 * Street props you bump into (V_13): circles with a height. Above the height you pass over
 * (a jump clears a stool), below it you slide around the edge like a wall.
 */
export const PROP_COLLIDERS = {
  pole: { r: 0.3, h: 7 },
  lamp: { r: 0.3, h: 5 },
  hydrant: { r: 0.32, h: 0.8 },
  palm: { r: 0.45, h: 7 },
  bench: { r: 0.85, h: 0.9 },
  scooter: { r: 0.6, h: 1.1 },
  cafe: { r: 1.15, h: 0.7 },
  kiosk: { r: 1.5, h: 3 },
  stall: { r: 1.35, h: 3 }, // V_75: night market stalls
  signal: { r: 0.35, h: 5 }, // V_26: traffic lights (smashable)
};
const PROP_CELL = 8;
/** A ground vehicle collides with props as a circle this wide. */
export const VEHICLE_PROP_RADIUS = 1.2;

/** Spatial hash of prop circles: `items` are { kind, x, z }. */
export function buildPropGrid(items) {
  const cells = new Map();
  for (const it of items) {
    const spec = PROP_COLLIDERS[it.kind];
    if (!spec || !Number.isFinite(it.x) || !Number.isFinite(it.z)) continue;
    // V_26: `src` is the prop item; a prop knocked away (`src.down`) stops blocking until it is back.
    const c = { x: it.x, z: it.z, r: it.r ?? spec.r, h: spec.h, kind: it.kind, src: it };
    const key = `${Math.floor(c.x / PROP_CELL)},${Math.floor(c.z / PROP_CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(c);
  }
  return { cells, count: items.length };
}

/** Push a circle of radius `r` at (x, z), feet at height `y`, out of every prop it overlaps. */
export function resolvePropCollisions(x, z, r, grid, y = 0) {
  if (!grid?.cells?.size) return { x, z, hit: false, kind: null };
  let hit = false;
  let kind = null;
  const cx = Math.floor(x / PROP_CELL);
  const cz = Math.floor(z / PROP_CELL);
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let j = cz - 1; j <= cz + 1; j++) {
      const list = grid.cells.get(`${i},${j}`);
      if (!list) continue;
      for (const c of list) {
        if (y >= c.h || c.src?.down) continue;
        const dx = x - c.x;
        const dz = z - c.z;
        const min = r + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        // Dead center: push out along +x so the result is still well defined.
        const nx = d > 1e-6 ? dx / d : 1;
        const nz = d > 1e-6 ? dz / d : 0;
        x = c.x + nx * min;
        z = c.z + nz * min;
        hit = true;
        kind = c.kind;
      }
    }
  }
  return { x, z, hit, kind };
}

/**
 * V_62: props whose top part may hide the player from the camera (the camera only avoids
 * buildings). Each kind lists the vertical band [y0, y1] and radius of that part; while the
 * camera-to-player line passes through it, the runtime hides the prop's `userData.viewFade` mesh.
 */
export const VIEW_FADE = {
  cafe: { r: 1.6, y0: 2.2, y1: 3.6 },
};

/** True when the segment A->B passes through the vertical cylinder (cx, cz, r) inside the band [y0, y1]. */
export function segmentHitsCylinder(ax, ay, az, bx, by, bz, cx, cz, r, y0, y1) {
  const dx = bx - ax;
  const dz = bz - az;
  const fx = ax - cx;
  const fz = az - cz;
  const a = dx * dx + dz * dz;
  const c = fx * fx + fz * fz - r * r;
  let t0;
  let t1;
  if (a < 1e-9) {
    if (c > 0) return false;
    t0 = 0; t1 = 1;
  } else {
    const b = 2 * (fx * dx + fz * dz);
    const disc = b * b - 4 * a * c;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    t0 = Math.max(0, (-b - s) / (2 * a));
    t1 = Math.min(1, (-b + s) / (2 * a));
    if (t0 > t1) return false;
  }
  // y is linear in t: the part of the segment inside the circle spans [yA, yB].
  const yA = ay + (by - ay) * t0;
  const yB = ay + (by - ay) * t1;
  return Math.max(yA, yB) >= y0 && Math.min(yA, yB) <= y1;
}

/**
 * The prop items (grid `src`) whose VIEW_FADE part lies on the line from the camera (a) to the
 * player (b). Knocked props (`src.down`) are skipped. Writes into `out` and returns it.
 */
export function viewBlockingProps(a, b, grid, spec = VIEW_FADE, out = []) {
  out.length = 0;
  if (!grid?.cells?.size || !a || !b) return out;
  if (![a.x, a.y, a.z, b.x, b.y, b.z].every(Number.isFinite)) return out;
  const i0 = Math.floor((Math.min(a.x, b.x) - 2) / PROP_CELL);
  const i1 = Math.floor((Math.max(a.x, b.x) + 2) / PROP_CELL);
  const j0 = Math.floor((Math.min(a.z, b.z) - 2) / PROP_CELL);
  const j1 = Math.floor((Math.max(a.z, b.z) + 2) / PROP_CELL);
  // A long line (a teleport mid-lerp) would scan many cells: no fade then.
  if ((i1 - i0 + 1) * (j1 - j0 + 1) > 16) return out;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const list = grid.cells.get(`${i},${j}`);
      if (!list) continue;
      for (const c of list) {
        const f = spec[c.kind];
        if (!f || c.src?.down) continue;
        if (segmentHitsCylinder(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.z, f.r, f.y0, f.y1)) out.push(c.src);
      }
    }
  }
  return out;
}

/** Landing feedback: falls faster than this puff dust; the squash is full at `fullSquashSpeed`. */
export const LANDING_FX = { minFallSpeed: 11, fullSquashSpeed: 22 };

/** Skid marks: a ring buffer of short crayon strokes behind the rear wheels. */
export const SKID_RULES = { pool: 180, life: 7, fade: 2, interval: 0.045, minSpeed: 7 };

/** Scale of a skid stroke by age: full, then shrinking to nothing over the last `fade` seconds. */
export function skidScale(age, rules = SKID_RULES) {
  if (!(age >= 0) || age >= rules.life) return 0;
  const left = rules.life - age;
  return left >= rules.fade ? 1 : left / rules.fade;
}

/**
 * V_39: camera shake as "trauma" (0..1). Events add to it, it drains at `decay` per second, and the
 * camera moves by trauma squared (small knocks stay subtle, big ones read). The offset is a sum of
 * sines at unrelated rates, so it is smooth, never repeats in a visible way and needs no random
 * state. Reduced motion turns it off. Amounts per event live in SHAKE_KICK.
 */
export const CAMERA_SHAKE = { decay: 1.8, pos: 0.16, roll: 0.035, pitch: 0.024 };
export const SHAKE_KICK = {
  shot: 0.1, burst: 0.08, shotgun: 0.28, sniper: 0.34, rocket: 0.3, bolt: 0.14, melee: 0.05,
  meleeHit: 0.16, hurt: 0.32, blast: 0.75, blastRange: 22, crashPerMs: 1 / 22,
};
export function addShake(trauma, amount) {
  const t = Number.isFinite(trauma) ? trauma : 0;
  return Math.max(0, Math.min(1, t + (Number.isFinite(amount) ? Math.max(0, amount) : 0)));
}
export function stepShake(trauma, dt, rules = CAMERA_SHAKE) {
  return Math.max(0, (Number.isFinite(trauma) ? trauma : 0) - rules.decay * Math.max(0, dt || 0));
}
export function shakeOffset(trauma, t, { reducedMotion = false } = {}, rules = CAMERA_SHAKE) {
  const k = reducedMotion ? 0 : Math.min(1, Math.max(0, trauma || 0)) ** 2;
  if (k === 0) return { x: 0, y: 0, z: 0, roll: 0, pitch: 0 };
  const n = (a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) * 0.6 + Math.sin(t * c + 4.1) * 0.3) / 1.9;
  return {
    x: n(47, 71, 113) * rules.pos * k,
    y: n(53, 83, 127) * rules.pos * k,
    z: n(59, 89, 131) * rules.pos * k,
    roll: n(41, 67, 97) * rules.roll * k,
    pitch: n(43, 73, 109) * rules.pitch * k,
  };
}
/** Shake from a blast at distance `d`: full at the centre, nothing past `blastRange`. */
export function blastShake(d, rules = SHAKE_KICK) {
  return d >= rules.blastRange ? 0 : rules.blast * (1 - Math.max(0, d) / rules.blastRange);
}
/** Shake from a crash: the speed (m/s) the hit took away. Light scrapes stay under 3 m/s and give none. */
export function crashShake(speedLost, rules = SHAKE_KICK) {
  const lost = Math.max(0, speedLost || 0);
  return lost < 3 ? 0 : Math.min(0.8, lost * rules.crashPerMs);
}

/**
 * Touch screens (V_13): while running, the camera swings gently behind the player, so a thumb on
 * the joystick alone can steer. V_39 fix: the stick moves the player relative to the camera, so a
 * stick held off forward keeps the gap open and the old fixed-rate follow (anything under 2 rad)
 * spun the view for as long as the stick was held, fighting look drags. Now it follows only within
 * `cone` of straight ahead, at `gain` times the gap (capped at `rate`): a slight tilt steers, a
 * sideways push strafes, running toward the camera never flips it.
 */
export const FOOT_CAMERA_FOLLOW = { rate: 1.4, gain: 2.0, cone: 0.6 };

export function stepFootCameraFollow(cameraYaw, playerYaw, dt, rules = FOOT_CAMERA_FOLLOW) {
  const target = playerYaw + Math.PI;
  let d = ((target - cameraYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) > rules.cone) return cameraYaw;
  const t = Math.max(0, dt);
  const maxStep = rules.rate * t;
  return cameraYaw + Math.max(-maxStep, Math.min(maxStep, d * Math.min(1, rules.gain * t)));
}

/**
 * Parachute look (shared by the 3D mesh and the tests). The mesh origin is the player's hands,
 * raised over the head; the canopy dome sits `canopyLift` above them.
 * Dome = sphere cap of `radius` and polar angle `cap`, squashed by `scaleY` and `scaleZ`.
 */
export const PARACHUTE_SHAPE = {
  radius: 2.4,
  cap: Math.PI * 0.38,
  scaleY: 0.5,
  scaleZ: 0.75,
  canopyLift: 2.7,
  handX: 0.6,
  handY: 2.42,
  riserCount: 12,
  stripes: ['#ff5d73', '#ffe14d', '#4da3ff', '#a3e47d', '#ff9ad5', '#ff9a3c'],
};

/** Points on the canopy rim (canopy-local) where the risers are tied. Same formula as THREE.SphereGeometry. */
export function parachuteRiserAnchors(shape = PARACHUTE_SHAPE) {
  const { radius: R, cap, scaleY, scaleZ, riserCount } = shape;
  const out = [];
  for (let i = 0; i < riserCount; i++) {
    const phi = (i / riserCount) * Math.PI * 2;
    out.push({
      x: -R * Math.cos(phi) * Math.sin(cap),
      y: R * Math.cos(cap) * scaleY,
      z: R * Math.sin(phi) * Math.sin(cap) * scaleZ,
    });
  }
  return out;
}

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
      inBox(x, z, WORLD.portPier) ||
      inBox(x, z, WORLD.goldenBridge) ||
      inBox(x, z, WORLD.haLongIsland) ||
      inBox(x, z, WORLD.haLongDock) ||
      inBox(x, z, WORLD.kissBridge) ||
      inBox(x, z, WORLD.phuQuocIsland) ||
      inBox(x, z, WORLD.phuQuocSouthBridge) ||
      inBox(x, z, WORLD.baiSaoIsland) ||
      inBox(x, z, WORLD.phuQuocDock);
    return !onLandEast;
  }
  if (inBox(x, z, WORLD.swamp)) {
    if (WORLD.swampDecks.some((deck) => inBox(x, z, deck))) return false;
    return true;
  }
  if (inBox(x, z, WORLD.hoanKiemLake)) {
    if (WORLD.hoanKiemDecks.some((deck) => inBox(x, z, deck))) return false;
    return true;
  }
  if (inBox(x, z, WORLD.mekongRiver)) {
    if (WORLD.mekongDecks.some((deck) => inBox(x, z, deck))) return false;
    return true;
  }
  if (inBox(x, z, WORLD.traSuCanal)) {
    if (WORLD.traSuDecks.some((deck) => inBox(x, z, deck))) return false;
    return true;
  }
  return false;
}

const LAND_BOX_SPECS = [
  { box: { minX: WORLD.minX, maxX: WORLD.maxX, minZ: WORLD.minZ, maxZ: WORLD.maxZ }, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.pier, padMinX: 0, padMaxX: 0, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.keysNorth, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.keysBridge, padMinX: 1, padMaxX: 1, padMinZ: 0, padMaxZ: 0 },
  { box: WORLD.keysSouth, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.amusementPier, padMinX: 0, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.portPier, padMinX: 0, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.goldenBridge, padMinX: 0, padMaxX: 0, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.haLongIsland, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.haLongDock, padMinX: 1, padMaxX: 1, padMinZ: 0, padMaxZ: 1 },
  { box: WORLD.kissBridge, padMinX: 0, padMaxX: 0, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.phuQuocIsland, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.phuQuocSouthBridge, padMinX: 1, padMaxX: 1, padMinZ: 0, padMaxZ: 0 },
  { box: WORLD.baiSaoIsland, padMinX: 1, padMaxX: 1, padMinZ: 1, padMaxZ: 1 },
  { box: WORLD.phuQuocDock, padMinX: 1, padMaxX: 1, padMinZ: 0, padMaxZ: 1 },
];

/** Điểm biển mở có thể bơi: phía Đông bờ biển, không trên cầu/đảo/bến. Đầm lầy vẫn là đất lội được. */
export function isOceanSwimPoint(x, z) {
  return x > WORLD.oceanStartX && x < WORLD.oceanMaxX && isWaterPoint(x, z);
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
  let bestX = x;
  let bestZ = z;
  let bestDistSq = Infinity;

  for (let i = 0; i < LAND_BOX_SPECS.length; i++) {
    const spec = LAND_BOX_SPECS[i];
    const b = spec.box;
    const minX = b.minX + spec.padMinX * r;
    const maxX = b.maxX - spec.padMaxX * r;
    const minZ = b.minZ + spec.padMinZ * r;
    const maxZ = b.maxZ - spec.padMaxZ * r;
    if (minX > maxX || minZ > maxZ) continue;
    const cx = x < minX ? minX : (x > maxX ? maxX : x);
    const cz = z < minZ ? minZ : (z > maxZ ? maxZ : z);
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
const PLATFORM_PAD = 0.35;
const PLATFORM_CELL = 32;
const platformGrids = new WeakMap();

/** Spatial grid of a platform list (built once per list): 190 platforms, checked several times a frame. */
function platformGrid(platforms) {
  let grid = platformGrids.get(platforms);
  if (grid) return grid;
  grid = new Map();
  for (const p of platforms) {
    const x0 = Math.floor((p.minX - PLATFORM_PAD) / PLATFORM_CELL);
    const x1 = Math.floor((p.maxX + PLATFORM_PAD) / PLATFORM_CELL);
    const z0 = Math.floor((p.minZ - PLATFORM_PAD) / PLATFORM_CELL);
    const z1 = Math.floor((p.maxZ + PLATFORM_PAD) / PLATFORM_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = cx * 4096 + cz;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(p);
      }
    }
  }
  platformGrids.set(platforms, grid);
  return grid;
}

/** Height of one platform's surface at (x, z) (flat, ramp along x/z, or a villa's pyramid roof). */
export function platformHeightAt(p, x, z) {
  if (p.axis === 'x') {
    const t = Math.max(0, Math.min(1, (x - p.minX) / (p.maxX - p.minX)));
    return p.y0 + (p.y1 - p.y0) * t;
  }
  if (p.axis === 'z') {
    const t = Math.max(0, Math.min(1, (z - p.minZ) / (p.maxZ - p.minZ)));
    return p.y0 + (p.y1 - p.y0) * t;
  }
  if (p.axis === 'pyramid') {
    const k = Math.min(1, Math.max(Math.abs(x - p.cx), Math.abs(z - p.cz)) / p.half);
    return p.y0 + (p.y1 - p.y0) * (1 - k);
  }
  return p.y ?? 0;
}

export function getGroundHeight(x, y, z, platforms = PLATFORMS) {
  let best = 0;
  const list = platforms.length > 24
    ? (platformGrid(platforms).get(Math.floor(x / PLATFORM_CELL) * 4096 + Math.floor(z / PLATFORM_CELL)) || [])
    : platforms;
  for (const p of list) {
    if (x < p.minX - PLATFORM_PAD || x > p.maxX + PLATFORM_PAD || z < p.minZ - PLATFORM_PAD || z > p.maxZ + PLATFORM_PAD) continue;
    const py = platformHeightAt(p, x, z);
    if (py <= y + 1.6 && py > best) best = py;
  }
  return best;
}

// Collider and door caches keyed by building object (custom arrays in tests get their own entries).
const COLLIDER_CACHE = new WeakMap();
const DOOR_CACHE = new WeakMap();

function collidersCached(b) {
  let c = COLLIDER_CACHE.get(b);
  if (!c || c.facing !== b.facing) {
    c = { facing: b.facing, boxes: buildingColliders(b) };
    COLLIDER_CACHE.set(b, c);
  }
  return c.boxes;
}

function doorPointCached(b) {
  let c = DOOR_CACHE.get(b);
  if (!c || c.facing !== b.facing) {
    c = { facing: b.facing, ...doorPoint(b, 1.4) };
    DOOR_CACHE.set(b, c);
  }
  return c;
}

function resolveSingleBuilding(rx, rz, radius, b, y, solidEnterable) {
  if (b.h && y >= b.h - 1.2) return MISS;
  if (((b.enterable && !b.doorEnterable) || b.bays) && !solidEnterable) {
    let hit = false;
    for (const w of collidersCached(b)) {
      const r = pushCircleOutBox(rx, rz, radius, w.minX, w.maxX, w.minZ, w.maxZ);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
    return hit ? { x: rx, z: rz, hit } : MISS;
  }
  return pushCircleOutBox(rx, rz, radius, b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2);
}

/**
 * Xử lý va chạm giữa người chơi/xe và các tòa nhà.
 * Tự động dùng lưới băm không gian 40m khi truyền `BUILDINGS` mặc định, rơi về duyệt tuyến tính khi truyền mảng tùy biến.
 */
export function resolveBuildingCollisions(x, z, radius, buildings = BUILDINGS, y = 0, { allowWater = false, solidEnterable = false } = {}) {
  let rx = x;
  let rz = z;
  let hit = false;

  if (buildings === BUILDINGS || buildings.length >= 100) {
    const index = getSpatialIndex(buildings);
    const pad = Math.max(0, radius) + 1.5;
    const minCx = Math.floor((rx - pad) / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((rx + pad) / SPATIAL_CELL_SIZE);
    const minCz = Math.floor((rz - pad) / SPATIAL_CELL_SIZE);
    const maxCz = Math.floor((rz + pad) / SPATIAL_CELL_SIZE);
    const stamp = nextSpatialStamp(index);
    const candidates = SHARED_CANDIDATES;
    candidates.length = 0;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = index.buildingGrid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (index.seen[idx] === stamp) continue;
          index.seen[idx] = stamp;
          candidates.push(idx);
        }
      }
    }

    if (candidates.length > 1) candidates.sort((a, b) => a - b);
    for (let i = 0; i < candidates.length; i++) {
      const r = resolveSingleBuilding(rx, rz, radius, buildings[candidates[i]], y, solidEnterable);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
  } else {
    for (const b of buildings) {
      const r = resolveSingleBuilding(rx, rz, radius, b, y, solidEnterable);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
  }

  if (buildings === BUILDINGS || buildings.length >= 100) {
    const vr = resolveVietnamCollisions(rx, rz, radius, y);
    if (vr.hit) { rx = vr.x; rz = vr.z; hit = true; }
  }

  const clamped = clampToWorld(rx, rz, radius, { allowWater });
  return { x: clamped.x, z: clamped.z, hit };
}

/** Trả về tòa nhà `enterable: true` mà người chơi đang đứng bên trong, hoặc null. */
export function findInteriorBuilding(x, z, y = 0, buildings = BUILDINGS) {
  if (y > 6) return null;
  if (buildings === BUILDINGS || buildings.length >= 100) {
    const index = getSpatialIndex(buildings);
    const bucket = index.buildingGrid.get(cellKey(Math.floor(x / SPATIAL_CELL_SIZE), Math.floor(z / SPATIAL_CELL_SIZE)));
    if (!bucket) return null;
    for (let i = 0; i < bucket.length; i++) {
      const b = buildings[bucket[i]];
      if (!b.enterable) continue;
      if (x >= b.x - b.w / 2 && x <= b.x + b.w / 2 && z >= b.z - b.d / 2 && z <= b.z + b.d / 2) {
        return b;
      }
    }
    return null;
  }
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

  if (buildings === BUILDINGS || buildings.length >= 100) {
    const index = getSpatialIndex(buildings);
    const minCx = Math.floor((px - 5.6) / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((px + 5.6) / SPATIAL_CELL_SIZE);
    const minCz = Math.floor((pz - 5.6) / SPATIAL_CELL_SIZE);
    const maxCz = Math.floor((pz + 5.6) / SPATIAL_CELL_SIZE);
    let bestIdx = Infinity;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = index.doorGrid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          const b = buildings[idx];
          const door = doorPointCached(b);
          const d = Math.hypot(door.x - px, door.z - pz);
          if (d <= 5.5 && (d < bestD || (d === bestD && idx < bestIdx))) {
            bestD = d;
            bestIdx = idx;
            best = b;
          }
        }
      }
    }
    return best;
  }

  for (const b of buildings) {
    if (!b.doorEnterable) continue;
    const door = doorPointCached(b);
    const d = Math.hypot(door.x - px, door.z - pz);
    if (d <= 5.5 && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Cập nhật chuyển động đi bộ XZ + nhảy Y (hỗ trợ buff tốc độ/nhảy, cầu thang và nội thất). */
/**
 * V_39: how hard a move input pushes, 0..1, from its length (keys give 1, the touch stick 0..1).
 * Below `dead` nothing moves (a resting thumb), then a gentle walk from `min` up to full speed at
 * `full`. Before V_39 any push past 5% walked at full speed, so the stick felt like an on/off switch.
 */
export const STICK_RESPONSE = { dead: 0.12, full: 0.6, min: 0.3 };
export function stickThrottle(mag, rules = STICK_RESPONSE) {
  if (!(mag > rules.dead)) return 0;
  const t = Math.min(1, (mag - rules.dead) / (rules.full - rules.dead));
  return rules.min + (1 - rules.min) * t;
}

const moveOf = (v) => (Number.isFinite(v) ? v : 0);

export function stepPlayer(player, input, dt, buildings = BUILDINGS, platforms = PLATFORMS) {
  const step = clampDt(dt, 0.05);
  const speedMul = input.speedMul || 1;
  const jumpMul = input.jumpMul || 1;
  const wasSwimming = Boolean(player.swimming);
  const swimMul = wasSwimming ? PLAYER_RULES.swimSpeedMul : 1;
  let vy = player.vy || 0;
  let y = player.y || 0;
  // Parachute: open on a long fall, glide at a gentle speed until the feet touch something.
  const floorHere = getGroundHeight(player.x, y, player.z, platforms);
  let parachute = Boolean(player.parachute)
    || (!wasSwimming && vy < -PLAYER_RULES.parachuteOpenFallSpeed && y - floorHere > PLAYER_RULES.parachuteOpenHeight);
  const speed = parachute
    ? PLAYER_RULES.parachuteGlideSpeed
    : (input.sprint ? PLAYER_RULES.sprintSpeed : PLAYER_RULES.walkSpeed) * speedMul * swimMul;

  const sinY = Math.sin(input.cameraYaw || 0);
  const cosY = Math.cos(input.cameraYaw || 0);
  let mx = -sinY * (input.forward || 0) + cosY * (input.right || 0);
  let mz = -cosY * (input.forward || 0) - sinY * (input.right || 0);
  const mag = Math.hypot(mx, mz);

  let moving = false;
  let yaw = player.yaw;
  const throttle = stickThrottle(mag);
  if (throttle > 0) {
    mx = (mx / mag) * throttle;
    mz = (mz / mag) * throttle;
    moving = true;
    yaw = lerpAngle(yaw, Math.atan2(mx, mz), Math.min(1, step * 12));
  } else {
    mx = 0;
    mz = 0;
  }
  // V_89: legs reach their speed (and stop) within a tenth of a second instead of in one frame, and turn slowly in the air.
  const eased = ease(player.grounded === false && !wasSwimming ? STEPS.air : STEPS.ground, step);
  const vx = moveOf(player.vx) + (mx * speed - moveOf(player.vx)) * eased;
  const vz = moveOf(player.vz) + (mz * speed - moveOf(player.vz)) * eased;

  const allowSwim = Boolean(input.allowSwim);
  const col = resolveBuildingCollisions(player.x + vx * step, player.z + vz * step, PLAYER_RULES.radius, buildings, y, { allowWater: allowSwim });
  const floorY = getGroundHeight(col.x, y, col.z, platforms);
  // Bơi: ở biển mở, không đứng trên sàn/cầu nào, và đã chạm mặt nước.
  const overOcean = allowSwim && floorY <= 0.01 && isOceanSwimPoint(col.x, col.z);
  const grounded = y <= floorY + 0.15 && vy <= 0.01;
  let jumped = false;
  const leap = stepJump(player.leap, { held: Boolean(input.jump), grounded, dt: step });
  if (leap.jump && !(overOcean && wasSwimming)) {
    vy = PLAYER_RULES.jumpVel * jumpMul;
    jumped = true;
  }
  if (parachute) {
    // Under the canopy the fall eases to a steady, gentle sink instead of speeding up.
    const sink = input.dive ? PLAYER_RULES.parachuteDiveFallSpeed : PLAYER_RULES.parachuteFallSpeed;
    vy += (-sink - vy) * Math.min(1, step * 6);
  } else {
    vy -= PLAYER_RULES.gravity * step;
  }
  y += vy * step;
  if (y <= floorY) {
    y = floorY;
    vy = 0;
    parachute = false;
  }
  const swimming = overOcean && y <= 0.05;

  return {
    ...player,
    x: col.x,
    y,
    z: col.z,
    vy,
    yaw,
    moving,
    speed: moving ? speed * throttle : 0,
    vx,
    vz,
    leap: leap.st,
    grounded: y <= floorY + 0.18 && vy <= 0.1,
    jumped,
    swimming,
    parachute,
  };
}

/**
 * Vật lý phương tiện Mèowami: ô tô, xe buýt, mô tô, ca nô/du thuyền/thuyền quạt, trực thăng và máy bay.
 * Hỗ trợ đầy đủ Nitro (`input.nitro`) và Drift (`input.drift`), tương thích ngược hoàn toàn khi bỏ qua.
 */
/**
 * V_39 driving feel. A ground car turns harder as it gets going (full by 6 m/s) and then a bit less
 * near top speed (down to `highMul` at its max speed and past it on nitro), so the motorway is not
 * twitchy while corners in town stay tight. A drift still multiplies on top.
 */
export const STEER_FEEL = { fullAt: 6, easeFrom: 0.5, highMul: 0.7, rise: 7, fall: 11 };
export function steerGrip(speedAbs, maxSpeed = 26, rules = STEER_FEEL) {
  const low = Math.min(1, speedAbs / rules.fullAt);
  const from = maxSpeed * rules.easeFrom;
  const t = Math.max(0, Math.min(1, (speedAbs - from) / Math.max(1, maxSpeed - from)));
  return low * (1 - (1 - rules.highMul) * t);
}

/**
 * V_39: the steering the car sees eases toward the input (`rise` per second toward a wider lock,
 * `fall` per second back to centre or across). Keys and the touch arrows are all-or-nothing, so
 * without this a tap snapped the wheel to full lock in one frame.
 */
export function smoothSteer(current, target, dt, rules = STEER_FEEL) {
  const c = Number.isFinite(current) ? current : 0;
  const t = Math.max(-1, Math.min(1, Number.isFinite(target) ? target : 0));
  const widening = Math.abs(t) > Math.abs(c) && Math.sign(t) !== -Math.sign(c);
  const rate = (widening ? rules.rise : rules.fall) * Math.max(0, dt);
  const d = t - c;
  return Math.abs(d) <= rate ? t : c + Math.sign(d) * rate;
}

/** V_53: m/s² a car above its top speed (nitro released) slows back to it. */
export const NITRO_TAIL_DECEL = 9;

export function stepVehicle(car, input = {}, dt = 0.016, buildings = BUILDINGS) {
  return { ...car, ...moveVehicle(car, input, dt, buildings) };
}

/** V_92: the same step, only the fields that change. Traffic uses it: copying 54 whole cars a frame was 3 MB of garbage a second. */
export function moveVehicle(car, input = {}, dt = 0.016, buildings = BUILDINGS) {
  const step = clampDt(dt, 0.05);
  const kind = car.kind || 'car';
  const isGround = kind !== 'heli' && kind !== 'plane' && kind !== 'boat';

  let speed = car.speed || 0;
  let y = car.y || 0;
  let nitro = Math.max(0, Math.min(100, car.nitro ?? 100));

  const throttle = input.throttle || 0;
  const minNitroToBoost = car.boosting ? 1 : 15;
  const wantsBoost = typeof input.nitro === 'boolean' ? input.nitro : false;
  const boosting = wantsBoost && nitro > minNitroToBoost && (Math.abs(speed) > 1 || throttle > 0.05);
  // V_89: a slide that has begun holds down to 3 m/s. With the brake it is a handbrake turn.
  const drifting = Boolean(input.drift) && isGround && Math.abs(speed) > (car.drifting ? 3 : 6);
  const swing = Boolean(input.drift) && isGround && throttle < -0.05 && speed > (car.swing ? HANDBRAKE.minSpeed : 6);

  const legacyBoost = typeof input.nitro === 'boolean' ? false : Boolean(input.boost);
  // V_82: the drift boost (`input.push`, 1 = none) lifts the top speed like nitro does. The stronger one counts, never both.
  const push = isGround ? Math.max(1, Number(input.push) || 1) : 1;
  const maxSpdMul = Math.max(push, boosting ? 1.45 : (legacyBoost ? 1.28 : 1));
  const accelMul = Math.max(push > 1 ? BOOST.accel : 1, boosting ? 1.8 : (legacyBoost ? 1.35 : 1));
  const maxSpd = (car.maxSpeed || 26) * maxSpdMul;
  const accel = (car.accel || 22) * accelMul;

  if (boosting) {
    nitro = Math.max(0, nitro - 28 * (car.nitroUse || 1) * step);
  } else {
    const rechargeRate = drifting ? 24 : 12;
    nitro = Math.min(100, nitro + rechargeRate * step);
  }

  if (swing) {
    speed = Math.max(HANDBRAKE.minSpeed, speed - HANDBRAKE.brake * step);
  } else if (throttle > 0.05) {
    speed += accel * throttle * step;
  } else if (throttle < -0.05) {
    speed += accel * 0.85 * throttle * step;
  } else if ((boosting || push > 1) && speed >= 0) {
    speed += accel * 0.65 * step;
  } else {
    const drag = Math.min(Math.abs(speed), (kind === 'boat' ? 8 : kind === 'plane' ? 5 : 14) * step);
    speed -= Math.sign(speed) * drag;
  }

  if (drifting) {
    speed *= Math.pow(0.985, step * 60);
  }

  if (input.handbrake && kind !== 'heli' && kind !== 'plane') {
    const brake = Math.min(Math.abs(speed), 34 * step);
    speed -= Math.sign(speed) * brake;
  }

  // V_53: past the cap (nitro just released) the speed eases down instead of snapping,
  // so the boost tails off and the drop never reads as a crash.
  const prevSpeed = Number(car.speed) || 0;
  const capHi = prevSpeed > maxSpd ? Math.max(maxSpd, prevSpeed - NITRO_TAIL_DECEL * step) : maxSpd;
  speed = Math.max(-maxSpd * 0.45, Math.min(capHi, speed));

  let yaw = car.yaw || 0;
  if (kind === 'heli') {
    yaw += (input.steer || 0) * (car.turnSpeed || 2.2) * step;
    const climb = input.climb || 0;
    // V_18: roofs (and the hotel deck) are a floor too, so the helicopter can land up there.
    const floor = getGroundHeight(car.x, y, car.z);
    y = Math.max(floor, Math.min(54, y + climb * 16 * step));
    if (y < floor + 0.4 && Math.abs(speed) > 2) speed *= Math.pow(0.85, step * 60);
  } else if (kind === 'plane') {
    if (Math.abs(speed) > 2) {
      yaw += (input.steer || 0) * (car.turnSpeed || 1.75) * Math.min(1, Math.abs(speed) / 14) * step;
    }
    const climb = input.climb || 0;
    if (Math.abs(speed) > 12 || y > 0.5) {
      y = Math.max(getGroundHeight(car.x, y, car.z), Math.min(62, y + climb * 18 * step));
    }
  } else if (Math.abs(speed) > 0.4) {
    const dir = speed >= 0 ? 1 : -1;
    const grip = steerGrip(Math.abs(speed), car.maxSpeed || 26);
    const speedFactor = swing ? Math.max(HANDBRAKE.grip, grip) : grip;
    const driftBoost = swing ? HANDBRAKE.turn : drifting ? 1.65 : (input.handbrake ? 1.35 : 1);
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
  if (kind === 'boat' && !car.airboat) {
    if (fx < WORLD.oceanStartX - 2) {
      fx = WORLD.oceanStartX - 2;
      hitWall = true;
    }
    // Ngăn ca nô & du thuyền trườn lên đảo Đôi Mèo Con, Bến Giải Trí và cầu cảng đất liền
    if (fx > WORLD.oceanStartX + 1.5 && !isWaterPoint(fx, fz)) {
      if (isWaterPoint(car.x, fz)) {
        fx = car.x;
      } else if (isWaterPoint(fx, car.z)) {
        fz = car.z;
      } else {
        fx = car.x;
        fz = car.z;
      }
      hitWall = true;
    }
  }
  // V_89: a wall slows and turns a car by how straight it is hit. Traffic keeps the plain stop: its own rules read it.
  let touch = Math.max(0, (car.touch || 0) - step);
  let scrape = false;
  if (hitWall && input.hardWalls) speed *= WALL.bounce;
  else if (hitWall) {
    const w = touchWall({ speed, yaw, touch }, fx - nx, fz - nz, step);
    ({ speed, yaw, touch, scrape } = w);
    hitWall = w.crash;
  } else if (!allowWater && !input.hardWalls && Math.hypot(fx - nx, fz - nz) > 1e-4) {
    // V_132: the shore and the end of the world hold a car too. It kept its full speed there, standing still. No dent: nothing to see.
    ({ speed, yaw, touch } = touchWall({ speed, yaw, touch }, fx - nx, fz - nz, step));
  }

  return {
    x: fx,
    y,
    z: fz,
    yaw,
    speed,
    hitWall,
    scrape,
    touch,
    nitro,
    boosting,
    drifting,
    swing,
  };
}

/**
 * V_82 (out of world3d.js): the height of a ground car over `floorY`: up a ramp, through the air, down again.
 * Returns { y, vy, grounded, fall } with `fall` the speed (m/s) of a landing in this frame, else 0.
 */
export function stepCarHeight(car, floorY, dt) {
  const prevY = car.y || 0;
  let vy = car.vy || 0;
  if (floorY > prevY + 0.02) {
    const climbRate = (floorY - prevY) / Math.max(dt, 0.016);
    return { y: floorY, vy: Math.min(18, Math.max(vy, climbRate * 0.94)), grounded: true, fall: 0 };
  }
  if (prevY > floorY + 0.08 || vy > 0.25) {
    vy -= 23 * dt;
    const y = prevY + vy * dt;
    return y <= floorY ? { y: floorY, vy: 0, grounded: true, fall: -vy } : { y, vy, grounded: false, fall: 0 };
  }
  return { y: floorY, vy: 0, grounded: true, fall: Math.max(0, -vy) }; // V_128: a last frame just over the ground is a landing too
}

/**
 * Where the follow camera sits for a vehicle: behind it (car.yaw + π), or in front of it in the
 * 'lookback' mode. The camera position is player + (sin, cos)(cameraYaw) * dist.
 */
export function vehicleCameraYaw(carYaw, mode) {
  return mode === 'lookback' ? carYaw : carYaw + Math.PI;
}

/**
 * Touch screens: a finger resting on the view must not freeze the follow camera for good
 * (iPad left it facing the car's nose). A drag that moved within `holdS` pauses it, and so does
 * a finger that has already dragged `travelPx` since it touched down, for as long as it stays down
 * (V_30: slow aiming drags send moves of 1 px or less, and the foot follow spun the view under them).
 */
export const FOLLOW_PAUSE_TRAVEL_PX = 4;
/**
 * V_39: after a touch look drag lifts, the follow camera waits this long before it starts turning
 * the view back behind the player. It used to resume the same frame and undid most of a drag
 * within a second while running. `lastDragEndAt` is set only for drags that really moved.
 */
export const FOLLOW_RESUME_S = 2;
export function cameraFollowPaused({ dragging, touch, lastDragMoveAt, now, holdS = 1.2, dragTravel = 0, travelPx = FOLLOW_PAUSE_TRAVEL_PX, lastDragEndAt = null, resumeS = FOLLOW_RESUME_S }) {
  if (!dragging) return Boolean(touch) && lastDragEndAt != null && now - lastDragEndAt >= 0 && now - lastDragEndAt < resumeS;
  if (!touch) return true;
  if (dragTravel >= travelPx) return true;
  return lastDragMoveAt != null && now - lastDragMoveAt < holdS;
}

export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function findNearestCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius, py = 0) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    if (car.remoteDriverId) continue; // Không cướp xe bạn đang lái (hãy ngồi ghế phụ!)
    if (Array.isArray(car.seatsState) && car.seatsState[0] != null) continue;
    if (Math.abs((car.y || 0) - py) > 4.5) continue;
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
  const y = plainSeatY(spec);
  return [
    { role: 'driver', x: 0.45, y, z: 0.15 },
    { role: 'passenger', x: -0.45, y, z: 0.15 },
  ];
}

const plainSeatY = (spec) => (spec?.kind === 'plane' ? 1.15 : spec?.kind === 'heli' ? 0.85 : spec?.kind === 'bike' ? 0.65 : spec?.convertible ? 0.5 : 0.4);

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
  // V_92: reads the seat where it is. A copy of every seat of every car, each frame, was only read once.
  const seats = Array.isArray(car?.seats) && car.seats.length ? car.seats : null;
  const idx = Math.max(0, Math.min((seats ? seats.length : 2) - 1, Number(seatIndex) || 0));
  const seat = seats ? seats[idx] : null;
  const yaw = car?.yaw || 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const sx = seat ? seat.x || 0 : idx ? -0.45 : 0.45;
  const sy = seat ? seat.y || 0 : plainSeatY(car);
  const sz = seat ? seat.z || 0 : 0.15;
  return {
    x: (car?.x || 0) + sx * cos + sz * sin,
    y: (car?.y || 0) + sy,
    z: (car?.z || 0) - sx * sin + sz * cos,
    yaw,
  };
}

export function findNearestBoardableCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius + 1.5, py = 0) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    if (Math.abs((car.y || 0) - py) > 4.5) continue;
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

/**
 * Goal pointer (V_13): the active task target, else the nearest unlocked prize still to find.
 * Returns null when there is nothing to point at.
 */
export function pickGoal(prizes = [], activeTask = null, px = 0, pz = 0) {
  if (activeTask?.target && Number.isFinite(activeTask.target.x)) {
    return { kind: 'task', emoji: '🎯', x: activeTask.target.x, z: activeTask.target.z };
  }
  let best = null;
  for (const p of prizes) {
    if (p.collected || !isPrizeUnlocked(p, prizes)) continue;
    const d = Math.hypot(p.x - px, p.z - pz);
    if (!best || d < best.d) best = { kind: 'prize', emoji: p.reward?.emoji || '🎁', x: p.x, z: p.z, d };
  }
  if (!best) return null;
  const { d, ...goal } = best;
  return goal;
}

/** Direction to (dx, dz) as degrees clockwise from "straight ahead" for a camera at `cameraYaw`. */
export function goalBearingDeg(dx, dz, cameraYaw = 0) {
  const rx = Math.cos(cameraYaw);
  const rz = -Math.sin(cameraYaw);
  const fx = -Math.sin(cameraYaw);
  const fz = -Math.cos(cameraYaw);
  return (Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) * 180) / Math.PI;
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
  const timer = wanted.timer - clampDt(dt, Infinity);
  if (timer <= 0) {
    const nextStars = wanted.stars - 1;
    return { stars: nextStars, timer: nextStars > 0 ? PLAYER_RULES.wantedDecaySec * 0.6 : 0 };
  }
  return { stars: wanted.stars, timer };
}

export function addWantedStar(wanted, maxStars = 5) { // V_59: 5 stars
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
  // V_62: a wallet that is not a number buys nothing (NaN < p is false, so it used to "pay").
  if (!Number.isFinite(balance) || balance < p) return { ok: false, balance };
  return { ok: true, balance: balance - p };
}

/** V_31: a saved wallet that is not a finite number of 0 or more (a string, NaN, a hand edit) starts over. */
export function cleanCash(raw) {
  const n = typeof raw === 'number' ? raw : NaN;
  return Number.isFinite(n) && n >= 0 && n <= CASH_MAX ? Math.floor(n) : PLAYER_RULES.startingCash;
}

/** V_62: the wallet's ceiling, so it never reaches Infinity (saved as null, which reset it). */
export const CASH_MAX = 1e12;

export function earnCash(balance, amount) {
  const b = Number.isFinite(balance) ? balance : 0;
  const a = Math.max(0, Number(amount) || 0);
  return Math.min(CASH_MAX, Math.max(0, b + (Number.isFinite(a) ? a : 0)));
}

/** V_62: a frame time that is a finite number in [0, max] (NaN and negative times count as 0). */
export function clampDt(dt, max = 0.05) {
  return Number.isFinite(dt) && dt > 0 ? Math.min(dt, max) : 0;
}

// V_32: room codes live with the other co-op trust rules (one source of truth).
export { normalizeRoomCode, generateRoomCode } from './world3d-mp-logic.js?v=137';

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


// === TÀI XẾ NPC: xe AI có người lái, bị "mời" ra khi người chơi cướp lái ===

const DRIVERLESS_KINDS = new Set(['boat', 'plane', 'heli']);

/**
 * Every ground vehicle that drives a route has an NPC at the wheel (boats and aircraft stay empty).
 * V_18: `car.ai` alone decides it. The bus, buggy, jeep, GT and limo are `parked` in their spec
 * but still drive a route (EXTRA_AI_ROUTES), and the old `parked` check left them driverless.
 */
export function vehicleGetsNpcDriver(car) {
  if (!car || !car.ai) return false;
  return !DRIVERLESS_KINDS.has(car.kind);
}

/** V_18: a ground car you leave somewhere gets taken by an NPC after it sat there for `idleS`. */
export const ABANDONED_CAR_RULES = {
  idleS: 120,       // two minutes standing still
  minMoved: 6,      // metres from its starting spot (cars still at their default spot are never taken)
  playerDist: 20,   // only while you are this far away
  maxY: 0.5,        // not a car stuck up on a roof or a ramp
};

/** Can an NPC take this car right now? (`playerDist` = metres from the local player.) */
export function canNpcTakeCar(car, playerDist, rules = ABANDONED_CAR_RULES) {
  if (!car || car.ai || DRIVERLESS_KINDS.has(car.kind)) return false;
  if (car.npcDriver || car.remoteDriverId) return false;
  if (Array.isArray(car.seatsState) && car.seatsState.some((o) => o != null)) return false;
  if ((car.y || 0) > rules.maxY) return false;
  if (!(playerDist >= rules.playerDist)) return false;
  if (car.homeLoop) return true; // it was street traffic to begin with
  const hx = car.homeX ?? car.x;
  const hz = car.homeZ ?? car.z;
  return Math.hypot(car.x - hx, car.z - hz) > rules.minMoved;
}

/** Count how long a car has sat abandoned; `takeOver` turns true once it waited long enough. */
export function stepAbandonedCar(idleS, car, dt, playerDist, rules = ABANDONED_CAR_RULES) {
  if (!canNpcTakeCar(car, playerDist, rules)) return { idle: 0, takeOver: false };
  const idle = (idleS || 0) + Math.max(0, dt);
  return { idle, takeOver: idle >= rules.idleS };
}

export const EJECT_TIMELINE = { tumble: 0.75, getUp: 1.35, angry: 3.1, walk: 9.2, fade: 10.2 };

/**
 * Tạo trạng thái tài xế bị đá văng ra phía cửa lái (bên trái xe), bay vòng cung rồi đứng dậy.
 * Trả về vị trí bắt đầu (ở ghế lái), vận tốc bay và hướng bỏ đi (ra xa xe).
 */
export function createEjectedDriver(car, seed = 0) {
  const yaw = car?.yaw || 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const seat = getSeatWorldPos(car, 0);
  // Bên trái xe (cùng phía cửa lái mà người chơi bước ra). V_62: bên trái là +x cục bộ = (cos, -sin).
  const sideX = cos;
  const sideZ = -sin;
  const jitter = ((seed * 9301 + 49297) % 233280) / 233280 - 0.5;
  const walkYaw = Math.atan2(sideX, sideZ) + jitter * 0.9;
  return {
    t: 0,
    phase: 'tumble',
    x: seat.x,
    y: Math.max(seat.y, (car?.y || 0) + 0.6),
    z: seat.z,
    vx: sideX * 5.2,
    vy: 4.6,
    vz: sideZ * 5.2,
    spin: 0,
    yaw: walkYaw,
    walkYaw,
    opacity: 1,
    done: false,
  };
}

/** Bước mô phỏng thuần cho tài xế bị đá ra: bay → đứng dậy → giơ nắm đấm → bỏ đi → mờ dần. */
export function stepEjectedDriver(state, dt, groundY = 0) {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const s = { ...state, t: state.t + step };
  const T = EJECT_TIMELINE;
  if (s.t < T.tumble) {
    s.phase = 'tumble';
    s.vy -= PLAYER_RULES.gravity * step;
    s.x += s.vx * step;
    s.y += s.vy * step;
    s.z += s.vz * step;
    s.spin += step * 11;
    if (s.y <= groundY) { s.y = groundY; s.vy = 0; s.vx *= 0.6; s.vz *= 0.6; }
  } else if (s.t < T.getUp) {
    s.phase = 'getUp';
    s.y = groundY;
    s.spin = 0;
  } else if (s.t < T.angry) {
    s.phase = 'angry';
    s.y = groundY;
  } else if (s.t < T.fade) {
    s.phase = 'walk';
    s.y = groundY;
    s.yaw = s.walkYaw;
    s.x += Math.sin(s.walkYaw) * 3.4 * step;
    s.z += Math.cos(s.walkYaw) * 3.4 * step;
    s.opacity = s.t < T.walk ? 1 : Math.max(0, 1 - (s.t - T.walk) / (T.fade - T.walk));
  } else {
    s.phase = 'done';
    s.opacity = 0;
    s.done = true;
  }
  return s;
}

// === ZOOM CAMERA: lăn chuột / chụm hai ngón ===

export const CAMERA_ZOOM = { min: 0.45, max: 2.2, step: 0.12 };

/**
 * Áp một nấc zoom (dir > 0 = lùi xa, dir < 0 = lại gần). Lại gần quá mức tối thiểu ở góc thứ ba
 * thì chuyển sang góc nhìn thứ nhất; lùi ra từ góc thứ nhất thì trở về góc thứ ba ở mức gần nhất.
 */
export function stepCameraZoom(zoom, dir, mode = 'normal', amount = 1) {
  const z = Number.isFinite(zoom) ? zoom : 1;
  const d = Math.sign(dir) * Math.max(0, amount);
  if (mode === 'firstperson') {
    if (d > 0) return { zoom: CAMERA_ZOOM.min, mode: 'normal' };
    return { zoom: z, mode };
  }
  const next = Math.max(CAMERA_ZOOM.min, Math.min(CAMERA_ZOOM.max, z * (1 + d * CAMERA_ZOOM.step)));
  if (d < 0 && z <= CAMERA_ZOOM.min + 1e-6) return { zoom: CAMERA_ZOOM.min, mode: 'firstperson' };
  return { zoom: next, mode };
}

/** Góc ngẩng cho phép theo chế độ camera (một nguồn duy nhất). Dương = camera ở trên, nhìn xuống. */
export function cameraPitchLimits(mode = 'normal', photoMode = false, { vehicle = false } = {}) {
  if (photoMode) return { min: -0.15, max: 1.25 };
  if (mode === 'firstperson') return { min: -1.25, max: 1.25 };
  // V_53: on foot the third-person camera may look up (negative pitch) to the top of a building.
  return { min: vehicle ? 0.14 : -0.85, max: 0.88 };
}

/**
 * V_53: looking up from third person puts the camera low behind the player: shorten its distance
 * so it stays `clear` metres above the floor the player stands on (never under a road or roof).
 */
export function lowPitchDist(dist, pitch, targetY, floorY = 0, clear = 0.45) {
  if (!(pitch < 0)) return dist;
  const room = targetY - floorY - clear;
  return Math.max(1.2, Math.min(dist, room / -Math.sin(pitch)));
}

/** Góc ngẩng khi vừa vào góc nhìn thứ nhất: gần ngang tầm mắt, hơi nhìn xuống. */
export const FIRST_PERSON_ENTRY_PITCH = 0.06;

/**
 * V_30: scoping from a third-person view switches to first person (free look, full pitch range)
 * and leaving the scope puts the old view back. `saved` is what to restore, or null.
 * Returns { mode, saved, pitch? (restore it), unscope? (the player changed the view while scoped) }.
 */
export function scopeViewStep({ scoped = false, mode = 'normal', pitch = 0.34, saved = null } = {}) {
  if (scoped && !saved) {
    if (mode === 'firstperson') return { mode, saved: { mode, keep: true } };
    return { mode: 'firstperson', saved: { mode, pitch } };
  }
  if (scoped && saved && mode !== 'firstperson') return { mode, saved: null, unscope: true };
  if (!scoped && saved) {
    if (saved.keep || mode !== 'firstperson') return { mode, saved: null };
    return { mode: saved.mode, saved: null, pitch: saved.pitch };
  }
  return { mode, saved };
}

/** Độ nhạy chuột: kéo (px) và khi khóa con trỏ ở góc nhìn thứ nhất (movementX/Y). */
export const LOOK_SENSITIVITY = { dragYaw: 0.0065, dragPitch: 0.0045, lockYaw: 0.0026, lockPitch: 0.0022, maxLockDelta: 300 };

/**
 * Xoay camera theo độ dời chuột (dx, dy pixel). `locked` = đang khóa con trỏ (chuột tự do xoay).
 * Trả về { yaw, pitch } đã kẹp theo cameraPitchLimits.
 */
export function applyLookDelta({ yaw = 0, pitch = 0.34, dx = 0, dy = 0, mode = 'normal', photoMode = false, locked = false, vehicle = false, checked = false } = {}) {
  const sy = locked ? LOOK_SENSITIVITY.lockYaw : LOOK_SENSITIVITY.dragYaw;
  const sp = locked ? LOOK_SENSITIVITY.lockPitch : LOOK_SENSITIVITY.dragPitch;
  const lim = cameraPitchLimits(mode, photoMode, { vehicle });
  let ddx = Number.isFinite(dx) ? dx : 0;
  let ddy = Number.isFinite(dy) ? dy : 0;
  // Browsers sometimes report one huge jump right after the pointer locks: drop it. `checked`: lockMove (V_100) already did.
  if (locked && !checked && (Math.abs(ddx) > LOOK_SENSITIVITY.maxLockDelta || Math.abs(ddy) > LOOK_SENSITIVITY.maxLockDelta)) { ddx = 0; ddy = 0; }
  return {
    yaw: yaw - ddx * sy,
    pitch: Math.max(lim.min, Math.min(lim.max, pitch + ddy * sp)),
  };
}

/** Hướng nhìn (vector đơn vị) của góc nhìn thứ nhất từ yaw/pitch camera: camera nhìn ngược phía offset. */
export function firstPersonLookDir(yaw = 0, pitch = 0) {
  return { x: -Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
}

/**
 * Một nguồn duy nhất cho khoảng cách, độ cao nhìn và góc ngẩng của camera góc thứ ba/thứ nhất.
 * `zoom` nhân vào khoảng cách ở ngoài trời (không áp cho chế độ chụp ảnh, góc thứ nhất hay trong nhà).
 */
/** Camera inside a door-building room (the room box is about 14 x 12 m, 5.4 m high). */
export const INDOOR_CAMERA = {
  dist: 6.4, minPitch: 0.5, maxPitch: 0.78, maxY: 5.1,
  // Enter a little way into the room, so the camera has space behind the player.
  spawnZ: 1.0,
  // Portrait phones see a narrow slice of the room: widen the view.
  portraitFovBoost: 12,
  // V_63: the line from the camera to the worker passes at least this far (m) from the player,
  // so the player's body never hides the worker; the camera turns around the worker at most maxTurn.
  workerClearM: 0.8,
  maxTurn: 0.7,
};

/**
 * V_63: in a room, turn the camera around the worker (in the floor plane, same distance) when the
 * player stands on the line from it to the worker, until that line clears the player by `clear`.
 * Returns the camera's new x, z, how far it moved (0 when nothing hides the worker) and the side
 * it turned to; pass that back as `prefer` so a player crossing the line never swings it across.
 */
export function roomViewClear(cam, player, target, { clear = INDOOR_CAMERA.workerClearM, maxTurn = INDOOR_CAMERA.maxTurn, prefer = 0 } = {}) {
  const keep = { x: cam.x, z: cam.z, shift: 0, sign: 0 };
  if (!target || !player) return keep;
  const ax = cam.x - target.x;
  const az = cam.z - target.z;
  const len = Math.hypot(ax, az);
  if (!(len > 1e-6)) return keep;
  const px = player.x - target.x;
  const pz = player.z - target.z;
  const rp = Math.hypot(px, pz);
  const along = (px * ax + pz * az) / len; // from the worker toward the camera
  if (rp <= clear || along <= 0 || along >= len) return keep; // at the worker, beside or behind it, or behind the camera
  const side = (pz * ax - px * az) / len; // along n (u turned +90°)
  const thetaC = Math.atan2(az, ax);
  const phiP = Math.atan2(pz, px);
  // Turn away from the side the player is on; when on the line, toward the room centre.
  if (Math.abs(side) >= clear) return keep;
  const sign = prefer === 1 || prefer === -1 ? prefer
    : side > 1e-6 ? -1 : side < -1e-6 ? 1 : ((-cam.x * az + cam.z * ax) > 0 ? -1 : 1);
  let turn = phiP + sign * Math.asin(clear / rp) - thetaC;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  turn = Math.max(-maxTurn, Math.min(maxTurn, turn));
  const th = thetaC + turn;
  const x = target.x + Math.cos(th) * len;
  const z = target.z + Math.sin(th) * len;
  return { x, z, shift: Math.hypot(x - cam.x, z - cam.z), sign };
}

export function computeCameraRig({
  photoMode = false, photoDist = 8.8, indoors = false, mode = 'normal',
  vehicleKind = null, pitch = 0.34, zoom = 1, focusY = 0, swimming = false,
} = {}) {
  const inVeh = Boolean(vehicleKind);
  let dist;
  if (photoMode) dist = photoDist;
  else if (mode === 'firstperson') dist = 0.25;
  else if (indoors) dist = INDOOR_CAMERA.dist;
  else {
    if (mode === 'scenic') dist = inVeh ? 24 : 17;
    else if (inVeh) {
      const base = vehicleKind === 'heli' || vehicleKind === 'plane' ? 18 : 13.5;
      dist = mode === 'wide' ? base * 1.32 : base;
    } else dist = mode === 'wide' ? 12.2 : 9.0;
    const z = Math.max(CAMERA_ZOOM.min, Math.min(CAMERA_ZOOM.max, Number.isFinite(zoom) ? zoom : 1));
    dist *= z;
  }
  let targetY = (indoors ? 1.9 : inVeh ? 2.2 : 2.3) + (focusY || 0);
  if (swimming && !inVeh) targetY -= PLAYER_RULES.swimSinkY * (mode === 'firstperson' ? 1 : 0.6);
  const outPitch = photoMode
    ? pitch
    : indoors
      // Rooms are small: look down from near the ceiling so the room shows around the player.
      ? Math.max(INDOOR_CAMERA.minPitch, Math.min(pitch, INDOOR_CAMERA.maxPitch))
      : mode === 'scenic'
        ? Math.min(0.88, pitch + 0.14)
        : mode === 'wide'
          ? Math.min(0.88, pitch + 0.08)
          : pitch;
  return { dist, targetY, pitch: outPitch };
}

/** True when (x, y, z) sits inside a solid building's footprint and below its roof. */
export function isPointInsideBuilding(x, y, z, buildings = BUILDINGS) {
  return resolveBuildingCollisions(x, z, 0.35, buildings, y, { allowWater: true, solidEnterable: true }).hit;
}

// ---------- V_14 co-op body poses ----------
// One pose table for the local player and for co-op friends, so both show the same stroke and grip.

/** Which body pose a co-op friend shows. A seat wins, then the parachute, then swimming. */
export function remotePose(st) {
  if (st?.inCarId) return 'seat';
  if (st?.parachute) return 'chute';
  if (st?.swimming) return 'swim';
  if (st?.roomPose === 'sit' || st?.roomPose === 'sleep') return st.roomPose;
  return 'walk';
}

/** Front crawl: arms windmill out of phase, legs flutter, the body sits low and bobs. Radians and metres. */
export function swimPose(t, moving) {
  const rate = moving ? 6.5 : 2.4;
  return {
    sinkY: -PLAYER_RULES.swimSinkY + Math.sin(t * 2.6) * 0.07,
    armL: moving ? Math.sin(t * rate) * 2.4 - 0.6 : -1.3 + Math.sin(t * rate) * 0.35,
    armR: moving ? Math.sin(t * rate + Math.PI) * 2.4 - 0.6 : -1.3 + Math.sin(t * rate + Math.PI) * 0.35,
    legL: Math.sin(t * rate * 1.8) * 0.45,
    legR: -Math.sin(t * rate * 1.8) * 0.45,
  };
}

/** Gliding: both hands up on the risers, legs dangling. */
export function chutePose(t) {
  const dangle = Math.sin(t * 3) * 0.25;
  return { armL: Math.PI, armR: Math.PI, legL: dangle, legR: -dangle };
}

// ---------- V_15 goal chip label ----------

const GOAL_DIRECTIONS = [
  'phía trước', 'phía trước bên phải', 'bên phải', 'phía sau bên phải',
  'phía sau', 'phía sau bên trái', 'bên trái', 'phía trước bên trái',
];

/** Camera-relative bearing (0° ahead, +90° right) to one of 8 Vietnamese direction words. */
export function goalDirectionWord(bearingDeg) {
  const deg = ((bearingDeg % 360) + 360) % 360;
  return GOAL_DIRECTIONS[Math.round(deg / 45) % 8];
}

/** Screen-reader label for the goal chip: what, which way, how far. */
export function goalAriaLabel(goal) {
  const what = goal.kind === 'task' ? 'Nhiệm vụ' : 'Phần thưởng';
  return `${what} ở ${goalDirectionWord(goal.bearing)}, cách ${goal.dist} mét`;
}

/**
 * V_21: how far a knee bends for a given hip swing (radians, + = leg back).
 * A leg swung back bends its knee (heel up). A leg swung far forward (sitting,
 * driving) bends until the shin hangs straight down; a small forward step stays
 * nearly straight. The rule is continuous, so poses blend without a pop.
 */
export function kneeBend(legRot) {
  if (!Number.isFinite(legRot)) return 0;
  if (legRot >= 0) return Math.min(1.2, legRot * 0.9);
  const f = -legRot;
  const t = Math.max(0, Math.min(1, (f - 0.6) / 0.4));
  return Math.min(Math.PI / 2, f * (0.3 + 0.7 * t));
}

/**
 * V_21: where a lying body's root (its feet) goes so the head rests on the pillow.
 * The body lies on its back with its head toward -yaw; the head centre is `headY`
 * from the root, and the back is `backHalf` below the root's height.
 */
export const LIE_FIT = { scale: 0.8, headY: 2.22, headHalf: 0.51, boardGap: 0.1, backHalf: 0.26, mattressTop: 0.65, legs: 0, feetReach: 0.85 };
export function lyingRoot(spot) {
  const k = LIE_FIT.scale; // a sleeping body is drawn at 80% so it fits a 2.2 m bed
  const f = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
  // The pillow sits 0.3 m from the bed's head end; the top of the head stops at the headboard.
  const shift = Number.isFinite(spot?.hx) ? LIE_FIT.headHalf * k + LIE_FIT.boardGap - 0.3 : 0;
  const hx = (Number.isFinite(spot?.hx) ? spot.hx : spot.x) + f[0] * shift;
  const hz = (Number.isFinite(spot?.hz) ? spot.hz : spot.z) + f[1] * shift;
  // Legs lie flat along the mattress: the feet end `feetReach` past the hip.
  const feet = (LIE_FIT.headY - 0.85 + LIE_FIT.feetReach) * k;
  return {
    x: hx + f[0] * LIE_FIT.headY * k,
    z: hz + f[1] * LIE_FIT.headY * k,
    y: LIE_FIT.mattressTop + LIE_FIT.backHalf * k,
    scale: k,
    head: { x: hx, z: hz },
    feet: { x: hx + f[0] * feet, z: hz + f[1] * feet },
  };
}

/** V_21: root height that puts a seated body's thighs on a seat of height `seatY`. */
export const SEAT_FIT = { hipY: 0.85, thighHalf: 0.14, back: 0.08 };
export function seatedRootY(seatY, thighHalf = SEAT_FIT.thighHalf) {
  return seatY - (SEAT_FIT.hipY - thighHalf);
}

/**
 * V_44: speed feel. Land vehicles and boats widen the view and pull the camera back as they near
 * top speed (smoothstep from `from` to full at top speed); nitro adds its own kick on top.
 */
export const SPEED_FEEL = { from: 0.4, fov: 7, dist: 1.8, nitroFov: 6, maxFov: 14 };
export function speedFeel(speedAbs, maxSpeed, { boosting = false, reducedMotion = false } = {}, rules = SPEED_FEEL) {
  const top = Number.isFinite(maxSpeed) && maxSpeed > 0 ? maxSpeed : 26;
  const s = Number.isFinite(speedAbs) ? Math.abs(speedAbs) : 0;
  const t = Math.max(0, Math.min(1, (s / top - rules.from) / (1 - rules.from)));
  const k = t * t * (3 - 2 * t);
  const motion = reducedMotion ? 0.35 : 1;
  const fov = Math.min(rules.maxFov, (rules.fov * k + (boosting ? rules.nitroFov : 0)) * motion);
  return { fov, dist: rules.dist * k * motion, t: k };
}

// ---------- V_46 daily gift ----------
/**
 * The first open of the world on a new calendar day (the phone's own time zone) pays cash that
 * grows with consecutive days: 100, 150, 200, 250, then 300 a day. Missing a day restarts at 100.
 */
export const DAILY_GIFT = { base: 100, step: 50, maxDays: 5 };

/** 'YYYY-MM-DD' in the device's local time zone. */
export function localDayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Whole days between two day keys (b - a), DST-proof because it counts calendar days in UTC. */
export function dayGap(a, b) {
  const parse = (k) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  };
  return Math.round((parse(b) - parse(a)) / 86400000);
}

export function dailyGiftReward(streak, rules = DAILY_GIFT) {
  const d = Math.max(1, Math.min(rules.maxDays, Math.floor(streak) || 1));
  return rules.base + rules.step * (d - 1);
}

/**
 * Claim today's gift. `saved` is { day, streak } (or anything broken). Returns the new state, the
 * reward (0 when already claimed today) and the streak.
 */
export function claimDailyGift(saved, today) {
  const day = typeof saved?.day === 'string' ? saved.day : null;
  const prevStreak = Number.isFinite(saved?.streak) ? Math.max(0, Math.floor(saved.streak)) : 0;
  const gap = day ? dayGap(day, today) : NaN;
  if (gap === 0) return { state: { day, streak: prevStreak }, reward: 0, streak: prevStreak };
  // gap 1: the streak goes on. Any other gap (missed days, a clock moved back, no save): restart.
  const streak = gap === 1 ? prevStreak + 1 : 1;
  return { state: { day: today, streak }, reward: dailyGiftReward(streak), streak };
}

/**
 * V_49 drift combo. A ground car scores while it drifts AND turns (holding drift down a straight
 * road scores nothing). The multiplier climbs every `stepS` of unbroken drift, up to `maxMul`.
 * A short gap (`graceS`) chains two drifts; after that the combo banks as cash, if it lasted
 * `minS`. A crash mid-slide loses it; a crash in the gap after a slide banks it.
 */
export const DRIFT_COMBO = { minSteer: 0.25, minS: 0.8, graceS: 0.7, stepS: 1.5, maxMul: 4, cashPer: 0.4, maxCash: 400 };

export function driftComboStart() {
  return { active: false, time: 0, points: 0, mul: 1, gap: 0 };
}

/**
 * @param {{active:boolean,time:number,points:number,mul:number,gap:number}} st
 * @param {{drifting?:boolean, speed?:number, steer?:number, crashed?:boolean}} car
 * @returns {{st:object, banked?:{points:number,cash:number,time:number,mul:number}, lost?:{points:number}}}
 */
export function stepDriftCombo(st, car = {}, dt = 0) {
  const R = DRIFT_COMBO;
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
  const s = { ...(st || driftComboStart()) };
  // A crash mid-slide loses the combo; a crash in the gap after the slide just ends it (banks).
  if (s.active && car.crashed && s.gap <= 0) {
    return { st: driftComboStart(), lost: { points: Math.round(s.points) } };
  }
  const sliding = Boolean(car.drifting) && Math.abs(Number(car.steer) || 0) >= R.minSteer;
  if (sliding) {
    s.active = true;
    s.gap = 0;
    s.time += step;
    s.mul = Math.min(R.maxMul, 1 + Math.floor(s.time / R.stepS));
    s.points += Math.abs(Number(car.speed) || 0) * Math.abs(Number(car.steer) || 0) * step * s.mul;
    return { st: s };
  }
  if (!s.active) return { st: s };
  s.gap += step;
  if (s.gap < R.graceS && !car.crashed) return { st: s };
  const done = driftComboStart();
  if (s.time < R.minS) return { st: done };
  const points = Math.round(s.points);
  const cash = Math.min(R.maxCash, Math.round(points * R.cashPer));
  if (cash <= 0) return { st: done };
  return { st: done, banked: { points, cash, time: Math.round(s.time * 10) / 10, mul: s.mul } };
}
