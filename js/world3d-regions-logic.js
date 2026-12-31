// V_67: Regional themes across ALL 16 districts (12 Mèowami + 4 Vietnam).
// Inspired by Genshin Impact (biome palettes, sky/fog lerp, flora, arrival banners, musical motifs,
// Teleport Waypoints) and Arknights: Endfield (sector codes, border checkpoints, heritage vs tech
// material contrast, glowing Protocol Anchor beacons).
// Pure data and math only: zero DOM or Three.js dependencies.

import { DISTRICTS } from './world3d-logic.js?v=137';

export const REGION_TRANSITION_S = 1.6;
export const BEACON_REWARD = 120;
export const BEACON_INTERACT_M = 5.5;
export const REGION_BANNER_COOLDOWN_S = 12;

/**
 * 16 regional theme definitions covering every district in DISTRICTS.
 * `groundColor` is null for pure ocean/island districts that keep sand/pier/water surfaces.
 */
export const REGION_THEMES = [
  {
    id: 'trung-tam',
    code: 'M-01',
    tag: 'TRUNG TÂM ĐÔ THỊ',
    accent: '#4df5ff',
    badgeBg: '#d8f9ff',
    badgeFg: '#0e4152',
    groundColor: '#8ad46e',
    groundRect: { x: 56, z: 0, w: 112, d: 224 },
    mapFill: 'rgba(77, 245, 255, 0.14)',
    mapBorder: '#1098ad',
    skyTopTint: '#4fa8ff',
    skyHorTint: '#b8f3ff',
    fogTint: '#bdf2ff',
    sunTint: '#f5fbff',
    hemiGroundTint: '#72cf78',
    tintWeight: 0.16,
    fogMul: 1.0,
    moteRgb: [0.45, 0.96, 1.0],
    propStyle: 'metro',
    musicGroup: 'metro',
  },
  {
    id: 'khu-bu-sap',
    code: 'M-02',
    tag: 'PHỐ NGHỆ THUẬT',
    accent: '#ff7eb6',
    badgeBg: '#ffe2f0',
    badgeFg: '#6e1d45',
    groundColor: '#a4de78',
    groundRect: { x: -112, z: 0, w: 224, d: 224 },
    mapFill: 'rgba(255, 126, 182, 0.16)',
    mapBorder: '#d6458a',
    skyTopTint: '#9b8aff',
    skyHorTint: '#ffd6eb',
    fogTint: '#ffdfee',
    sunTint: '#fff3f0',
    hemiGroundTint: '#9be082',
    tintWeight: 0.18,
    fogMul: 1.02,
    moteRgb: [1.0, 0.72, 0.88],
    propStyle: 'pastel',
    musicGroup: 'pastel',
  },
  {
    id: 'pho-dem',
    code: 'M-03',
    tag: 'PHỐ ẨM THỰC ĐÊM',
    accent: '#ff6b4a',
    badgeBg: '#ffe0d4',
    badgeFg: '#6e1f10',
    groundColor: '#9ec96a',
    groundRect: { x: 28, z: -168, w: 280, d: 112 },
    mapFill: 'rgba(255, 107, 74, 0.17)',
    mapBorder: '#c94024',
    skyTopTint: '#8e5599',
    skyHorTint: '#ffbfa0',
    fogTint: '#ffd0b5',
    sunTint: '#ffe8d0',
    hemiGroundTint: '#9ec46a',
    tintWeight: 0.22,
    fogMul: 0.94,
    moteRgb: [1.0, 0.58, 0.34],
    propStyle: 'lantern',
    musicGroup: 'lantern',
  },
  {
    id: 'san-bay',
    code: 'M-04',
    tag: 'CẢNG HÀNG KHÔNG',
    accent: '#6ec6ff',
    badgeBg: '#dff1ff',
    badgeFg: '#13426b',
    groundColor: '#8fb88a',
    groundRect: { x: -76, z: -267, w: 488, d: 86 },
    mapFill: 'rgba(110, 198, 255, 0.16)',
    mapBorder: '#2f7ec4',
    skyTopTint: '#4f9be8',
    skyHorTint: '#cfeaff',
    fogTint: '#d6ecff',
    sunTint: '#f2f8ff',
    hemiGroundTint: '#82b594',
    tintWeight: 0.18,
    fogMul: 1.06,
    moteRgb: [0.68, 0.88, 1.0],
    propStyle: 'aero',
    musicGroup: 'aero',
  },
  {
    id: 'san-dua',
    code: 'M-05',
    tag: 'ĐƯỜNG ĐUA TỐC ĐỘ',
    accent: '#ff4d6d',
    badgeBg: '#ffd9e0',
    badgeFg: '#701227',
    groundColor: '#89b578',
    groundRect: { x: -216, z: -168, w: 208, d: 112 },
    mapFill: 'rgba(255, 77, 109, 0.16)',
    mapBorder: '#bf2642',
    skyTopTint: '#5e9fe8',
    skyHorTint: '#ffd8b0',
    fogTint: '#ffe1c2',
    sunTint: '#fff2d6',
    hemiGroundTint: '#94b572',
    tintWeight: 0.17,
    fogMul: 1.0,
    moteRgb: [1.0, 0.56, 0.44],
    propStyle: 'race',
    musicGroup: 'race',
  },
  {
    id: 'doi-hoang-hon',
    code: 'M-06',
    tag: 'ĐỒI THIÊN VĂN',
    accent: '#ffb347',
    badgeBg: '#ffecd0',
    badgeFg: '#693c06',
    groundColor: '#a6cc5c',
    groundRect: { x: -272, z: 0, w: 96, d: 224 },
    mapFill: 'rgba(255, 179, 71, 0.2)',
    mapBorder: '#c97b14',
    skyTopTint: '#9e6bcc',
    skyHorTint: '#ffbe82',
    fogTint: '#ffd1a3',
    sunTint: '#ffdfb0',
    hemiGroundTint: '#a6be5a',
    tintWeight: 0.26,
    fogMul: 0.96,
    moteRgb: [1.0, 0.78, 0.36],
    propStyle: 'sunset',
    musicGroup: 'sunset',
  },
  {
    id: 'bai-bien',
    code: 'M-07',
    tag: 'BỜ BIỂN NHIỆT ĐỚI',
    accent: '#ffd84a',
    badgeBg: '#fff5c2',
    badgeFg: '#664a00',
    groundColor: null,
    groundRect: null,
    mapFill: 'rgba(255, 216, 74, 0.16)',
    mapBorder: '#d4a10b',
    skyTopTint: '#48b2f2',
    skyHorTint: '#c9f5ff',
    fogTint: '#d4f6ff',
    sunTint: '#fff6cc',
    hemiGroundTint: '#e3cf86',
    tintWeight: 0.18,
    fogMul: 1.04,
    moteRgb: [1.0, 0.92, 0.5],
    propStyle: 'beach',
    musicGroup: 'ocean',
  },
  {
    id: 'ben-giai-tri',
    code: 'M-08',
    tag: 'CÔNG VIÊN BỜ BIỂN',
    accent: '#ff7eb6',
    badgeBg: '#ffe0ef',
    badgeFg: '#6b1a44',
    groundColor: null,
    groundRect: null,
    mapFill: 'rgba(242, 126, 182, 0.16)',
    mapBorder: '#c74c86',
    skyTopTint: '#72a8f5',
    skyHorTint: '#ffd6ee',
    fogTint: '#ffe0f2',
    sunTint: '#fff0f2',
    hemiGroundTint: '#d89ab8',
    tintWeight: 0.18,
    fogMul: 1.02,
    moteRgb: [1.0, 0.68, 0.86],
    propStyle: 'carnival',
    musicGroup: 'pastel',
  },
  {
    id: 'dao-doi',
    code: 'M-09',
    tag: 'QUẦN ĐẢO XANH',
    accent: '#3fd9a8',
    badgeBg: '#d4f9ec',
    badgeFg: '#0c523b',
    groundColor: null,
    groundRect: null,
    mapFill: 'rgba(63, 217, 168, 0.16)',
    mapBorder: '#16966e',
    skyTopTint: '#36b8e0',
    skyHorTint: '#baf7e8',
    fogTint: '#c7f8ec',
    sunTint: '#f2fff5',
    hemiGroundTint: '#6cd19b',
    tintWeight: 0.2,
    fogMul: 1.02,
    moteRgb: [0.46, 0.95, 0.8],
    propStyle: 'island',
    musicGroup: 'ocean',
  },
  {
    id: 'dam-lay',
    code: 'M-10',
    tag: 'VÙNG ĐẦM LẦY',
    accent: '#4de89a',
    badgeBg: '#d4fae7',
    badgeFg: '#0d4f30',
    groundColor: null,
    groundRect: null,
    mapFill: 'rgba(46, 168, 120, 0.2)',
    mapBorder: '#1e7855',
    skyTopTint: '#488c7d',
    skyHorTint: '#a6dfc8',
    fogTint: '#9fd6be',
    sunTint: '#daf7e4',
    hemiGroundTint: '#4f9e75',
    tintWeight: 0.28,
    fogMul: 0.84,
    moteRgb: [0.45, 1.0, 0.65],
    propStyle: 'swamp',
    musicGroup: 'swamp',
  },
  {
    id: 'dai-hoc',
    code: 'M-11',
    tag: 'KHU HỌC XÁ',
    accent: '#5ad17a',
    badgeBg: '#dbf8e2',
    badgeFg: '#165226',
    groundColor: '#8dd672',
    groundRect: { x: 28, z: 211, w: 280, d: 198 },
    mapFill: 'rgba(90, 209, 122, 0.14)',
    mapBorder: '#2a8f45',
    skyTopTint: '#64b5ed',
    skyHorTint: '#d6f5dc',
    fogTint: '#def7e3',
    sunTint: '#fffbe6',
    hemiGroundTint: '#7ed16e',
    tintWeight: 0.15,
    fogMul: 1.02,
    moteRgb: [0.76, 1.0, 0.66],
    propStyle: 'campus',
    musicGroup: 'campus',
  },
  {
    id: 'cang-meowami',
    code: 'M-12',
    tag: 'CẢNG CÔNG NGHIỆP',
    accent: '#ff9f43',
    badgeBg: '#ffe8cc',
    badgeFg: '#6b3508',
    groundColor: null,
    groundRect: null,
    mapFill: 'rgba(255, 159, 67, 0.16)',
    mapBorder: '#bd6515',
    skyTopTint: '#4b86b8',
    skyHorTint: '#c4dce8',
    fogTint: '#c8dfe8',
    sunTint: '#fff0d9',
    hemiGroundTint: '#8da3ad',
    tintWeight: 0.2,
    fogMul: 0.96,
    moteRgb: [0.98, 0.78, 0.54],
    propStyle: 'port',
    musicGroup: 'aero',
  },
  {
    id: 'ha-noi',
    code: 'VN-01',
    tag: 'PHỐ CỔ NGHÌN NĂM',
    accent: '#e6b422',
    badgeBg: '#fff3c4',
    badgeFg: '#5e4304',
    groundColor: '#9cc76a',
    groundRect: { x: -216, z: 435, w: 208, d: 250 },
    mapFill: 'rgba(230, 180, 34, 0.18)',
    mapBorder: '#a67f0e',
    skyTopTint: '#6fa89c',
    skyHorTint: '#f2e4b3',
    fogTint: '#ebe2bf',
    sunTint: '#fff0c4',
    hemiGroundTint: '#8eb56e',
    tintWeight: 0.24,
    fogMul: 0.92,
    moteRgb: [1.0, 0.86, 0.36],
    propStyle: 'hanoi',
    musicGroup: 'hanoi',
  },
  {
    id: 'hue-hoi-an',
    code: 'VN-02',
    tag: 'CỐ ĐÔ HOÀNG THÀNH',
    accent: '#e5483a',
    badgeBg: '#ffe1dc',
    badgeFg: '#691810',
    groundColor: '#bda96a',
    groundRect: { x: -56, z: 435, w: 112, d: 250 },
    mapFill: 'rgba(229, 72, 58, 0.18)',
    mapBorder: '#9e261c',
    skyTopTint: '#9e6b78',
    skyHorTint: '#ffd1a3',
    fogTint: '#f5cfa8',
    sunTint: '#ffe3b3',
    hemiGroundTint: '#b8945e',
    tintWeight: 0.26,
    fogMul: 0.9,
    moteRgb: [1.0, 0.62, 0.3],
    propStyle: 'hue',
    musicGroup: 'hue',
  },
  {
    id: 'sai-gon',
    code: 'VN-03',
    tag: 'ĐẠI ĐÔ THỊ SÀI GÒN',
    accent: '#00d9ff',
    badgeBg: '#d4f8ff',
    badgeFg: '#084859',
    groundColor: '#7fd67a',
    groundRect: { x: 84, z: 435, w: 168, d: 250 },
    mapFill: 'rgba(0, 217, 255, 0.15)',
    mapBorder: '#008fad',
    skyTopTint: '#3da8f5',
    skyHorTint: '#b8f0ff',
    fogTint: '#c2f0ff',
    sunTint: '#f7fcff',
    hemiGroundTint: '#72cf82',
    tintWeight: 0.2,
    fogMul: 1.04,
    moteRgb: [0.36, 0.94, 1.0],
    propStyle: 'saigon',
    musicGroup: 'saigon',
  },
  {
    id: 'ha-long',
    code: 'VN-04',
    tag: 'KỲ QUAN VỊNH NGỌC',
    accent: '#2ec5c9',
    badgeBg: '#d2f7f7',
    badgeFg: '#094a4d',
    groundColor: '#7dc982',
    groundRect: { x: 173, z: 435, w: 10, d: 250 },
    mapFill: 'rgba(46, 197, 201, 0.18)',
    mapBorder: '#16858a',
    skyTopTint: '#3ba3ad',
    skyHorTint: '#b8ece8',
    fogTint: '#bcebe8',
    sunTint: '#eefcf7',
    hemiGroundTint: '#62b89b',
    tintWeight: 0.24,
    fogMul: 0.88,
    moteRgb: [0.4, 0.94, 0.9],
    propStyle: 'halong',
    musicGroup: 'halong',
  },
  {
    id: 'sa-pa',
    code: 'VN-05',
    tag: 'NÓC NHÀ ĐÔNG DƯƠNG',
    accent: '#7cd992',
    badgeBg: '#dcf7e2',
    badgeFg: '#144726',
    groundColor: '#6db56e',
    groundRect: { x: -216, z: 685, w: 208, d: 250 },
    mapFill: 'rgba(109, 181, 110, 0.2)',
    mapBorder: '#2d7a47',
    skyTopTint: '#5c8fc4',
    skyHorTint: '#cfe6f2',
    fogTint: '#d6eaf2',
    sunTint: '#f2f7ff',
    hemiGroundTint: '#5c9c6b',
    tintWeight: 0.24,
    fogMul: 0.84,
    moteRgb: [0.82, 0.96, 1.0],
    propStyle: 'sapa',
    musicGroup: 'sapa',
  },
  {
    id: 'da-lat',
    code: 'VN-06',
    tag: 'THÀNH PHỐ NGÀN HOA',
    accent: '#f082b8',
    badgeBg: '#ffe2f1',
    badgeFg: '#631840',
    groundColor: '#88c97a',
    groundRect: { x: -56, z: 685, w: 112, d: 250 },
    mapFill: 'rgba(240, 130, 184, 0.18)',
    mapBorder: '#b8427d',
    skyTopTint: '#7f8fd4',
    skyHorTint: '#f2d9eb',
    fogTint: '#f0deed',
    sunTint: '#fff2f7',
    hemiGroundTint: '#84b882',
    tintWeight: 0.22,
    fogMul: 0.88,
    moteRgb: [1.0, 0.78, 0.92],
    propStyle: 'dalat',
    musicGroup: 'dalat',
  },
  {
    id: 'mekong',
    code: 'VN-07',
    tag: 'MIỀN TÂY SÔNG NƯỚC',
    accent: '#4cd97b',
    badgeBg: '#d9fae4',
    badgeFg: '#0e4f28',
    groundColor: '#8fd468',
    groundRect: { x: 84, z: 685, w: 168, d: 250 },
    mapFill: 'rgba(76, 217, 123, 0.18)',
    mapBorder: '#1f8a48',
    skyTopTint: '#59b5c4',
    skyHorTint: '#dcf5d6',
    fogTint: '#dff2d6',
    sunTint: '#fff6d4',
    hemiGroundTint: '#76bf63',
    tintWeight: 0.2,
    fogMul: 0.96,
    moteRgb: [0.65, 1.0, 0.52],
    propStyle: 'mekong',
    musicGroup: 'mekong',
  },
  {
    id: 'phu-quoc',
    code: 'VN-08',
    tag: 'ĐẢO NGỌC HOÀNG HÔN',
    accent: '#ff8a5c',
    badgeBg: '#ffe6da',
    badgeFg: '#6b240c',
    groundColor: '#85cf86',
    groundRect: { x: 173, z: 685, w: 10, d: 250 },
    mapFill: 'rgba(255, 138, 92, 0.19)',
    mapBorder: '#c94f24',
    skyTopTint: '#8e73b8',
    skyHorTint: '#ffcba6',
    fogTint: '#ffd9bf',
    sunTint: '#ffe3bd',
    hemiGroundTint: '#d6a478',
    tintWeight: 0.24,
    fogMul: 1.0,
    moteRgb: [1.0, 0.74, 0.5],
    propStyle: 'phuquoc',
    musicGroup: 'phuquoc',
  },
];

export const REGION_THEME_BY_ID = Object.create(null);
for (const t of REGION_THEMES) REGION_THEME_BY_ID[t.id] = t;

export function getRegionTheme(districtId) {
  return (typeof districtId === 'string' && REGION_THEME_BY_ID[districtId]) || REGION_THEME_BY_ID['trung-tam'];
}

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function parseHexRgb(hex) {
  if (typeof hex !== 'string') return [128, 128, 128];
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [128, 128, 128];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function toHexByte(v) {
  return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
}

export function lerpHexColor(hexA, hexB, t) {
  const u = clamp01(t);
  const [ar, ag, ab] = parseHexRgb(hexA);
  const [br, bg, bb] = parseHexRgb(hexB);
  return `#${toHexByte(ar + (br - ar) * u)}${toHexByte(ag + (bg - ag) * u)}${toHexByte(ab + (bb - ab) * u)}`;
}

/**
 * Smoothly advance region transition state `{ fromId, toId, t }` toward `targetDistrictId`.
 */
export function stepRegionMix(mixState, targetDistrictId, dt) {
  const curId = REGION_THEME_BY_ID[targetDistrictId] ? targetDistrictId : 'trung-tam';
  const prev = mixState && typeof mixState === 'object' ? mixState : { fromId: curId, toId: curId, t: 1 };
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;

  if (prev.toId !== curId) {
    // Preserve current visual midpoint if flipping mid-transition by locking fromId to the dominant side
    const fromId = prev.t < 0.5 ? prev.fromId : prev.toId;
    return {
      fromId: REGION_THEME_BY_ID[fromId] ? fromId : curId,
      toId: curId,
      t: safeDt > 0 ? Math.min(1, safeDt / REGION_TRANSITION_S) : 0,
    };
  }
  if (prev.t >= 1) return prev;
  return {
    fromId: prev.fromId,
    toId: prev.toId,
    t: Math.min(1, prev.t + safeDt / REGION_TRANSITION_S),
  };
}

/**
 * Blend base time-of-day palette with the active (and transitioning) region's atmosphere tint.
 * Quantizes `t` into 16 steps inside `quantKey` so sky-dome canvases do not redraw unnecessarily.
 */
export function blendRegionAtmosphere(basePal, regionMix) {
  const safeBase = basePal || {};
  const fromTheme = getRegionTheme(regionMix?.fromId);
  const toTheme = getRegionTheme(regionMix?.toId);
  const rawT = clamp01(regionMix?.t ?? 1);
  const qStep = Math.round(rawT * 16);
  const t = qStep / 16;

  // Smoothstep eases border crossings cleanly like Genshin Impact
  const u = t * t * (3 - 2 * t);
  const wFrom = fromTheme.tintWeight;
  const wTo = toTheme.tintWeight;
  const w = wFrom + (wTo - wFrom) * u;
  // Slightly soften daylight tint at night so night stays genuinely moody & legible
  const nf = clamp01(safeBase.nightFactor ?? 0);
  const effW = w * (1 - nf * 0.28);

  const skyTopTint = lerpHexColor(fromTheme.skyTopTint, toTheme.skyTopTint, u);
  const skyHorTint = lerpHexColor(fromTheme.skyHorTint, toTheme.skyHorTint, u);
  const fogTint = lerpHexColor(fromTheme.fogTint, toTheme.fogTint, u);
  const sunTint = lerpHexColor(fromTheme.sunTint, toTheme.sunTint, u);
  const hemiGroundTint = lerpHexColor(fromTheme.hemiGroundTint, toTheme.hemiGroundTint, u);

  const mF = fromTheme.moteRgb;
  const mT = toTheme.moteRgb;
  const moteRgb = [
    mF[0] + (mT[0] - mF[0]) * u,
    mF[1] + (mT[1] - mF[1]) * u,
    mF[2] + (mT[2] - mF[2]) * u,
  ];

  const fogNearMul = fromTheme.fogMul + (toTheme.fogMul - fromTheme.fogMul) * u;
  return {
    skyTop: lerpHexColor(safeBase.skyTop || '#6bb8f5', skyTopTint, effW),
    skyHorizon: lerpHexColor(safeBase.skyHorizon || '#c9ecff', skyHorTint, effW * 1.08),
    fog: lerpHexColor(safeBase.fog || '#c8e8ff', fogTint, effW * 1.1),
    sunColor: lerpHexColor(safeBase.sunColor || '#fff6d6', sunTint, effW * 0.85),
    hemiSky: lerpHexColor(safeBase.hemiSky || '#fffdf5', skyHorTint, effW * 0.45),
    hemiGround: lerpHexColor(safeBase.hemiGround || '#7cc96b', hemiGroundTint, effW * 0.9),
    fogNearMul,
    moteRgb,
    quantKey: `${fromTheme.id}>${toTheme.id}:${qStep}`,
  };
}

/**
 * 12 physical threshold border gates straddling main avenues between regions.
 * Every gate has inner span 18.8m (pillars at ±9.4m, outside the 16m asphalt road)
 * and lintel clearance 7.4m, placed >= 14m from every intersection center.
 */
export const REGION_BORDER_GATES = [
  // N-S roads (axis: 'z', pillars at x ± 9.4)
  { id: 'gate-san-bay', x: 0, z: -210, axis: 'z', span: 18.8, h: 7.4, regionId: 'san-bay', label: 'SÂN BAY MEO AIR', style: 'aero' },
  { id: 'gate-pho-dem', x: 0, z: -126, axis: 'z', span: 18.8, h: 7.4, regionId: 'pho-dem', label: 'PHỐ ĐÊM ĐÈN LỒNG', style: 'lantern' },
  { id: 'gate-dai-hoc', x: 0, z: 126, axis: 'z', span: 18.8, h: 7.4, regionId: 'dai-hoc', label: 'KHU ĐẠI HỌC MÈOWAMI', style: 'campus' },
  { id: 'gate-vn-hanoi', x: -224, z: 322, axis: 'z', span: 18.8, h: 7.4, regionId: 'ha-noi', label: 'PHỐ CỔ HÀ NỘI', style: 'hanoi' },
  { id: 'gate-vn-hue', x: -112, z: 322, axis: 'z', span: 18.8, h: 7.4, regionId: 'hue-hoi-an', label: 'CỐ ĐÔ HUẾ & HỘI AN', style: 'hue' },
  { id: 'gate-vn-saigon', x: 0, z: 322, axis: 'z', span: 18.8, h: 7.4, regionId: 'sai-gon', label: 'TRUNG TÂM SÀI GÒN', style: 'saigon' },
  { id: 'gate-vn-saigon-e', x: 112, z: 322, axis: 'z', span: 18.8, h: 7.4, regionId: 'sai-gon', label: 'ĐẠI LỘ SÀI GÒN', style: 'saigon' },
  // E-W roads (axis: 'x', pillars at z ± 9.4)
  { id: 'gate-san-dua', x: -126, z: -112, axis: 'x', span: 18.8, h: 7.4, regionId: 'san-dua', label: 'SÂN ĐUA NHÀO LỘN', style: 'race' },
  { id: 'gate-doi-hoang-hon', x: -210, z: 0, axis: 'x', span: 18.8, h: 7.4, regionId: 'doi-hoang-hon', label: 'ĐỒI HOÀNG HÔN', style: 'sunset' },
  { id: 'gate-bai-bien', x: 126, z: 0, axis: 'x', span: 18.8, h: 7.4, regionId: 'bai-bien', label: 'BÃI BIỂN MÈO VÀNG', style: 'beach' },
  { id: 'gate-dam-lay', x: -126, z: 112, axis: 'x', span: 18.8, h: 7.4, regionId: 'dam-lay', label: 'ĐẦM LẦY CÁ SẤU', style: 'swamp' },
  { id: 'gate-ha-long-road', x: 154, z: 336, axis: 'x', span: 18.8, h: 7.4, regionId: 'ha-long', label: 'VỊNH HẠ LONG & CẦU VÀNG', style: 'halong' },
  { id: 'gate-vn-sapa', x: -112, z: 586, axis: 'z', span: 18.8, h: 7.4, regionId: 'sa-pa', label: 'TÂY BẮC & SA PA', style: 'sapa' },
  { id: 'gate-vn-dalat', x: 0, z: 586, axis: 'z', span: 18.8, h: 7.4, regionId: 'da-lat', label: 'CAO NGUYÊN ĐÀ LẠT', style: 'dalat' },
  { id: 'gate-vn-mekong', x: 112, z: 586, axis: 'z', span: 18.8, h: 7.4, regionId: 'mekong', label: 'MIỀN TÂY CHỢ NỔI', style: 'mekong' },
  { id: 'gate-vn-phuquoc', x: 150, z: 560, axis: 'x', span: 18.8, h: 7.4, regionId: 'phu-quoc', label: 'ĐẢO NGỌC PHÚ QUỐC', style: 'phuquoc' },
];

/**
 * 20 interactive Waypoint / Protocol Beacons (1 per district across the whole map).
 */
export const REGION_BEACONS = [
  { id: 'beacon-trung-tam', district: 'trung-tam', name: 'Trung Tâm Mèowami', x: 56, z: 36 },
  { id: 'beacon-khu-bu-sap', district: 'khu-bu-sap', name: 'Phố Sắc Màu Bút Sáp', x: -56, z: -56 },
  { id: 'beacon-pho-dem', district: 'pho-dem', name: 'Phố Đêm Đèn Lồng', x: 56, z: -156 },
  { id: 'beacon-san-bay', district: 'san-bay', name: 'Sân Bay Meo Air', x: -30, z: -252 },
  { id: 'beacon-san-dua', district: 'san-dua', name: 'Sân Đua Nhào Lộn', x: -188, z: -142 },
  { id: 'beacon-doi-hoang-hon', district: 'doi-hoang-hon', name: 'Đồi Hoàng Hôn', x: -242, z: -58 },
  { id: 'beacon-bai-bien', district: 'bai-bien', name: 'Bãi Biển Mèo Vàng', x: 186, z: -14 },
  { id: 'beacon-ben-giai-tri', district: 'ben-giai-tri', name: 'Bến Tàu Giải Trí', x: 240, z: -124 },
  { id: 'beacon-dao-doi', district: 'dao-doi', name: 'Đảo Đôi Mèo Con', x: 292, z: -6 },
  { id: 'beacon-dam-lay', district: 'dam-lay', name: 'Đầm Lầy Cá Sấu', x: -146, z: 132 },
  { id: 'beacon-dai-hoc', district: 'dai-hoc', name: 'Khu Đại Học', x: 32, z: 180 },
  { id: 'beacon-cang-meowami', district: 'cang-meowami', name: 'Cảng Mèowami', x: 246, z: 162 },
  { id: 'beacon-ha-noi', district: 'ha-noi', name: 'Phố Cổ Hà Nội', x: -142, z: 396 },
  { id: 'beacon-hue-hoi-an', district: 'hue-hoi-an', name: 'Cố Đô Huế & Hội An', x: -56, z: 348 },
  { id: 'beacon-sai-gon', district: 'sai-gon', name: 'Trung Tâm Sài Gòn', x: 56, z: 428 },
  { id: 'beacon-ha-long', district: 'ha-long', name: 'Vịnh Hạ Long & Cầu Vàng', x: 290, z: 408 },
  { id: 'beacon-sa-pa', district: 'sa-pa', name: 'Tây Bắc & Đỉnh Fansipan', x: -164, z: 716 },
  { id: 'beacon-da-lat', district: 'da-lat', name: 'Cao Nguyên Đà Lạt', x: -56, z: 638 },
  { id: 'beacon-mekong', district: 'mekong', name: 'Miền Tây & Chợ Nổi', x: 36, z: 583 },
  { id: 'beacon-phu-quoc', district: 'phu-quoc', name: 'Đảo Ngọc Phú Quốc', x: 286, z: 626 },
];

export const REGION_BEACON_BY_ID = Object.create(null);
for (const b of REGION_BEACONS) REGION_BEACON_BY_ID[b.id] = b;

export function cleanUnlockedBeacons(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!REGION_BEACON_BY_ID[item]) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function activateRegionBeacon(unlockedArr, beaconId) {
  const clean = cleanUnlockedBeacons(unlockedArr);
  if (typeof beaconId !== 'string' || !REGION_BEACON_BY_ID[beaconId]) {
    return { unlocked: clean, isNew: false, reward: 0, count: clean.length, total: REGION_BEACONS.length };
  }
  if (clean.includes(beaconId)) {
    return { unlocked: clean, isNew: false, reward: 0, count: clean.length, total: REGION_BEACONS.length };
  }
  const next = [...clean, beaconId];
  return { unlocked: next, isNew: true, reward: BEACON_REWARD, count: next.length, total: REGION_BEACONS.length };
}

export function findNearestBeacon(x, z, maxDist = BEACON_INTERACT_M) {
  let best = null;
  let bestDist = maxDist;
  for (const b of REGION_BEACONS) {
    const d = Math.hypot(x - b.x, z - b.z);
    if (d <= bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

/**
 * Pure state machine for the region arrival banner.
 * Suppresses the initial spawn frame, indoors, and repeats inside cooldownS.
 */
export function stepRegionBanner(bannerState, districtId, elapsed, { indoors = false, cooldownS = REGION_BANNER_COOLDOWN_S } = {}) {
  const prev = bannerState && typeof bannerState === 'object'
    ? bannerState
    : { lastId: null, seenAt: Object.create(null), settled: false };
  const safeId = REGION_THEME_BY_ID[districtId] ? districtId : null;
  if (!safeId || indoors) return { state: prev, trigger: null };

  const now = Number.isFinite(elapsed) ? elapsed : 0;
  if (!prev.settled) {
    const nextSeen = Object.assign(Object.create(null), prev.seenAt);
    nextSeen[safeId] = now;
    return { state: { lastId: safeId, seenAt: nextSeen, settled: true }, trigger: null };
  }

  if (safeId === prev.lastId) return { state: prev, trigger: null };

  const lastAt = prev.seenAt && Object.prototype.hasOwnProperty.call(prev.seenAt, safeId)
    ? prev.seenAt[safeId]
    : -Infinity;
  const nextSeen = Object.assign(Object.create(null), prev.seenAt);
  if (now - lastAt < cooldownS) {
    return { state: { lastId: safeId, seenAt: nextSeen, settled: true }, trigger: null };
  }

  nextSeen[safeId] = now;
  const theme = getRegionTheme(safeId);
  const district = DISTRICTS.find((d) => d.id === safeId) || { id: safeId, name: safeId, icon: '📍', vibe: '' };
  return {
    state: { lastId: safeId, seenAt: nextSeen, settled: true },
    trigger: {
      id: safeId,
      code: theme.code,
      tag: theme.tag,
      icon: district.icon,
      name: district.name,
      subtitle: district.vibe || '',
      accent: theme.accent,
      badgeBg: theme.badgeBg,
      badgeFg: theme.badgeFg,
    },
  };
}

// V_69: an unlocked beacon is a fast-travel point (the toast and prompt always promised it).
// The player lands 3 m beside the beacon, on the first side that is dry and outside every building.
export const BEACON_LANDING_M = 3;
const LANDING_SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]];

/** Landing spot beside a beacon. `isBlocked(x, z)` says a point is inside a building or in water. */
export function beaconTravelSpot(beacon, isBlocked = () => false) {
  if (!beacon) return null;
  for (const [dx, dz] of LANDING_SIDES) {
    const x = beacon.x + dx * BEACON_LANDING_M;
    const z = beacon.z + dz * BEACON_LANDING_M;
    if (!isBlocked(x, z)) return { id: beacon.id, name: beacon.name, x, y: 0, z, yaw: Math.atan2(-dx, -dz) };
  }
  return null;
}

/** The beacons the player can travel to, in REGION_BEACONS order, with a count for the heading. */
export function beaconTravelList(unlockedIds) {
  const set = new Set(cleanUnlockedBeacons(unlockedIds || []));
  const list = REGION_BEACONS.filter((b) => set.has(b.id)).map((b) => ({ id: b.id, name: b.name, district: b.district }));
  return { list, count: list.length, total: REGION_BEACONS.length };
}
