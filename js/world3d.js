// 3D Kid/Crayon Open World ("Thành Phố Mèowami — Mèowami City 3D").
// Features: 705m x 620m across 12 Mèowami districts (Bãi Biển Mèo Vàng + Bến Giải Trí + Tàu Lượn,
// Đảo Đôi Mèo Con + Cầu Treo, Cảng Mèowami + Du Thuyền Meo, Sân Bay Meo Air + Bảng Hiệu Đồi,
// Đầm Lầy Cá Sấu Xanh, Đồi Hoàng Hôn + Đài Thiên Văn, Phố Đêm Đèn Lồng, Khu Đại Học + Sân Vận Động,
// Sân Đua & Công Viên Nhào Lộn, Phố Sắc Màu Bút Sáp, Trung Tâm Mèowami),
// 180 interactable buildings (12 walk-in shops + 168 door-enterable 3D rooms furnished as 34 interior kinds (V_20)),
// 92 lively street NPCs, 18 multi-seat vehicles with Nitro & Drift physics, Crayon Toy Wheel,
// Stunt Jump Detector, Dynamic Street Events, MeoGram Photo Mode, Day/Sunset/Night cycle, and Co-Op!

import * as THREE from '../vendor/three.module.min.js';
import { freezeStatic, putToSleep, refreshMatrices, movedInSleep, wakeStatic, frozenAudit, warmShaders, batchStaticMeshes, compactMaterialGroups, canBatchMesh, mergeMeshList, mergeShadowCasters, mergeArea, enableShadowLayer, snapshotSources, auditBatched } from './world3d-batch.js?v=120';
import { SHADOW_LAYER, areaSkipReason, shadowSkipReason, groupByCell } from './world3d-batch-logic.js?v=120';
import { buildStreetLife3D } from './world3d-streetlife.js?v=120';
import { buildLuckyCats3D } from './world3d-luckycats.js?v=120';
import { Combat } from './world3d-combat.js?v=120';
import { CHAR_MAT, Wrecks } from './world3d-wreck.js?v=120';
import { stepNpcBubble, stepNpcHop } from './world3d-npc-step.js?v=120';
import { vehicleDrivable } from './world3d-wreck-logic.js?v=120';
import { SKINS } from './bodies.js?v=120';
import { readChip } from './world3d-gpu.js?v=120';
import { onePass, patchShadows } from './world3d-shade.js?v=120';
import { loadJSON, saveJSON } from './storage.js?v=120';
import { cleanSettings, shakeMul, autoGas, BUZZ } from './settings-logic.js?v=120';
import { padWords } from './gamepad-logic.js?v=120';
import { makeBinds, rawKey, isShortcut, typingTool } from './keys-logic.js?v=120';
import { lookSpeed, scopeLook, lockStart, lockMove, wheelStart, stepWheel, addKick, stepKick } from './world3d-look-logic.js?v=120';
import { PadControls } from './world3d-pad.js?v=120';
import { Storm } from './world3d-storm.js?v=120';
import { SOUNDS, CAPTION, soundArrow } from './captions-logic.js?v=120';
import { FirstGuide } from './world3d-guide.js?v=120';
import { shoulderOffset, lineOfSight } from './world3d-aim-logic.js?v=120';
import { nextTask, runSliced } from './world3d-slices.js?v=120';
import { HouseKits } from './world3d-houses.js?v=120';
import { CityBatch } from './world3d-city-batch.js?v=120';
import { ViewKeeper } from './world3d-view.js?v=120';
import { inRange } from './world3d-view-logic.js?v=120';
import { createFingerRouter, fingerLand, fingerMove, fingerLift, fingerClear, isLookFinger, lookFingerCount, classifyTouchTarget, inStickArea, cleanLookSens, TOUCH_PLAY_SURFACE } from './world3d-touch-logic.js?v=120';
import {
  WORLD, DISTRICTS, BUILDINGS, SHOPS, HOTEL_PLATFORMS, STUNT_RAMPS, PLATFORMS, VEHICLE_SPECS, PLAYER_RULES,
  INTERIOR_THEMES, STREET_NPC_NAMES,
  getDistrictAt, getGroundHeight, isWaterPoint, isOceanSwimPoint, resolveBuildingCollisions,
  stepPlayer, stepVehicle, moveVehicle, stepCarHeight, findNearestCar, findInteriorBuilding,
  findNearestShop, findNearestDoorBuilding, getBuildingInteraction,
  getVehicleSeats, assignVehicleSeat, computeCameraRig, stepCameraZoom, CAMERA_ZOOM, speedFeel,
  cameraPitchLimits, applyLookDelta, lowPitchDist, firstPersonLookDir, FIRST_PERSON_ENTRY_PITCH, scopeViewStep,
  vehicleGetsNpcDriver, createEjectedDriver, stepEjectedDriver, isPointInsideBuilding, releaseVehicleSeat, getSeatWorldPos, findNearestBoardableCar,
  createWorldPrizes, isPrizeUnlocked, checkPrizePickup, getPrizeHints, compassArrow,
  stepWanted, addWantedStar, FOLLOW_PAUSE_TRAVEL_PX, smoothSteer, addShake, stepShake, shakeOffset, crashShake, lerpAngle, vehicleCameraYaw, cameraFollowPaused, stepAbandonedCar, getTimeOfDayPalette, spendCash, earnCash, cleanCash, hiddenNpcStep, localDayKey, claimDailyGift, driftComboStart, stepDriftCombo,
  pickNpcFaceVariant, PARACHUTE_SHAPE, parachuteRiserAnchors, DETAIL_CULL, restFrameMs, INDOOR_CAMERA, roomViewClear,
  buildPropGrid, resolvePropCollisions, viewBlockingProps, VEHICLE_PROP_RADIUS, stepFootCameraFollow, LANDING_FX, SKID_RULES, skidScale, pickGoal, goalBearingDeg,
  remotePose, swimPose, chutePose, kneeBend, SEAT_FIT, seatedRootY, lyingRoot, LIE_FIT,
} from './world3d-logic.js?v=120';
import {
  doorPoint, exitPose, bayParkingSpots, NPC_JOBS, pickNpcJob, blockPatrolRoute, stepPatrol, prizeOpensCinema,
  trafficLane, trafficLanes, nearestLaneEntry, carAhead, givesWay, crossingAhead, detailItemMoved, roadSegments,
} from './world3d-city-logic.js?v=120';
import {
  createTaskState, getTaskRank, getStreakMultiplier,
  generateRandomTask, stepActiveTask, applyTaskResult,
} from './world3d-tasks.js?v=120';
import {
  TOY_ITEMS, getToyItem, createToyState, selectToy, triggerToy, stepToyState,
  createStuntState, stepStuntJump,
  STREET_EVENT_TYPES, createStreetEventState, spawnStreetEvent, stepStreetEvent,
  SOCCER_PITCH, createSoccerState, stepSoccerBall, SOCCER_GOAL_REWARD, EVENT_CONFIG,
} from './world3d-events.js?v=120';
import {
  crayonTexture, crayonMat, addInkOutline, badgeSprite,
  buildPlayer3D, setPlayerAccessory3D, applyFriendBillboardFace, repaintVehicle3D, buildVehicle3D, buildNpc3D, preloadNpcFaces,
  buildPalmTree, buildUmbrella, buildPrize3D, buildBuilding3D, buildInteriorRoom3D, getSignMat,
  buildHotelClimb3D, buildFountain3D, buildFerrisWheel3D, buildRollerCoaster3D,
  buildObservatory3D, buildSuspensionBridge3D, buildLanternGarland3D, buildStadium3D,
  buildStuntRamp3D, buildLifeguardTower3D, buildStreetLamp3D, buildAlligator3D,
  buildFlamingo3D, buildHelipad3D,
  buildCruiseShip3D, buildPortCrane3D, buildMeowamiSign3D, buildBoardwalkProps3D,
  buildTrafficLight3D, buildStreetBench3D, buildHydrant3D, buildShopWorker3D,
  buildCheckpointRing3D, buildBriefcase3D, buildConfettiBurst3D,
  buildFoodKiosk3D, buildCafePatio3D, buildFoodTruck3D, buildGoldenCat3D,
  buildDanceRing3D, buildBoombox3D, buildWaterBalloon3D, buildSplashBurst3D,
  buildHoverSkate3D, buildSoccerBall3D,
  paintCrayonLayer,
} from './world3d-art.js?v=120';
import { WorldMultiplayer } from './world3d-mp.js?v=120';
import { BODY, bodyRests, bodyStart, chase, clearWay, ease, easeClear, followYaw, FOLLOW, hitWall, roundCorner, slipAround, steerClass, stepBody, turnTo } from './world3d-feel-logic.js?v=120';
import { moodForTask, moodById, honkFare, createFare, stepFare, settleFare, fareChipText, logFare, cleanFareLog, FARE, VALET, canValet, valetSpot } from './world3d-ride-logic.js?v=120';
import { setupCrayonArray } from './world3d-crayon-array.js?v=120';
import { CityBook } from './world3d-progress.js?v=120';
import { PhotoAlbum } from './world3d-album.js?v=120';
import { PhotoStudio } from './world3d-photo.js?v=120';
import { cleanDist } from './world3d-photo-logic.js?v=120';
import { Angler } from './world3d-fishing.js?v=120';
import { FISHMONGER } from './world3d-fishing-logic.js?v=120';
import { StreetPeople } from './world3d-people.js?v=120';
import { CityNight } from './world3d-night.js?v=120';
import { StarCourses } from './world3d-challenges.js?v=120';
import { RoadStars } from './world3d-roads.js?v=120';
import { SmashBoards } from './world3d-boards.js?v=120';
import { Garage } from './world3d-garage.js?v=120';
import { PAINTS } from './world3d-garage-logic.js?v=120';
import { Home } from './world3d-home.js?v=120'; // V_116
import { Tables } from './world3d-tables.js?v=120'; // V_118
import { Karaoke } from './world3d-karaoke.js?v=120';
import { Kitchen } from './world3d-kitchen.js?v=120';
import { Festival } from './world3d-festival.js?v=120';
import { Tet } from './world3d-tet.js?v=120';
import { Rescue } from './world3d-rescue.js?v=120';
import { RESCUE } from './world3d-rescue-logic.js?v=120';
import { FairRange } from './world3d-range.js?v=120';
import { Neighbours } from './world3d-neighbours.js?v=120';
import { Stories } from './world3d-stories.js?v=120';
import { NEIGHBOURS, neighbourAt } from './world3d-neighbours-logic.js?v=120';
import { Party } from './world3d-party.js?v=120';
import { PlayerBatch } from './world3d-friends.js?v=120';
import { CHALLENGES, starsFor } from './world3d-challenge-logic.js?v=120';
import { MARKET } from './world3d-night-logic.js?v=120';
import { rainPace, wrapBubble } from './world3d-talk-logic.js?v=120';
import { mapToWorld, pinTap, pinReached, planRoute, nearestRoadPoint, needsReplan, mapView, clampBlip, RADAR, MAP_FRAME, NAV_COLORS } from './world3d-gps-logic.js?v=120';
import { trackRemote, stepRemote, REMOTE_SMOOTH, warpSpotNear, WARP_RULES, cleanAccessory } from './world3d-mp-logic.js?v=120';
import { passAim, passSpeed, stepPass } from './world3d-pass-logic.js?v=120';
import { CROWD, buildSidewalkGraph, stepWalk, joinWalk, walkPoint, newWalk, nearestNode, sidewalkSpots, pickCrowdSpot, onRoad, personInLane } from './world3d-crowd-logic.js?v=120';
import { packWeather, packEvent, packBall, sharesEventReward, nearestPlayer, wantedTarget, friendKicker, WORLD_SYNC } from './world3d-worldsync-logic.js?v=120';
import { theftStars, theftStarsToAdd, helisFor, stationCarsFor, pickStationCars, stepHeliChase, WANTED_MAX, CHASE, chaseAim, mayRam, advanceRoute, chaseNeedsReplan, spreadAim, chaserAhead, stepStuck, pushApart, slotBehind, assignSlots, separateCars, doorLocked, chaseAvoid, targetAirborne, holdAim, homeAim } from './world3d-police-logic.js?v=120';
import { startBoarding, stepBoarding, boardingProgress, ejectDue, boardPose } from './world3d-board-logic.js?v=120';
import { NPC_SYNC, npcRowsForPeer, rowFresh, NPC_FLAG } from './world3d-npcsync-logic.js?v=120';
import { CAR_SYNC, carOwner, rowsForPeer, staleDamaged, wreckChange, lightOffset, lightsAt, seatTaken, LIGHT_CYCLE_S } from './world3d-carsync-logic.js?v=120';
import * as audio from './audio.js?v=120';
import { BUS, STOPS as BUS_STOPS_AT } from './world3d-bus-logic.js?v=120';
import { BusLine } from './world3d-bus.js?v=120';
import { Countryside } from './world3d-animals.js?v=120';
import { BUFFALO } from './world3d-animals-logic.js?v=120';
import { buildOutsideVista3D } from './world3d-outside.js?v=120';
import { buildVietnamWorld3D } from './world3d-vietnam.js?v=120';
import { isInVietnamLandmark, VIETNAM_KARSTS, VIETNAM_PRECINCT_NPCS, resolveVietnamCollisions } from './world3d-vietnam-logic.js?v=120';
import {
  REGION_BEACONS, REGION_THEMES, getRegionTheme, stepRegionMix, blendRegionAtmosphere,
  cleanUnlockedBeacons, activateRegionBeacon, findNearestBeacon, stepRegionBanner, beaconTravelSpot, beaconTravelList,
  lerpHexColor,
} from './world3d-regions-logic.js?v=120';
import { buildRegionWorld3D } from './world3d-regions.js?v=120';
import {
  WEATHER_MODES, WEATHER_META, createWeatherState, setWeatherMode,
  stepWeatherState, getWeatherAtmosphere,
} from './world3d-weather-logic.js?v=120';
import { buildWeatherSystem3D } from './world3d-weather.js?v=120';
import {
  FISHING_SPOTS, createFishingState, findNearestFishingSpot, castFishingLine,
  cancelFishing, spawnCritters, stepCritters, findNearestCritter, catchCritter,
  createPresentBalloonState, spawnPresentBalloon, stepPresentBalloon, tryPopPresentBalloon, stepBalloonGroundHold,
  SCENIC_RIDES, findNearestScenicRide, computeRidePose, PET_CATALOG, stepPetFollow,
  FAST_TRAVEL_SPOTS, FIREWORK_STAND_POS, createCollectionState,
  recordFishCatch, recordCritterCatch, recordBalloonPop, recordFirework, recordLandmarkVisit,
  getCollectionSummary,
} from './world3d-activities-logic.js?v=120';
import { buildActivitiesSystem3D, buildPetCompanion3D } from './world3d-activities.js?v=120';
import {
  ROOM, buildingFloorLayout, buildingFloorCount,
  floorRoomId, resolveInteriorMove, PLAYER_RADIUS,
} from './world3d-interior-logic.js?v=120';
import {
  ROOM_ACTION_RULES, ROOM_FUN, roomSpots, nearestRoomSpot, standUpPoint, stepRest,
  createTimingGame, stepTimingGame, pressTimingGame, spotHud, stepCatVisit, CAT_VISIT,
} from './world3d-room-actions-logic.js?v=120';
import {
  buildingExteriorSeats, propSeatsFor, streetCafeSeats, landmarkWorldSeats,
  createWorldSpotGrid, queryWorldSpotGrid,
} from './world3d-seats-logic.js?v=120';
import { buildInteriorLayout3D, animateInterior } from './world3d-interior.js?v=120';

const BUILDING_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));

/** Set arm and leg swing from a pose table (swimPose, chutePose) and keep the body centred. */
function applyLimbPose(m, pose) {
  m.armL.rotation.x = pose.armL;
  m.armR.rotation.x = pose.armR;
  m.legL.rotation.x = pose.legL;
  m.legR.rotation.x = pose.legR;
  m.body.position.y = 0;
}

/**
 * V_21: put a body on a room seat or bed. Seated: thighs flat on the seat, hips
 * a little behind the seat centre, shins hanging (the knees fold in `_render`).
 * Sleeping: lying on the back with the head on the pillow.
 */
function applyRoomPose(m, type, x, y, z, yaw, t = 0, spot = null) {
  if (type === 'sleep') {
    // Laid from the pillow: the root is the feet end, the head rests on the pillow.
    const r = lyingRoot(spot || { x, z, yaw });
    m.root.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
    m.root.position.set(r.x, r.y, r.z);
    m.legL.rotation.x = LIE_FIT.legs; m.legR.rotation.x = LIE_FIT.legs;
    m.armL.rotation.x = 0; m.armR.rotation.x = 0;
    m.body.position.y = Math.sin(t * 1.6) * 0.02;
    m.root.scale.setScalar(r.scale);
    return;
  } else {
    m.root.rotation.set(0, yaw, 0, 'XYZ');
    m.root.position.set(x - Math.sin(yaw) * SEAT_FIT.back, seatedRootY(y, m.thighHalf), z - Math.cos(yaw) * SEAT_FIT.back);
    m.legL.rotation.x = -Math.PI / 2; m.legR.rotation.x = -Math.PI / 2;
    m.armL.rotation.x = -0.45; m.armR.rotation.x = -0.45 + Math.sin(t * 2) * 0.08;
    m.body.position.y = 0;
  }
  m.root.scale.set(1, 1, 1);
}

/** V_21: knees follow the hip swing (see `kneeBend`); meshes without knees are skipped. */
function bendKnees(m) {
  if (!m?.kneeL) return;
  m.kneeL.rotation.x = kneeBend(m.legL.rotation.x);
  m.kneeR.rotation.x = kneeBend(m.legR.rotation.x);
}

/** V_40: builders the world calls mid-play; one hidden copy of each is warmed at start (_addWarmStandIns). */
const WARM_STAND_INS = [
  () => buildConfettiBurst3D(),
  () => buildSplashBurst3D(),
  () => buildCheckpointRing3D('#4df5ff'),
  () => buildBriefcase3D(),
  () => buildWaterBalloon3D('#4df5ff'),
  (glow) => buildBoombox3D(glow),
  (glow) => buildHoverSkate3D(glow),
  (glow) => buildFoodTruck3D(glow),
  () => buildGoldenCat3D(),
  (glow) => buildDanceRing3D(glow),
  () => buildPetCompanion3D('cat'),
  () => new THREE.Mesh(new THREE.BoxGeometry(), CHAR_MAT), // V_92: the first burnt car linked its paint in the middle of the blast
];

function disposeTransientGroup(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.isInstancedMesh) child.dispose(); // V_96: the places and colours of a burst's bits
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    const mats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const m of mats) {
      if (!m || m.userData?.shared) continue;
      if (m.map && !m.map.userData?.shared) m.map.dispose();
      m.dispose();
    }
  });
}

// V_21: the traffic routes live in world3d-city-logic.js (TRAFFIC_LOOP_CENTERS), driven on the right.

// Extra road vehicles among the 18 VEHICLE_SPECS assigned to cruise cleanly (total 10 autonomous cruisers, 8 parked!)
const EXTRA_AI_ROUTES = {
  'meowami-bus': { loop: BUS.loop },
  'purple-buggy': { loop: 'beachLoop' },
  'hills-jeep': { loop: 'westLoop' },
  'garage-gt': { loop: 'southLoop' },
  'pink-limo': { loop: 'hotelLoop' },
};

// V_16: blocks (corner intersections) that police officers walk around on foot.
const POLICE_BEATS = [
  [0, -112, 112, 0],
  [-112, 0, 0, 112],
  [-224, -112, -112, 0],
];

const INTERSECTIONS = [
  [0, 0], [112, 0], [-112, 0], [0, -112], [0, 112],
  [112, -112], [112, 112], [-112, -112], [168, 0], [-224, 0],
  [168, -112], [168, 112], [0, 224], [112, 224],
  [0, 336], [112, 336], [-112, 336], [0, 448], [112, 448],
];

const PASS_AT = { x: 0, z: 0 }; // V_106: where a car steers while it goes around one that stands in the lane
const COAST = Object.freeze({ throttle: 0, steer: 0, hardWalls: true }); // V_92: what the traffic asks of its cars: no pedal, plain walls

const NPC_PALETTE = [
  ['#ff7eb6', '#3d5a80', '#ffe14d'],
  ['#6ec6ff', '#26221f', '#ff5d73'],
  ['#a3e47d', '#5c4d7d', '#ffb36b'],
  ['#ffd166', '#2b6fd6', '#7ce8c8'],
  ['#b892ff', '#3a2a20', '#ff7eb6'],
  ['#ff8a80', '#2c3e8f', '#ffe14d'],
];

const NPC_LINES = [
  'Văn ngu cút',
  'chim béo',
  'Đức Anh béo múp',
  'bậy',
  'mim',
  'dak',
  'Thành phố Mèowami chill quá!',
  'Ra Đảo Đôi Mèo Con đi!',
  'Tàu lượn Bến Giải Trí cháy vãi!',
  'Phở Béo Đèn Lồng ngon xỉu!',
  'Xe buýt Mèowami 6 chỗ luôn kìa!',
  'Ngắm sao Đồi Hoàng Hôn không?',
  'Đầm lầy có cá sấu xanh kìa!',
  'Khách sạn Meo có quà trên nóc!',
];

const STEER_MODES = ['arrows', 'wheel', 'stick'];
const CAMERA_MODES = ['normal', 'wide', 'scenic', 'firstperson', 'lookback'];
const PUFF_GEO = new THREE.SphereGeometry(0.32, 6, 5);

/** V_25: skating is a toy ride, not a sprint: it costs no stamina. */
function onSkateStamina(toy) { return Boolean(toy?.skateActive || (toy?.speedMultiplier || 1) > 1); }

/** Check whether a world (x, z) point is free of roads, water, all 200 buildings, doorways, and landmarks. */
function isWorldSpotClear(x, z, {
  margin = 2.4,
  avoidRoads = true,
  avoidDoors = true,
  placed = null,
  minPlacedGap = 4.5,
} = {}) {
  if (x < WORLD.minX + 6 || x > WORLD.oceanMaxX - 10 || z < WORLD.minZ + 6 || z > WORLD.maxZ - 6) return false;
  if (isWaterPoint(x, z)) return false;

  if (avoidRoads) {
    for (const seg of roadSegments(WORLD)) {
      if (seg.axis === 'x') {
        if (z >= seg.min - 2 && z <= seg.max + 2 && Math.abs(x - seg.at) < 8.4 + margin) return false;
      } else if (x >= seg.min - 2 && x <= seg.max + 2 && Math.abs(z - seg.at) < 8.4 + margin) {
        return false;
      }
    }
  }

  // Spawn clearing, Fountain, Observatory Hill, Runway, Stadium, Boardwalk Props, Amusement Rides, Port Cranes, Helipad
  if (Math.hypot(x - 0, z - 14) < 9.0) return false;
  if (Math.hypot(x - 56, z - 56) < 11.5) return false;
  if (Math.hypot(x + 252, z + 88) < 22.0) return false;
  if (Math.hypot(x - 186, z - 70) < 9.5) return false;
  if (Math.hypot(x - 282, z - 182) < 13.0 || Math.hypot(x - 222, z - 206) < 13.0) return false;
  if (x >= -188 && x <= 118 && z >= -295 && z <= -248) return false; // Runway
  if (x >= 34 && x <= 78 && z >= 162 && z <= 198) return false; // Stadium at (56, 180)
  if (x >= 286 && x <= 314 && z >= 14 && z <= 56) return false; // Suspension Bridge
  if (x >= 177 && x <= 196 && z >= -44 && z <= 24) return false; // Boardwalk court & gym
  if (x >= 208 && x <= 288 && z >= -128 && z <= -96) return false; // Roller Coaster + Ferris Wheel
  if (Math.hypot(x - 194, z - 42) < 5.5 || Math.hypot(x - 194, z + 56) < 5.5) return false; // Lifeguard towers
  if (isInVietnamLandmark(x, z, margin)) return false;

  for (const p of PLATFORMS) {
    if (p.roof) continue; // V_18 roofs: props near buildings are fine
    if (x >= p.minX - (margin + 1.5) && x <= p.maxX + (margin + 1.5) && z >= p.minZ - (margin + 1.5) && z <= p.maxZ + (margin + 1.5)) {
      return false;
    }
  }

  const col = resolveBuildingCollisions(x, z, margin, BUILDINGS, 0, { solidEnterable: true });
  if (col.hit) return false;
  if (resolveVietnamCollisions(x, z, margin + 0.6, 0).hit) return false;

  if (avoidDoors) {
    for (const b of BUILDINGS) {
      const dp = doorPoint(b, 1.9);
      if (Math.abs(x - dp.x) < 3.4 && Math.abs(z - dp.z) < 3.4) return false;
    }
  }

  if (placed) {
    for (const [px, pz] of placed) {
      if (Math.hypot(x - px, z - pz) < minPlacedGap) return false;
    }
  }
  return true;
}


// Groups of moving or self-managed things (people, cats, activities, weather): never treated as static.
const MOVER_GROUP_NAMES = new Set(['streetlife', 'lucky-cats', 'activities-system-3d', 'weather-system']);
/** V_63: most game steps per drawn frame that tests may ask for (`world.simSteps`). */
export const SIM_STEPS_MAX = 12;

export class World3D {
  constructor(canvas, minimapCanvas, callbacks = {}) {
    this.canvas = canvas;
    this.minimap = minimapCanvas;
    this.minimapCtx = minimapCanvas?.getContext('2d') || null;
    this.fullMapCanvas = null;
    this.cb = callbacks;

    this.running = false;
    this.raf = 0;
    this.lastNow = 0;
    this.elapsed = 0;

    this.face = null;
    this.tone = '#f2c29b';
    this.skin = null;
    this.accessory = cleanAccessory(loadJSON('w3d-accessory', 'none')); // V_62: a saved id is checked too
    this.cash = cleanCash(loadJSON('w3d-cash', PLAYER_RULES.startingCash));
    this.cinemaOpen = false;
    this.buffs = { speed: 0, jump: 0 };
    this.helpCooldowns = new Map();
    this.specialCooldowns = new Map();

    this.player = { x: 0, y: 0, z: 14, vy: 0, yaw: 0.2, moving: false, speed: 0, grounded: true };
    this.inCar = null;
    this.lastDrivenCar = null;
    this.ridingCar = null;
    this.ridingSeatIndex = null;
    this.ridingPeerId = null;
    this.localBubble = null;
    this.localBubbleTimer = 0;

    this.activeDoorBuilding = null;
    this.roomFloor = 1;
    this.interiorState = null;
    this.exteriorReturnPos = null;
    this._doorBusy = false;
    this._doorToken = 0;
    this.interiorGlowList = [];
    this.friendBillboards = [];
    this.kiosks = [];

    this.wanted = { stars: 0, timer: 0 };
    this.prizes = [];
    this.prizeMeshes = [];
    this.cars = [];
    this.npcs = [];
    this.shopWorkers = [];
    this.trafficLights = [];
    this.trafficCycle = { ns: 'green', ew: 'red' };
    this.buildingLodItems = [];
    this._lodTick = 0;
    this._lodPart = 0;
    this.houses = new HouseKits(this);
    this.clouds = [];
    this.seagulls = [];
    this.nightGlowList = [];
    this.nightPuddles = [];
    this.confettiBursts = [];
    this.activeBalloons = [];
    this.splashBursts = [];
    this.activeBoomboxes = [];
    this.vfxPuffs = [];
    this.hoverSkateMesh = null;
    this.remotePlayers = new Map();

    // Toys, Stunts, Street Events, Stadium Soccer & Photo Mode state
    this.toyState = createToyState('confetti');
    this.stuntState = createStuntState();
    this.streetEventState = createStreetEventState();
    this.streetEventMesh = null;
    this._streetEventTimer = 36;
    this.soccerState = createSoccerState();
    this.soccerBallMesh = null;
    this._prevKickEntityPos = null;

    this.taskState = createTaskState(loadJSON('w3d-tasks', null));
    this._lastTaskType = null;
    this.taxiShift = false;
    this.fare = null; // V_70: the passenger aboard and how they feel
    this._fareCrash = false;
    this._fareText = null;
    this.fareLog = cleanFareLog(loadJSON('w3d-fares', null));
    this._taskVisualKey = '';
    this._taskAnimators = [];
    this._taxiVipNpc = null;
    this._taxiFootWarnCooldown = 0;

    this.timeMode = 'auto';
    this.timePhase = 0.14;
    this.lastSkyKey = '';
    this.nightFactor = 0;
    // V_67: Regional atmosphere blend, arrival banner state & saved unlocked Waypoint Beacons
    this.unlockedBeacons = new Set(cleanUnlockedBeacons(loadJSON('w3d-beacons', [])));
    this._regionMix = { fromId: 'trung-tam', toId: 'trung-tam', t: 1 };
    this._regionBannerState = { lastId: null, seenAt: Object.create(null), settled: false };
    this._lastRegionAudioId = 'trung-tam';
    this._lastRegionQuantKey = '';
    this._lastRegionMoteRgb = null;

    this.baseFov = 58;
    this.cameraMode = 'normal';
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    const savedZoom = Number(loadJSON('w3d-cam-zoom', 1));
    this.cameraZoom = Number.isFinite(savedZoom) ? Math.max(CAMERA_ZOOM.min, Math.min(CAMERA_ZOOM.max, savedZoom)) : 1;
    this.photoMode = false;
    this.photoOrbitDist = 9.5;
    this.dragging = false;
    this.dragPointerId = null;
    this.lastPointer = { x: 0, y: 0 };
    // V_40: every touch finger is tracked by id (world3d-touch-logic.js); the mouse keeps dragPointerId.
    this._fingers = createFingerRouter();
    this._liftedLook = new Set();
    this.lookSens = cleanLookSens(loadJSON('w3d-look-sens', 1));
    // V_40: on touch the camera stays where the finger left it on foot (PUBG, Free Fire, CoD); the
    // GTA-style turn behind the runner is a setting, off by default.
    this.footFollow = loadJSON('w3d-foot-follow', false) === true;

    const savedSteer = loadJSON('w3d-steer-mode', 'arrows');
    this.steerMode = STEER_MODES.includes(savedSteer) ? savedSteer : 'arrows';

    this.keys = new Set();
    this.binds = makeBinds(loadJSON('w3d-keys', {})); // V_100: the player's own keys
    this._lock = lockStart();
    this._wheel = wheelStart();
    this._arrowTurn = { x: 0, y: 0 };
    this._kick = 0; // V_100: how far the last shots pushed the picture up (rad)
    this.touchMove = { x: 0, y: 0 };
    this.touchDrive = { steer: 0, throttle: 0, climb: 0, nitro: false, drift: false };
    this.touchSprint = false;
    this.touchJump = false;
    this.hudTick = 0;
    this.sirenCooldown = 0;
    this._nitroSfxCd = 0;
    this._driftSfxCd = 0;
    this.driftCombo = driftComboStart();
    this._driftShown = '';
    this._puffSpawnCd = 0;
    this._camTarget = new THREE.Vector3();
    this._mapTick = 0;
    this._lastSunSnap = '';
    this._lastTrafficKey = '';
    this._goldenCatPuffCd = 0;
    this._kioskCooldown = 0;

    const initPal = getTimeOfDayPalette(this.timePhase);
    this.weatherState = createWeatherState(loadJSON('w3d-weather', 'auto'), initPal.mode);
    this._lastAtmos = getWeatherAtmosphere(this.weatherState, initPal);

    this.collection = createCollectionState(loadJSON('w3d-collection', null));
    this.book = new CityBook(this);
    this.guide = new FirstGuide(this); // V_78
    this.comfort = cleanSettings(loadJSON('comfort', null), { reducedMotion: Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) });
    this.album = new PhotoAlbum(this);
    this.photo = new PhotoStudio(this); // V_107
    this.fishingState = createFishingState();
    this.critters = spawnCritters(initPal.mode);
    this.balloonState = createPresentBalloonState();
    this.activeRide = null;
    const savedPet = loadJSON('w3d-pet', 'cat');
    this.petId = PET_CATALOG.some((p) => p.id === savedPet) ? savedPet : 'cat';
    this._petPos = { x: 0, y: 0, z: 12, yaw: 0 };
    this._petHeartSeq = 0;
    this._fireworkSalvoSeq = 0;
    this._fireworkOrigin = null;
    this._lastRidePose = null;
    this._lastBgmMoodKey = '';
    this._fireworkCd = 0;

  }

  /** V_87: build the city in slices, so the opening screen never freezes. The world is usable once this is done. */
  async build(onProgress = null) {
    await runSliced(this._initScene(), { onProgress });
    this._initMultiplayer();
    this.mp.hostPvpPref = loadJSON('w3d-pvp', false) === true;
    this._bindEvents();
    this.pad = new PadControls(this, this._life.signal); // V_78
    return this;
  }

  getWorldAnchorPos() {
    if (this.activeDoorBuilding) {
      return { x: this.activeDoorBuilding.x, y: 0, z: this.activeDoorBuilding.z };
    }
    return { x: this.player.x, y: this.player.y || 0, z: this.player.z };
  }

  * _initScene() {
    const isMobile = Boolean(window.matchMedia?.('(pointer: coarse), (max-width: 760px)').matches);
    this._isMobile = isMobile;
    this._reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.chip = readChip(this.renderer.getContext()); // V_95: { name, software }
    setupCrayonArray(this.renderer, paintCrayonLayer); // V_72
    this.view = new ViewKeeper(this); // V_86: how far and how sharp this device draws
    this.renderer.setPixelRatio(this._adaptiveRes.ratio);
    this.renderer.shadowMap.enabled = true;
    // Plain PCF, redrawn every other frame at most (view.shadows): the map is soft anyway.
    patchShadows(THREE.ShaderChunk);
onePass(THREE.Material); // V_94
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false; // V_86: _draw() refreshes only what can move
    this.scene.background = new THREE.Color('#9cd8ff');
    this.scene.fog = new THREE.Fog('#c8e8ff', 280, 1180);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 1850);

    this.hemiLight = new THREE.HemisphereLight('#fffdf5', '#7cc96b', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6d6', 1.3);
    this.sunLight.position.set(90, 140, 70);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    // Without a bias the toon surfaces shadow themselves into dotted black stripes (acne).
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.05;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.exteriorGroup = new THREE.Group();
    this.scene.add(this.exteriorGroup);

    this.interiorGroup = new THREE.Group();
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    this.taskVisualGroup = new THREE.Group();
    this.exteriorGroup.add(this.taskVisualGroup);

    // V_43: map pin (waypoint). Built once, hidden, so its shaders are linked by warmShaders at start.
    this.pin = null;
    this._pinRoute = null;
    this._pinPlan = null;
    this.pinGroup = this._buildPinMarker();
    this.exteriorGroup.add(this.pinGroup);
    this.challenges = new StarCourses(this);
    this.roads = new RoadStars(this); // V_82
    this.roads.seed();
    this.roads.paint();
    this.boards = new SmashBoards(this); // V_83
    this.karaoke = new Karaoke(this, (this._life ||= new AbortController()).signal); // V_84
    this.kitchen = new Kitchen(this, this._life.signal); // V_91
    this.rescue = new Rescue(this); // V_97
    this.party = new Party(this); // V_98
    this.playerBatch = new PlayerBatch(this); // V_98

    this.streetEventGroup = new THREE.Group();
    this.exteriorGroup.add(this.streetEventGroup);

    preloadNpcFaces();
    yield 0.03;
    this._buildSky();
    yield 0.06;
    yield* this._buildCity();
    yield 0.4;
    this._buildTraffic();
    this._attachNpcDrivers();
    yield 0.45;
    this.bus = new BusLine(this);
    this.animals = new Countryside(this); // V_81
    this.night = new CityNight(this);
    yield 0.47;
    this._buildNpcs();
    yield 0.5;
    // V_23: weapons, NPC fights, deaths, the gun vendor and the spawn point.
    this.combat = new Combat(this, { isSpotClear: (x, z) => isWorldSpotClear(x, z, { margin: 2.2, avoidRoads: true, avoidDoors: true }) });
    this.angler = new Angler(this, { isSpotClear: (x, z) => isWorldSpotClear(x, z, { margin: 2.2 }) });
    yield 0.53;
    this.streetLife = buildStreetLife3D(this.exteriorGroup, {
      nightGlowList: this.nightGlowList,
      isClear: (x, z, margin) => isWorldSpotClear(x, z, { margin, avoidRoads: false, avoidDoors: true }),
      isPlazaClear: (x, z) => {
        if (isWaterPoint(x, z)) return false;
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 9)) return false;
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 9)) return false;
        return !resolveBuildingCollisions(x, z, 0.5, BUILDINGS, 0, { solidEnterable: true }).hit;
      },
    });
    for (const p of this.streetLife?.plan?.poles || []) this._propItems.push({ kind: 'pole', x: p.x, z: p.z });
    for (const sc of this.streetLife?.plan?.scooters || []) this._propItems.push({ kind: 'scooter', x: sc.x, z: sc.z });
    for (const c of this.streetLife?.plan?.cafes || []) this._propItems.push({ kind: 'cafe', x: c.x, z: c.z });
    this.festival = new Festival(this); // V_96: its tree and stalls are props you walk into while it is on
    this.tet = new Tet(this); // V_112
    this.range = new FairRange(this); // V_101
    this.neighbours = new Neighbours(this); // V_102
    this.stories = new Stories(this, this._life.signal); // V_104
    this.propGrid = buildPropGrid(this._propItems);
    yield 0.55;
    // V_26: vehicle damage, smashable props, police cars that shoot.
    this.wrecks = new Wrecks(this, { lite: this._isMobile });
    this.garage = new Garage(this); // V_90: after the drivers and the wrecks, it changes both
    this.home = new Home(this); // V_116
    this.tables = new Tables(this); // V_118
    for (const it of this._propItems) if (it.obj) this.wrecks.addProp(it.kind, it, { obj: it.obj });
    const slPlan = this.streetLife?.plan;
    const slPieces = this.streetLife?.pieces;
    if (slPlan && slPieces) {
      const byKind = { scooter: [...slPlan.scooters], cafe: [...slPlan.cafes] };
      const parts = { scooter: slPieces.scooters, cafe: slPieces.cafes };
      for (const it of this._propItems) {
        if (it.obj || !byKind[it.kind]) continue;
        const i = byKind[it.kind].findIndex((o) => o && o.x === it.x && o.z === it.z);
        if (i < 0) continue;
        const src = byKind[it.kind][i];
        byKind[it.kind][i] = null;
        this.wrecks.addProp(it.kind, it, { parts: parts[it.kind][i], yaw: src.yaw || 0, onDown: (d) => { src.down = d; } });
      }
    }
    // V_64: register Vietnamese sidewalk plastic-stool café seats & finalize the outdoor spatial grid.
    if (!this._worldSpots) this._worldSpots = landmarkWorldSeats();
    for (const c of this.streetLife?.plan?.cafes || []) {
      this._worldSpots.push(...streetCafeSeats(c, c));
    }
    this._worldSpotGrid = createWorldSpotGrid(this._worldSpots, 16);
    this.luckyCats = buildLuckyCats3D(this.exteriorGroup, {
      isClear: (x, z) => !isWaterPoint(x, z) && isWorldSpotClear(x, z, { margin: 2.2, avoidRoads: true, avoidDoors: true }),
    });
    this.parachuteMesh = this._buildParachuteMesh();
    this.scene.add(this.parachuteMesh);
    this._buildSkidMarks();
    this.weatherSys = buildWeatherSystem3D(this.exteriorGroup, {
      isMobile: this._isMobile,
      reducedMotion: this._reducedMotion,
    });
    this.activitiesSys = buildActivitiesSystem3D(this.exteriorGroup, {
      nightGlowList: this.nightGlowList,
    });
    this.activitiesSys.setPet(this.petId);
    this.people = new StreetPeople(this, this.scene);
    this.storm = new Storm(this, this.scene); // V_79
    this._applyTimeOfDay(true);
    yield 0.58;
    yield* this._batchSmallParts();
    this._collectDetailCull();
    yield 0.65;
    yield* this._mergeByArea();
    this._collectDetailCull(true);
    yield 0.8;
    this._sleepStatics();
    yield 0.84;
    this._batchStats.groupsSaved = (this._batchStats.groupsSaved || 0) + compactMaterialGroups(this.scene); // V_92: before the batch copies the shapes
    yield* this._batchCity();
    this._updateBuildingLod(true);
  }

  /**
   * V_72: merge the small parts of each street prop and each small scenery group (a kiosk, a tree).
   * Only pieces the detail cull would hide one by one: the merged piece is marked `small`, so it
   * hides at the same distance. Movers are left alone, and areaBatchAudit() reports a part that
   * something still tries to animate.
   */
  * _batchSmallParts() {
    const ext = this.exteriorGroup;
    const movers = this._moverSkip();
    for (const tl of this.trafficLights || []) movers.add(tl.group);
    for (const root of this._frozenRoots || []) movers.add(root);
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const isSmall = (o) => {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      return o.geometry.boundingSphere.radius * scale.setFromMatrixScale(o.matrixWorld).length() / Math.sqrt(3) < DETAIL_CULL.maxRadius;
    };
    ext.updateMatrixWorld(true);
    this._smallAudit = [];
    for (const root of [...ext.children]) {
      if (!root.isGroup || !root.visible || movers.has(root) || MOVER_GROUP_NAMES.has(root.name)) continue;
      box.setFromObject(root).getSize(size);
      if (size.length() > DETAIL_CULL.maxGroupM) continue;
      const parts = [];
      root.traverse((o) => { if (o.isMesh && o.visible && !o.isInstancedMesh) parts.push(o); });
      const snap = snapshotSources(parts, ext);
      const added = [];
      batchStaticMeshes(root, { accept: isSmall, added });
      for (const o of added) o.userData.small = true;
      if (added.length) this._smallAudit.push(...snap.filter((r) => !r.o.parent));
      yield;
    }
  }

  /**
   * V_29: merge the static city by area (64 m cells). Every static shadow caster in a cell feeds
   * one shadow-only stand-in (on SHADOW_LAYER, seen only by the sun's shadow camera), and static
   * single-material meshes that share a material merge into one draw per cell. Left alone: small
   * pieces (the phone detail cull hides them one by one), movers, smashable props, building detail
   * groups, material arrays (setNear), anything hidden at build time. Run after _collectDetailCull.
   */
  * _mergeByArea() {
    const ext = this.exteriorGroup;
    const movers = this._moverSkip();
    for (const it of this._propItems || []) if (it.obj) movers.add(it.obj);
    for (const tl of this.trafficLights || []) movers.add(tl.group);
    const small = new Set((this.detailCullItems || []).map((it) => it.obj));
    const shadowSrc = [];
    const colorSrc = [];
    const skipped = {};
    const c = new THREE.Vector3();
    ext.updateMatrixWorld(true);
    const visit = (o, hiddenAbove) => {
      if (movers.has(o) || MOVER_GROUP_NAMES.has(o.name) || o.userData.shadowProxy) return;
      const hidden = hiddenAbove || !o.visible || !o.layers.isEnabled(0);
      if (o.isMesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const g = o.geometry;
        const p = {
          small: small.has(o),
          hidden,
          instanced: o.isInstancedMesh,
          skinned: o.isSkinnedMesh,
          morph: Boolean(g?.morphAttributes && Object.keys(g.morphAttributes).length),
          custom: !g?.attributes?.position || o.userData.noBatch || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || mats.some((m) => !m),
          multiMaterial: Array.isArray(o.material),
          // See-through pieces sort per object: merging them across buildings changes the blend order.
          transparent: mats.some((m) => m && m.transparent),
          extraChildren: !canBatchMesh(o, { transparent: true }) && !Array.isArray(o.material),
          castShadow: o.castShadow,
          alphaCut: mats.some((m) => m && (m.alphaTest > 0 || m.alphaMap || m.displacementMap || m.wireframe)),
        };
        if (!g.boundingSphere) g.computeBoundingSphere();
        c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
        if (!shadowSkipReason(p)) shadowSrc.push({ o, x: c.x, z: c.z });
        const why = areaSkipReason(p);
        if (!why) colorSrc.push({ o, x: c.x, z: c.z });
        else skipped[why] = (skipped[why] || 0) + 1;
      }
      for (const ch of [...o.children]) visit(ch, hidden);
    };
    visit(ext, false);
    enableShadowLayer(this.renderer, SHADOW_LAYER);
    const st = { shadowSources: shadowSrc.length, shadowProxies: 0, areaSources: colorSrc.length, areaBefore: 0, areaAfter: 0, cells: 0, skipped };
    for (const list of groupByCell(shadowSrc).values()) {
      st.shadowProxies += mergeShadowCasters(list.map((it) => it.o), ext, SHADOW_LAYER, { fresh: true }).length;
      yield;
    }
    this._areaAudit = snapshotSources(shadowSrc.map((it) => it.o), ext, { material: false });
    for (const list of groupByCell(colorSrc).values()) {
      const objs = list.map((it) => it.o);
      this._areaAudit.push(...snapshotSources(objs, ext));
      const r = mergeArea(objs, ext, { fresh: true });
      st.areaBefore += r.before;
      st.areaAfter += r.after;
      st.cells++;
      yield;
    }
    this._batchStats.area = st;
  }

  /**
   * V_86: three.js recomputed the place of all 13,000 objects every frame. Buildings, props and scenery stand
   * still, so they sleep: refreshMatrices() walks past them. Movers stay awake. A sleeper that something moves
   * after all is found by _checkSleepers (and by e2e, which wants that list empty).
   */
  _sleepStatics() {
    const ext = this.exteriorGroup;
    const awake = this._moverSkip();
    for (const it of this._propItems || []) if (it.obj) awake.add(it.obj);
    for (const tl of this.trafficLights || []) awake.add(tl.group);
    ext.updateMatrixWorld(true);
    for (const o of [this.scene, ext]) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    this._sleepers = [];
    this.sleepWoken = [];
    for (const root of ext.children) {
      if (awake.has(root) || MOVER_GROUP_NAMES.has(root.name) || root === this.pinGroup) continue;
      putToSleep(root);
      root.traverse((o) => { if (!o.userData.shadowProxy) this._sleepers.push({ o, root }); });
    }
    // Props sleep until a car hits them (wrecks calls wakeStatic).
    for (const it of this._propItems || []) if (it.obj && !it.obj.isAsleep) putToSleep(it.obj);
  }

  /** V_86, V_87: buildings, people, cars, props and scenery in a few draws. */
  * _batchCity() {
    if (new URLSearchParams(location.search).get('batch') === '0') return; // to compare on a real device
    const props = new Set((this._propItems || []).map((it) => it.obj));
    // Made anew or emptied during play: these keep drawing themselves.
    const alone = new Set([this.playerMesh?.root, this.pinGroup, this.taskVisualGroup, this.streetEventGroup]);
    const still = []; const movers = [];
    for (const r of this.exteriorGroup.children) if (!alone.has(r)) (r.isAsleep && !props.has(r) ? still : movers).push(r);
    // Glass seen from both sides was drawn twice, back faces first.
    this.exteriorGroup.traverse((o) => {
      for (const m of [o.material].flat()) if (m?.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    });
    this.cityBatch = yield* new CityBatch(this.exteriorGroup, {
      still,
      movers,
      cull: this.detailCullItems,
      renderer: this.renderer,
    }).build();
  }

  /** A few sleepers per call: one whose place no longer matches its matrix wakes up, with everything around it. */
  _checkSleepers(n = 60) {
    const list = this._sleepers;
    for (let i = 0; i < n && list?.length; i++) {
      this._sleepAt = ((this._sleepAt || 0) + 1) % list.length;
      const { o, root } = list[this._sleepAt];
      if (!root.isAsleep || !movedInSleep(o)) continue;
      wakeStatic(root);
      this.cityBatch?.woke(root);
      this.sleepWoken.push(`${root.name || root.type}#${this.exteriorGroup.children.indexOf(root)}/${o.name || o.type}`);
    }
  }

  /** V_29 test hook: merged pieces something changed after the merge (should stay empty). */
  areaBatchAudit() { return [...auditBatched(this._areaAudit || []), ...auditBatched(this._smallAudit || []), ...auditBatched(this._carAudit || []).map((b) => ({ ...b, car: true }))]; }

  /**
   * Gather small STATIC props for distance culling. Moving or animated things (vehicles, people,
   * pets, rides, weather, collectibles) are skipped: their position at build time would go stale.
   * Culling uses layers, not .visible, so it never fights code that shows or hides props.
   */
  /** Things that move, animate or get toggled: never culled as static, never merged by area. */
  _moverSkip() {
    return new Set([
      ...this.cars.map((c) => c.mesh?.root),
      // V_21: drivers and passengers ride with their car. Culling them at their start spot hid
      // their bodies (the ink cull kept the outlines), so a driver showed as a wire frame.
      ...this.cars.map((c) => c.npcDriver?.mesh?.root),
      ...this.cars.flatMap((c) => (c.npcPassengers || []).map((p) => p.mesh?.root)),
      ...this.npcs.map((n) => n.mesh?.root),
      ...(this.shopWorkers || []).map((w) => w.mesh?.root || w.root),
      this.taskVisualGroup, this.challenges?.root, this.roads?.root, this.boards?.mesh, this.streetEventGroup, this.ferris?.group, this.rollerCoaster,
      this.observatory, this.cruiseShip, this._vietnamAnimGroup, this._regionsSys?.animatedGroup, this.night?.root, this.storm?.mesh, this.bus?.root, this.animals?.root, this.festival?.root, this.tet?.root, this.tet?.peach.root, this.range?.root, this.neighbours?.root, this.stories?.root, this.soccerBallMesh, this.parachuteMesh,
      ...(this.buildingLodItems || []).map((it) => it.detailGroup),
      ...(this._vistaRoots || []), ...(this.clouds || []), this.ocean, this.shoreFoam,
    ].filter(Boolean));
  }

  /** `mid` (V_86): after the merge, the static pieces of middle size too: they go at a distance that fits their size. */
  _collectDetailCull(mid = false) {
    const skip = this._moverSkip();
    const skipNames = MOVER_GROUP_NAMES;
    const items = [];
    const center = new THREE.Vector3();
    const scale = new THREE.Vector3();
    this.exteriorGroup.updateMatrixWorld(true);
    const visit = (obj) => {
      if (skip.has(obj) || skipNames.has(obj.name)) return;
      if ((obj.isMesh || obj.isLine) && !obj.isInstancedMesh && obj.geometry) {
        if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
        const bs = obj.geometry.boundingSphere;
        obj.matrixWorld.decompose(center, new THREE.Quaternion(), scale);
        const r = bs.radius * Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));
        const small = r < DETAIL_CULL.maxRadius || obj.userData.small;
        if (small ? !mid : mid && r < DETAIL_CULL.midRadius && !obj.userData.shadowProxy) {
          center.copy(bs.center).applyMatrix4(obj.matrixWorld);
          const e = obj.matrixWorld.elements;
          items.push({ obj, x: center.x, z: center.z, mx: e[12], mz: e[14], shown: true, far: small ? 1 : r / DETAIL_CULL.maxRadius });
        }
      }
      for (const child of obj.children) visit(child);
    };
    visit(this.exteriorGroup);
    this.detailCullItems = mid ? [...this.detailCullItems, ...items] : items;
  }

  _updateDetailCull() {
    if (!this.detailCullItems?.length) return;
    // V_21: this list is for things that never move. Anything that moved since it was collected
    // (a new mover nobody added to the skip list) leaves the list and is always drawn again.
    // V_93: a tenth of the list a call (every 2 s all of it, as before).
    const items = this.detailCullItems;
    for (let n = Math.ceil(items.length / 10); n > 0 && items.length; n--) {
      const i = (this._detailAt = ((this._detailAt || 0) + 1) % items.length);
      const it = items[i];
      const e = it.obj.matrixWorld.elements;
      if (!detailItemMoved(it, e[12], e[14])) continue;
      if (it.batched) { it.shown = true; this.cityBatch.flipped(it.part); } else it.obj.layers.enable(0);
      items[i] = items[items.length - 1];
      items.pop();
    }
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    for (const it of items) {
      const dx = it.x - cx;
      const dz = it.z - cz;
      const show = inRange(dx * dx + dz * dz, this.view.v.detail * it.far);
      if (show !== it.shown) {
        it.shown = show;
        if (it.batched) { this.cityBatch.flipped(it.part); continue; } // V_86: the city batch reads `shown`
        if (show) it.obj.layers.enable(0); else it.obj.layers.disable(0);
      }
    }
  }

  /**
   * Hide ink outlines far from the camera (V_19). Far lines shrink below a pixel and alias into
   * black specks, and each one is a draw call. The list is rebuilt every ~2 s so new cars,
   * facade kits and interiors are picked up. V_93: the lines of the batch's sleepers (three in four) never move, so
   * their places are read once.
   */
  _updateInkCull() {
    // V_88: the list is made anew in parts. V_93: a twentieth at a time, all of it every 4 s.
    const roots = this.exteriorGroup.children;
    const next = (this._inkNext ||= { at: 0, list: [] });
    const upTo = this._inkLines ? next.at + Math.ceil(roots.length / 20) : roots.length;
    for (; next.at < Math.min(upTo, roots.length); next.at++) {
      roots[next.at].traverse((o) => { if (o.isLineSegments && o.userData.ink && !o.inkStill) next.list.push(o); });
    }
    if (next.at >= roots.length) { this._inkLines = next.list; this._inkNext = null; }
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    this.cityBatch?.cullInk(cx, cz, this.view.v.ink);
    for (const line of this._inkLines) {
      const e = line.matrixWorld.elements;
      const dx = e[12] - cx;
      const dz = e[14] - cz;
      const show = inRange(dx * dx + dz * dz, this.view.v.ink);
      if (show !== line.userData.inkShown) {
        line.userData.inkShown = show;
        if (line.inBatch) continue; // V_86: the city batch reads `inkShown`
        if (show) line.layers.enable(0); else line.layers.disable(0);
      }
    }
  }

  _initMultiplayer() {
    this.mp = new WorldMultiplayer({
      onStatus: (msg) => this.cb.onMpStatus?.(msg),
      onRoster: (list) => this.cb.onMpRoster?.(list),
      onRemoteState: (id, st) => this._upsertRemotePlayer(id, st),
      onPeerLeft: (id) => this._removeRemotePlayer(id),
      onPrizeUnlock: (idx, by, silent) => this.unlockPrizeFromRemote(idx, by, silent),
      onEmote: (id, text) => this._showRemoteEmote(id, text),
      onPin: (id, pin) => {
        this.setPin(pin);
        const who = this.remotePlayers.get(id)?.name || 'Bạn chơi';
        this.cb.onToast?.(pin ? `📍 ${who} vừa ghim điểm đến cho cả phòng` : `📍 ${who} đã gỡ ghim`);
      },
      onConfetti: (pkt) => {
        const pos = {
          x: pkt?.x ?? this.player.x,
          y: pkt?.y ?? ((this.player.y || 0) + 1.2),
          z: pkt?.z ?? this.player.z,
        };
        this.fireConfetti(pos, false);
      },
      onToy: (pkt) => this._handleRemoteToy(pkt),
      onKitchen: (id, m) => this.kitchen?.hear(id, m), // V_91
      onTet: (id, m) => this.tet?.hear(id, m), // V_112
      onHome: (id, homes) => this.home?.heard(id, homes), // V_116
      onTable: (id, m) => this.tables?.hear(id, m), // V_118
      onParty: (id, m) => this.party?.hear(id, m), // V_98
      onFx: (fx, name) => this.combat?.remoteFx(fx, name),
      // V_56: vehicle sync (see world3d-carsync-logic.js).
      getCarRows: (peer, full) => rowsForPeer(this.cars, peer, { full }),
      lightClock: () => (this.elapsed + (this._lightOffset || 0)) % LIGHT_CYCLE_S,
      onCars: (rows, lt, full) => this._applyCarRows(rows, lt, full),
      onCarDmg: (d, from) => this._onCarDmg(d, from),
      onSeatDeny: (carId) => this._onSeatDeny(carId),
      // V_57: host-run NPCs.
      getNpcRows: (peer, full) => npcRowsForPeer(this.npcs, peer, { full }),
      onNpcs: (rows, dead) => this._applyNpcRows(rows, dead),
      onNpcDmg: (d, pid) => this.combat?.remoteNpcHit(d, pid),
      onNpcAtk: (d) => this.combat?.npcAttackedMe(d),
      // V_51: the host's PvP switch for the room.
      onPvp: (on, announce) => {
        if (announce) this.cb.onToast?.(on ? '⚔️ Chủ phòng đã bật PvP: bạn chơi bắn được nhau!' : '🕊️ Chủ phòng đã tắt PvP.');
        this._emitHud?.();
      },
      onRemoteTask: (pkt) => {
        const who = pkt?.by || 'Bạn chơi';
        const summary = pkt?.summary || 'Nhiệm vụ Mèowami';
        this.cb.onToast?.(`🎯 ${who} vừa hoàn thành ${summary}!`);
      },
      onWorldSync: (w) => {
        if (typeof w.timePhase === 'number' && this.timeMode === 'auto') this.timePhase = w.timePhase;
      },
      // V_58: the host's shared world.
      onWeatherSync: (wx) => this._applyHostWeather(wx),
      onEventSync: (ev) => this._applyHostEvent(ev),
      onEventDone: (d) => this._onHostEventDone(d),
      getBall: () => packBall(this.soccerState),
      onBall: (b) => this._applyHostBall(b),
      onPropKnock: (d) => this.wrecks?.replayKnock(d),
      // V_32: where a prize stands, so a remote claim can be checked against the claimer's spot.
      getPrizeSpot: (idx) => {
        const p = this.prizes[idx];
        return p ? { x: p.x, y: p.y || 0, z: p.z } : null;
      },
      getLocalSnapshot: () => ({
        collectedPrizes: this.prizes.filter((p) => p.collected).map((p) => p.index),
        timePhase: this.timePhase,
      }),
    });
  }

  _buildSky() {
    const vistaFrom = this.exteriorGroup.children.length;
    this.outsideVista = buildOutsideVista3D({
      scene: this.scene,
      exteriorGroup: this.exteriorGroup,
      nightGlowList: this.nightGlowList,
      isMobile: this._isMobile,
      reducedMotion: this._reducedMotion,
    });
    this.skyDome = this.outsideVista.skyDome;
    // V_21: fog ends sooner, the sky dome shrinks to fit, and the far clip follows, so far buildings and
    // mountains (hidden by fog anyway) cost nothing. V_86: laptops too.
    this.view.apply();
    this.sunGroup = this.outsideVista.sunGroup;
    this.ocean = this.outsideVista.ocean;
    this.shoreFoam = this.outsideVista.shoreFoam;
    this.clouds = this.outsideVista.clouds;
    this.seagulls = this.outsideVista.seagulls;
    // V_29: the vista animates most of what it adds (boats, seaplanes, balloons, lighthouse, clouds, sea).
    this._vistaRoots = this.exteriorGroup.children.slice(vistaFrom);
  }

  * _buildCity() {
    this._propItems = [];
    const ext = this.exteriorGroup;

    // 1. Expanded Mainland Grass (500m x 870m: x = -320..180, z = -310..560)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 870),
      new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 44 }) }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(-70, 0, 125);
    grass.receiveShadow = true;
    ext.add(grass);

    yield;
    // 2. Đầm Lầy Cá Sấu Xanh (SW: x = -320..-120, z = 120..310)
    const swampWater = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 190),
      new THREE.MeshToonMaterial({ map: crayonTexture('#3b8f6e', 18, { border: false, repeat: 18 }) }),
    );
    swampWater.rotation.x = -Math.PI / 2;
    swampWater.position.set(-220, 0.04, 215);
    ext.add(swampWater);

    // Wooden swamp decks & docks so swamp buildings and airboat sit cleanly above the marsh
    for (const [dx, dz, dw, dd] of [
      [-166, 148, 22, 20],
      [-166, 190, 24, 20],
      [-268, 166, 22, 20],
      [-142, 132, 18, 12],
    ]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.38, dd), crayonMat('#b57b45', 71));
      deck.position.set(dx, 0.19, dz);
      deck.receiveShadow = true;
      addInkOutline(deck);
      ext.add(deck);
    }

    for (const [gx, gz, yaw] of [
      [-145, 185, 0.8], [-195, 165, -1.2], [-210, 210, 2.3],
      [-240, 235, 0.2], [-160, 250, -0.7], [-285, 220, 1.5],
    ]) {
      const gator = buildAlligator3D(Math.abs(gx));
      gator.position.set(gx, 0.05, gz);
      gator.rotation.y = yaw;
      ext.add(gator);
    }

    yield;
    // 3. Đồi Hoàng Hôn (Sunset Hills, Far West) + Raised Hill Terrace + Rotating Observatory!
    const hillBase = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 17, 2.4, 14),
      crayonMat('#78c858', 770, { border: false }),
    );
    hillBase.position.set(-252, 1.2, -88);
    hillBase.receiveShadow = true;
    addInkOutline(hillBase, 35);
    ext.add(hillBase);

    this.observatory = buildObservatory3D(this.nightGlowList);
    this.observatory.position.set(-252, 2.4, -88);
    ext.add(this.observatory);

    for (const [hx, hz, r, h] of [[-312, -92, 16, 7], [-312, 12, 18, 8], [-312, 92, 15, 6]]) {
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r, h, 12), crayonMat('#78c858', 770, { border: false }));
      mound.position.set(hx, h / 2, hz);
      mound.receiveShadow = true;
      addInkOutline(mound, 35);
      ext.add(mound);
    }

    yield;
    // 4. Meo Air Runway (North: x = -175..105, z = -296..-248) + Giant Hilltop Sign!
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 34),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4a4850', 22, { border: false, repeat: 18 }) }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(-35, 0.06, -272);
    runway.receiveShadow = true;
    ext.add(runway);

    const whiteMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    const whiteQuads = [];
    for (let rx = -162; rx <= 92; rx += 12) {
      whiteQuads.push([rx, 0.08, -272, 6.0, 0.75]);
    }
    for (const tx of [-170, 100]) {
      for (let tz = -284; tz <= -260; tz += 6) {
        whiteQuads.push([tx, 0.08, tz, 5.5, 1.4]);
      }
    }

    // Giant "★ MÈOWAMI CITY ★" Hilltop Sign behind Meo Air Runway
    const meowamiSign = buildMeowamiSign3D(this.nightGlowList);
    meowamiSign.position.set(-35, 0, -315);
    ext.add(meowamiSign);

    yield;
    // 5. Golden Ocean Beach (x = 178..208; ocean & animated shore foam are provided by outsideVista)
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 870),
      new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 24 }) }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(193, 0.03, 125);
    beach.receiveShadow = true;
    ext.add(beach);

    yield;
    // 6. Bến Tàu Giải Trí (Amusement Pier: x = 200..292, z = -158..-96) + Ferris Wheel + Roller Coaster!
    const amuseDeck = new THREE.Mesh(new THREE.BoxGeometry(96, 0.6, 62), crayonMat('#f2b5d4', 86));
    amuseDeck.position.set(246, 0.15, -127);
    amuseDeck.receiveShadow = true;
    addInkOutline(amuseDeck);
    ext.add(amuseDeck);

    this.rollerCoaster = buildRollerCoaster3D(this.nightGlowList);
    this.rollerCoaster.position.set(232, 0.45, -112);
    ext.add(this.rollerCoaster);

    this.ferris = buildFerrisWheel3D(this.nightGlowList);
    this.ferris.group.position.set(274, 0.45, -112);
    this.ferris.group.rotation.y = Math.PI / 2;
    ext.add(this.ferris.group);

    yield;
    // 7. Cầu Gỗ + Đảo Đôi Mèo Con (North & South Islands + Suspension Bridge!)
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.45, 12), crayonMat('#d49a6a', 55));
    pierDeck.position.set(226, 0.22, 0);
    pierDeck.receiveShadow = true;
    addInkOutline(pierDeck);
    ext.add(pierDeck);

    const pierPostGeo = new THREE.BoxGeometry(0.5, 1.9, 0.5);
    const pierPostMat = crayonMat('#8f5d38', 1);
    for (let px = 202; px <= 248; px += 6) {
      for (const pz of [-5.4, 5.4]) {
        const post = new THREE.Mesh(pierPostGeo, pierPostMat);
        post.position.set(px, 0.72, pz);
        addInkOutline(post);
        ext.add(post);
      }
    }

    // North Island (keysNorth: x = 248..348, z = -58..22)
    const northSand = new THREE.Mesh(new THREE.BoxGeometry(100, 0.5, 80), crayonMat('#ffe599', 82));
    northSand.position.set(298, 0.02, -18);
    northSand.receiveShadow = true;
    addInkOutline(northSand);
    const northGrass = new THREE.Mesh(new THREE.BoxGeometry(84, 0.14, 64), crayonMat('#8fd16a', 83));
    northGrass.position.set(298, 0.28, -18);
    ext.add(northSand, northGrass);

    // Suspension Bridge (keysBridge: x = 292..308, z = 18..52)
    const bridge = buildSuspensionBridge3D(this.nightGlowList);
    bridge.position.set(300, 0, 35);
    ext.add(bridge);

    // South Island (keysSouth: x = 256..352, z = 48..120)
    const southSand = new THREE.Mesh(new THREE.BoxGeometry(96, 0.5, 72), crayonMat('#ffe599', 84));
    southSand.position.set(304, 0.02, 84);
    southSand.receiveShadow = true;
    addInkOutline(southSand);
    const southGrass = new THREE.Mesh(new THREE.BoxGeometry(80, 0.14, 56), crayonMat('#8fd16a', 85));
    southGrass.position.set(304, 0.28, 84);
    ext.add(southSand, southGrass);

    yield;
    // 8. Cảng Mèowami (portPier: x = 200..296, z = 148..218) + Harbor Cranes + Cruise Ship ("DU THUYỀN MEO")!
    const portDeck = new THREE.Mesh(new THREE.BoxGeometry(100, 0.6, 70), crayonMat('#c9c5bc', 88));
    portDeck.position.set(246, 0.22, 183);
    portDeck.receiveShadow = true;
    addInkOutline(portDeck);
    ext.add(portDeck);

    const crane1 = buildPortCrane3D();
    crane1.position.set(282, 0.52, 182);
    ext.add(crane1);

    const crane2 = buildPortCrane3D();
    crane2.position.set(222, 0.52, 206);
    crane2.rotation.y = -Math.PI / 2;
    ext.add(crane2);

    this.cruiseShip = buildCruiseShip3D(this.nightGlowList);
    this.cruiseShip.position.set(324, 0.1, 183);
    ext.add(this.cruiseShip);

    yield;
    // 9. Sân Đua & Công Viên Nhào Lộn + 4 Stunt Ramps + Khu Đại Học Stadium!
    const stuntPad = new THREE.Mesh(
      new THREE.PlaneGeometry(93, 93),
      new THREE.MeshToonMaterial({ map: crayonTexture('#68646e', 24, { border: false, repeat: 8 }) }),
    );
    stuntPad.rotation.x = -Math.PI / 2;
    stuntPad.position.set(-168.5, 0.05, -168.5);
    stuntPad.receiveShadow = true;
    ext.add(stuntPad);

    for (const ramp of STUNT_RAMPS) {
      ext.add(buildStuntRamp3D(ramp));
    }

    const stadium = buildStadium3D(this.nightGlowList);
    stadium.position.set(56, 0, 180);
    ext.add(stadium);

    this.soccerBallMesh = buildSoccerBall3D();
    this.soccerBallMesh.position.set(SOCCER_PITCH.cx, 0.52, SOCCER_PITCH.cz);
    ext.add(this.soccerBallMesh);

    yield;
    // 10. Expanded City Road Grid + Raised Sidewalk Curbs + Instanced Dashes & Crosswalks + Dual-Axis Traffic Lights!
    const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 28 }) });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 12 }) });
    const curbMat = new THREE.MeshToonMaterial({ map: crayonTexture('#fff7e8', 6, { border: false, repeat: 4 }) });
    const swGeo = new THREE.BoxGeometry(92, 0.14, 92);

    const curbSpecs = [];
    const pushBlockCurb = (cx, cz, bw, bd) => {
      curbSpecs.push([cx, 0.1, cz - bd / 2 + 0.55, bw, 0.2, 1.1]);
      curbSpecs.push([cx, 0.1, cz + bd / 2 - 0.55, bw, 0.2, 1.1]);
      curbSpecs.push([cx - bw / 2 + 0.55, 0.1, cz, 1.1, 0.2, bd - 2.2]);
      curbSpecs.push([cx + bw / 2 - 0.55, 0.1, cz, 1.1, 0.2, bd - 2.2]);
    };

    for (const bx of [-168, -56, 56]) {
      for (const bz of [-168, -56, 56, 168, 392, 504]) {
        if ((bx === 56 && bz === 56) || (bx === 56 && bz === 168)) continue;
        if (bx === -168 && (bz === -168 || bz === 168)) continue;
        if (bx === -168 && bz >= 392) continue; // Hồ Hoàn Kiếm & Chùa Một Cột / Khuê Văn Các keep their own paved stone shores
        const sw = new THREE.Mesh(swGeo, sidewalkMat);
        sw.position.set(bx, 0.07, bz);
        sw.receiveShadow = true;
        ext.add(sw);
        pushBlockCurb(bx, bz, 92, 92);
      }
    }
    const swEastGeo = new THREE.BoxGeometry(36, 0.14, 92);
    for (const bz of [-168, -56, 56, 168, 392, 504]) {
      const swEast = new THREE.Mesh(swEastGeo, sidewalkMat);
      swEast.position.set(140, 0.07, bz);
      swEast.receiveShadow = true;
      ext.add(swEast);
      pushBlockCurb(140, bz, 36, 92);
    }

    // Instanced raised pastel crayon curb strips along block edges (1 draw call!)
    if (curbSpecs.length) {
      const curbGeo = new THREE.BoxGeometry(1, 1, 1);
      const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbSpecs.length);
      const dummy = new THREE.Object3D();
      curbSpecs.forEach(([x, y, z, w, h, d], i) => {
        dummy.position.set(x, y, z);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        curbInst.setMatrixAt(i, dummy.matrix);
      });
      curbInst.instanceMatrix.needsUpdate = true;
      curbInst.receiveShadow = true;
      ext.add(curbInst);
    }

    const dashQuads = [];

    // Road Grid (single source of truth: roadSegments(WORLD))
    for (const seg of roadSegments(WORLD)) {
      const len = seg.max - seg.min;
      const mid = (seg.min + seg.max) / 2;
      if (seg.axis === 'x') {
        const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, len), roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.set(seg.at, 0.04, mid);
        road.receiveShadow = true;
        ext.add(road);

        for (let z = seg.min + 6; z <= seg.max - 6; z += 9) {
          if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 10)) continue;
          dashQuads.push([seg.at, 0.06, z, 0.45, 3.6]);
        }
      } else {
        const road = new THREE.Mesh(new THREE.PlaneGeometry(len, WORLD.roadWidth), roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.set(mid, 0.05, seg.at);
        road.receiveShadow = true;
        ext.add(road);

        for (let x = seg.min + 6; x <= seg.max - 6; x += 9) {
          if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 10)) continue;
          dashQuads.push([x, 0.07, seg.at, 3.6, 0.45]);
        }
      }
    }

    // V_64: 10 Iconic Vietnamese Popular Places (static group frozen, animated group skipped from batching/cull)
    const vn = buildVietnamWorld3D(this.nightGlowList);
    this._vietnamAnimGroup = vn.animatedGroup;
    this._vietnamJunkBoats = vn.junkBoats;
    this._vietnamLanterns = vn.floatingLanterns;
    this._frozenRoots = this._frozenRoots || [];
    freezeStatic(vn.staticGroup);
    this._frozenRoots.push(vn.staticGroup);
    ext.add(vn.staticGroup, vn.animatedGroup);

    // V_67: All 16 regional biomes, 12 threshold border gates, signature props & 16 Waypoint Beacons
    this._regionsSys = buildRegionWorld3D(this.nightGlowList, {
      getGroundHeight: (x, z) => getGroundHeight(x, 0, z, PLATFORMS),
      isSpotClear: (x, z, o) => isWorldSpotClear(x, z, o),
    });
    this._regionsSys.syncBeaconColors(this.unlockedBeacons);
    this._regionsSys.updateBeacons(0, this.unlockedBeacons, this._reducedMotion);
    freezeStatic(this._regionsSys.staticGroup);
    this._frozenRoots.push(this._regionsSys.staticGroup);
    ext.add(this._regionsSys.staticGroup, this._regionsSys.animatedGroup);

    // White Crosswalks + Synced Dual-Axis Traffic Lights at Major Intersections!
    // V_57: a zebra on all four sides, on the sidewalk line where walkers cross (CROWD.sidewalkM).
    for (const [ix, iz] of INTERSECTIONS) {
      for (const side of [-1, 1]) {
        for (let k = -6; k <= 6; k += 2) {
          whiteQuads.push([ix + k, 0.075, iz + side * CROWD.sidewalkM, 1.1, 3.0]);
          whiteQuads.push([ix + side * CROWD.sidewalkM, 0.075, iz + k, 3.0, 1.1]);
        }
      }
      const tlNS = buildTrafficLight3D();
      tlNS.group.position.set(ix + 9.2, 0, iz - 9.2);
      tlNS.axis = 'ns';
      ext.add(tlNS.group);
      this.trafficLights.push(tlNS);
      this._propItems.push({ kind: 'signal', x: ix + 9.2, z: iz - 9.2, obj: tlNS.group });

      const tlEW = buildTrafficLight3D();
      tlEW.group.position.set(ix - 9.2, 0, iz + 9.2);
      tlEW.group.rotation.y = Math.PI / 2;
      tlEW.axis = 'ew';
      ext.add(tlEW.group);
      this.trafficLights.push(tlEW);
      this._propItems.push({ kind: 'signal', x: ix - 9.2, z: iz + 9.2, obj: tlEW.group });
    }

    const addInstancedQuads = (quads, mat) => {
      if (!quads.length) return;
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      const inst = new THREE.InstancedMesh(geo, mat, quads.length);
      const dummy = new THREE.Object3D();
      quads.forEach(([x, y, z, w, d], i) => {
        dummy.position.set(x, y, z);
        dummy.scale.set(w, 1, d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      ext.add(inst);
    };
    addInstancedQuads(dashQuads, dashMat);
    addInstancedQuads(whiteQuads, whiteMat);

    // Glowing Night Puddles across Central, Lantern Market & Beach Avenues
    const puddleGeo = new THREE.CircleGeometry(2.8, 12);
    const puddleCoords = [
      [4, -14, '#ff4fd8'], [-4, 18, '#4df5ff'], [108, -32, '#ff4fd8'],
      [116, 12, '#4df5ff'], [-108, -16, '#ffe14d'], [4, -152, '#ff4fd8'],
      [164, -16, '#4df5ff'], [4, 152, '#7cff6b'], [-112, 64, '#ff4fd8'],
      [56, -112, '#4df5ff'],
    ];
    for (const [px, pz, col] of puddleCoords) {
      const pMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08 });
      const puddle = new THREE.Mesh(puddleGeo, pMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.072, pz);
      ext.add(puddle);
      this.nightPuddles.push(pMat);
    }

    // Phố Đêm Đèn Lồng Overhead Red/Gold Lantern Garlands!
    for (const [lx, lz, rot] of [
      [0, -196, 0], [0, -168, 0], [0, -140, 0],
      [-56, -168, 0], [56, -168, 0], [-56, -112, Math.PI / 2], [56, -112, Math.PI / 2],
    ]) {
      const garland = buildLanternGarland3D(18, this.nightGlowList);
      garland.position.set(lx, 0, lz);
      garland.rotation.y = rot;
      ext.add(garland);
    }

    yield;
    // 11. VIP Pink Carpet, Central Park Fountain, ALL 180 Layered Buildings (with Distance LOD) + Shop Workers + Hotel Climb!
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), crayonMat('#ff8fc8', 77));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(28, 0.16, -26);
    ext.add(carpet);

    ext.add(buildFountain3D(56, 56));

    this.buildingLodItems = [];
    this.friendBillboards = [];
    this._frozenRoots = this._frozenRoots || [];
    this._worldSpots = landmarkWorldSeats();
    this._batchStats = { before: 0, after: 0 };
    for (const [i, b] of BUILDINGS.entries()) {
      yield 0.08 + 0.3 * (i / BUILDINGS.length);
      const mesh = buildBuilding3D(b, i, this.nightGlowList);
      this._worldSpots.push(...buildingExteriorSeats(b, mesh.userData?.roofInfo));
      // V_21: one draw per material instead of ~110 small meshes and outlines per building.
      const skip = new Set([mesh.userData?.detailGroup].filter(Boolean));
      const st = batchStaticMeshes(mesh, { skip, transparent: true });
      if (mesh.userData?.detailGroup) batchStaticMeshes(mesh.userData.detailGroup); // V_72: nothing in it moves
      this._batchStats.before += st.before;
      this._batchStats.after += st.after;
      this._batchStats.groupsSaved = (this._batchStats.groupsSaved || 0) + compactMaterialGroups(mesh);
      ext.add(mesh);
      // V_44: buildings never move: freeze their matrices (frozenAudit in e2e checks nothing moves later).
      freezeStatic(mesh);
      this._frozenRoots.push(mesh);
      if (mesh.userData?.detailGroup) {
        mesh.userData.detailGroup.userData.lodDetail = true; // V_87: shown and hidden by _updateBuildingLod only
        this.buildingLodItems.push({
          x: b.x,
          z: b.z,
          root: mesh,
          detailGroup: mesh.userData.detailGroup,
          kitWork: mesh.userData.kitWork || null,
          setNear: mesh.userData.setNear || null,
          kit: null,
          near: false,
        });
      }
      if (mesh.userData?.friendBillboard) {
        this.friendBillboards.push(mesh.userData.friendBillboard);
      }
    }
    ext.add(buildHotelClimb3D(HOTEL_PLATFORMS));

    this.shopWorkers = SHOPS.map((shop, i) => {
      const w = buildShopWorker3D(shop, i);
      ext.add(w.root);
      return { shop, mesh: w };
    });

    // 12. Beach Boardwalk Props (shifted onto Bãi Biển Mèo Vàng), Lifeguard Towers & Helipad!
    const bw = buildBoardwalkProps3D(this.nightGlowList);
    bw.position.set(112, 0, -6);
    ext.add(bw);

    for (const [lx, lz] of [[194, 42], [194, -56]]) {
      const lg = buildLifeguardTower3D();
      lg.position.set(lx, 0, lz);
      ext.add(lg);
    }

    const hpad = buildHelipad3D();
    hpad.position.set(186, 0, 70);
    ext.add(hpad);

    // 13. Street Vibrancy Props (Collision-Verified Against ALL 180 Buildings & Roads!):
    //     18+ Street-Food Kiosks, 24+ Café Patios, Street Lamps, Benches, Hydrants, Palm Clusters, Flamingos & Umbrellas!
    const placedProps = [];

    // 13a. Street-Food / Boba Kiosks (target 18+ across avenues, night market, boardwalk, park, campus, pier, islands)
    const kioskCandidates = [
      [13, -46, Math.PI / 2], [13, 46, Math.PI / 2], [-13, -46, -Math.PI / 2], [-13, 46, -Math.PI / 2],
      [99, -46, -Math.PI / 2], [99, 46, -Math.PI / 2], [125, -46, Math.PI / 2], [125, 46, Math.PI / 2],
      [13, -158, Math.PI / 2], [-13, -158, -Math.PI / 2], [56, -126, 0], [-56, -126, 0],
      [13, 158, Math.PI / 2], [-13, 158, -Math.PI / 2], [99, 158, -Math.PI / 2], [125, 158, Math.PI / 2],
      [182, -62, -Math.PI / 2], [182, 46, -Math.PI / 2], [218, -142, 0], [268, -142, 0],
      [272, -32, 0], [318, 66, Math.PI], [230, 166, 0], [-126, -46, -Math.PI / 2],
      [-126, 46, -Math.PI / 2], [-98, -46, Math.PI / 2], [-98, 46, Math.PI / 2], [-238, -28, -Math.PI / 2],
      [38, 40, 0.7], [74, 40, -0.7], [38, 72, 2.4], [74, 72, -2.4],
      [-56, -98, 0], [56, -98, 0], [-56, 98, Math.PI], [56, 98, Math.PI],
    ];
    this.kiosks = [];
    let kioskCount = 0;
    for (const [kx, kz, rot] of kioskCandidates) {
      if (kioskCount >= 18) break;
      if (!isWorldSpotClear(kx, kz, { margin: 2.4, placed: placedProps, minPlacedGap: 8.0 })) continue;
      const kiosk = buildFoodKiosk3D(kioskCount + 1, this.nightGlowList);
      kiosk.position.set(kx, 0, kz);
      const kioskItem = { kind: 'kiosk', x: kx, z: kz, obj: kiosk };
      this._propItems.push(kioskItem);
      this._worldSpots.push(...propSeatsFor('kiosk', kx, kz, rot, kioskItem));
      kiosk.rotation.y = rot;
      ext.add(kiosk);
      this.kiosks.push({ x: kx, z: kz });
      placedProps.push([kx, kz]);
      kioskCount++;
    }
    // Avenue-edge fallback sweep if needed to guarantee >= 18 kiosks
    if (kioskCount < 18) {
      for (const rx of [-112, 0, 112]) {
        for (const side of [-12.2, 12.2]) {
          for (let z = -196; z <= 196 && kioskCount < 18; z += 28) {
            const kx = rx + side;
            if (!isWorldSpotClear(kx, z, { margin: 2.4, placed: placedProps, minPlacedGap: 10.0 })) continue;
            const kiosk = buildFoodKiosk3D(kioskCount + 1, this.nightGlowList);
            kiosk.position.set(kx, 0, z);
            const rot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            const kioskItem = { kind: 'kiosk', x: kx, z: z, obj: kiosk };
            this._propItems.push(kioskItem);
            this._worldSpots.push(...propSeatsFor('kiosk', kx, z, rot, kioskItem));
            kiosk.rotation.y = rot;
            ext.add(kiosk);
            this.kiosks.push({ x: kx, z });
            placedProps.push([kx, z]);
            kioskCount++;
          }
        }
      }
    }

    // 13b. Outdoor Sidewalk Café Patio Sets (target 24+ across plazas, parks, boardwalk, night market, campus, islands)
    this._patioSpots = [];
    const patioCandidates = [
      [40, 50], [72, 50], [40, 62], [72, 62], [56, 40], [56, 72],
      [182, -74], [182, -48], [182, 32], [182, 56], [190, -14], [190, 26],
      [212, -138], [244, -138], [276, -138],
      [268, -16], [286, -16], [316, -14], [284, 72], [312, 72], [296, 98],
      [226, 174], [254, 168],
      [14, -74], [-14, -74], [14, 74], [-14, 74], [98, -74], [126, -74], [98, 74], [126, 74],
      [14, -142], [-14, -142], [14, -184], [-14, -184], [44, -126], [-44, -126],
      [14, 142], [-14, 142], [14, 184], [-14, 184], [98, 142], [126, 142],
      [-98, -74], [-126, -74], [-98, 74], [-126, 74], [-238, 28], [-238, -42],
    ];
    let patioCount = 0;
    for (const [px, pz] of patioCandidates) {
      if (patioCount >= 24) break;
      if (!isWorldSpotClear(px, pz, { margin: 2.0, placed: placedProps, minPlacedGap: 5.2 })) continue;
      const patio = buildCafePatio3D(patioCount + 1);
      patio.position.set(px, 0, pz);
      const rot = (patioCount * 0.8) % (Math.PI * 2);
      const patioItem = { kind: 'cafe', x: px, z: pz, obj: patio };
      this._propItems.push(patioItem);
      this._worldSpots.push(...propSeatsFor('patio', px, pz, rot, patioItem));
      patio.rotation.y = rot;
      ext.add(patio);
      placedProps.push([px, pz]);
      this._patioSpots.push([px, pz]);
      patioCount++;
    }
    if (patioCount < 24) {
      for (const rz of [-112, 0, 112]) {
        for (const side of [-12.0, 12.0]) {
          for (let x = -196; x <= 152 && patioCount < 24; x += 24) {
            const pz = rz + side;
            if (!isWorldSpotClear(x, pz, { margin: 2.0, placed: placedProps, minPlacedGap: 6.5 })) continue;
            const patio = buildCafePatio3D(patioCount + 1);
            patio.position.set(x, 0, pz);
            const patioItem = { kind: 'cafe', x: x, z: pz, obj: patio };
            this._propItems.push(patioItem);
            this._worldSpots.push(...propSeatsFor('patio', x, pz, 0, patioItem));
            ext.add(patio);
            placedProps.push([x, pz]);
            this._patioSpots.push([x, pz]);
            patioCount++;
          }
        }
      }
    }

    // 13c. Street Lamps, Park Benches, Fire Hydrants, Palms, Flamingos & Beach Umbrellas (all collision-checked!)
    const lampSpots = [
      [9.2, -56], [-9.2, -56], [9.2, 56], [-9.2, 56],
      [102.8, -56], [121.2, -56], [102.8, 56], [121.2, 56],
      [158.8, -40], [158.8, 40], [9.2, -168], [-9.2, -168],
      [9.2, 168], [-9.2, 168], [-121.2, -56], [-121.2, 56],
      [-102.8, -56], [-102.8, 56], [9.2, -26], [-9.2, 26],
      [102.8, -168], [102.8, 168], [158.8, -156], [158.8, 156],
    ];
    for (const [lx, lz] of lampSpots) {
      if (!isWorldSpotClear(lx, lz, { margin: 0.7, avoidRoads: false, avoidDoors: true })) continue;
      const lamp = buildStreetLamp3D(this.nightGlowList);
      lamp.position.set(lx, 0, lz);
      this._propItems.push({ kind: 'lamp', x: lx, z: lz });
      if (lx > 0) lamp.rotation.y = Math.PI;
      ext.add(lamp);
    }

    const benchCoords = [
      [44, 44, 0.8], [68, 44, -0.8], [44, 68, 2.3], [68, 68, -2.3],
      [178, -28, -Math.PI / 2], [178, 30, -Math.PI / 2], [290, -10, 0.4], [296, 68, -0.4],
      [11, -28, Math.PI / 2], [-11, 28, -Math.PI / 2], [101, 28, -Math.PI / 2], [123, -28, Math.PI / 2],
      [11, -138, Math.PI / 2], [-11, 138, -Math.PI / 2],
    ];
    for (const [bx, bz, rot] of benchCoords) {
      if (!isWorldSpotClear(bx, bz, { margin: 1.2, avoidRoads: false, placed: placedProps, minPlacedGap: 3.0 })) continue;
      const bench = buildStreetBench3D(Math.abs(bx) + Math.abs(bz));
      bench.position.set(bx, 0, bz);
      const benchItem = { kind: 'bench', x: bx, z: bz, obj: bench };
      this._propItems.push(benchItem);
      this._worldSpots.push(...propSeatsFor('bench', bx, bz, rot, benchItem));
      bench.rotation.y = rot;
      ext.add(bench);
      placedProps.push([bx, bz]);
    }

    const hydrantCoords = [
      [9.5, -18], [-9.5, 18], [102.5, -18], [-102.5, 18],
      [9.5, 86], [158.5, -24], [9.5, -134], [-9.5, 134],
      [-121.5, -18], [121.5, 18], [9.5, 194], [-9.5, -194],
    ];
    for (const [hx, hz] of hydrantCoords) {
      if (!isWorldSpotClear(hx, hz, { margin: 0.6, avoidRoads: false, avoidDoors: true })) continue;
      const hyd = buildHydrant3D(Math.abs(hx) + Math.abs(hz));
      hyd.position.set(hx, 0, hz);
      this._propItems.push({ kind: 'hydrant', x: hx, z: hz, obj: hyd });
      ext.add(hyd);
    }

    const palmCoords = [
      // Bãi Biển Mèo Vàng Promenade
      [176, -84], [176, -52], [176, -18], [176, 18], [176, 52], [176, 84],
      [194, -84], [194, -22], [194, 88], [178, -96], [178, 96],
      // Đảo Đôi Mèo Con (North & South)
      [256, -46], [284, -48], [340, -46], [260, 8], [336, 8],
      [264, 58], [340, 58], [266, 108], [340, 108], [330, -24], [332, 84],
      // Đầm Lầy Cá Sấu Xanh
      [-136, 138], [-192, 134], [-224, 154], [-146, 224], [-244, 210],
      // Công Viên Bút Sáp & Đại Lộ Thành Phố
      [34, 34], [78, 34], [34, 78], [78, 78],
      [12, -40], [44, -40], [-14, 14], [-100, -14], [-242, -52], [-242, 52],
      [101, -96], [101, 96], [-101, -96], [-101, 96], [11, -96], [-11, 96],
      [123, -96], [123, 96], [11, 126], [-11, -126], [101, 126], [101, -126],
    ];
    palmCoords.forEach(([px, pz], i) => {
      // Swamp palms intentionally sit in marshland, so only reject building/road/door overlaps for non-swamp
      const inSwamp = px < -120 && pz > 120;
      if (!inSwamp && !isWorldSpotClear(px, pz, { margin: 1.4, avoidRoads: true, avoidDoors: true, placed: placedProps, minPlacedGap: 3.4 })) {
        return;
      }
      const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
      palm.position.set(px, 0, pz);
      this._propItems.push({ kind: 'palm', x: px, z: pz });
      palm.rotation.y = i * 1.3;
      ext.add(palm);
      placedProps.push([px, pz]);
    });

    for (const [fx, fz, rot] of [
      [196, -16, 0.5], [198, -12, -0.4],
      [256, -8, 1.1], [258, -4, -0.9],
      [318, 96, 0.6], [322, 100, -0.8],
    ]) {
      const fl = buildFlamingo3D(Math.abs(fx));
      fl.position.set(fx, 0, fz);
      fl.rotation.y = rot;
      ext.add(fl);
    }

    const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
    [[196, -70], [196, -34], [196, 10], [196, 56], [284, -8], [292, 98]].forEach(([ux, uz], i) => {
      const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
      umb.position.set(ux, 0, uz);
      ext.add(umb);
      this._worldSpots.push(...propSeatsFor('umbrella', ux, uz, 0, null));
    });
  }

  /**
   * V_29: one shadow stand-in per car body. Parts that move or hide on their own (wheels, rotor,
   * flames, lights and sirens the wreck code hides) keep their own shadows.
   */
  _carShadowStandIn(mesh) {
    const ud = mesh.userData || {};
    const own = new Set([
      ...(mesh.headlights || []), ...(mesh.taillights || []), ...(ud.headlights || []), ...(ud.taillights || []),
      mesh.nitroFlames, ud.nitroFlames, mesh.sirenL, mesh.sirenR, mesh.rotor, ...(mesh.wheels || []),
    ].filter(Boolean));
    const src = [];
    const visit = (o, hiddenAbove) => {
      if (own.has(o)) return;
      const hidden = hiddenAbove || !o.visible;
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.castShadow && !hidden) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (!mats.some((m) => !m || m.alphaTest > 0 || m.alphaMap || m.displacementMap || m.wireframe)) src.push(o);
      }
      for (const ch of o.children) visit(ch, hidden);
    };
    visit(mesh.chassis, false);
    if (src.length < 2) return;
    this._carAudit = this._carAudit || [];
    enableShadowLayer(this.renderer, SHADOW_LAYER);
    mergeShadowCasters(src, mesh.chassis, SHADOW_LAYER);
    this._carAudit.push(...snapshotSources(src, mesh.chassis, { material: false }));
  }

  _buildTraffic() {
    this.cars = VEHICLE_SPECS.map((spec) => {
      const mesh = buildVehicle3D(spec, this.nightGlowList);
      // V_30: paint panels merge into one mesh (repaint swaps one material), and each light pair into one
      // (the world recolours them through their shared material, and a wreck hides them together).
      mergeMeshList(mesh.paintTargets, mesh.chassis);
      mergeMeshList(mesh.headlights, mesh.chassis);
      mergeMeshList(mesh.taillights, mesh.chassis);
      // V_21: merge the body's static parts (paint, lights, sirens, rotor, flames and wheels stay separate).
      batchStaticMeshes(mesh.chassis, {
        skip: new Set([
          ...(mesh.paintTargets || []), ...(mesh.headlights || []), ...(mesh.taillights || []),
          mesh.nitroFlames, mesh.sirenL, mesh.sirenR, mesh.rotor, ...(mesh.wheels || []),
        ].filter(Boolean)),
      });
      this._carShadowStandIn(mesh);
      mesh.root.position.set(spec.x, spec.y || 0, spec.z);
      mesh.root.rotation.y = spec.yaw;
      this.exteriorGroup.add(mesh.root);

      const extraRoute = EXTRA_AI_ROUTES[spec.id] || null;
      const loopName = spec.loop || extraRoute?.loop || null;
      const aiActive = Boolean((!spec.parked && loopName) || extraRoute);

      const seats = getVehicleSeats(spec);
      let waypointIdx = 0;
      let startX = spec.x;
      let startZ = spec.z;
      let startYaw = spec.yaw || 0;
      const lane = aiActive && loopName ? trafficLane(loopName, spec.kind) : null;
      if (lane) {
        // V_21: start on the right-hand lane of its own route, facing along it.
        const entry = nearestLaneEntry({ [loopName]: lane }, spec.x, spec.z);
        [startX, startZ] = entry.pt;
        startYaw = entry.yaw;
        waypointIdx = entry.waypointIdx;
        mesh.root.position.set(startX, spec.y || 0, startZ);
        mesh.root.rotation.y = startYaw;
      }

      return {
        ...spec,
        x: startX,
        z: startZ,
        yaw: startYaw,
        homeX: startX,
        homeZ: startZ,
        homeLoop: aiActive,
        homeLoopName: aiActive ? loopName : null, // V_61: a chase can move a car to another loop; a respawn puts it back
        homeWaypoint: waypointIdx,
        idleS: 0,
        loop: loopName,
        entryPt: null,
        y: spec.y || 0,
        vy: 0,
        grounded: true,
        speed: 0,
        nitro: 100,
        boosting: false,
        drifting: false,
        braking: false,
        mesh,
        waypointIdx,
        ai: aiActive,
        seats,
        seatCount: seats.length,
        seatsState: new Array(seats.length).fill(null),
        npcPassengers: [],
        remoteDriverId: null,
        remoteTarget: null,
        customColor: null,
      };
    });
  }

  /** Seat an NPC behind the wheel of every moving AI car (parked cars, boats and aircraft stay empty). */
  _attachNpcDrivers() {
    this.ejectedDrivers = [];
    this.cars.forEach((car, i) => {
      if (vehicleGetsNpcDriver(car)) this._seatNpcDriver(car, i);
    });
  }

  /** Put an NPC in the driver's seat (uniform to match police cars, fire trucks and ambulances). */
  _seatNpcDriver(car, i = this.cars.indexOf(car)) {
    if (car.npcDriver) return;
    const pal = NPC_PALETTE[(i * 5 + 3) % NPC_PALETTE.length];
    const mesh = buildNpc3D(pal[0], pal[1], pal[2], 700 + i * 13, {
      faceVariant: pickNpcFaceVariant(40 + i),
      job: car.police ? 'police' : (car.firetruck ? 'firefighter' : (car.ambulance ? 'medic' : null)),
    });
    mesh.root.scale.set(0.84, 0.84, 0.84);
    mesh.legL.rotation.x = -1.1;
    mesh.legR.rotation.x = -1.1;
    this.exteriorGroup.add(mesh.root);
    car.npcDriver = { mesh, seed: i };
  }

  /** V_18: a car left standing for a while gets an NPC driver who takes it back into traffic. */
  _tickAbandonedCar(car, dt) {
    if (car.wk && car.wk.state !== 'ok') return; // V_26: nobody takes a burning car or a wreck
    let pd = Math.hypot(this.player.x - car.x, this.player.z - car.z);
    for (const rp of this.remotePlayers?.values?.() || []) pd = Math.min(pd, Math.hypot((rp.x ?? 1e4) - car.x, (rp.z ?? 1e4) - car.z));
    const res = stepAbandonedCar(car.idleS, car, dt, pd);
    car.idleS = res.idle;
    if (!res.takeOver) return;
    // V_21: join the closest right-hand lane (not a corner, which could be across the road).
    const isBus = car.id === BUS.id;
    const route = nearestLaneEntry(isBus ? { [BUS.loop]: trafficLane(BUS.loop) } : trafficLanes(car.kind), car.x, car.z);
    if (!route) return;
    if (isBus) car.homeRoute = { points: planRoute(car.x, car.z, route.pt[0], route.pt[1]).points, i: 1 }; // V_80: back to its line by road
    car.loop = route.loop;
    car.waypointIdx = route.waypointIdx;
    car.entryPt = route.pt;
    car.idleS = 0;
    car.speed = 0;
    car.ai = true;
    this._seatNpcDriver(car);
  }

  /** Kick the NPC driver out of the driver's door: tumble, get up, shake a fist, storm off. */
  _ejectNpcDriver(car, { silent = false } = {}) {
    const drv = car.npcDriver;
    if (!drv) return;
    car.npcDriver = null;
    const state = createEjectedDriver(car, drv.seed);
    drv.mesh.root.visible = true;
    this.ejectedDrivers.push({ mesh: drv.mesh, state });
    if (!silent) {
      audio.play('bonk');
      this._spawnPuff(state.x, state.y + 0.6, state.z, { color: '#fff7e8', vy: 1.8, scale: 1.0, life: 0.5 });
      const lines = ['😤 Ê! Xe tui mà!', '😡 Trả xe đây!', '🙀 Cướp xe giữa ban ngày!', '😾 Tui méc cảnh sát nha!'];
      this.cb.onToast?.(`${lines[drv.seed % lines.length]} (tài xế bị mời xuống)`);
    }
  }

  _updateEjectedDrivers(dt) {
    if (!this.ejectedDrivers?.length) return;
    for (let i = this.ejectedDrivers.length - 1; i >= 0; i--) {
      const d = this.ejectedDrivers[i];
      const ground = getGroundHeight(d.state.x, d.state.y + 0.5, d.state.z, PLATFORMS);
      d.state = stepEjectedDriver(d.state, dt, ground);
      const st = d.state;
      const m = d.mesh;
      if (st.done) {
        this._spawnPuff(st.x, st.y + 0.9, st.z, { color: '#fff7e8', vy: 1.2, scale: 0.8, life: 0.4 });
        this.exteriorGroup.remove(m.root);
        disposeTransientGroup(m.root);
        this.ejectedDrivers.splice(i, 1);
        continue;
      }
      m.root.position.set(st.x, st.y, st.z);
      m.root.rotation.set(st.phase === 'tumble' ? st.spin : 0, st.yaw, st.phase === 'tumble' ? st.spin * 0.4 : 0);
      const shrink = 0.84 * Math.max(0.05, st.opacity);
      m.root.scale.set(shrink, shrink, shrink);
      const t = this.elapsed;
      if (st.phase === 'tumble') {
        m.armL.rotation.x = -2.6; m.armR.rotation.x = -2.6;
        m.legL.rotation.x = 0.8; m.legR.rotation.x = -0.8;
      } else if (st.phase === 'getUp') {
        m.legL.rotation.x = -0.9; m.legR.rotation.x = -0.2;
        m.armL.rotation.x = -0.4; m.armR.rotation.x = -0.4;
      } else if (st.phase === 'angry') {
        m.legL.rotation.x = 0; m.legR.rotation.x = 0;
        m.armL.rotation.x = -0.2;
        m.armR.rotation.x = -2.7 + Math.sin(t * 14) * 0.35; // shaking fist in the air
        m.root.position.y = st.y + Math.abs(Math.sin(t * 9)) * 0.12; // stomping
      } else {
        const sw = Math.sin(t * 12) * 0.7;
        m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
        m.armL.rotation.x = -sw * 0.8; m.armR.rotation.x = sw * 0.8;
        m.root.position.y = st.y + Math.abs(Math.sin(t * 12)) * 0.06;
      }
    }
  }

  /** V_57: the sidewalk graph walkers follow (corners, sidewalks, zebra crossings at the lights). */
  _sidewalkGraph() {
    if (!this._sidewalks) {
      const blocked = (x, z) => isWaterPoint(x, z) || resolveBuildingCollisions(x, z, 0.4, BUILDINGS, 0, { solidEnterable: true }).hit;
      this._sidewalks = buildSidewalkGraph(roadSegments(WORLD), INTERSECTIONS, { blocked });
      this.night.joinGraph(this._sidewalks);
    }
    return this._sidewalks;
  }

  _buildNpcs() {
    // V_57: one constant for the crowd on every device (the walkers; police beats come on top).
    const TARGET = CROWD.target;
    const graph = this._sidewalkGraph();
    const placed = [];
    const specs = [];

    const tryAddNpc = (x, z, role = 'walker') => {
      if (specs.length >= TARGET) return false;
      if (!isWorldSpotClear(x, z, { margin: 1.0, avoidRoads: true, avoidDoors: false, placed, minPlacedGap: 3.4 })) {
        return false;
      }
      placed.push([x, z]);
      specs.push({ x, z, role });
      return true;
    };

    // 1. Café & Plaza Sitters (near placed patio sets & park fountain)
    for (const [px, pz] of (this._patioSpots || []).slice(0, 14)) {
      tryAddNpc(px + 1.4, pz + 0.6, 'sitter');
    }

    // 2. Night-Market, Pier & Plaza Dancers
    const dancerSpots = [
      [48, 56], [64, 56], [56, 46], [56, 66], // Trung Tâm Park Plaza
      [14, -152], [-14, -152], [44, -156], [-44, -156], [56, -142], // Phố Đêm Đèn Lồng
      [216, -134], [244, -134], [272, -134], // Bến Tàu Giải Trí
      [296, -14], [304, 80], // Đảo Đôi Mèo Con
    ];
    for (const [x, z] of dancerSpots) tryAddNpc(x, z, 'dancer');

    // 3. Beachgoers & Boardwalk Strollers (Bãi Biển Mèo Vàng + Đảo Đôi Mèo Con)
    const beachSpots = [
      [182, -80], [186, -60], [190, -38], [186, -14], [192, 6], [186, 28], [192, 48], [184, 78], [188, 98],
      [256, -24], [272, -6], [312, -26], [326, 4], [276, 62], [294, 88], [324, 92], [334, 68],
    ];
    for (const [x, z] of beachSpots) tryAddNpc(x, z, 'beachgoer');

    // 4. Curated District Sidewalk Crowds across ALL 12 Districts
    const districtWalkers = [
      // Trung Tâm Mèowami
      [12, 16], [12, 34], [12, 62], [44, 24], [68, 24], [98, 24], [98, -24], [62, -24], [30, -14], [12, -62],
      // Phố Sắc Màu Bút Sáp
      [-14, 18], [-14, 56], [-14, -24], [-14, -64], [-56, 16], [-56, -16], [-98, 22], [-98, -22], [-126, 22], [-126, -22], [-168, 16], [-168, -16],
      // Phố Đêm Đèn Lồng
      [-14, -126], [14, -126], [-14, -176], [14, -176], [98, -126], [98, -176], [-98, -126], [-98, -176],
      // Khu Đại Học & Sân Vận Động
      [-14, 126], [14, 126], [-14, 168], [14, 168], [-56, 126], [30, 146], [84, 146], [98, 126], [98, 182], [14, 206], [-14, 206],
      // Sân Bay Meo Air
      [-14, -236], [14, -236], [56, -236], [-56, -236], [98, -236],
      // Sân Đua & Công Viên Nhào Lộn
      [-126, -132], [-148, -132], [-196, -132], [-238, -144], [-238, -176],
      // Đồi Hoàng Hôn
      [-238, -24], [-238, 24], [-238, 64], [-268, -24], [-268, 36], [-284, 0],
      // Cảng Mèowami
      [212, 164], [244, 160], [268, 164], [244, 198], [212, 186],
      // Đầm Lầy Cá Sấu Xanh (on wooden swamp decks!)
      [-164, 152], [-168, 192], [-266, 168],
      // Bến Tàu Giải Trí
      [208, -136], [232, -136], [258, -136],
    ];
    // Off the street grid (decks, harbour, hills) they stroll around home; by a street, the sidewalks take them.
    for (const [x, z] of districtWalkers) {
      if (nearestNode(graph, x, z, CROWD.homeM) < 0) tryAddNpc(x, z, 'walker');
    }

    // 5. V_57: sidewalk walkers fill the city up to the target, spread evenly over every sidewalk.
    const spots = sidewalkSpots(graph, 9);
    const walkers = TARGET - NEIGHBOURS.length;
    const need = Math.max(0, walkers - specs.length);
    const stride = need ? spots.length / need : 1;
    for (let k = 0; k < spots.length * 2 && specs.length < walkers; k++) {
      // First pass: evenly spaced; second pass: the spots in between, if a first-pass spot was blocked.
      const idx = k < spots.length ? Math.floor((k * stride) % spots.length) : (Math.floor(k * stride) + 1) % spots.length;
      const sp = spots[idx];
      const at = walkPoint(graph, { ...sp, light: null, waiting: false });
      if (tryAddNpc(at.x, at.z, 'walker')) specs[specs.length - 1].walk = { from: sp.from, to: sp.to, light: null, t: sp.t, waiting: false };
    }

    // V_102: the neighbours are the last of the crowd, not extra people.
    for (const r of NEIGHBOURS) specs.push({ ...neighbourAt(r, this.timePhase), role: 'neighbour', resident: r, job: r.job, fixedName: r.name, fixedLine: r.say[0] });

    // V_16: police officers walking their beat in pairs around three busy blocks.
    for (const [r, [x0, z0, x1, z1]] of POLICE_BEATS.entries()) {
      const route = blockPatrolRoute(x0, z0, x1, z1, 9.4);
      const [sx, sz] = route[0];
      const [nx, nz] = route[1];
      const len = Math.hypot(nx - sx, nz - sz) || 1;
      for (let k = 0; k < 2; k++) {
        const back = k * 1.7;
        specs.push({
          x: sx + ((nx - sx) / len) * (len * 0.3 - back) + (k ? 0.9 : 0),
          z: sz + ((nz - sz) / len) * (len * 0.3 - back),
          role: 'patrol', route, routeLeg: 0, job: 'police', beat: r,
        });
      }
    }

    // V_66: stationed & patrolling Vietnamese precinct guards, scholars, heritage keepers, and security.
    for (const g of VIETNAM_PRECINCT_NPCS) {
      specs.push({
        x: g.x,
        z: g.z,
        yaw: g.yaw,
        role: g.role,
        route: g.route || null,
        routeLeg: 0,
        job: g.job,
        fixedName: g.name,
        fixedLine: g.line,
      });
    }

    // Jobs come from what stands nearby (deterministic, so co-op players see the same city).
    const nearestBuilding = (x, z) => {
      let best = null;
      let bestD = 30;
      for (const b of BUILDINGS) {
        const d = Math.hypot(b.x - x, b.z - z) - Math.max(b.w, b.d) / 2;
        if (d < bestD) { bestD = d; best = b; }
      }
      return best;
    };

    this.npcs = specs.map(({ x, z, yaw = null, role, route = null, routeLeg = 0, job: fixedJob = null, fixedName = null, fixedLine = null, walk = null, resident = null }, i) => {
      const palette = resident?.look || NPC_PALETTE[i % NPC_PALETTE.length];
      const [shirt, pants, hat] = palette;
      const faceVariant = pickNpcFaceVariant(i);
      const job = fixedJob || (role === 'dancer' || resident ? null : pickNpcJob({
        nearBuilding: nearestBuilding(x, z),
        district: getDistrictAt(x, z)?.id || null,
        rand: ((i * 2654435761) % 1000) / 1000,
      }));
      const mesh = buildNpc3D(shirt, pants, hat, i * 17 + 5, { faceVariant, job });
      const initYaw = yaw !== null ? yaw : (i * 1.7) % (Math.PI * 2);
      mesh.root.position.set(x, 0, z);
      mesh.root.rotation.y = initYaw;
      this.exteriorGroup.add(mesh.root);
      const jobLines = job ? NPC_JOBS[job].lines : null;
      return {
        job,
        route,
        routeLeg,
        walk, // V_57: a sidewalk walker's place on the sidewalk graph
        resident, // V_102: a neighbour's row in NEIGHBOURS
        crossing: false,
        index: i,
        name: fixedName || STREET_NPC_NAMES[i % STREET_NPC_NAMES.length],
        role,
        palette,
        faceVariant,
        faceId: faceVariant.id,
        x, z, y: 0, vy: 0,
        homeX: x, homeZ: z,
        yaw: initYaw,
        postYaw: initYaw,
        speed: role === 'sitter' || role === 'dancer' || (role === 'guard' && !route)
          ? 0
          : (role === 'patrol' || role === 'guard')
            ? 2.0
            : (role === 'beachgoer' ? 1.8 : 2.2 + (i % 3) * 0.55),
        walkPhase: i * 1.1,
        turnTimer: 2 + (i % 4),
        mesh,
        bubble: null,
        bubbleTimer: 0,
        line: fixedLine || (jobLines ? jobLines[i % jobLines.length] : NPC_LINES[i % NPC_LINES.length]),
        seatedCarId: null,
      };
    });
  }

  setup({ face, tone, skin, rewards }) {
    this.face = face;
    this.tone = tone || '#f2c29b';
    this.skin = skin;
    this._rebuildPlayerMesh();
    applyFriendBillboardFace(this.friendBillboards, this.face);
    this.outsideVista?.applyFriendFace?.(this.face);

    for (const pm of this.prizeMeshes) {
      this.exteriorGroup.remove(pm.group);
      disposeTransientGroup(pm.group);
    }
    this.prizes = createWorldPrizes(rewards);
    this.prizeMeshes = this.prizes.map((p) => {
      const pm = buildPrize3D(p);
      this.exteriorGroup.add(pm.group);
      return pm;
    });

    this._syncTaskVisuals(true);
    this.resize();
    this._snapCamera();
    this._emitHud();
    if (this.minimap) this._drawMap(this.minimap);
  }

  _syncLocalPlayerVisibility() {
    if (!this.playerMesh) return;
    const hideLocal = this.cameraMode === 'firstperson' && !this.photoMode && !this.activeRide;
    // V_24: a scoped view looks from the eyes; a dead player stays gone after the smoke puff.
    this.playerMesh.root.visible = !hideLocal && !this.combat?.hidesPlayer && !this.party?.hidesMe && !(this.home?.edit >= 0);
    this.canvas.parentElement?.classList.toggle('w3d-fp', hideLocal);
  }

  _buildParachuteMesh() {
    // The group's origin sits at the player's hands (raised over the head while gliding),
    // so the sway pivots there and the risers never come loose from the hands.
    const g = new THREE.Group();
    const canopy = new THREE.Group();
    canopy.position.y = PARACHUTE_SHAPE.canopyLift;
    g.add(canopy);
    const { radius: R, cap, scaleY, scaleZ, stripes } = PARACHUTE_SHAPE;
    stripes.forEach((c, i) => {
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(R, 8, 6, (i / stripes.length) * Math.PI * 2, (Math.PI * 2) / stripes.length, 0, cap),
        crayonMat(c, 90 + i, { side: THREE.DoubleSide }),
      );
      seg.scale.set(1, scaleY, scaleZ);
      canopy.add(seg);
    });
    // Crayon ink: the rim loop and the seams between stripes, drawn on the canopy surface.
    const inkMat = new THREE.LineBasicMaterial({ color: 0x2b1d2e });
    const onDome = (theta, phi) => new THREE.Vector3(
      -R * Math.cos(phi) * Math.sin(theta),
      R * Math.cos(theta) * scaleY,
      R * Math.sin(phi) * Math.sin(theta) * scaleZ,
    );
    const ink = [];
    const RIM_STEPS = 48;
    for (let k = 0; k < RIM_STEPS; k++) {
      ink.push(onDome(cap, (k / RIM_STEPS) * Math.PI * 2), onDome(cap, ((k + 1) / RIM_STEPS) * Math.PI * 2));
    }
    for (let i = 0; i < stripes.length; i++) {
      const phi = (i / stripes.length) * Math.PI * 2;
      for (let k = 0; k < 6; k++) ink.push(onDome((k / 6) * cap, phi), onDome(((k + 1) / 6) * cap, phi));
    }
    canopy.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ink), inkMat));
    // Risers: from points ON the rim (same formula as the dome) down to the hand on the same side.
    const risers = [];
    for (const rim of parachuteRiserAnchors()) {
      const top = new THREE.Vector3(rim.x, rim.y + PARACHUTE_SHAPE.canopyLift, rim.z);
      risers.push(top, new THREE.Vector3(rim.x < 0 ? -PARACHUTE_SHAPE.handX : PARACHUTE_SHAPE.handX, 0, 0));
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(risers), inkMat));
    g.userData.canopy = canopy;
    g.visible = false;
    g.name = 'parachute';
    return g;
  }

  _buildSkidMarks() {
    const geo = new THREE.PlaneGeometry(0.34, 0.95);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x2b2420, transparent: true, opacity: 0.42, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, SKID_RULES.pool);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.name = 'skid-marks';
    this.exteriorGroup.add(mesh);
    this.skid = { mesh, marks: [], next: 0, cd: 0, m: new THREE.Matrix4(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3(), sc: new THREE.Vector3() };
  }

  _stepSkidMarks(dt, car) {
    const sk = this.skid;
    if (!sk) return;
    sk.cd -= dt;
    const skidding = car && car.grounded !== false && Math.abs(car.speed || 0) > SKID_RULES.minSpeed
      && (car.drifting || (car.braking && Math.abs(car.speed) > SKID_RULES.minSpeed + 4));
    if (skidding && sk.cd <= 0) {
      sk.cd = SKID_RULES.interval;
      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);
      for (const side of [-0.85, 0.85]) {
        const mark = { x: car.x - fx * 1.7 + fz * side, y: (car.y || 0) + 0.035, z: car.z - fz * 1.7 - fx * side, yaw: car.yaw, age: 0 };
        sk.marks[sk.next] = mark;
        sk.next = (sk.next + 1) % SKID_RULES.pool;
      }
    }
    let n = 0;
    for (const mark of sk.marks) {
      if (!mark) continue;
      mark.age += dt;
      const scl = skidScale(mark.age);
      if (scl <= 0) continue;
      sk.q.setFromAxisAngle(sk.up, mark.yaw);
      sk.m.compose(sk.v.set(mark.x, mark.y, mark.z), sk.q, sk.sc.set(scl, 1, 1));
      sk.mesh.setMatrixAt(n++, sk.m);
    }
    sk.mesh.count = n;
    if (n) sk.mesh.instanceMatrix.needsUpdate = true;
  }

  _stepLuckyCats(dt) {
    if (!this.luckyCats) return;
    const veh = this.inCar || this.ridingCar;
    const pos = veh ? { x: veh.x, y: veh.y || 0, z: veh.z } : this.player;
    const ev = this.luckyCats.update(dt, this.elapsed, pos, { canCollect: !this.activeDoorBuilding && !this.activeRide && !this.photoMode });
    this._luckyRadar = this.luckyCats.radarDist;
    // V_32: the radar stays silent (the owner asked to drop the "ting ting" near a cat); the HUD still shows its distance.
    if (!ev || ev.type === 'radar') return;
    if (ev.type === 'found') {
      this.cash = earnCash(this.cash, ev.cash);
      saveJSON('w3d-cash', this.cash); // V_62: the cat is saved as found at once, so its cash must be too
      audio.play('luckyCat');
      this._spawnPuff?.(pos.x, (pos.y || 0) + 1.2, pos.z, { color: '#ffcf33', vy: 2.2, scale: 1.4, life: 0.7 });
      this.cb.onToast?.(ev.complete
        ? `🐱👑 Đủ ${ev.total}/${ev.total} Mèo Thần Tài! Thưởng lớn +${ev.cash}💵`
        : `🐱 Mèo Thần Tài ${ev.count}/${ev.total} (${ev.cat.hint}) +${ev.cash}💵`);
      if (ev.complete) this.launchFireworks?.();
      this._emitHud();
    }
  }

  /** V_89: the camera hangs right on the player, at the full distance. */
  _camRest(p, y, dist) {
    this._camAt = Object.assign(this._camAt || {}, { x: p.x, y, z: p.z });
    this._camDist = dist;
    this._camClear = 1;
  }

  _snapCamera() {
    this._syncLocalPlayerVisibility();
    if (this.activeRide && !this.photoMode) {
      const elapsedForRide = (this.activeRide.id === 'ferris' || this.activeRide.id === 'coaster')
        ? this.elapsed
        : this.activeRide.elapsed;
      const pose = computeRidePose(
        this.activeRide.id,
        elapsedForRide,
        this.activeRide.viewYaw,
        this.activeRide.viewPitch,
      );
      this._lastRidePose = pose;
      this.camera.position.set(pose.camPos.x, pose.camPos.y, pose.camPos.z);
      this.camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
      if (typeof pose.fov === 'number' && Math.abs(this.camera.fov - pose.fov) > 0.1) {
        this.camera.fov = pose.fov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const indoors = !!this.activeDoorBuilding || (!this.inCar && !this.ridingCar && !!findInteriorBuilding(this.player.x, this.player.z, this.player.y));
    const activeCar = this.inCar || this.ridingCar;
    const rig = computeCameraRig({
      indoors, mode: this.cameraMode, vehicleKind: activeCar?.kind || null,
      pitch: this.cameraPitch, zoom: this.cameraZoom, focusY: this.player.y || 0,
      swimming: Boolean(this.player.swimming),
    });
    const camDist = rig.dist;
    const camTargetY = rig.targetY;
    const pitch = rig.pitch;

    let desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * camDist;
    let desiredY = Math.max(0.8, camTargetY + Math.sin(pitch) * camDist);
    let desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * camDist;
    if (this.activeDoorBuilding) {
      desiredX = Math.max(-7.0, Math.min(7.0, desiredX));
      desiredY = Math.max(1.4, Math.min(5.0, desiredY));
      desiredZ = Math.max(-6.0, Math.min(6.1, desiredZ));
    }
    this._camRest(this.player, camTargetY, camDist);
    if (this._applyFirstPersonCamera(this.player, camTargetY)) return;
    this.camera.position.set(desiredX, desiredY, desiredZ);
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);
  }

  /** First person: the eye sits in the head and looks along yaw/pitch (no orbit, no lag). */
  _applyFirstPersonCamera(focus, eyeY) {
    if (this.cameraMode !== 'firstperson' || this.photoMode) return false;
    const d = firstPersonLookDir(this.cameraYaw, this.cameraPitch);
    this.camera.position.set(focus.x, eyeY, focus.z);
    this.camera.lookAt(focus.x + d.x * 10, eyeY + d.y * 10, focus.z + d.z * 10);
    return true;
  }

  /** Desktop mouse-look: lock the pointer in first person so plain mouse movement turns the view. */
  _requestMouseLook() {
    if (this.cameraMode !== 'firstperson' || this.photoMode || this.activeRide || !this.running) return;
    if (this._coarsePointer || document.pointerLockElement === this.canvas) return;
    try {
      const r = this.canvas.requestPointerLock?.();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch { /* not allowed without a user gesture: the next click on the canvas asks again */ }
  }

  /**
   * V_40: one hidden copy of everything the world builds on demand (toys, street events, task props,
   * bursts), so warmShaders links their shaders at start. Confetti from a task finished mid-drive
   * linked a program mid-play (e2e caught it 2 runs in 8). The group stays hidden in the scene: its
   * materials keep the programs alive. Glow parts go to a throwaway list so night lighting never
   * shows them. The V_40 unit test fails on a runtime builder missing from this list.
   */
  _addWarmStandIns() {
    const group = new THREE.Group();
    group.name = 'warm-stand-ins';
    group.visible = false;
    const glow = [];
    for (const build of WARM_STAND_INS) {
      try { group.add(build(glow)); } catch (err) { console.error('warm stand-in', err); }
    }
    this.scene.add(group);
  }

  /** True for a moment after a mouse-look move, so driving does not snap the camera back behind the car. */
  /** True while the player is turning the view by hand (see cameraFollowPaused). */
  _followPaused() {
    return cameraFollowPaused({
      dragging: this.dragging, touch: Boolean(this.cb.isTouchLayout?.()),
      lastDragMoveAt: this._lastDragMoveAt, now: this.elapsed, dragTravel: this._dragTravel || 0,
      lastDragEndAt: this._lastDragEndAt ?? null,
    });
  }

  /** V_39/V_40: true while (or just as) touch pointer `id` is a look finger: main.js then fires no tap for it. */
  isLookPointer(id) {
    return isLookFinger(this._fingers, id) || this._liftedLook.has(id);
  }

  /** V_40: touch look sensitivity (settings slider), saved. */
  setLookSens(v) {
    this.lookSens = cleanLookSens(v);
    saveJSON('w3d-look-sens', this.lookSens);
    return this.lookSens;
  }

  /** V_40: the GTA-style foot follow camera on touch, off by default, saved. */
  setFootFollow(on) {
    this.footFollow = Boolean(on);
    saveJSON('w3d-foot-follow', this.footFollow);
    return this.footFollow;
  }

  /** V_40: what a touch finger landed on (see classifyTouchTarget). */
  _touchRole(e) {
    if (!this.running) return 'ignore';
    const t = e.target;
    const canvas = t === this.canvas;
    const el = t?.closest ? t : null;
    return classifyTouchTarget({
      canvas,
      stick: canvas ? inStickArea({ x: e.clientX, zoneRight: this.cb.stickZoneRight?.() || 0, viewW: window.innerWidth, side: this.comfort.side }) : Boolean(el?.closest('#w3d-joy-zone')),
      owned: Boolean(el?.closest('.w3d-steer-wheel, .w3d-steer-stick, .w3d-scope-slider, [data-hold]:not([data-look])')),
      hold: Boolean(el?.closest('[data-hold]')),
      button: Boolean(el?.closest('button, input, select, [role="slider"]')),
      surface: Boolean(el?.closest(TOUCH_PLAY_SURFACE)) && !el.closest('.w3d-dock-body'),
    });
  }

  /** One drag look step (mouse drag, or the owning touch finger with sensitivity applied). */
  _dragLook(dx, dy) {
    // V_30: any move counts (slow aim on 120 Hz screens sends 1 px steps), and so does the travel so far.
    if (dx || dy) this._lastDragMoveAt = this.elapsed;
    const scopeK = this._scopeK();
    dx *= scopeK; dy *= scopeK;
    this._dragTravel = (this._dragTravel || 0) + Math.abs(dx) + Math.abs(dy);
    if (this.activeRide && !this.photoMode) {
      this.activeRide.viewYaw -= dx * 0.0065;
      this.activeRide.viewPitch = Math.max(-0.85, Math.min(0.85, this.activeRide.viewPitch - dy * 0.0045));
      return;
    }
    const look = applyLookDelta({ yaw: this.cameraYaw, pitch: this.cameraPitch, dx, dy, mode: this.cameraMode, photoMode: this.photoMode, vehicle: Boolean(this.inCar || this.ridingCar) });
    this.cameraYaw = look.yaw;
    this.cameraPitch = look.pitch;
  }

  /** V_40: pinch (two fingers on the view, no stick finger) mirrors the mouse wheel. */
  _touchZoom(step) {
    if (this.photoMode) this.photoOrbitDist = cleanDist(this.photoOrbitDist + step * 1.1);
    else if (!this.activeRide) this.zoomCamera(step, 1);
  }

  /** V_40: `dragging` on touch means at least one look finger is down. */
  _syncTouchDrag() {
    const wasDragging = this.dragging;
    this.dragging = lookFingerCount(this._fingers) > 0;
    if (this.dragging && !wasDragging) this._dragTravel = 0;
  }

  /** V_100: how much a move of the hand turns: the setting, and less through a scope. */
  _lookK() { return lookSpeed(this.comfort) * this._scopeK(); }
  _scopeK() { return this.combat?.scoped && !this.photoMode ? scopeLook(this.camera.fov, this.baseFov) : 1; }

  /**
   * V_100: the wheel zooms (V_27: always the view, never the item slots). Two fingers on a touchpad do the same, slower
   * and evenly, and sideways they turn the view. One flick stops at the closest third person; the next one goes in.
   */
  _onWheel(e) {
    const st = stepWheel(this._wheel, e, performance.now() / 1000);
    if (st.turn) { this._dragLook(st.turn * lookSpeed(this.comfort), 0); this._lastMouseLookAt = this.elapsed; return; }
    if (this.photoMode) {
      const by = st.kind === 'wheel' ? st.step : st.zoom;
      if (by) this.photoOrbitDist = cleanDist(this.photoOrbitDist + by * 1.1);
      return;
    }
    if (this.activeRide) return;
    if (this.combat?.scoped) { if (st.step) this.zoomCamera(st.step, 1); return; }
    if (!st.zoom) return;
    const mode = this.cameraMode;
    this.zoomCamera(Math.sign(st.zoom), Math.abs(st.zoom));
    if (st.kind !== 'wheel' && (this.cameraMode !== mode || this.cameraZoom <= CAMERA_ZOOM.min + 1e-6)) st.held = true;
  }

  /** V_100: the setting `arrows`: on foot the arrow keys turn the view, with a soft start and stop. */
  _arrowsLook() { return this.comfort.arrows === 'look' && !this.inCar; }
  _stepArrowLook(dt) {
    const a = this._arrowTurn;
    const on = this._arrowsLook() && !this.photoMode && !this.menuOpen;
    const tx = on ? (this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('arrowleft') ? 1 : 0) : 0;
    const ty = on ? (this.keys.has('arrowdown') ? 1 : 0) - (this.keys.has('arrowup') ? 1 : 0) : 0;
    if (!tx && !ty && !a.x && !a.y) return;
    const k = ease(12, dt);
    a.x = tx || Math.abs(a.x) > 0.02 ? a.x + (tx - a.x) * k : 0;
    a.y = ty || Math.abs(a.y) > 0.02 ? a.y + (ty - a.y) * k : 0;
    const px = 400 * lookSpeed(this.comfort) * dt; // 2.6 rad a second
    this._dragLook(a.x * px, a.y * px * 0.7);
    this._lastMouseLookAt = this.elapsed;
  }

  /** V_100: the player's own keys, saved. */
  setKeys(saved) {
    this.binds = makeBinds(saved);
    this.keys.clear();
    saveJSON('w3d-keys', this.binds.saved);
    return this.binds;
  }

  _recentMouseLook() {
    return this._lastMouseLookAt != null && this.elapsed - this._lastMouseLookAt < 1.5;
  }

  _releaseMouseLook() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
  }

  /** Called whenever cameraMode changes: level the view entering first person, release the mouse leaving it. */
  _onCameraModeChanged(prevMode) {
    if (this.cameraMode === 'firstperson' && prevMode !== 'firstperson') {
      this.cameraPitch = FIRST_PERSON_ENTRY_PITCH;
      this._requestMouseLook();
    } else if (this.cameraMode !== 'firstperson') {
      const lim = cameraPitchLimits(this.cameraMode, this.photoMode, { vehicle: Boolean(this.inCar || this.ridingCar) });
      this.cameraPitch = Math.max(lim.min, Math.min(lim.max, this.cameraPitch));
      this._releaseMouseLook();
    }
  }

  /**
   * V_30: a scope always looks through first person (free look, full pitch range); leaving it puts
   * the third-person view back. Runs every frame, since the scope also drops on reload, weapon swap or a car.
   */
  _syncScopeView() {
    const r = scopeViewStep({
      scoped: Boolean(this.combat?.scoped) && !this.photoMode, mode: this.cameraMode, pitch: this.cameraPitch, saved: this._scopeView || null,
    });
    this._scopeView = r.saved;
    if (r.unscope) { this.combat?.setScope(false); this._emitHud(); }
    if (r.mode === this.cameraMode) return;
    const prevMode = this.cameraMode;
    this.cameraMode = r.mode;
    this._onCameraModeChanged(prevMode);
    if (r.pitch != null) this.cameraPitch = r.pitch;
    this._syncLocalPlayerVisibility();
  }

  setSkin(skin) {
    this.skin = skin;
    this._rebuildPlayerMesh();
  }

  setAccessory(acc, { force = false } = {}) {
    if (!force && acc && acc !== 'none' && this.accessory === acc) {
      this.accessory = 'none';
    } else {
      this.accessory = acc || 'none';
    }
    saveJSON('w3d-accessory', this.accessory);
    if (this.accessory !== 'none') this.note('hats', this.accessory);
    if (this.animals) this.animals.giveBack(); // V_81: a new hat ends the monkey's game
    setPlayerAccessory3D(this.playerMesh, this.accessory);
    if (this.cars) this._emitHud();
  }

  /** V_72: report something the player did to the city book (stats: world3d-progress-logic.js). */
  note(stat, value = 1) {
    this.book.note(stat, value);
  }

  setTimeMode(mode) {
    this.timeMode = mode;
    if (mode === 'day') this.timePhase = 0.14;
    else if (mode === 'sunset') this.timePhase = 0.55;
    else if (mode === 'night') this.timePhase = 0.85;
    this._applyTimeOfDay(true);
    this._emitHud();
  }

  setWeatherMode(mode) {
    if (this._isGuest()) { // V_58: the host sets the shared weather
      this.cb.onToast?.('🌦️ Chủ phòng chọn thời tiết');
      return this.getWeatherSnapshot();
    }
    const pal = getTimeOfDayPalette(this.timePhase);
    this.weatherState = setWeatherMode(this.weatherState, mode, pal.mode);
    saveJSON('w3d-weather', this.weatherState.mode);
    audio.play('weatherChange');
    this._applyTimeOfDay(true);
    this._emitHud();
    const meta = WEATHER_META[this.weatherState.active];
    if (meta) {
      const suffix = this.weatherState.mode === 'auto' ? ' (Tự động)' : '';
      this.cb.onToast?.(`${meta.icon} Thời tiết: ${meta.label}${suffix}`);
    }
    return this.getWeatherSnapshot();
  }

  getWeatherSnapshot() {
    const pal = getTimeOfDayPalette(this.timePhase);
    const atmos = this._lastAtmos || getWeatherAtmosphere(this.weatherState, pal);
    return {
      mode: this.weatherState.mode,
      active: this.weatherState.active,
      icon: atmos.weatherIcon,
      label: atmos.weatherLabel,
      rainbowActive: atmos.rainbowAlpha > 0.35,
      rainbowAlpha: atmos.rainbowAlpha,
      modes: WEATHER_MODES,
    };
  }

  getStreetLifeStats() {
    return this.streetLife ? { ...this.streetLife.stats } : null;
  }

  getOutsideVistaStats() {
    return this.outsideVista?.getStats?.() || null;
  }

  _saveCollection() {
    saveJSON('w3d-collection', this.collection);
  }

  _applyCollectionMilestone(res) {
    if (!res?.newlyUnlockedAccessory) return;
    const ms = res.newlyUnlockedAccessory;
    this.setAccessory(ms.accessory, { force: true });
    this.cb.onToast?.(`🎁 Mở khóa Sổ Tay (${res.totalUniqueSpecies} loài)! Đã đeo ${ms.name}!`);
  }

  setPet(petId) {
    const spec = PET_CATALOG.find((p) => p.id === petId) || PET_CATALOG[0];
    this.petId = spec.id;
    saveJSON('w3d-pet', this.petId);
    this.activitiesSys?.setPet?.(this.petId);
    if (this.petId !== 'none') {
      this._petHeartSeq += 1;
      audio.play('petHappy');
      this.cb.onToast?.(`🐾 Đã chọn bạn đồng hành: ${spec.name}!`);
    } else {
      this.cb.onToast?.('🐾 Đã cất thú cưng.');
    }
    this._emitHud();
    return this.petId;
  }

  getCollectionSnapshot() {
    return getCollectionSummary(this.collection);
  }

  teleportToLandmark(id) {
    const spot = FAST_TRAVEL_SPOTS.find((s) => s.id === id);
    if (!spot || this._deadLock()) return false;
    this._teleportTo(spot);
    const visitRes = recordLandmarkVisit(this.collection, spot.id);
    if (visitRes.isNew) {
      this.collection = visitRes.state;
      this._saveCollection();
    }
    this.cb.onToast?.(`🚀 Đã dịch chuyển tới ${spot.name}!`);
    this._emitHud();
    return true;
  }

  /** V_69: the beacons the player has connected, for the MeoOS map's travel list. */
  beaconTravel() {
    return beaconTravelList([...this.unlockedBeacons]);
  }

  /** V_69: fast travel to a connected beacon, landing beside it on dry ground, facing it. */
  teleportToBeacon(id) {
    if (!this.unlockedBeacons.has(id) || this._deadLock()) return false;
    const beacon = REGION_BEACONS.find((b) => b.id === id);
    const spot = beaconTravelSpot(beacon, (x, z) => isPointInsideBuilding(x, 1, z) || isWaterPoint(x, z));
    if (!spot) return false;
    this._teleportTo(spot);
    this.player.yaw = spot.yaw;
    this.cb.onToast?.(`⚡ Đã dịch chuyển tới Trụ ${spot.name}!`);
    this._emitHud();
    return true;
  }

  /** V_46: the first open of the world each day pays a gift that grows with the streak. */
  _claimDailyGift(today = localDayKey()) {
    const res = claimDailyGift(loadJSON('w3d-daily', null), today);
    if (!res.reward) return res;
    saveJSON('w3d-daily', res.state);
    this.cash = earnCash(this.cash, res.reward);
    saveJSON('w3d-cash', this.cash);
    const flame = res.streak > 1 ? ` · chuỗi ${res.streak} ngày 🔥` : '';
    // Wait a beat so the toast shows after the world fades in.
    setTimeout(() => {
      if (!this.running) return;
      audio.play('taskDone');
      this.fireConfetti({ x: this.player.x, y: (this.player.y || 0) + 1.4, z: this.player.z }, false);
      this.cb.onToast?.(`🎁 Quà mỗi ngày: +💵${res.reward}${flame}`);
      this._emitHud();
    }, 1200);
    return res;
  }

  /** V_51: the host turns PvP on or off for the room (saved as their choice for next time). */
  setRoomPvp(on) {
    saveJSON('w3d-pvp', Boolean(on));
    const ok = this.mp?.setPvp(Boolean(on));
    this._emitHud?.();
    return ok;
  }

  /** V_45: warp next to a co-op friend (outside their building's door when they are indoors). */
  warpToPeer(id) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return false;
    if (this._deadLock()) {
      this.cb.onToast?.('💤 Đang bất tỉnh, chưa dịch chuyển được');
      return false;
    }
    const now = this.elapsed;
    if (now - (this._lastWarpAt ?? -Infinity) < WARP_RULES.cooldownS) return false;
    const b = rp.interiorId ? BUILDING_BY_ID.get(String(rp.interiorId).split('#')[0]) : null;
    // The latest state received (tx/tz), not the smoothed draw position, which lags after a jump.
    const at = { x: rp.tx ?? rp.x, y: rp.ty ?? rp.y, z: rp.tz ?? rp.z, yaw: rp.tyaw ?? rp.yaw };
    const spot = warpSpotNear(at, {
      exit: b ? exitPose(b) : null,
      isBlocked: (x, z) => isPointInsideBuilding(x, 1, z),
      ground: (x, z) => {
        const y = getGroundHeight(x, (at.y || 0) + 0.5, z, PLATFORMS);
        return Number.isFinite(y) ? y : 0;
      },
    });
    if (!spot) return false;
    this._lastWarpAt = now;
    this._teleportTo(spot);
    this.player.yaw = spot.yaw;
    this.cb.onToast?.(`🚀 Đã tới chỗ ${rp.name || 'bạn chơi'}!`);
    this._emitHud();
    return true;
  }

  _teleportTo(spot) {
    if (this.activeDoorBuilding) {
      this._doorToken++;
      this._doorBusy = false;
      this.cb.onDoorFade?.(false);
      this._resetInteriorImmediate();
    }
    this._endTransientActions();
    if (this.activeRide) {
      this.activeRide = null;
      this._lastRidePose = null;
    }
    if (this.ridingCar || this.ridingPeerId) this.toggleVehicle();
    if (this.inCar && (this.inCar.kind === 'boat' || (spot.y || 0) > 0)) this.toggleVehicle();
    if (this.inCar) {
      this.inCar.x = spot.x;
      this.inCar.z = spot.z;
      this.inCar.y = spot.y || 0;
      this.inCar.speed = 0;
    }
    this.player.x = spot.x;
    this.player.z = spot.z;
    this.player.y = spot.y || 0;
    this.player.vy = 0;
    this._petPos = { x: spot.x, y: spot.y || 0, z: spot.z - 1.5, yaw: this.player.yaw };
    audio.play('wishChime');
    this._updateBuildingLod(true);
    this._snapCamera();
    this._updateDetailCull();
  }

  launchFireworks(originPos = null) {
    const now = performance.now();
    if (now < (this._fireworkCd || 0)) return false;
    this._fireworkCd = now + 450;
    const basePos = originPos || this.getWorldAnchorPos();
    this._fireworkOrigin = { x: basePos.x, y: basePos.y || 0, z: basePos.z };
    this._fireworkSalvoSeq += 1;
    this.note('fireworks');
    const colRes = recordFirework(this.collection);
    this.collection = colRes.state;
    this._saveCollection();
    audio.play('fireworkLaunch');
    setTimeout(() => {
      if (this.running) audio.play('fireworkBoom');
    }, 720);
    this._showLocalBubble('🎆 Pháo hoa!');
    this.cb.onToast?.('🎆 Đã bắn chùm pháo hoa Mèowami rực rỡ!');
    this._emitHud();
    return true;
  }

  /** V_74: the stall or vendor you stand next to, and what its shop dialog shows. */
  nearVendor() { return this.combat?.nearVendor() || (this.angler?.near() ? this.angler.stall : null) || this.night?.near() || null; }

  vendorInteraction(v = this.nearVendor()) {
    if (v?.market) return this.night.interaction(v);
    return v && v === this.angler?.stall ? this.angler.interaction() : this.combat.vendorInteraction(v || undefined);
  }

  startFishing(spot = null) {
    if (this.activeDoorBuilding || this.photoMode || this.activeRide || this.inCar || this.ridingCar || this.ridingPeerId || this.player.swimming) {
      return false;
    }
    if (this.fishingState.phase !== 'idle') {
      if (!spot) {
        this.cancelFishing();
        return false;
      }
      return false;
    }
    const targetSpot = spot || findNearestFishingSpot(this.player.x, this.player.z, this.player.y || 0);
    if (!targetSpot) {
      this.cb.onToast?.('🎣 Hãy lại gần biển, cầu gỗ hoặc hồ công viên để câu cá!');
      return false;
    }
    this.player.yaw = Math.atan2(targetSpot.castX - this.player.x, targetSpot.castZ - this.player.z);
    const pal = getTimeOfDayPalette(this.timePhase);
    this.fishingState = castFishingLine(this.fishingState, targetSpot, pal.mode);
    audio.play('fishingCast');
    this._showLocalBubble('🎣 Thả câu...');
    this.cb.onToast?.(`🎣 Đã thả câu tại ${targetSpot.name}! Đợi cá cắn câu...`);
    this._emitHud();
    return true;
  }

  reelFishing() {
    if (this.fishingState.phase === 'idle') return { ok: false, event: 'idle' };
    return this._fishDone(this.angler.reel());
  }

  /** Pay, note and tell what a pull or a fight led to. */
  _fishDone(res) {
    if (res.event === 'pull') return res;
    if (res.ok && res.fish) {
      this.cash = earnCash(this.cash, res.reward + this.angler.sell(res.fish));
      saveJSON('w3d-cash', this.cash);
      audio.play('fishingCatch');
      this._petHeartSeq += 1;
      const colRes = recordFishCatch(this.collection, res.fish.id, res.sizeCm);
      this.note('fish');
      this.neighbours.caught(); // V_102
      this.stories.tell('fish');
      this.note('fishBig', res.sizeCm);
      this.collection = colRes.state;
      this._saveCollection();
      const newTag = colRes.isNewSpecies ? ' ✨ LOÀI MỚI!' : (colRes.isNewBest ? ' 🏅 KỶ LỤC MỚI!' : '');
      this._showLocalBubble(`${res.fish.emoji} +💵 ${res.reward}`);
      this.cb.onToast?.(`🎣 Câu được ${res.fish.emoji} ${res.fish.name} (${res.sizeCm}cm • +💵 ${res.reward})!${newTag}`);
      this._applyCollectionMilestone(colRes);
    } else if (res.event === 'hooked') {
      audio.play('fishingBite');
      this.hear('bite', this.player);
      this._showLocalBubble('💪 Dính rồi!');
    } else if (res.event === 'snapped') {
      audio.play('bonk');
      this.cb.onToast?.('💥 Đứt dây! Dây đỏ thì buông tay một chút nhé.');
    } else if (res.event === 'early') {
      audio.play('pop');
      this.cb.onToast?.('🎣 Giật hơi sớm rồi! Đợi dấu ❗ CẮN CÂU nhé!');
    } else {
      audio.play('bonk');
      this.cb.onToast?.('🐟 Cá tuột mất rồi! Thử thả câu lại nhé!');
    }
    this._emitHud();
    return res;
  }

  cancelFishing({ silent = false } = {}) {
    if (this.fishingState.phase === 'idle') return false;
    this.fishingState = cancelFishing(this.fishingState);
    if (!silent) this.cb.onToast?.('🎣 Đã thu cần câu.');
    this._emitHud();
    return true;
  }

  catchNearbyCritter() {
    if (this.activeDoorBuilding || this.photoMode || this.activeRide || this.inCar || this.ridingCar || this.ridingPeerId) {
      return false;
    }
    const target = findNearestCritter(this.player.x, this.player.z, this.player.y || 0, this.critters);
    if (!target) return false;
    const pal = getTimeOfDayPalette(this.timePhase);
    const res = catchCritter(this.critters, target.id, pal.mode);
    if (!res.ok) return false;
    this.critters = res.critters;
    this.cash = earnCash(this.cash, res.reward);
    saveJSON('w3d-cash', this.cash);
    audio.play('bugCatch');
    this._petHeartSeq += 1;
    const sp = res.species || res.critter;
    const colRes = recordCritterCatch(this.collection, sp.id);
    this.collection = colRes.state;
    this._saveCollection();
    const newTag = colRes.isNewSpecies ? ' ✨ LOÀI MỚI!' : '';
    this._showLocalBubble(`${sp.emoji} +💵 ${res.reward}`);
    this.cb.onToast?.(`${sp.emoji} Đã bắt ${sp.name} (+💵 ${res.reward})!${newTag}`);
    this._applyCollectionMilestone(colRes);
    this._emitHud();
    return true;
  }

  boardScenicRide(rideId = null) {
    if (this.activeDoorBuilding || this.photoMode || this._deadLock()) return false;
    if (this.roomSeat) this.standUp();
    this._nearRoomSpot = null;
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    if (this.inCar || this.ridingCar || this.ridingPeerId) this.toggleVehicle();
    const ride = (rideId ? SCENIC_RIDES.find((r) => r.id === rideId) : null)
      || findNearestScenicRide(this.player.x, this.player.z, this.player.y || 0);
    if (!ride) return false;
    this.activeRide = {
      id: ride.id,
      ride,
      elapsed: 0,
      viewYaw: 0,
      viewPitch: 0,
    };
    this._lastRidePose = null;
    this.note('scenic', ride.id);
    audio.play('rideBell');
    this._syncLocalPlayerVisibility();
    this.cb.onToast?.(`${ride.emoji} Đang trải nghiệm ${ride.name}! ${this._ctl('Kéo chuột xoay 360° • F để xuống', 'Vuốt để xoay 360° • Chạm 🚪 để xuống')}`);
    this._emitHud();
    return true;
  }

  exitScenicRide() {
    if (!this.activeRide) return false;
    const ride = this.activeRide.ride;
    this.activeRide = null;
    this._lastRidePose = null;
    if (ride?.boardPos) {
      this.player.x = ride.boardPos.x;
      this.player.y = ride.boardPos.y || 0;
      this.player.z = ride.boardPos.z;
      this.player.vy = 0;
    }
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    audio.play('door');
    this._snapCamera();
    this.cb.onToast?.(`🚪 Đã rời ${ride.name}`);
    this._emitHud();
    return true;
  }

  /** V_50: start line (🏁), next-gate marker and the ghost car of the best lap. */
  _buildPinMarker() {
    const color = '#b45cff';
    const group = new THREE.Group();
    group.name = 'map-pin';
    group.visible = false;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1.3, 60, 10, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.y = 30;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.2, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    const label = badgeSprite('📍', { bg: '#e9d4ff', size: 1.9, fontSize: 40 });
    label.position.y = 6;
    group.add(beam, ring, label);
    group.userData = { beam, ring, label };
    return group;
  }

  _placePinMarker(at) {
    const y = getGroundHeight(at.x, 200, at.z, PLATFORMS);
    this.pinGroup.position.set(at.x, Number.isFinite(y) ? y : 0, at.z);
  }

  /** V_43: set the pin at a world point, or clear it with null. */
  setPin(point) {
    this.pin = point ? { x: point.x, z: point.z } : null;
    this._pinPlan = null;
    this._pinRoute = null;
    const marked = this.pin || this._ringPlace;
    if (marked) this._placePinMarker(marked);
    this.pinGroup.visible = Boolean(marked);
    this._stepPin(true);
    this._emitHud();
  }

  /** V_73: pin an album place, so the GPS leads there. */
  pinPlace(at) {
    this.setPin(at);
    this.cb.onToast?.('📍 Đã ghim điểm đến: đi theo đường tím trên bản đồ');
    this.mp?.sendPin?.(this.pin);
  }

  /** V_43: a tap on a map canvas `W` pixels wide at (px, py): set the pin there, or clear it. */
  mapTap(px, py, W) {
    const p = mapToWorld(px, py, W);
    const next = pinTap(this.pin, p.x, p.z);
    this.setPin(next);
    audio.play(next ? 'pop' : 'door');
    this.cb.onToast?.(next ? '📍 Đã ghim điểm đến: đi theo đường tím trên bản đồ' : '📍 Đã gỡ ghim');
    this.mp?.sendPin?.(next);
    return next;
  }

  _pinRef() {
    return this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
  }

  /** V_48: what the GPS routes to: the pin, else the active task, else the nearest open prize. */
  /** The ring the game itself sets: a bowl to deliver (V_91), else the guide's (V_78). */
  get _ringPlace() { return this.party?.on ? null : this.kitchen?.ring || this.festival?.ring || this.neighbours?.ring || this.stories?.ring || (this.rescue?.shift ? null : this.guide.place); }

  /** Where a job at the wheel leads: a rescue shift (V_97), else the next bus stop (V_80). */
  _jobGoal() { return this.rescue.goal() || this.bus.goal(); }

  _navGoal(ref) {
    const ring = this.party.nextGate() || this.roads.nextGate() || this.challenges.nextGate();
    if (ring) return { kind: 'trial', x: ring.x, z: ring.z };
    const spot = this.pin || this._ringPlace; // V_78: the guide's ring is a pin the player did not set
    if (spot) return { kind: 'pin', x: spot.x, z: spot.z };
    const stop = this._jobGoal();
    if (stop) return { kind: 'task', x: stop.x, z: stop.z };
    const g = pickGoal(this.prizes, this.taskState.activeTask, ref.x, ref.z);
    return g ? { kind: g.kind, x: g.x, z: g.z } : null;
  }

  _stepPin(force = false) {
    const ref = this._pinRef();
    if (this.pin && !this.activeDoorBuilding && pinReached(this.pin, ref.x, ref.z)) {
      this.pin = null;
      this._pinRoute = null;
      if (this._ringPlace) this._placePinMarker(this._ringPlace);
      this.pinGroup.visible = Boolean(this._ringPlace);
      audio.play('ding');
      this.cb.onToast?.('📍 Đã tới điểm ghim!');
      this._emitHud();
      force = true;
    }
    const goal = this._navGoal(ref);
    if (!goal) {
      this._pinRoute = null;
      this._navKey = '';
      return;
    }
    const key = `${goal.kind}:${Math.round(goal.x)}:${Math.round(goal.z)}`;
    if (force || key !== this._navKey || needsReplan(this._pinPlan, ref.x, ref.z, this.elapsed)) {
      const veh = this.inCar || this.ridingCar;
      const direct = Boolean(veh && (veh.kind === 'boat' || veh.kind === 'heli' || veh.kind === 'plane')) || Boolean(this.player.parachute);
      this._pinRoute = planRoute(ref.x, ref.z, goal.x, goal.z, { direct });
      this._pinRoute.kind = goal.kind;
      this._pinPlan = { fx: ref.x, fz: ref.z, at: this.elapsed };
      this._navKey = key;
    }
    if (!this.pin && !this._ringPlace) return;
    const { ring, label } = this.pinGroup.userData;
    const pulse = 1 + Math.sin(this.elapsed * 4) * 0.08;
    ring.scale.set(pulse, pulse, pulse);
    label.position.y = 6 + Math.sin(this.elapsed * 2.5) * 0.4;
  }

  setFullMapCanvas(canvas) {
    this.fullMapCanvas = canvas;
    if (canvas) this._drawMap(canvas);
  }

  _rebuildPlayerMesh() {
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh.root);
      // V_62: free the old rig (every return to the 3D world rebuilds it). The gun and vest are
      // rebuilt on the new arm and torso by the combat step.
      disposeTransientGroup(this.playerMesh.root);
      if (this.combat) { this.combat.gunMesh = null; this.combat.gunFor = undefined; this.combat.vestMesh = null; this.combat.vestFor = undefined; }
    }
    this.playerMesh = buildPlayer3D(this.skin, this.face, this.tone);
    setPlayerAccessory3D(this.playerMesh, this.animals?.stolen ? 'none' : this.accessory);
    this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerMesh.root.rotation.y = this.player.yaw;
    this._syncLocalPlayerVisibility();
    this.scene.add(this.playerMesh.root);
  }

  /** Enter a door-enterable building (or floor 2+ of a walk-in building via its interior stairs). */
  async enterDoorBuilding(buildingOrId, startFloor = 1) {
    const b = typeof buildingOrId === 'string'
      ? BUILDINGS.find((x) => x.id === buildingOrId)
      : buildingOrId;
    const isWalkInUpper = Boolean(b && b.enterable && !b.doorEnterable && startFloor >= 2);
    if (!b || (!b.doorEnterable && !isWalkInUpper) || this.activeDoorBuilding || this._doorBusy || this._deadLock()) return false;
    if (!isWalkInUpper && doorLocked(this.wanted?.stars)) {
      // V_61: chased by the police (3 stars and up): no hiding indoors.
      this.cb.onToast?.('🚨 Cảnh sát đang truy đuổi, không vào nhà được! Cắt đuôi trước đã.');
      audio.play('bonk');
      return false;
    }

    if (this.roomSeat) this.standUp();
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    this.getOff();

    const token = ++this._doorToken;
    this._doorBusy = true;
    this.exteriorReturnPos = isWalkInUpper
      ? { x: this.player.x, y: this.player.y || 0, z: this.player.z, yaw: this.player.yaw || 0 }
      : exitPose(b, 2.2);

    try {
      this.cb.onDoorFade?.(true);
      audio.play('door');
      await new Promise((r) => setTimeout(r, 180));
      if (!this.running || this._doorToken !== token) return false;

      while (this.interiorGroup.children.length) {
        const child = this.interiorGroup.children[0];
        this.interiorGroup.remove(child);
        disposeTransientGroup(child);
      }
      this.interiorGlowList = [];
      this.stuntState = createStuntState();

      this.home.open(b); // V_116: whose home is it?
      const interaction = this._buildRoom(b, startFloor);
      let sx = 0;
      let sz = INDOOR_CAMERA.spawnZ;
      if (this.roomFloor >= 2) {
        const st = this.roomSpots.find((sp) => sp.type === 'stairs' && sp.dir === 'down')
          || this.roomSpots.find((sp) => sp.type === 'stairs');
        if (st) {
          const placed = resolveInteriorMove(st.x, st.z + 0.3, this.interiorState?.colliders || [], PLAYER_RADIUS, ROOM.walk);
          sx = placed.x;
          sz = placed.z;
        }
      }

      this.exteriorGroup.visible = false;
      this.interiorGroup.visible = true;

      this.player = {
        ...this.player,
        x: sx,
        y: 0,
        z: sz,
        vy: 0,
        yaw: Math.PI,
        moving: false,
        speed: 0,
      };
      if (this.playerMesh) {
        this.playerMesh.root.position.set(sx, 0, sz);
        this.playerMesh.root.rotation.y = Math.PI;
        this.playerMesh.root.scale.set(1, 1, 1);
        this.playerMesh.legL.rotation.x = 0;
        this.playerMesh.legR.rotation.x = 0;
      }

      this.cameraYaw = 0;
      this.cameraPitch = Math.min(this.cameraPitch, 0.28);
      this._applyTimeOfDay(true);
      this._snapCamera();

      this.cb.onToast?.(this.roomFloor >= 2
        ? `⬆ Lên ${interaction.name || b.label}!`
        : this.home.hello(b) || `🚪 Chào mừng vào ${interaction.name || b.label}!`);
      this._emitHud();
      return true;
    } finally {
      if (this._doorToken === token) {
        this._doorBusy = false;
        this.cb.onDoorFade?.(false);
      }
    }
  }

  /**
   * Build one floor of a building's room (V_20 furnishing, V_21/V_64 multi-floor) and make it active.
   * Returns the building's interaction, named for the floor.
   */
  _buildRoom(b, floor = 1) {
    this.note('rooms', b.id);
    const base = getBuildingInteraction(b.id) || {};
    // V_20: each building is furnished for what it is (hospital, nail spa, phở shop, ...).
    const home = this.home.room(b, floor); // V_116: somebody's own home, else the building's room
    const layout = home?.layout || buildingFloorLayout(b, floor, { lite: this._isMobile });
    const interaction = home ? { ...base, name: home.title } : layout.floor >= 2 ? { ...base, name: layout.floorName } : base;
    this.interiorState = buildInteriorRoom3D(layout.palette, home ? { ...b, label: home.title } : b, interaction, this.interiorGlowList, { furnished: true, job: layout.job, worker: !home });
    const furnished = buildInteriorLayout3D(this.interiorState.group, layout, { makeSign: getSignMat });
    this.interiorState.layout = layout;
    this.interiorState.colliders = layout.colliders;
    this.interiorState.anims = furnished.anims;
    this.interiorGroup.add(this.interiorState.group);
    this.activeDoorBuilding = b;
    this.roomFloor = layout.floor;
    this._removeRoomCat();
    // V_21: seats, beds, stairs and the fun spot of this room.
    this.roomSpots = home ? [...layout.spots] : roomSpots(layout);
    this.roomSeat = null;
    this.timingGame = null;
    this._nearRoomSpot = null;
    this.home.dressed(this.interiorState);
    return interaction;
  }

  /** V_116: the same room again, furnished anew, with the player where they stand (a home whose furniture moved). */
  rebuildRoom() {
    const old = this.interiorState?.group;
    this.interiorGroup.remove(old);
    disposeTransientGroup(old);
    this.interiorGlowList = [];
    this._buildRoom(this.activeDoorBuilding, this.roomFloor);
    this._applyTimeOfDay(true);
  }

  /** V_21: co-op and cooldown id of the room the player is in (`${id}#2` upstairs). */
  _roomId() {
    return this.home.roomId(floorRoomId(this.activeDoorBuilding?.id || null, this.roomFloor || 1));
  }

  /** V_21/V_64: take the stairs to another floor (or back down to a walk-in building's ground floor). */
  async changeFloor(targetFloor = null) {
    const b = this.activeDoorBuilding;
    if (!b || this._doorBusy) return false;
    const total = buildingFloorCount(b);
    if (total < 2) return false;
    const prevFloor = this.roomFloor || 1;
    let nextFloor = targetFloor ?? (prevFloor < total ? prevFloor + 1 : prevFloor - 1);
    if (b.enterable && !b.doorEnterable && nextFloor <= 1) {
      return this.exitDoorBuilding();
    }
    nextFloor = Math.max(1, Math.min(total, nextFloor));
    if (nextFloor === prevFloor) return false;
    const goingUp = nextFloor > prevFloor;
    const token = ++this._doorToken;
    this._doorBusy = true;
    try {
      this.cb.onCloseShop?.();
      this.cb.onDoorFade?.(true);
      audio.play('door');
      await new Promise((r) => setTimeout(r, 180));
      if (!this.running || this._doorToken !== token || this.activeDoorBuilding !== b) return false;
      if (this.timingGame) this.cb.onTimingGame?.(null);
      while (this.interiorGroup.children.length) {
        const child = this.interiorGroup.children[0];
        this.interiorGroup.remove(child);
        disposeTransientGroup(child);
      }
      this.interiorGlowList = [];
      const interaction = this._buildRoom(b, nextFloor);
      // Arrive at the matching return stairs of the new floor, facing into the room.
      const matchDir = goingUp ? 'down' : 'up';
      const st = this.roomSpots.find((sp) => sp.type === 'stairs' && sp.dir === matchDir)
        || this.roomSpots.find((sp) => sp.type === 'stairs')
        || { x: 0, z: INDOOR_CAMERA.spawnZ };
      const placed = resolveInteriorMove(st.x, st.z + 0.3, this.interiorState?.colliders || [], PLAYER_RADIUS, ROOM.walk);
      this.player = { ...this.player, x: placed.x, y: 0, z: placed.z, vy: 0, yaw: Math.PI, moving: false, speed: 0 };
      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, 0, this.player.z);
        this.playerMesh.root.rotation.set(0, Math.PI, 0, 'XYZ');
      }
      this._applyTimeOfDay(true);
      this._snapCamera();
      this.cb.onToast?.(goingUp
        ? `⬆ Lên ${interaction.name}!`
        : (this.roomFloor === 1 ? `⬇ Xuống tầng 1: ${interaction.name || b.label}` : `⬇ Xuống ${interaction.name}!`));
      this._emitHud();
      return true;
    } finally {
      if (this._doorToken === token) {
        this._doorBusy = false;
        this.cb.onDoorFade?.(false);
      }
    }
  }

  /** Exit the active interior room back to the exterior Mèowami street. */
  async exitDoorBuilding() {
    if (!this.activeDoorBuilding || this._doorBusy) return false;
    const token = ++this._doorToken;
    this._doorBusy = true;
    try {
      this.cb.onCloseShop?.();
      this.cb.onDoorFade?.(true);
      audio.play('door');
      await new Promise((r) => setTimeout(r, 180));
      if (!this.running || this._doorToken !== token) return false;

      this._resetInteriorImmediate();
      this._snapCamera();
      this._emitHud();
      return true;
    } finally {
      if (this._doorToken === token) {
        this._doorBusy = false;
        this.cb.onDoorFade?.(false);
      }
    }
  }

  /** V_31: a dead player boards nothing (cars, seats, rides, rooms) until they respawn. */
  _deadLock() { return Boolean(this.combat?.dead); }

  /** V_31: respawn calls this so the player leaves every place they can be in before the teleport. */
  leaveAllPlaces() {
    if (this.roomSeat) this.standUp();
    this.getOff();
    if (this.activeDoorBuilding) this._resetInteriorImmediate();
    this._endTransientActions();
  }

  /** V_120: off whatever carries you (a scenic ride, a car, an animal). Before every trip to a place where you stand or sit. */
  getOff() {
    if (this.activeRide) this.exitScenicRide();
    if (this.inCar || this.ridingCar || this.ridingPeerId) this.toggleVehicle();
    if (this.animals.mounted) this.animals.dismount();
  }

  /**
   * V_62: what a teleport or a respawn ends besides places: a cast line (it stretched across the
   * map and could still be reeled in), a half-done carjack, and a stunt in progress.
   */
  _endTransientActions() {
    if (this.roomSeat) this.standUp();
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    if (this._boarding) {
      const car = this.cars.find((c) => c.id === this._boarding.carId);
      if (car) car._boardHold = false;
      this._boarding = null;
      this._standUp();
    }
    this.stuntState = createStuntState();
  }

  /** V_62: the boarding pose leans the body back; the walking pose sets only the yaw. Stand up straight. */
  _standUp() {
    this.playerMesh?.root?.rotation.set(0, this.player.yaw || 0, 0, 'XYZ');
  }

  /** V_31: the prize video is open. Release the mouse, drop held keys, and keep the player safe. */
  setCinemaOpen(open) {
    this.cinemaOpen = Boolean(open);
    if (this.cinemaOpen) {
      this._releaseMouseLook();
      this._clearInputs();
    }
  }

  _resetInteriorImmediate() {
    if (!this.activeDoorBuilding) return;
    const b = this.activeDoorBuilding;
    while (this.interiorGroup.children.length) {
      const child = this.interiorGroup.children[0];
      this.interiorGroup.remove(child);
      disposeTransientGroup(child);
    }
    this.activeBalloons = this.activeBalloons.filter((item) => item.parent !== this.interiorGroup);
    this.splashBursts = this.splashBursts.filter((item) => item.parent !== this.interiorGroup);
    this.activeBoomboxes = this.activeBoomboxes.filter((item) => item.parent !== this.interiorGroup);
    this.confettiBursts = this.confettiBursts.filter((item) => item.parent !== this.interiorGroup);
    this.interiorGlowList = [];
    this.stuntState = createStuntState();
    this.interiorGroup.visible = false;
    this.exteriorGroup.visible = true;

    const ret = this.exteriorReturnPos || exitPose(b, 2.2);
    this.player = {
      ...this.player,
      x: ret.x,
      y: ret.y || 0,
      z: ret.z,
      vy: 0,
      yaw: ret.yaw ?? 0,
      moving: false,
      speed: 0,
    };
    if (this.playerMesh) {
      this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
      this.playerMesh.root.rotation.y = this.player.yaw;
      this.playerMesh.root.scale.set(1, 1, 1);
    }

    this.activeDoorBuilding = null;
    this.roomFloor = 1;
    this.interiorState = null;
    this.exteriorReturnPos = null;
    this.home.left();
    this._leaveRoomActions();
  }

  // ---------- V_21: room actions ----------

  _leaveRoomActions() {
    this.karaoke?.close();
    this.kitchen?.close();
    this._removeRoomCat();
    if (this.playerMesh) {
      this.playerMesh.root.rotation.set(0, this.player.yaw || 0, 0, 'XYZ');
      this.playerMesh.root.scale.set(1, 1, 1);
    }
    this.roomSpots = [];
    this.roomSeat = null;
    this._nearRoomSpot = null;
    if (this.timingGame) {
      this.timingGame = null;
      this.cb.onTimingGame?.(null);
    }
  }

  _roomCooldown(kind) {
    const id = this._roomId() || '';
    const until = this._roomCooldowns?.get(`${id}:${kind}`) || 0;
    return Math.max(0, until - this.elapsed);
  }

  _setRoomCooldown(kind, secs) {
    if (!this._roomCooldowns) this._roomCooldowns = new Map();
    this._roomCooldowns.set(`${this._roomId() || ''}:${kind}`, this.elapsed + secs);
  }

  /** The seat/spot action under the player's thumb: stand up, use a room spot, sit outdoors, or climb walk-in stairs. */
  roomAction() {
    if (this.karaoke.open || this.kitchen.open) return true;
    if (this.activeDoorBuilding && this.interiorState) {
      if (this.timingGame) return this.pressTimingGame();
      if (this.roomSeat) { this.standUp(); return true; }
      const spot = this._nearRoomSpot;
      if (!spot) return false;
      if (this.home.use(spot)) return true; // V_116
      if (spot.type === 'fun') return this._useFunSpot();
      if (spot.type === 'stairs') { this.changeFloor(spot.toFloor); return true; }
      this.roomSeat = { spot, rest: null };
      this.note(spot.type === 'sleep' ? 'sleeps' : 'sits');
      this.player = { ...this.player, x: spot.x, z: spot.z, y: spot.y ?? 0, vy: 0, yaw: spot.yaw, moving: false, speed: 0 };
      audio.play('pop');
      this.cb.onToast?.(spot.type === 'sleep'
        ? '😴 Chợp mắt một chút… (đi để dậy)'
        : '🪑 Ngồi nghỉ một chút… (đi để đứng dậy)');
      this._emitHud();
      return true;
    }
    if (this.inCar || this.ridingCar || this.ridingPeerId || this.activeRide || this._deadLock()) return false;
    if (this.roomSeat) { if (!this.tables.act()) this.standUp(); return true; }
    const spot = this._nearRoomSpot;
    if (!spot) return false;
    if (spot.type === 'stairs' && spot.buildingId) {
      this.enterDoorBuilding(spot.buildingId, spot.toFloor || 2);
      return true;
    }
    if (spot.prop?.down) return false;
    this.roomSeat = {
      spot,
      rest: null,
      outdoor: true,
      returnPos: { x: this.player.x, y: this.player.y || 0, z: this.player.z },
    };
    this.note('sits');
    this.player = { ...this.player, x: spot.x, y: spot.y ?? 0, z: spot.z, vy: 0, yaw: spot.yaw, moving: false, speed: 0 };
    audio.play('pop');
    this.cb.onToast?.(spot.recline
      ? '🏖️ Nằm nghỉ thư giãn… (đi để đứng dậy)'
      : spot.table ? '🎲 Bàn này có ô ăn quan, cờ caro với bộ bài. Ngồi chơi nha!' : '🪑 Ngồi nghỉ một chút… (đi để đứng dậy)');
    this._emitHud();
    return true;
  }

  standUp() {
    const seat = this.roomSeat;
    if (!seat) return;
    if (seat.outdoor) {
      const sp = seat.spot;
      const rx = seat.returnPos ? seat.returnPos.x : sp.x + Math.sin(sp.yaw || 0) * 0.85;
      const rz = seat.returnPos ? seat.returnPos.z : sp.z + Math.cos(sp.yaw || 0) * 0.85;
      const baseY = seat.returnPos?.y ?? sp.groundY ?? 0;
      const ry = getGroundHeight(rx, baseY + 0.5, rz, PLATFORMS);
      this.roomSeat = null;
      this.player = { ...this.player, x: rx, y: Math.max(sp.groundY ?? 0, ry), z: rz, vy: 0 };
      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.set(0, this.player.yaw || 0, 0, 'XYZ');
        this.playerMesh.root.scale.set(1, 1, 1);
        this.playerMesh.body.position.y = 0;
      }
      this._emitHud();
      return;
    }
    this._removeRoomCat();
    const p = standUpPoint(seat.spot, this.interiorState?.colliders || []);
    this.roomSeat = null;
    this.player = { ...this.player, x: p.x, z: p.z, y: 0, vy: 0 };
    if (this.playerMesh) {
      this.playerMesh.root.rotation.set(0, this.player.yaw || 0, 0, 'XYZ');
      this.playerMesh.root.scale.set(1, 1, 1);
      this.playerMesh.body.position.y = 0;
    }
    this._emitHud();
  }

  _useFunSpot() {
    if (this._roomCooldown('fun') > 0) return false;
    this._setRoomCooldown('fun', 1.5);
    const kind = this.interiorState?.layout?.kind || 'shop';
    if (kind === 'karaoke') return this.karaoke.show(); // V_84
    const [emoji, line] = ROOM_FUN[kind] || ROOM_FUN.shop;
    const spot = this._nearRoomSpot;
    this.fireConfetti({ x: spot.x, y: 1.6, z: spot.z }, false, this.interiorGroup);
    audio.play('confetti');
    this._showLocalBubble(emoji);
    this.cb.onToast?.(`${emoji} ${line}`);
    this.mp?.sendEmote?.(emoji);
    return true;
  }

  /** Start the room's timing game (the panel's "help" button inside a room). */
  startTimingGame() {
    if (!this.activeDoorBuilding || !this.interiorState || this.timingGame) return false;
    const wait = this._roomCooldown('game');
    if (wait > 0) {
      this.cb.onToast?.(`⏳ Chờ ${Math.ceil(wait)}s nữa rồi phụ việc tiếp nhé!`);
      return false;
    }
    if (this.roomSeat) this.standUp();
    const kind = this.interiorState.layout?.kind || 'shop';
    this.timingGame = createTimingGame(kind, Math.floor(this.elapsed * 1000));
    audio.play('pop');
    this.cb.onTimingGame?.(this.timingGame);
    return true;
  }

  pressTimingGame() {
    const g = this.timingGame;
    if (!g || g.done) return false;
    const next = pressTimingGame(g);
    this.timingGame = next;
    audio.play(next.lastHit ? 'pickup' : 'bonk');
    if (next.done) {
      this._setRoomCooldown('game', ROOM_ACTION_RULES.gameCooldownS);
      this.cash = earnCash(this.cash, next.reward);
      this.note('games');
      if (next.hits === 3) this.note('perfect');
      saveJSON('w3d-cash', this.cash);
      const stars = '⭐'.repeat(next.hits) || '💫';
      this.cb.onToast?.(`${next.emoji} ${next.verb}: ${stars} +💵 ${next.reward}!`);
      if (next.hits === 3) this.fireConfetti({ x: this.player.x, y: 2, z: this.player.z }, false, this.interiorGroup);
      this._emitHud();
      setTimeout(() => {
        if (this.timingGame === next) {
          this.timingGame = null;
          this.cb.onTimingGame?.(null);
        }
      }, 1100);
    }
    this.cb.onTimingGame?.(next);
    return true;
  }

  /** Per frame while seated (indoors or outdoors): hold the pose, rest, stand up on any move or smashed prop. Returns true when seated. */
  _tickRoomSeat(inp, dt) {
    const seat = this.roomSeat;
    if (!seat) return false;
    if (seat.outdoor && (seat.spot.prop?.down || this._deadLock() || this.inCar || this.ridingCar || this.ridingPeerId || this.activeRide)) {
      this.standUp();
      return false;
    }
    if (Math.hypot(inp.forward || 0, inp.right || 0) > 0.35 || inp.jump) {
      this.standUp();
      return false;
    }
    const sleeping = seat.spot.type === 'sleep';
    const kindKey = sleeping ? 'sleep' : 'rest';
    seat.rest = stepRest(seat.rest, dt, { sleeping, cooldownLeft: this._roomCooldown(kindKey) });
    if (seat.rest.buffS) {
      this._setRoomCooldown(kindKey, ROOM_ACTION_RULES.restCooldownS);
      this.buffs.speed = Math.max(this.buffs.speed, seat.rest.buffS);
      this.buffs.jump = Math.max(this.buffs.jump, seat.rest.buffS);
      audio.play('pickup');
      this.cb.onToast?.(sleeping
        ? `😴💖 Ngủ ngon! Chạy nhanh & nhảy cao ${seat.rest.buffS}s!`
        : `💖 Khỏe lại rồi! Chạy nhanh & nhảy cao ${seat.rest.buffS}s!`);
      this._emitHud();
    }
    const sp = seat.spot;
    this.player = { ...this.player, x: sp.x, z: sp.z, y: sp.y, vy: 0, yaw: sp.yaw, moving: false, speed: 0 };
    const m = this.playerMesh;
    if (m) {
      applyRoomPose(m, sleeping ? 'sleep' : 'sit', sp.x, sp.y, sp.z, sp.yaw, this.elapsed, sp);
    }
    if (!seat.outdoor) this._tickRoomCat(seat, dt);
    return true;
  }

  /** V_21 surprise: sit a while and a cat walks in from the door to keep you company. */
  _tickRoomCat(seat, dt) {
    if (!seat.cat) {
      if (this.home.cat || this._roomCooldown('cat') > 0) return; // V_116: this home has its own
      seat.cat = { state: null, mesh: null };
    }
    const cat = seat.cat;
    cat.state = stepCatVisit(cat.state, dt, seat.spot, this.interiorState?.colliders || []);
    const st = cat.state;
    if (st.phase === 'wait') return;
    if (!cat.mesh) {
      cat.mesh = buildPetCompanion3D('cat');
      this.interiorGroup.add(cat.mesh);
      audio.play('petHappy');
    }
    const g = cat.mesh;
    const ud = g.userData;
    g.position.set(st.x, st.y, st.z);
    g.rotation.y = st.yaw;
    const t = this.elapsed;
    if (st.phase === 'walk') {
      (ud.legs || []).forEach((leg, i) => { leg.rotation.x = Math.sin(t * 14 + (i % 2) * Math.PI) * 0.6; });
      if (ud.body) ud.body.scale.set(1, 1, 1);
    } else {
      (ud.legs || []).forEach((leg) => { leg.rotation.x = 0; });
      // Curled up and breathing, tail swishing.
      if (ud.body) ud.body.scale.set(1.05, 0.72 + Math.sin(t * 2.2) * 0.03, 1.05);
    }
    if (ud.tail) ud.tail.rotation.z = Math.sin(t * (st.phase === 'walk' ? 8 : 2.5)) * 0.5;
    if (st.reward) {
      this._setRoomCooldown('cat', CAT_VISIT.cooldownS);
      this.cash = earnCash(this.cash, CAT_VISIT.reward);
      this.note('catVisits');
      saveJSON('w3d-cash', this.cash);
      audio.play('petHappy');
      this._showLocalBubble('😻');
      this.cb.onToast?.(seat.spot.type === 'sleep'
        ? `🐱 Một bé mèo nhảy lên giường ngủ cùng bạn! +💵${CAT_VISIT.reward}`
        : `🐱 Một bé mèo ghé ngồi cạnh bạn! +💵${CAT_VISIT.reward}`);
      this._emitHud();
    }
  }

  _removeRoomCat() {
    const mesh = this.roomSeat?.cat?.mesh;
    if (!mesh) return;
    mesh.parent?.remove(mesh);
    mesh.userData.disposeOwned?.();
    this.roomSeat.cat.mesh = null;
  }

  /** Buy an item at any of the 58 Mèowami buildings using Bút Sáp Cash (💵)! */
  buyShopItem(buildingId, itemId) {
    if (buildingId === FISHMONGER.id) return this.angler.buy(itemId);
    const vendorKind = this.combat?.vendorKindFor(buildingId);
    if (vendorKind) {
      const ok = Boolean(this.combat.buy(itemId, vendorKind));
      this._vendorHud = null;
      this._emitHud();
      return ok;
    }
    const shop = buildingId === MARKET.id ? this.night.interaction() : getBuildingInteraction(buildingId);
    const item = shop?.items?.find((it) => it.id === itemId);
    if (!item) return false;

    const res = spendCash(this.cash, item.price);
    if (!res.ok) {
      this.cb.onToast?.('💸 Thiếu tiền rồi! Phụ việc hoặc làm nhiệm vụ để kiếm thêm 💵 nhé!');
      audio.play('bonk');
      return false;
    }
    this.cash = res.balance;
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');

    if (buildingId === MARKET.id) this.note('dishes', item.id);
    if (item.effect === 'speed') {
      this.buffs.speed = 25;
      this.cb.onToast?.(`⚡ ${item.name} — Chạy nhanh x1.5 trong 25s!`);
    } else if (item.effect === 'jump') {
      this.buffs.jump = 25;
      this.cb.onToast?.(`🦘 ${item.name} — Nhảy siêu cao trong 25s!`);
    } else if (item.effect === 'vip') {
      this.buffs.speed = 30;
      this.buffs.jump = 30;
      this.cb.onToast?.(`✨ ${item.name} — Chạy nhanh + Nhảy cao 30s!`);
    } else if (item.effect === 'armor') {
      this.combat?.addArmor();
      this.cb.onToast?.(`🦺 ${item.name}: giáp đầy, đỡ bớt sát thương!`);
    } else if (item.effect === 'heal') {
      this.combat?.heal(60);
      this.buffs.speed = Math.max(this.buffs.speed, 18);
      this.buffs.jump = Math.max(this.buffs.jump, 18);
      this.cb.onToast?.(`💖 ${item.name} — Hồi đầy năng lượng Mèowami!`);
    } else if (item.effect === 'clearWanted') {
      this.wanted = { stars: 0, timer: 0 };
      this.cb.onToast?.('⭐ Đã bảo lãnh xóa sạch sao truy nã!');
    } else if (item.effect === 'accessory') {
      this.setAccessory(item.accessory, { force: true });
      this.cb.onToast?.(`🛍️ Đã trang bị ${item.name}!`);
    } else if (item.effect === 'paint') {
      const target = this.inCar || this.lastDrivenCar || findNearestCar(this.player.x, this.player.z, this.cars, 26, this.player.y) || this.cars[0];
      if (target) {
        this.paintCar(target, item.color);
        this.garage.painted(target, item.color);
        this.cb.onToast?.(`🎨 Đã sơn ${target.name} màu mới cực cháy!`);
      }
    }
    this._emitHud();
    return true;
  }

  /** Help a building NPC worker to earn Bút Sáp Cash (+💵 45..90)! */
  helpShopWorker(buildingId) {
    const shop = getBuildingInteraction(buildingId);
    if (!shop) return false;
    const now = performance.now();
    const readyAt = this.helpCooldowns.get(buildingId) || 0;
    if (now < readyAt) {
      const wait = Math.ceil((readyAt - now) / 1000);
      this.cb.onToast?.(`⏳ Chờ ${wait}s nữa rồi phụ việc tiếp nhé!`);
      return false;
    }
    this.helpCooldowns.set(buildingId, now + 15000);
    const reward = shop.helpReward || 50;
    this.cash = earnCash(this.cash, reward);
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');
    this.note('work');
    this.cb.onToast?.(`💵 Cảm ơn Văn ngu! +💵 ${reward} tiền công!`);
    this._emitHud();
    return true;
  }

  /** Run a building's special action ('clearWanted', 'healRest', 'megaCash', 'paint', 'accessory'). */
  runBuildingSpecial(buildingId) {
    const inter = getBuildingInteraction(buildingId);
    if (!inter?.specialAction) return false;

    const now = performance.now();
    if (inter.specialAction === 'clearWanted') {
      this.wanted = { stars: 0, timer: 0 };
      audio.play('pickup');
      this.cb.onToast?.('🚓 Đã xóa sạch sao truy nã! Thành phố Mèowami yên bình trở lại!');
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'healRest') {
      this.buffs.speed = Math.max(this.buffs.speed, 20);
      this.buffs.jump = Math.max(this.buffs.jump, 20);
      audio.play('pickup');
      this.cb.onToast?.('💖 Nghỉ ngơi hồi sức! Chạy nhanh & nhảy cao trong 20s!');
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'megaCash') {
      const readyAt = this.specialCooldowns.get(buildingId) || 0;
      if (now < readyAt) {
        const wait = Math.ceil((readyAt - now) / 1000);
        this.cb.onToast?.(`⏳ Chờ ${wait}s nữa rồi làm ca VIP tiếp nhé!`);
        return false;
      }
      this.specialCooldowns.set(buildingId, now + 25000);
      this.cash = earnCash(this.cash, 80);
      this.note('work');
      saveJSON('w3d-cash', this.cash);
      audio.play('pickup');
      this.cb.onToast?.(`💼 Hoàn thành ca VIP tại ${inter.name}! +💵 80!`);
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'paint') {
      const target = this.inCar || this.lastDrivenCar || findNearestCar(this.player.x, this.player.z, this.cars, 26, this.player.y) || this.cars[0];
      if (!target) return false;
      const cols = PAINTS.filter((c) => !c.boards && c.hex !== target.customColor);
      const nextCol = cols[Math.floor(Math.random() * cols.length)].hex;
      this.paintCar(target, nextCol);
      this.garage.painted(target, nextCol);
      audio.play('pickup');
      this.cb.onToast?.(`🎨 Sơn nhanh neon cho ${target.name}!`);
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'accessory') {
      const choices = ['shades', 'crown', 'cowboy', 'shark'];
      const nextAcc = choices[(choices.indexOf(this.accessory) + 1) % choices.length];
      this.setAccessory(nextAcc, { force: true });
      audio.play('pickup');
      this.cb.onToast?.(`🛍️ Đã thử phụ kiện Mèowami mới cực ngầu!`);
      this._emitHud();
      return true;
    }

    return false;
  }

  findNearestKiosk(px = this.player.x, pz = this.player.z, py = this.player.y) {
    if ((py || 0) > 2.2 || !this.kiosks?.length) return null;
    let best = null;
    let bestD = 4.2;
    for (const k of this.kiosks) {
      const d = Math.hypot(k.x - px, k.z - pz);
      if (d <= bestD) { bestD = d; best = k; }
    }
    return best;
  }

  buyStreetSnack() {
    if (this.activeDoorBuilding || this.inCar || this.ridingCar || this.ridingPeerId) return false;
    const now = performance.now();
    if (now < this._kioskCooldown) return false;
    const kiosk = this.findNearestKiosk();
    if (!kiosk) return false;

    const res = spendCash(this.cash, 15);
    if (!res.ok) {
      this.cb.onToast?.('💸 Thiếu 💵 15 để mua trà sữa vỉa hè rồi!');
      audio.play('bonk');
      return false;
    }
    this._kioskCooldown = now + 1500;
    this.cash = res.balance;
    saveJSON('w3d-cash', this.cash);
    this.buffs.speed = Math.max(this.buffs.speed, 12);
    audio.play('pickup');
    this._showLocalBubble('🧋 Ngon xỉu! ⚡12s');
    this.guide.snack();
    this.note('snacks');
    this.cb.onToast?.('🧋 Mua trà sữa vỉa hè (-💵 15) — Chạy nhanh 12s!');
    this._emitHud();
    return true;
  }

  /** The one action key (F, the pad's X): the nearest thing to do, in this order. */
  pressAction() {
    if (this.party.act()) return; // V_98
    if (this.activeDoorBuilding && this.interiorState) {
      const npcPos = this.interiorState.npcPos || { x: 0, z: -2.0 };
      const exitPos = this.interiorState.exitPos || { x: 0, z: 5.4 };
      const nearNpc = Math.hypot(this.player.x - npcPos.x, this.player.z - npcPos.z) <= 3.8;
      if (this.timingGame || this.roomSeat || this._nearRoomSpot) {
        this.roomAction();
      } else if (nearNpc) {
        this.cb.onOpenShop?.(getBuildingInteraction(this.activeDoorBuilding.id));
      } else if (this.player.z >= exitPos.z - 1.5) {
        this.exitDoorBuilding();
      } else {
        this.cb.onToast?.('🚶 Lại gần quầy nói chuyện hoặc ra thảm xanh để rời phòng!');
      }
      return;
    }

    if (this.fishingState.phase !== 'idle') {
      this.reelFishing();
      return;
    }

    if (this.activeRide) {
      this.exitScenicRide();
      return;
    }

    if (!this.inCar && !this.ridingCar && !this.ridingPeerId) {
      if (this.animals.mounted) {
        this.animals.act();
        return;
      }
      if (this.roomSeat) {
        if (!this.tables.act()) this.standUp();
        return;
      }
      if (this.range.act()) return; // V_101
      if (this.festival.act() || this.tet.act()) return; // V_96: a word with Santa. V_112: the lion, the cakes, the word master
      if (this.nearVendor()) {
        this.cb.onOpenShop?.(this.vendorInteraction());
        return;
      }
      const nearShop = findNearestShop(this.player.x, this.player.z, this.player.y);
      if (this._nearRoomSpot?.type === 'stairs') {
        const stairD = Math.hypot(this._nearRoomSpot.x - this.player.x, this._nearRoomSpot.z - this.player.z);
        const shopD = nearShop?.workerPos
          ? Math.hypot(nearShop.workerPos.x - this.player.x, nearShop.workerPos.z - this.player.z)
          : Infinity;
        if (stairD < shopD) {
          this.roomAction();
          return;
        }
      }
      if (nearShop) {
        this.cb.onOpenShop?.(getBuildingInteraction(nearShop.id) || nearShop);
        return;
      }
      const nearDoor = findNearestDoorBuilding(this.player.x, this.player.z, this.player.y);
      if (nearDoor) {
        this.enterDoorBuilding(nearDoor);
        return;
      }
      if (this.neighbours.act()) return; // V_102: after the doors, before the cars
      if (this.stories.act()) return; // V_104
      const nearCar = findNearestCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y);
      if (nearCar || this.bus.boardable()) {
        this.useVehicle();
        return;
      }
      if (this.animals.act()) return; // V_81: onto a buffalo
      const nearRide = findNearestScenicRide(this.player.x, this.player.z, this.player.y || 0);
      if (nearRide) {
        this.boardScenicRide(nearRide.id);
        return;
      }
      const nearFishingSpot = findNearestFishingSpot(this.player.x, this.player.z, this.player.y || 0);
      if (nearFishingSpot) {
        this.startFishing(nearFishingSpot);
        return;
      }
      const nearCritter = findNearestCritter(this.player.x, this.player.z, this.player.y || 0, this.critters);
      if (nearCritter) {
        this.catchNearbyCritter();
        return;
      }
      const nearFirework = Math.abs((this.player.y || 0) - (FIREWORK_STAND_POS.y || 0)) <= 4.0
        && Math.hypot(this.player.x - FIREWORK_STAND_POS.x, this.player.z - FIREWORK_STAND_POS.z) <= 4.5;
      if (nearFirework) {
        this.launchFireworks(FIREWORK_STAND_POS);
        return;
      }
      const nearKiosk = this.findNearestKiosk(this.player.x, this.player.z, this.player.y);
      if (nearKiosk) {
        this.buyStreetSnack();
        return;
      }
      if (this._nearRoomSpot) {
        this.roomAction();
        return;
      }
    }
    this.useVehicle();
  }

  _bindEvents() {
    // V_63: every listener is tied to the world's life, so dispose() (a failed open) removes them all.
    const { signal } = (this._life ||= new AbortController());
    this._onKeyDown = (e) => {
      if (!this.running) return;
      if (e.target.closest('input, textarea, dialog')) return;
      if (isShortcut(e)) return; // V_100: Ctrl+R reloads the page, not the gun
      const k = this.binds.of(e);
      if (typingTool(e) && !this._typingTold) {
        this._typingTold = true;
        this.cb.onToast?.('⌨️ Bộ gõ tiếng Việt đang giữ phím W. Tắt nó (chuyển sang E) để đi cho mượt nhé!');
      }
      if (this.photoMode) return;
      if ((k === ' ' || k === 'enter') && this.timingGame) {
        e.preventDefault();
        if (!e.repeat) this.pressTimingGame();
        return;
      }
      if (k === ' ' && this.fishingState.phase !== 'idle') {
        e.preventDefault();
        if (!e.repeat) this.reelFishing();
        return;
      }
      if (!e.repeat && this.party.key(k)) return; // V_98: Y and N answer a call (V_100: before N is the nitro)
      if (k) this.keys.add(k);
      if (e.repeat) return;
      if (k === 'f') {
        e.preventDefault();
        this.pressAction();
      } else if (k === 'g') {
        e.preventDefault();
        this.togglePassenger();
      } else if (k === 'j') {
        e.preventDefault();
        this.callMyCar();
      } else if (k === 'h') {
        e.preventDefault();
        this.honk();
      } else if (k === 'c') {
        e.preventDefault();
        this.cycleCameraMode();
      } else if (k === 'e' && !e.defaultPrevented) {
        e.preventDefault();
        this.useActiveToy();
      } else if (k === 'r') {
        e.preventDefault();
        this.combat?.reload();
      } else if (k >= '1' && k <= '6') {
        this.combat?.selectSlot(Number(k));
      }
    };
    // V_100: a Mac sends no keyup for a letter while Cmd is down: letting Cmd go drops them all.
    this._onKeyUp = (e) => { if (rawKey(e) === 'meta') this.keys.clear(); else this.keys.delete(this.binds.of(e)); };
    this._onBlur = () => this._clearInputs();
    window.addEventListener('keydown', this._onKeyDown, { signal });
    const awake = () => { this._lastInputAt = performance.now(); }; // V_72: restFrameMs
    for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel']) window.addEventListener(type, awake, { capture: true, passive: true, signal });
    // V_78: a key, a finger or the mouse button takes over from the controller.
    for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => this.pad?.release(), { capture: true, passive: true, signal });
    window.addEventListener('keyup', this._onKeyUp, { signal });
    window.addEventListener('blur', this._onBlur, { signal });

    document.addEventListener('pointerlockchange', () => {
      this.canvas.parentElement?.classList.toggle('w3d-locked', document.pointerLockElement === this.canvas);
      this._lock = lockStart();
    }, { signal });
    this._coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    // V_27: mouse buttons follow the live button mask (e.buttons) on every event. A second button pressed
    // or released while another is held sends pointermove, not pointerdown/up, so the old per-event
    // checks left the trigger stuck on (left + right made the gun keep firing).
    // Left attacks (hold for automatic weapons); right held and dragged turns the view; a right click
    // without a drag still scopes in and out (V_24).
    this._syncMouseButtons = (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = e.buttons || 0;
      const fire = Boolean(b & 1) && this.running && !this.stories?.open;
      if (fire !== Boolean(this.combat?.trigger)) this.combat?.setTrigger(fire);
      const right = Boolean(b & 2);
      if (right && !this._rightPress) this._rightPress = { x: e.clientX, y: e.clientY, moved: false };
      else if (!right && this._rightPress) {
        const click = !this._rightPress.moved;
        this._rightPress = null;
        if (click && this.running) { this.combat?.toggleScope(); this._syncScopeView(); this._emitHud(); }
      } else if (right && this._rightPress && !this._rightPress.moved
        && Math.abs(e.clientX - this._rightPress.x) + Math.abs(e.clientY - this._rightPress.y) > 5) this._rightPress.moved = true;
      if (b === 0 && this.dragging && this.dragPointerId === e.pointerId) { this.dragging = false; this.dragPointerId = null; }
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // V_40: touch fingers go through the finger router below
      this._syncMouseButtons(e);
      if (e.pointerType === 'mouse') this._requestMouseLook();
      if (this.dragPointerId !== null) return;
      this.dragging = true;
      this.dragPointerId = e.pointerId;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this._dragTravel = 0;
      audio.unlockAudio();
    }, { signal });
    // V_40: the touch finger router. Window, capture phase: controls that stop a finger's pointerdown
    // (the joystick, hold buttons) still report it here, and every finger keeps its own role until it
    // lifts. A finger on the view looks; a finger on a button or the HUD looks once it slides (a hold
    // button keeps holding: fire while you aim); the newest look finger owns the camera, so a stale one
    // never blocks it. iOS can end a finger with no pointerup (a scroll or pinch it took over, iOS 27's
    // pointercancel without touchend), so when no finger is left on the glass every finger is dropped.
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      const role = this._touchRole(e);
      if (role === 'ignore') return;
      fingerLand(this._fingers, { id: e.pointerId, x: e.clientX, y: e.clientY, role, fallback: e.target === this.canvas ? 'canvas' : 'surface', stickFree: !this.cb.stickHeld?.() });
      this._syncTouchDrag();
      audio.unlockAudio();
    }, { capture: true, signal });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || !this.running) return;
      const r = fingerMove(this._fingers, { id: e.pointerId, x: e.clientX, y: e.clientY });
      if (r.adopted) this._syncTouchDrag();
      if (r.zoom) this._touchZoom(r.zoom);
      if (r.dx || r.dy) this._dragLook(r.dx * this.lookSens, r.dy * this.lookSens);
    }, { capture: true, signal });
    const liftFinger = (e) => {
      if (e.pointerType !== 'touch') return;
      const { wasLook } = fingerLift(this._fingers, e.pointerId);
      if (!wasLook) return;
      // main.js reads isLookPointer in its own pointerup listener, which runs after this one.
      this._liftedLook.add(e.pointerId);
      setTimeout(() => this._liftedLook.delete(e.pointerId), 0);
      const was = this.dragging;
      this._syncTouchDrag();
      // V_39: a touch drag that really turned the view holds the follow camera off for a moment.
      if (was && !this.dragging && (this._dragTravel || 0) >= FOLLOW_PAUSE_TRAVEL_PX) this._lastDragEndAt = this.elapsed;
    };
    window.addEventListener('pointerup', liftFinger, { capture: true, signal });
    window.addEventListener('pointercancel', liftFinger, { capture: true, signal });
    const noFingersLeft = (e) => {
      if (e.touches && e.touches.length === 0 && this._fingers.fingers.size) { fingerClear(this._fingers); this._syncTouchDrag(); }
    };
    // Backup for touch-action on iOS: no scroll or pinch may start from the play HUD or the view.
    window.addEventListener('touchmove', (e) => {
      if (!this.running || !e.cancelable) return;
      const t = e.target;
      if (t === this.canvas || (t?.closest?.(TOUCH_PLAY_SURFACE) && !t.closest('.w3d-dock-body'))) e.preventDefault();
    }, { capture: true, passive: false, signal });
    window.addEventListener('touchend', noFingersLeft, { capture: true, passive: true, signal });
    window.addEventListener('touchcancel', noFingersLeft, { capture: true, passive: true, signal });
    window.addEventListener('pointermove', (e) => {
      this._syncMouseButtons(e);
      if (this._rightPress && document.pointerLockElement === this.canvas) this._rightPress.moved = this._rightPress.moved || Math.abs(e.movementX) + Math.abs(e.movementY) > 2;
      if (document.pointerLockElement === this.canvas && this.running) {
        // Mouse-look: free mouse movement turns the first-person view (no button needed).
        if (this.cameraMode !== 'firstperson' || this.photoMode || this.activeRide) { this._releaseMouseLook(); return; }
        const m = lockMove(this._lock, e.movementX, e.movementY);
        const k = this._lookK();
        const look = applyLookDelta({
          yaw: this.cameraYaw, pitch: this.cameraPitch, dx: m.dx * k, dy: m.dy * k, mode: this.cameraMode, locked: true, checked: true,
        });
        this.cameraYaw = look.yaw;
        this.cameraPitch = look.pitch;
        this._lastMouseLookAt = this.elapsed;
        return;
      }
      if (e.pointerType === 'touch' || !this.dragging || e.pointerId !== this.dragPointerId || !this.running) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      const k = lookSpeed(this.comfort);
      this._dragLook(dx * k, dy * k);
    }, { signal });
    const endDrag = (e) => {
      if (e.pointerType === 'mouse') {
        this._syncMouseButtons(e);
        if (e.type === 'pointerup' && e.buttons) return; // another button is still held: keep dragging
      }
      if (e.pointerType === 'touch') return; // V_40: the finger router lifts touch fingers
      if (e.pointerId === this.dragPointerId) {
        this.dragging = false;
        this.dragPointerId = null;
      }
    };
    window.addEventListener('pointerup', endDrag, { signal });
    window.addEventListener('pointercancel', endDrag, { signal });

    this.canvas.addEventListener('wheel', (e) => {
      if (!this.running) return;
      e.preventDefault();
      this._onWheel(e);
    }, { passive: false, signal });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
  }

  /** Pick the keyboard or the touch wording, so a phone never says "press F". */
  _ctl(keyText, touchText) {
    if (this.pad?.using) return padWords(keyText);
    return this.cb.isTouchLayout?.() ? touchText : this.binds.words(keyText);
  }

  /** V_78: comfort settings (js/settings-logic.js), saved. Returns what was really set. */
  setComfort(patch) {
    this.comfort = cleanSettings({ ...this.comfort, ...patch });
    saveJSON('comfort', this.comfort);
    if (patch && 'quality' in patch) this.view.setQuality();
    if (patch && 'festival' in patch) { this.festival.refresh(); this.tet.refresh(); }
    if (this.comfort.calm && this.wanted.stars) this.wanted = { stars: 0, timer: 0 };
    this._emitHud();
    return this.comfort;
  }

  /** V_78: a short vibration (Android phones) and a rumble (controllers). `kind` is a key of BUZZ. */
  buzz(kind) {
    const ms = BUZZ.get(kind);
    if (!ms || !this.comfort.buzz) return;
    this.pad?.rumble(ms);
    // Chrome logs an error when a page vibrates before the first tap.
    if (this.cb.isTouchLayout?.() && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
  }

  setTouchMove(x, y) { this.touchMove.x = x; this.touchMove.y = y; }
  setTouchDrive(patch) { Object.assign(this.touchDrive, patch); }
  setTouchSprint(on) { this.touchSprint = on; }
  setTouchDive(on) { this.touchDive = on; }
  setTouchJump(on) { this.touchJump = on; }

  setSteerMode(mode) {
    if (!STEER_MODES.includes(mode)) return this.steerMode;
    this.steerMode = mode;
    saveJSON('w3d-steer-mode', mode);
    this._emitHud();
    return this.steerMode;
  }

  cycleSteerMode() {
    const idx = STEER_MODES.indexOf(this.steerMode);
    const next = STEER_MODES[(idx + 1) % STEER_MODES.length];
    return this.setSteerMode(next);
  }

  // === SWIMMING ===
  _onSwimChange(swimming) {
    if (swimming) {
      if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
      if (this.toyState.skateActive) {
        this.toyState = {
          ...this.toyState,
          activeDurations: { ...(this.toyState.activeDurations || {}), skate: 0 },
          skateActive: false,
          speedMultiplier: 1,
        };
      }
      audio.play('splash');
      this._spawnPuff?.(this.player.x, 0.2, this.player.z, { color: '#e8fbff', vy: 2.2, scale: 1.1, life: 0.45 });
      if (!this._swimToastShown) {
        this._swimToastShown = true;
        this.cb.onToast?.(this._ctl('🏊 Đang bơi! Bơi tới ca nô rồi bấm F để lái.', '🏊 Đang bơi! Bơi tới ca nô rồi chạm 🚗 để lái.'));
      }
    } else {
      this._spawnPuff?.(this.player.x, 0.3, this.player.z, { color: '#e8fbff', vy: 1.4, scale: 0.7, life: 0.3 });
    }
  }

  _poseSwimmer(dt = 0.016) {
    const m = this.playerMesh;
    const t = this.elapsed;
    const moving = this.player.moving;
    const pose = swimPose(t, moving);
    m.root.position.y = (this.player.y || 0) + pose.sinkY;
    applyLimbPose(m, pose);
    if (!this._swimRing) this._buildSwimRing();
    if (moving && (this._swimWakeCd = (this._swimWakeCd || 0) - dt) <= 0) {
      this._swimWakeCd = 0.22;
      this._spawnPuff?.(this.player.x - Math.sin(this.player.yaw) * 0.6, 0.1, this.player.z - Math.cos(this.player.yaw) * 0.6, {
        color: '#ffffff', vy: 0.6, scale: 0.45, life: 0.35,
      });
    }
  }

  _buildSwimRing() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
    this._swimRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 28), mat);
    this._swimRing.rotation.x = -Math.PI / 2;
    this._swimRing.renderOrder = 3;
    this.exteriorGroup.add(this._swimRing);
  }

  _updateSwimRing() {
    const ring = this._swimRing;
    const show = Boolean(this.player.swimming && !this.inCar && !this.ridingCar && !this.activeDoorBuilding);
    ring.visible = show;
    if (!show) return;
    const pulse = (this.elapsed * 0.9) % 1;
    ring.position.set(this.player.x, 0.12, this.player.z);
    ring.scale.setScalar(0.9 + pulse * 0.9);
    ring.material.opacity = 0.6 * (1 - pulse);
  }

  /** Zoom third-person camera (dir > 0 = farther). Fully zoomed in enters first person; zooming out leaves it. */
  zoomCamera(dir, amount = 1) {
    if (this.range?.on) return { zoom: this.cameraZoom, mode: this.cameraMode }; // V_101: the stall holds the view
    // V_55: scoped, the wheel and pinch step the scope's zoom (wheel up = zoom in) and leave the camera alone.
    if (this.combat?.scoped && !this.photoMode) {
      if (this.combat.stepScope(-Math.sign(dir))) this._emitHud();
      return { zoom: this.cameraZoom, mode: this.cameraMode };
    }
    const prevMode = this.cameraMode;
    const baseMode = prevMode === 'firstperson' ? 'firstperson' : 'normal';
    const res = stepCameraZoom(this.cameraZoom, dir, baseMode, amount);
    this.cameraZoom = res.zoom;
    saveJSON('w3d-cam-zoom', this.cameraZoom);
    if (res.mode !== baseMode) {
      this.cameraMode = res.mode;
      this._onCameraModeChanged(prevMode);
      this._syncLocalPlayerVisibility();
      this.cb.onToast?.(res.mode === 'firstperson' ? '👀 Góc nhìn thứ nhất' : '🎥 Góc nhìn thứ ba');
      this._emitHud();
    }
    return { zoom: this.cameraZoom, mode: this.cameraMode };
  }

  cycleCameraMode() {
    if (this.range?.on) return this.cameraMode; // V_101
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    const prevMode = this.cameraMode;
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    if (!this.photoMode) this._onCameraModeChanged(prevMode);
    this._syncLocalPlayerVisibility();
    const labels = {
      normal: '🎥 Góc nhìn chuẩn',
      wide: '🎥 Góc nhìn rộng',
      scenic: '🌄 Góc nhìn toàn cảnh',
      firstperson: '👀 Góc nhìn thứ nhất',
      lookback: '🎥 Góc nhìn phía trước',
    };
    this.cb.onToast?.(labels[this.cameraMode]);
    this._emitHud();
    return this.cameraMode;
  }

  /** Return live Mèowami City density & architecture summary stats. */
  getCityStats() {
    return {
      buildings: BUILDINGS.length,
      enterable: BUILDINGS.filter((b) => b.enterable).length,
      doorEnterable: BUILDINGS.filter((b) => b.doorEnterable).length,
      npcs: this.npcs.length,
      cars: this.cars.length,
      interiorThemes: INTERIOR_THEMES.length,
    };
  }

  /** Houses near the camera get their details (V_16). V_93: js/world3d-houses.js. */
  _updateBuildingLod(force = false) { this.houses.check(force); }

  /** Spawn a lightweight short-lived crayon smoke/spark puff (drift smoke or nitro sparks). */
  _spawnPuff(x, y, z, { color = '#fff7e8', vx = 0, vy = 1.6, vz = 0, scale = 1.0, life = 0.5 } = {}) {
    // V_31: puffs come from a pool of 36 meshes that keep their own material. Drifting alone used to
    // make and dispose about 28 materials a second.
    let p = this._puffPool?.pop();
    if (!p && this.vfxPuffs.length >= 36) p = this.vfxPuffs.shift();
    if (!p) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false });
      p = { mesh: new THREE.Mesh(PUFF_GEO, mat), mat };
      this.exteriorGroup.add(p.mesh);
    }
    p.mat.color.set(color);
    p.mat.opacity = 0.72;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    Object.assign(p, { vx, vy, vz, age: 0, maxLife: life, baseScale: scale });
    this.vfxPuffs.push(p);
  }

  // === CRAYON TOY WHEEL ===

  selectToy(toyId) {
    this.toyState = selectToy(this.toyState, toyId);
    this._emitHud();
    return this.toyItem(this.toyState.activeId);
  }

  /** V_96: a toy as it is today: in a festival with snow the water balloon is a snowball. */
  toyItem(id) {
    const toy = getToyItem(id);
    return id === 'balloon' && this.festival?.on?.id === 'noel' ? { ...toy, icon: '☃️', name: 'Bóng Tuyết' } : toy;
  }

  useActiveToy() {
    if (this.photoMode) return { ok: false, reason: 'photoMode' };
    const res = triggerToy(this.toyState, this.elapsed);
    if (!res.ok) {
      this.cb.onToast?.(`⏳ Chờ ${res.remaining}s nữa để dùng ${res.toy.icon} ${res.toy.name}!`);
      return res;
    }
    this.toyState = res.state;
    const origin = {
      x: this.player.x,
      y: this.player.y || 0,
      z: this.player.z,
    };
    const yaw = this.inCar ? this.inCar.yaw : this.player.yaw;
    const interiorId = this._roomId();
    this._executeToyEffect(res.toy.id, origin, yaw, true);
    this.mp?.sendToy?.(res.toy.id, origin.x, origin.z, { y: origin.y, yaw, interiorId });
    this._emitHud();
    return res;
  }

  _executeToyEffect(toyId, origin, yaw = 0, isLocal = true) {
    const inInterior = !!this.activeDoorBuilding;
    const targetGroup = inInterior ? this.interiorGroup : this.exteriorGroup;

    if (toyId === 'confetti') {
      this.fireConfetti({ x: origin.x, y: (origin.y || 0) + 1.2, z: origin.z }, false, targetGroup);
      return;
    }

    if (toyId === 'balloon') {
      while (this.activeBalloons.length >= 12) {
        const old = this.activeBalloons.shift();
        old.parent.remove(old.mesh);
        disposeTransientGroup(old.mesh);
      }
      const snow = this.festival.on?.id === 'noel';
      const mesh = buildWaterBalloon3D(snow ? '#fbf9f2' : Math.random() > 0.5 ? '#4df5ff' : '#ff7eb6');
      if (snow && isLocal) this.note('snowballs');
      mesh.position.set(origin.x + Math.sin(yaw) * 0.9, (origin.y || 0) + 1.6, origin.z + Math.cos(yaw) * 0.9);
      targetGroup.add(mesh);
      this.activeBalloons.push({
        mesh,
        parent: targetGroup,
        vx: Math.sin(yaw) * 18,
        vy: 7.0,
        vz: Math.cos(yaw) * 18,
        age: 0,
        inInterior,
        snow,
        mine: isLocal,
      });
      audio.play('pop');
      return;
    }

    if (toyId === 'boombox') {
      while (this.activeBoomboxes.length >= 4) {
        const old = this.activeBoomboxes.shift();
        old.parent.remove(old.mesh);
        disposeTransientGroup(old.mesh);
      }
      const bx = origin.x + Math.sin(yaw) * 2.1;
      const bz = origin.z + Math.cos(yaw) * 2.1;
      const by = origin.y || 0;
      const mesh = buildBoombox3D(inInterior ? this.interiorGlowList : this.nightGlowList);
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = yaw + Math.PI;
      targetGroup.add(mesh);
      this.activeBoomboxes.push({ mesh, parent: targetGroup, x: bx, z: bz, life: 12.0, pulseCd: 1.6, inInterior });
      audio.play('boombox');
      if (isLocal) {
        this._showLocalBubble('📻 Lên nhạc Mèowami!');
        this.cb.onToast?.('📻 Đã đặt Loa Nhảy Phố (12s) — Cư dân xung quanh sẽ nhảy cùng bạn!');
      }
      return;
    }

    if (toyId === 'skate') {
      if (isLocal) {
        this._syncHoverSkateMesh();
        audio.play('nitro');
        this._showLocalBubble('🛹 Ván Turbo x1.65!');
        this.cb.onToast?.('🛹 Kích hoạt Ván Turbo Bay trong 8 giây!');
      } else {
        audio.play('pop');
      }
    }
  }

  _handleRemoteToy(pkt) {
    if (!pkt?.toyId) return;
    if ((pkt.interiorId || null) !== (this._roomId())) return;
    const origin = { x: pkt.x ?? 0, y: pkt.y ?? 0, z: pkt.z ?? 0 };
    this._executeToyEffect(pkt.toyId, origin, pkt.yaw ?? 0, false);
  }

  _syncHoverSkateMesh() {
    if (!this.playerMesh) return;
    const shouldShow = Boolean(this.toyState?.skateActive && !this.inCar && !this.ridingCar && !this.ridingPeerId);
    if (shouldShow) {
      if (!this.hoverSkateMesh) {
        this.hoverSkateMesh = buildHoverSkate3D(this.nightGlowList);
      }
      if (this.hoverSkateMesh.parent !== this.playerMesh.root) {
        this.playerMesh.root.add(this.hoverSkateMesh);
      }
      this.hoverSkateMesh.visible = true;
    } else if (this.hoverSkateMesh) {
      this.hoverSkateMesh.visible = false;
    }
  }

  // === DYNAMIC RANDOM STREET EVENTS ===

  _clearStreetEventMesh() {
    while (this.streetEventGroup.children.length) {
      const child = this.streetEventGroup.children[0];
      this.streetEventGroup.remove(child);
      disposeTransientGroup(child);
    }
    this.streetEventMesh = null;
  }

  triggerStreetEvent(type = null) {
    this._clearStreetEventMesh();
    const refPos = this.getWorldAnchorPos();
    const preferredType = STREET_EVENT_TYPES.includes(type) ? type : null;
    const evt = spawnStreetEvent(refPos, { preferredType, lastType: this.streetEventState.lastType });
    this.streetEventState.activeEvent = evt;
    this.streetEventState.lastType = evt.type;
    this._streetEventTimer = 50;

    let mesh = null;
    if (evt.type === 'food_truck') mesh = buildFoodTruck3D(this.nightGlowList);
    else if (evt.type === 'golden_cat') mesh = buildGoldenCat3D();
    else mesh = buildDanceRing3D(this.nightGlowList);

    mesh.position.set(evt.x, evt.y || 0, evt.z);
    this.streetEventGroup.add(mesh);
    this.streetEventMesh = mesh;

    audio.play('event');
    this.hear('event', evt);
    this.cb.onToast?.(`${evt.emoji} ${evt.title} tại ${evt.landmark}!`);
    this.cb.onStreetEvent?.({ status: 'spawned', event: evt });
    this._emitHud();
    return evt;
  }

  // === MEOGRAM PHOTO MODE === V_107: js/world3d-photo.js

  enterPhotoMode() { return this.photo.enter(); }
  exitPhotoMode() { return this.photo.exit(); }
  capturePhoto(filter = 'none') { return this.photo.capture(filter); }

  _safeVehicleExitPos(car, preferRight = false) {
    const exitY = Math.max(0, car.y || 0);
    const cos = Math.cos(car.yaw || 0);
    const sin = Math.sin(car.yaw || 0);
    // V_62: +1 is the car's left (local +x, the driver's side); passengers try the right first.
    const sides = preferRight ? [-1, 1] : [1, -1];
    const candidates = [
      [car.x + sides[0] * cos * 2.5, car.z - sides[0] * sin * 2.5],
      [car.x + sides[1] * cos * 2.5, car.z - sides[1] * sin * 2.5],
      [car.x - sin * 3.0, car.z - cos * 3.0],
    ];
    for (const [cx, cz] of candidates) {
      if (isWaterPoint(cx, cz)) continue;
      const col = resolveBuildingCollisions(cx, cz, 0.5, BUILDINGS, exitY, { solidEnterable: true });
      if (!col.hit) return { x: col.x, y: exitY, z: col.z };
    }
    // Boats out at sea: hop overboard and swim instead of teleporting to the nearest shore.
    if (car.kind === 'boat' && isOceanSwimPoint(candidates[0][0], candidates[0][1])) {
      return { x: candidates[0][0], y: 0, z: candidates[0][1] };
    }
    const fb = resolveBuildingCollisions(candidates[0][0], candidates[0][1], 0.5, BUILDINGS, exitY, { solidEnterable: true });
    return { x: fb.x, y: exitY, z: fb.z };
  }

  /**
   * V_61: the player's car key or button. Getting out is instant; getting in takes a moment
   * (`boardDelay`: open the door, or stop the car and pull its driver out first).
   */
  useVehicle() {
    if (this.party.act()) return; // V_98
    if (this.inCar || this.ridingCar || this.ridingPeerId || this.activeDoorBuilding || this.activeRide) { this.toggleVehicle(); return; }
    if (this._boarding || this._deadLock()) return;
    if (this.bus.boardable()) { this._sitDown(this.bus.bus); return; } // V_80: F rides the bus, G asks for the wheel
    const near = findNearestCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y);
    if (!near || !vehicleDrivable(near.wk) || !assignVehicleSeat(near.seatsState, 'local', true).ok) { this.toggleVehicle(); return; }
    this._boarding = startBoarding(near, this.player);
    if (this._boarding.jack) {
      near._boardHold = true;
      this.cb.onToast?.('🚗 Đang kéo tài xế ra khỏi xe…');
      audio.play('bonk');
    }
    this._emitHud();
  }

  /** V_61 (from _step): the boarding timer. Walking off, the car driving off or a knock-out cancels it. */
  _stepBoarding(dt) {
    const b = this._boarding;
    if (!b) return;
    const car = this.cars.find((c) => c.id === b.carId);
    const owned = car && this._ownsCar(car); // a car another screen moves is not ours to hold still
    const r = stepBoarding(b, {
      dt, px: this.player.x, pz: this.player.z,
      cx: owned ? car.x : b.cx, cz: owned ? car.z : b.cz,
      dead: this._deadLock() || !car || !vehicleDrivable(car.wk) || Boolean(this.inCar || this.ridingCar || this.activeDoorBuilding),
    });
    this._boarding = r.b;
    if (r.b && car?.npcDriver && ejectDue(r.b)) {
      // V_61: the yank: the driver tumbles out now (the theft still counts when the player sits down).
      car._jackedFrom = car.npcDriver;
      this._ejectNpcDriver(car);
      this._boarding = { ...r.b, ejected: true };
    }
    // V_62: a cancelled jack left the player tilted until they entered a room.
    if (!r.b) this._standUp();
    if (!r.b && car) {
      car._boardHold = false;
      // Gave up after throwing the driver out: the car stays where it stopped (the NPC takeover finds it later).
      if (!r.done && car._jackedFrom && !car.npcDriver) { car.ai = false; car.speed = 0; car._jackedFrom = null; }
    }
    if (r.done) this.toggleVehicle(car);
    else if (r.cancel === 'car') this.cb.onToast?.('🚗 Xe chạy mất rồi!');
    if (!r.b) this._emitHud();
  }

  /** V_61 (from _render): walk to the driver's door, pull the driver out or open it, slide in. Draw-only. */
  _poseBoarding() {
    const b = this._boarding;
    const m = this.playerMesh;
    const car = m && this.cars.find((c) => c.id === b.carId);
    if (!car) return;
    const pose = boardPose(b, getSeatWorldPos(car, 0), { x: this.player.x, y: this.player.y || 0, z: this.player.z }, this.elapsed);
    m.root.position.set(pose.x, pose.y, pose.z);
    m.root.rotation.set(pose.lean, pose.yaw, 0, 'YXZ');
    m.root.scale.set(1, 1, 1);
    m.armL.rotation.x = pose.armL; m.armR.rotation.x = pose.armR;
    m.legL.rotation.x = pose.legL; m.legR.rotation.x = pose.legR;
    m.body.position.y = 0;
    this._boardPhase = pose.phase;
  }

  toggleVehicle(target = null) {
    this._steer = 0; // V_39: every car starts with the wheel centred
    if (this.activeDoorBuilding || this.activeRide) return;
    if (this.roomSeat) this.standUp();
    this._nearRoomSpot = null;

    if (this.ridingCar || this.ridingPeerId) {
      const car = this.ridingCar;
      if (car) {
        car.seatsState = releaseVehicleSeat(car.seatsState, 'local').seatsState;
        const safe = this._safeVehicleExitPos(car, true);
        this.player.x = safe.x;
        this.player.z = safe.z;
        this.player.y = safe.y;
        this.player.vy = 0;
      }
      this.ridingCar = null;
      this.ridingSeatIndex = null;
      this.ridingPeerId = null;
      this.stuntState = createStuntState();
      if (this.playerMesh) {
        this.playerMesh.root.scale.set(1, 1, 1);
        this._syncLocalPlayerVisibility();
        this.playerMesh.legL.rotation.x = 0;
        this.playerMesh.legR.rotation.x = 0;
      }
      audio.play('door');
      this._emitHud();
      return;
    }

    if (this.inCar) {
      const car = this.inCar;
      car.speed = 0;
      car.seatsState = releaseVehicleSeat(car.seatsState, 'local').seatsState;
      const safe = this._safeVehicleExitPos(car, false);
      this.player.x = safe.x;
      this.player.z = safe.z;
      this.player.y = safe.y;
      this.player.vy = 0;
      this.inCar = null;
      this.ridingSeatIndex = null;
      this.stuntState = createStuntState();
      if (this.playerMesh) {
        this.playerMesh.root.scale.set(1, 1, 1);
        this._syncLocalPlayerVisibility();
        this.playerMesh.legL.rotation.x = 0;
        this.playerMesh.legR.rotation.x = 0;
      }
      audio.play('door');
      this._emitHud();
      return;
    }

    if (this._deadLock()) return;
    const near = (target && this.cars.includes(target)) ? target
      : findNearestCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y);
    if (!near) return;
    if (!vehicleDrivable(near.wk)) {
      // V_26: a burning car or a wreck cannot be driven.
      this.cb.onToast?.(near.wk.state === 'wreck' ? '💥 Xe này nát rồi, chờ xe mới nhé!' : '🔥 Xe đang cháy, tránh xa ra!');
      audio.play('bonk');
      return;
    }
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    const seatRes = assignVehicleSeat(near.seatsState, 'local', true);
    if (!seatRes.ok || seatRes.seatIndex !== 0) return;
    near.seatsState = seatRes.seatsState;

    this.stuntState = createStuntState();
    // V_59: taking a driven car 1 star, a police vehicle 2; V_60: theft alone stops at 3 stars
    const stolen = near._jackedFrom && !near.npcDriver ? { ...near, npcDriver: near._jackedFrom } : near; // V_61: driver already thrown out
    near._jackedFrom = null;
    const theft = theftStarsToAdd(this.wanted?.stars || 0, theftStars(stolen));
    near.heliChase = false;
    if (near.npcDriver) this._ejectNpcDriver(near);
    this.player.swimming = false;
    this.inCar = near;
    this.lastDrivenCar = near;
    this.garage.drove(near); // V_90
    this.ridingSeatIndex = 0;
    near.ai = false;
    // Start behind the vehicle: the camera used to stay where it was on foot, often facing
    // the car's nose, until the car got going (and on iPad a resting finger kept it there).
    this.cameraYaw = vehicleCameraYaw(near.yaw, this.cameraMode);
    audio.play('door');
    this.note('cars', near.id);
    const icon = near.kind === 'plane' ? '✈️' : near.kind === 'heli' ? '🚁' : near.kind === 'boat' ? '🚤' : near.kind === 'bike' ? '🏍️' : '🚗';
    this.cb.onToast?.(`${icon} Đang lái ${near.name} (${near.seatCount} chỗ)!`);
    const duty = this.rescue.took(near); // V_97: asked before the stars
    for (let i = 0; i < theft; i++) this._triggerWanted();
    if (near.police) this.cb.onToast?.(duty ? `🚨 Trộm ${near.name}! Bấm còi ngay để nhận ca trực, không thì bị truy đuổi ${'⭐'.repeat(theft)}` : `🚨 Trộm ${near.name}! Cảnh sát truy đuổi ${'⭐'.repeat(theft)}`);
    this._emitHud();
  }

  /** V_90: the one way a car changes colour (null: its first one). A wreck gets it when it is whole again. */
  paintCar(car, color) {
    car.customColor = color;
    const parts = car.mesh?.paintTargets || [];
    const burnt = car.wkMats ? parts.map((m) => m.material) : null;
    repaintVehicle3D(car.mesh, color || car.color);
    if (burnt) parts.forEach((m, i) => { car.wkMats.set(m, m.material); m.material = burnt[i]; });
  }

  /** A free place by the curb near a point: { x, z, yaw } or null. */
  curbSpot(px, pz, car = null) {
    return valetSpot(px, pz, {
      cars: this.cars.filter((c) => c !== car),
      blocked: (x, z) => isPointInsideBuilding(x, 1, z) || isWaterPoint(x, z)
        || getGroundHeight(x, 0.5, z, PLATFORMS) > 0.4
        || resolvePropCollisions(x, z, VEHICLE_PROP_RADIUS + 0.6, this.propGrid, 0).hit,
    });
  }

  /**
   * V_70: bring the player's car to the nearest road: their own one (V_90), the last one they drove, else a starter car.
   * With an `id` it is that car or none.
   * Returns the car, or null with a toast that says why not.
   */
  callMyCar(id = null, { quiet = false } = {}) {
    const no = (msg) => { this.cb.onToast?.(msg); audio.play('bonk'); return null; };
    if (this._deadLock() || this.inCar || this.ridingCar || this.ridingPeerId || this._boarding || this.party.on) return null;
    if (this.activeDoorBuilding || this.activeRide) return no('🚪 Ra ngoài đường rồi hẵng gọi xe nhé!');
    // Idle cars belong to the host's world (V_56), so a guest cannot move them.
    if (this._isGuest()) return no('👑 Chỉ chủ phòng gọi xe được, mượn xe bên đường nha!');
    if ((this.wanted?.stars || 0) > VALET.maxStars) return no('🚨 Cảnh sát đông quá, không ai dám mang xe tới!');
    const wait = Math.ceil(VALET.cooldownS - (this.elapsed - (this._valetAt ?? -Infinity)));
    if (wait > 0) return no(`⏳ Chờ ${wait}s nữa để gọi xe tiếp!`);
    const mine = id ? [this.garage.car(id)] : [this.garage.pick, this.lastDrivenCar, ...VALET.spares.map((spare) => this.garage.car(spare))];
    mine.forEach((c) => { if (c && this.garage.has(c.id) && this._ownsCar(c)) this.garage.free(c); });
    const car = mine.find((c) => canValet(c) && this._ownsCar(c));
    if (!car) return no('🚗 Xe của bạn đang có người dùng hoặc hỏng rồi!');
    const spot = this.curbSpot(this.player.x, this.player.z, car);
    if (!spot) return no('🛣️ Gần đây không có đường, đi ra chỗ có đường nhé!');
    this._valetAt = this.elapsed;
    this.note('valets');
    const puff = (x, z) => this._spawnPuff(x, 0.8, z, { color: '#fff7e8', vy: 1.8, scale: 1.6, life: 0.6 });
    puff(car.x, car.z);
    Object.assign(car, { x: spot.x, z: spot.z, y: 0, vy: 0, yaw: spot.yaw, speed: 0, grounded: true, drifting: false, boosting: false, braking: false, idleS: 0 });
    puff(car.x, car.z);
    audio.play('honk');
    const d = Math.round(Math.hypot(car.x - this.player.x, car.z - this.player.z));
    const arrow = compassArrow(car.x - this.player.x, car.z - this.player.z);
    this.cb.onToast?.(`${quiet ? '🔑 Xe của bạn đợi ngoài đường:' : `🔑 ${car.name} tới rồi!`} ${arrow} ${d}m`);
    this._emitHud();
    return car;
  }

  togglePassenger() {
    if (this.activeDoorBuilding || this.activeRide || this.party.on) return;

    if (this.ridingCar === this.bus.bus && this.bus.bus.npcDriver) { this.bus.takeWheel(); return; }
    if (this.ridingCar || this.ridingPeerId) {
      this.toggleVehicle();
      return;
    }
    if (this._deadLock()) return;

    // Case B: Driving local car with open passenger seat -> invite nearest walking NPC aboard!
    if (this.inCar) {
      const car = this.inCar;
      const hasOpen = car.seatsState.some((occ, idx) => idx >= 1 && occ == null);
      if (!hasOpen) {
        this.cb.onToast?.(`🪑 Xe ${car.name} đã kín ${car.seatCount}/${car.seatCount} chỗ rồi!`);
        return;
      }
      const npc = this._findNearestNpcForRide();
      if (!npc) {
        this.cb.onToast?.(this._ctl('👀 Lại gần người đi bộ (≤ 8m) rồi bấm G để mời lên xe!', '👀 Lại gần người đi bộ (≤ 8m) rồi chạm 🪑 để mời lên xe!'));
        return;
      }
      this.seatNpc(npc);
      return;
    }

    // Case A: On foot -> find nearest boardable car (peer-driven OR parked multi-seat vehicle)
    const car = findNearestBoardableCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y);
    if (car) this._sitDown(car);
  }

  /** Someone from the street takes a free seat in the player's car. */
  seatNpc(npc) {
    const car = this.inCar;
    const res = car ? assignVehicleSeat(car.seatsState, `npc-${npc.index}`, false) : null;
    if (!res?.ok) return false;
    car.seatsState = res.seatsState;
    npc.seatedCarId = car.id;
    npc.mesh.root.visible = false;

    const pMesh = buildNpc3D(npc.palette[0], npc.palette[1], npc.palette[2], npc.index * 17 + 5, {
      faceVariant: npc.faceVariant, job: npc.job, // V_102: they keep their outfit
    });
    pMesh.root.scale.set(0.84, 0.84, 0.84);
    const pos = getSeatWorldPos(car, res.seatIndex);
    pMesh.root.position.set(pos.x, pos.y, pos.z);
    pMesh.root.rotation.y = pos.yaw;
    pMesh.legL.rotation.x = -1.1;
    pMesh.legR.rotation.x = -1.1;
    this.exteriorGroup.add(pMesh.root);

    car.npcPassengers.push({
      npcIndex: npc.index,
      mesh: pMesh,
      seatIndex: res.seatIndex,
      line: npc.line,
      isTaxiVip: false,
    });

    audio.play('pop');
    this._showLocalBubble('Lên xe đi Mèowami!');
    this.cb.onToast?.(`🪑 ${npc.name}: "${npc.line}" (Ghế ${res.seatIndex + 1}/${car.seatCount})`);
    this._emitHud();
    return true;
  }

  /** V_102: they get out on the curb side of the car they sit in. */
  unseatNpc(npc) {
    const car = this.cars.find((c) => c.id === npc.seatedCarId);
    npc.seatedCarId = null;
    if (!car) return;
    const i = car.npcPassengers.findIndex((p) => p.npcIndex === npc.index);
    if (i >= 0) {
      this.exteriorGroup.remove(car.npcPassengers[i].mesh.root);
      disposeTransientGroup(car.npcPassengers[i].mesh.root);
      car.npcPassengers.splice(i, 1);
    }
    car.seatsState = releaseVehicleSeat(car.seatsState, `npc-${npc.index}`).seatsState;
    const at = this._safeVehicleExitPos(car, true);
    Object.assign(npc, { x: at.x, z: at.z, y: 0, vy: 0, net: null });
    npc.mesh.root.position.set(at.x, 0, at.z);
    audio.play('door');
  }

  /** Take the first free passenger seat of `car`. */
  _sitDown(car) {
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    const res = assignVehicleSeat(car.seatsState, 'local', false);
    if (!res.ok) return;
    car.seatsState = res.seatsState;

    this.stuntState = createStuntState();
    this.ridingCar = car;
    this.ridingSeatIndex = res.seatIndex;
    this.ridingPeerId = car.remoteDriverId || null;
    audio.play('door');
    const driverLabel = this.ridingPeerId
      ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi')
      : car.name;
    this.cb.onToast?.(`🪑 Đang ngồi ghế ${res.seatIndex + 1}/${car.seatCount} trên ${driverLabel}!`);
    this._emitHud();
  }

  _findNearestNpcForRide() {
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    let best = null;
    let bestD = 8.0;
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      const d = Math.hypot(npc.x - px, npc.z - pz);
      if (d < bestD) { bestD = d; best = npc; }
    }
    return best;
  }

  _findNearestDrivingPeer() {
    let best = null;
    let bestD = 6.5;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.inCarId) continue;
      const d = Math.hypot(rp.x - this.player.x, rp.z - this.player.z);
      if (d < bestD) { bestD = d; best = rp; }
    }
    return best;
  }

  /** Spawn a joyful crayon confetti burst at player/car location and sync over Co-Op! */
  fireConfetti(atPos = null, broadcast = true, parentGroup = null) {
    while (this.confettiBursts.length >= 10) {
      const old = this.confettiBursts.shift();
      (old.parent || this.scene).remove(old.burst);
      disposeTransientGroup(old.burst);
    }
    const origin = atPos || {
      x: this.player.x,
      y: (this.player.y || 0) + 1.2,
      z: this.player.z,
    };
    const targetParent = parentGroup || (this.activeDoorBuilding ? this.interiorGroup : this.exteriorGroup);
    const burst = buildConfettiBurst3D();
    burst.reset();
    burst.position.set(origin.x, origin.y, origin.z);
    targetParent.add(burst);
    this.confettiBursts.push({ burst, parent: targetParent, life: 1.8 });
    audio.play('confetti');
    if (broadcast) this.mp.sendConfetti(origin);
  }

  sendEmote(text) {
    this._showLocalBubble(text);
    this.mp.sendEmote(text);
    audio.play('pop');
  }

  _showLocalBubble(text) {
    if (!this.playerMesh) return;
    if (this.localBubble) this.playerMesh.root.remove(this.localBubble);
    this.localBubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    this.localBubble.position.set(0, 3.6, 0);
    this.playerMesh.root.add(this.localBubble);
    this.localBubbleTimer = 3.0;
  }

  honk() {
    if (!this.rescue.horn()) audio.play('honk'); // V_97: a siren in the fire truck, the ambulance, the police car
    this.note('honks');
    if (this.fare) this.fare = honkFare(this.fare);
    if (this.activeDoorBuilding) return;
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      if (Math.hypot(npc.x - px, npc.z - pz) < 13) {
        npc.vy = 6.5;
        this._showNpcBubble(npc, this.people.line(npc));
      }
    }
  }

  _showNpcBubble(npc, text) {
    if (npc.bubble) npc.mesh.root.remove(npc.bubble);
    npc.bubble = badgeSprite(text, { bg: '#fff7d6', size: 1.5, fontSize: 30, rows: wrapBubble(text) });
    npc.bubble.position.set(0, 3.3, 0);
    npc.mesh.root.add(npc.bubble);
    npc.bubbleTimer = 2.6;
  }

  unlockPrizeFromRemote(index, byName, silent = false) {
    const p = this.prizes[index];
    if (!p || p.collected) return;
    p.collected = true;
    const count = this.prizes.filter((x) => x.collected).length;
    if (!silent) {
      this.cash = earnCash(this.cash, 300);
      saveJSON('w3d-cash', this.cash);
      audio.play('pickup');
      this.cb.onToast?.(`🎉 ${byName} vừa tìm thấy Quà ${index + 1} cho cả nhóm (+💵 300)!`);
      this.cb.onPrize?.({
        reward: p.reward,
        at: p.reward.score || (count * 300),
        label: `🏆 Co-Op (${count}/${this.prizes.length}) • ${byName}`,
        cinema: prizeOpensCinema(p),
      });
    }
    this._unlockEndlessTasksIfReady(silent);
    this._emitHud();
  }

  _unlockEndlessTasksIfReady(silent = false) {
    if (!this.prizes.length) return;
    const allCollected = this.prizes.every((p) => p.collected);
    if (allCollected && !this.taskState.unlocked) {
      this.taskState.unlocked = true;
      this._saveTaskState();
      if (!silent) {
        this.cb.onToast?.('🎯 Đã mở khóa Nhiệm Vụ Bất Tận Mèowami! Hoàn thành chuỗi nhiệm vụ nhận phụ kiện hiếm!');
      }
      if (!this.taskState.activeTask) {
        this.startRandomTask(null, { silent: true });
      }
    }
  }

  _saveTaskState() {
    saveJSON('w3d-tasks', {
      unlocked: this.taskState.unlocked,
      completedCount: this.taskState.completedCount,
      streak: this.taskState.streak,
      bestStreak: this.taskState.bestStreak,
      unlockedAccessories: this.taskState.unlockedAccessories,
    });
  }

  startRandomTask(preferredType = null, opts = {}) {
    // V_70: a taxi shift needs no prizes, so a new player has something to do from the first minute.
    if (!this.taskState.unlocked && !(this.taxiShift && preferredType === 'taxi')) {
      if (this.prizes.length > 0 && this.prizes.every((p) => p.collected)) {
        this.taskState.unlocked = true;
      } else {
        const left = this.prizes.filter((p) => !p.collected).length;
        if (!opts.silent) {
          this.cb.onToast?.(`🔒 Tìm thêm ${left} phần thưởng chính để mở khóa Nhiệm Vụ Bất Tận Mèowami!`);
        }
        return null;
      }
    }

    this._clearTaskVipFromCars();
    const origin = this.getWorldAnchorPos();
    const task = generateRandomTask(origin, { preferredType, lastType: this._lastTaskType });
    this._lastTaskType = task.type;
    this.taskState.activeTask = task;
    this._saveTaskState();
    this._syncTaskVisuals(true);
    if (!opts.silent) {
      this.cb.onToast?.(`${task.emoji} ${task.title}: ${task.description}`);
    }
    this._emitHud();
    return task;
  }

  /** The next task: another fare during a taxi shift, otherwise a random one. */
  _nextTask(opts = {}) {
    return this.startRandomTask(this.taxiShift ? 'taxi' : null, opts);
  }

  /** V_70: start or end a taxi shift: one fare after another until the player stops. */
  setTaxiShift(on) {
    if (Boolean(on) === this.taxiShift) return this.taxiShift;
    this.taxiShift = Boolean(on);
    if (this.taxiShift) {
      this.kitchen.stopDrops(); // V_91: one job in the car at a time
      this.festival.stopRun();
      this.rescue.stop();
      // A taxi task already running carries on as the first fare of the shift.
      if (this.taskState.activeTask?.type === 'taxi') this.cb.onToast?.('🚕 Vào ca taxi! Đón khách theo mũi tên nhé.');
      else this.startRandomTask('taxi');
    } else {
      this._clearTaskVipFromCars();
      this.taskState = { ...this.taskState, activeTask: null }; // ending a shift keeps the streak
      this._syncTaskVisuals(true);
      const log = this.fareLog;
      this.cb.onToast?.(`🏁 Hết ca taxi! Đã chở ${log.rides} khách, ${log.five} chuyến 5★.`);
    }
    this._emitHud();
    return this.taxiShift;
  }

  skipTask() {
    if (!this.taskState.unlocked && !this.taxiShift) return null;
    this._clearTaskVipFromCars();
    if (this.taskState.activeTask) {
      const res = applyTaskResult(this.taskState, 'skipped', 0);
      this.taskState = res.state;
      this._saveTaskState();
    }
    return this._nextTask();
  }

  getTaskSnapshot() {
    const activeTask = this.taskState.activeTask;
    const refPos = this.getWorldAnchorPos();
    const dx = activeTask?.target ? activeTask.target.x - refPos.x : 0;
    const dz = activeTask?.target ? activeTask.target.z - refPos.z : 0;
    return {
      ...this.taskState,
      rank: getTaskRank(this.taskState.completedCount),
      mult: getStreakMultiplier(this.taskState.streak),
      activeTargetArrow: activeTask?.target ? compassArrow(dx, dz) : null,
      activeTargetDist: activeTask?.target ? Math.round(Math.hypot(dx, dz)) : 0,
      taxiShift: this.taxiShift,
      fareLog: this.fareLog,
    };
  }

  _clearTaskVipFromCars() {
    this._setFare(null);
    for (const car of this.cars) {
      for (let i = car.npcPassengers.length - 1; i >= 0; i--) {
        const p = car.npcPassengers[i];
        if (!p.isTaxiVip) continue;
        this.exteriorGroup.remove(p.mesh.root);
        disposeTransientGroup(p.mesh.root);
        car.npcPassengers.splice(i, 1);
      }
      car.seatsState = releaseVehicleSeat(car.seatsState, 'taxi-vip').seatsState;
    }
  }

  _syncTaskVisuals(force = false) {
    const t = this.taskState.activeTask;
    const key = t ? `${t.id}|${t.stage}|${t.currentCheckpoint ?? 0}` : '';
    if (!force && key === this._taskVisualKey) return;
    this._taskVisualKey = key;

    while (this.taskVisualGroup.children.length) {
      const child = this.taskVisualGroup.children[0];
      this.taskVisualGroup.remove(child);
      disposeTransientGroup(child);
    }
    this._taskAnimators = [];
    this._taxiVipNpc = null;

    if (!t || !t.target) return;

    const tx = t.target.x;
    const ty = t.target.y || 0;
    const tz = t.target.z;
    const beamColor = t.type === 'secret_drop' ? '#ff4fd8' : t.type === 'treasure' ? '#ffe14d' : '#4df5ff';

    // Tall GPS target beam + ground ring
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 1.15, 44, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.set(tx, ty + 22, tz);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 24),
      new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tx, ty + 0.1, tz);
    const label = badgeSprite(`${t.emoji} ${t.stage === 'pickup' ? 'ĐÓN/NHẬN' : 'ĐÍCH'}`, { bg: '#ffe14d', size: 1.65, fontSize: 34 });
    label.position.set(tx, ty + 4.8, tz);
    this.taskVisualGroup.add(beam, ring, label);

    if (t.type === 'checkpoint' && Array.isArray(t.checkpoints)) {
      const idx = t.currentCheckpoint || 0;
      const curr = t.checkpoints[idx];
      if (curr) {
        const cpRing = buildCheckpointRing3D('#4df5ff');
        cpRing.position.set(curr.x, (curr.y || 0) + 3.2, curr.z);
        this.taskVisualGroup.add(cpRing);
        this._taskAnimators.push(cpRing);
      }
      const next = t.checkpoints[idx + 1];
      if (next) {
        const nextRing = buildCheckpointRing3D('#ffe14d');
        nextRing.position.set(next.x, (next.y || 0) + 3.2, next.z);
        nextRing.scale.set(0.78, 0.78, 0.78);
        this.taskVisualGroup.add(nextRing);
        this._taskAnimators.push(nextRing);
      }
    } else if (t.type === 'treasure') {
      const briefcase = buildBriefcase3D();
      briefcase.position.set(tx, ty, tz);
      this.taskVisualGroup.add(briefcase);
      this._taskAnimators.push(briefcase);
    } else if (t.type === 'taxi' && t.stage === 'pickup' && t.pickup) {
      const vip = buildNpc3D('#ff4fd8', '#26221f', '#ffe14d', 99, {
        faceVariant: pickNpcFaceVariant(t.id || 99),
      });
      vip.root.position.set(t.pickup.x, t.pickup.y || 0, t.pickup.z);
      const vipTag = badgeSprite('🙋 VIP', { bg: '#ff9ebb', size: 1.25, fontSize: 34 });
      vipTag.position.set(0, 3.15, 0);
      vip.root.add(vipTag);
      this.taskVisualGroup.add(vip.root);
      this._taxiVipNpc = vip;
    }
  }

  /**
   * Sync remote co-op friend AND multi-seat vehicle state!
   */
  _upsertRemotePlayer(id, st) {
    let rp = this.remotePlayers.get(id);
    if (!rp) {
      const skinObj = SKINS[st.skin] || this.skin;
      const mesh = buildPlayer3D(skinObj, this.face, this.tone);
      setPlayerAccessory3D(mesh, st.accessory || 'none');
      const tag = badgeSprite(st.name || 'Bạn chơi', { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      tag.position.set(0, 3.35, 0);
      mesh.root.add(tag);
      this.scene.add(mesh.root);
      rp = {
        id,
        name: st.name || 'Bạn chơi',
        skin: st.skin,
        accessory: st.accessory || 'none',
        interiorId: st.interiorId || null,
        x: st.x || 0, y: st.y || 0, z: st.z || 14, yaw: st.yaw || 0,
        tx: st.x || 0, ty: st.y || 0, tz: st.z || 14, tyaw: st.yaw || 0,
        moving: false,
        inCarId: null,
        seatIndex: null,
        pose: 'walk',
        chute: null,
        // Fixed per friend, so two swimmers side by side do not stroke in lockstep.
        phase: [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) * 0.01,
        mesh, tag, bubble: null, bubbleTimer: 0,
      };
      this.remotePlayers.set(id, rp);
    }

    const nextCarId = st.inCarId || null;
    const nextSeatIndex = nextCarId
      ? (Number.isInteger(st.seatIndex) ? st.seatIndex : 0)
      : null;

    // Release previous vehicle seat if the remote friend exited or switched cars/seats
    if (rp.inCarId && (rp.inCarId !== nextCarId || rp.seatIndex !== nextSeatIndex)) {
      const prevCar = this.cars.find((c) => c.id === rp.inCarId);
      if (prevCar) {
        prevCar.seatsState = releaseVehicleSeat(prevCar.seatsState, id).seatsState;
        if (prevCar.remoteDriverId === id) {
          prevCar.remoteDriverId = null;
          prevCar.remoteTarget = null;
          prevCar.speed = 0;
          prevCar.boosting = false;
          prevCar.drifting = false;
        }
      }
    }

    rp.tx = st.x ?? rp.tx;
    rp.ty = st.y ?? rp.ty;
    rp.tz = st.z ?? rp.tz;
    rp.tyaw = st.yaw ?? rp.tyaw;
    rp.track = trackRemote(rp.track, { x: rp.tx, y: rp.ty, z: rp.tz }, this.elapsed); // V_39
    rp.moving = !!st.moving;
    rp.stars = Number.isInteger(st.stars) ? st.stars : 0; // V_58
    rp.inCarId = nextCarId;
    rp.seatIndex = nextSeatIndex;
    rp.interiorId = st.interiorId || null;
    this.home.saw(rp); // V_116
    this.tables.saw(rp); // V_118
    this._setRemotePose(rp, remotePose(st));
    rp.shot = st.shot || null; // V_107
    this.combat?.syncRemoteGear(rp, st);

    // Bind remote peer into their seat & sync driven vehicle if seatIndex === 0
    if (rp.inCarId) {
      const car = this.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        // V_56: the host settles a contested driver's seat: the first driver keeps it.
        const myId = this.mp?.myId;
        if (this.mp?.isHost && nextSeatIndex === 0 && (seatTaken(car.seatsState, id) || car === this.inCar)) {
          const holder = car === this.inCar ? myId : car.seatsState[0];
          if (holder !== id) this.mp.denySeat?.(id, car.id);
        }
        if (nextSeatIndex >= 0 && nextSeatIndex < car.seatsState.length && (car.seatsState[nextSeatIndex] == null || car.seatsState[nextSeatIndex] === id)) {
          car.seatsState[nextSeatIndex] = id;
        } else {
          const seatRes = assignVehicleSeat(car.seatsState, id, nextSeatIndex === 0);
          if (seatRes.ok) {
            car.seatsState = seatRes.seatsState;
            rp.seatIndex = seatRes.seatIndex;
          }
        }

        // V_31: only a peer who really holds seat 0 drives. A failed seat claim kept the asked-for
        // index, so any peer could take over a car someone else was driving and teleport it.
        if (rp.seatIndex === 0 && car.seatsState[0] === id && car !== this.inCar) {
          const firstBind = car.remoteDriverId !== id || !car.remoteTarget;
          const tx = st.carX ?? rp.tx;
          const ty = st.carY ?? rp.ty ?? 0;
          const tz = st.carZ ?? rp.tz;
          const tyaw = st.carYaw ?? rp.tyaw;
          const tspeed = st.carSpeed ?? 0;
          car.remoteDriverId = id;
          car.ai = false;
          if (car.npcDriver) this._ejectNpcDriver(car, { silent: true });
          car.remoteTarget = {
            x: tx, y: ty, z: tz, yaw: tyaw, speed: tspeed,
            boosting: !!st.boosting,
            drifting: !!st.drifting,
            // V_39: the car's own speed and heading say where it is between states.
            track: trackRemote(null, { x: tx, y: ty, z: tz, yaw: tyaw, speed: tspeed }, this.elapsed),
          };
          car.boosting = !!st.boosting;
          car.drifting = !!st.drifting;
          if (firstBind || Math.hypot(tx - car.x, tz - car.z) > 15) {
            car.x = tx;
            car.y = ty;
            car.z = tz;
            car.yaw = tyaw;
            car.speed = tspeed;
            car.mesh.root.position.set(car.x, car.y, car.z);
            car.mesh.root.rotation.y = car.yaw;
          }
          if (st.carColor && car.customColor !== st.carColor) {
            this.paintCar(car, st.carColor);
          }
          if (this.ridingCar === car) this.ridingPeerId = id;
          if (st.carWk) this.wrecks?.applyOwnerWreck(car, st.carWk); // V_56: the driver owns the engine
        } else if (car.remoteDriverId === id && rp.seatIndex !== 0) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
          car.speed = 0;
          car.boosting = false;
          car.drifting = false;
        }
      }
    }

    if (st.accessory && st.accessory !== rp.accessory) {
      rp.accessory = st.accessory;
      setPlayerAccessory3D(rp.mesh, rp.accessory);
    }

    if (st.name && st.name !== rp.name) {
      rp.name = st.name;
      rp.mesh.root.remove(rp.tag);
      rp.tag = badgeSprite(rp.name, { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      rp.tag.position.set(0, 3.35, 0);
      rp.mesh.root.add(rp.tag);
    }
  }

  /** Switch a friend's body pose: build their canopy on first glide, splash when they hit or leave the water. */
  _setRemotePose(rp, pose) {
    const prev = rp.pose;
    if (pose === prev) return;
    rp.pose = pose;
    if (pose === 'chute' && !rp.chute) {
      rp.chute = this._buildParachuteMesh();
      this.scene.add(rp.chute);
    }
    const sameRoom = (rp.interiorId || null) === (this._roomId());
    if (sameRoom && (pose === 'swim') !== (prev === 'swim')) {
      const into = pose === 'swim';
      this._spawnPuff?.(rp.tx, into ? 0.2 : 0.3, rp.tz, {
        color: '#e8fbff', vy: into ? 2.2 : 1.4, scale: into ? 1.1 : 0.7, life: into ? 0.45 : 0.3,
      });
    }
  }

  _removeRemotePlayer(id) {
    this.party?.gone(id); // V_98
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    this.kitchen?.gone(id);
    this.tet?.gone(id); // V_112
    this.home?.gone(id);
    this.tables?.gone(id);
    if (rp.inCarId) {
      const car = this.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        car.seatsState = releaseVehicleSeat(car.seatsState, id).seatsState;
        if (car.remoteDriverId === id) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
          car.speed = 0;
          car.boosting = false;
          car.drifting = false;
        }
      }
    }
    this.scene.remove(rp.mesh.root);
    disposeTransientGroup(rp.mesh.root);
    if (rp.chute) {
      this.scene.remove(rp.chute);
      disposeTransientGroup(rp.chute);
      rp.chute = null;
    }
    this.remotePlayers.delete(id);
    if (this.ridingPeerId === id) this.ridingPeerId = null;
  }

  _showRemoteEmote(id, text) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    if (rp.bubble) rp.mesh.root.remove(rp.bubble);
    rp.bubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    rp.bubble.position.set(0, 4.15, 0);
    rp.mesh.root.add(rp.bubble);
    rp.bubbleTimer = 3.0;
    if (text.includes(' ')) this.home.farWord(rp, text); // V_116: words, not a lone picture
  }

  teleportToPrize(index) {
    const p = this.prizes[index];
    if (!p) return;
    if (this.fishingState.phase !== 'idle') this.cancelFishing({ silent: true });
    if (this.activeRide) {
      this.activeRide = null;
      this._lastRidePose = null;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
    if (this.activeDoorBuilding) {
      this._doorToken++;
      this._doorBusy = false;
      this.cb.onDoorFade?.(false);
      this._resetInteriorImmediate();
    }
    if (this.ridingCar) this.toggleVehicle();
    if (this.inCar && (p.y || 0) > 0) this.toggleVehicle();
    if (this.inCar) {
      this.inCar.x = p.x;
      this.inCar.z = p.z;
      this.inCar.speed = 0;
    }
    this.stuntState = createStuntState();
    this.player.x = p.x;
    this.player.z = p.z;
    this.player.y = p.y || 0;
    this.player.vy = 0;
    this._updateBuildingLod(true);
    this._snapCamera();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.view.resized();
    this.renderer.setSize(r.width, r.height, false);
    const aspect = r.width / r.height;
    this.baseFov = aspect < 0.78 ? 68 : 58;
    this.camera.fov = this.baseFov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** V_87: once, after setup() and behind the opening screen: everything the first picture would stop for. */
  async prepare() {
    // V_27: one pass over everything built so far (cars, props, landmarks); buildings were done as they were made.
    this._batchStats.groupsSaved = (this._batchStats.groupsSaved || 0) + compactMaterialGroups(this.scene);
    this.resize();
    // V_39: link every shader now instead of mid-play on first sight.
    this._inkLines = this._inkNext = null; // V_93: the first list was made while the city was still going up
    this._updateInkCull();
    this._addWarmStandIns();
    try { await warmShaders(this.renderer, this.scene, this.camera); } catch (err) { console.error('shader warm-up', err); }
    // Pictures go to the GPU a few at a time. V_92: ask the batch first who draws itself (the billboards with your face).
    this.cityBatch?.syncStill();
    const textures = new Set();
    this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.map?.image && !o.inBatch) textures.add(m.map); });
    // V_88: three asks a shader for its inputs at its first use, and waits for the answer. Ask all of them here.
    await runSliced((function* ask(programs) { for (const pr of programs) { pr.getUniforms(); pr.getAttributes(); yield; } }([...this.renderer.info.programs])));
    this._shadersWarmed = true;
    await runSliced((function* upload(r) { for (const t of textures) { r.initTexture(t); yield; } }(this.renderer)));
    for (const t of this.cityBatch?.textures() || []) { this.renderer.initTexture(t); await nextTask(); }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this._claimDailyGift();
    this.lastNow = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      // The first rAF timestamp can be earlier than the performance.now() taken in start(): never step backwards.
      const frameMs = Math.max(0, now - this.lastNow);
      const restMs = this._restFrameMs(now);
      if (frameMs < restMs) { this.raf = requestAnimationFrame(tick); return; }
      const dt = Math.min(frameMs / 1000, 0.05);
      this.lastNow = now;
      this.view.frame(frameMs, this._workMs || 0, restMs > 0);
      // V_31: one frame that throws must not freeze the world for good. Log it once, keep ticking.
      // V_32: the ?perf=1 overlay (js/world3d-perf.js) steers the bench and reads each frame.
      const perf = this.perf;
      const t0 = performance.now();
      try {
        perf?.beforeStep(dt, frameMs);
        this.pad.poll(dt);
        // V_63 (tests only): `simSteps` runs several game steps per drawn frame, each of the normal
        // dt, so e2e waits on game time pass faster on swiftshader (a step is ~4 ms, a frame ~700 ms).
        const steps = this.simSteps > 1 ? Math.min(SIM_STEPS_MAX, Math.floor(this.simSteps)) : 1;
        for (let k = 0; k < steps; k++) this._step(dt);
        this._render();
        this.photo.clip.frame(); // V_107: only reads the view while you record
      } catch (err) {
        if (!this._frameErrorLogged) { this._frameErrorLogged = true; console.error('World3D frame error', err); }
      }
      this._workMs = performance.now() - t0;
      if (perf) perf.afterFrame(frameMs, this._workMs);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  _clearInputs() {
    this.keys.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchDrive.steer = 0;
    this.touchDrive.throttle = 0;
    this.touchDrive.climb = 0;
    this.touchDrive.nitro = false;
    this.touchDrive.drift = false;
    this.touchSprint = false;
    this.touchJump = false;
    this.dragging = false;
    this.dragPointerId = null;
    fingerClear(this._fingers);
    this._rightPress = null;
    this.combat?.setTrigger(false);
  }

  // V_23: touch and HUD entry points for combat.
  setTrigger(on) { this.combat?.setTrigger(on && !this.party.on); }
  toggleScope() { const on = this.combat?.toggleScope(); this._syncScopeView(); this._emitHud(); return on; }

  /** V_55: the touch zoom slider while scoped (0 = min zoom, 1 = max). */
  setScopeSlider(v) { if (this.combat?.setScopeSlider(v)) this._emitHud(); }
  equipWeapon(id) { const ok = this.combat?.equip(id); this._emitHud(); return ok; }
  reloadWeapon() { return this.combat?.reload(); }
  cycleWeapon(dir = 1) { this.combat?.cycleWeapon(dir); this._emitHud(); }

  /** V_25: tap or click a hotbar slot (1-6, category order). */
  selectWeaponSlot(n) { if (this.combat && !this.combat.blocked) { this.combat.selectSlot(n); this._emitHud(); } }

  /** V_72: see restFrameMs. */
  _restFrameMs(now) {
    const v = this.inCar;
    return restFrameMs({
      menuOpen: this.menuOpen || this.cinemaOpen || Boolean(this.cb.isCovered?.()), // V_120
      idleS: (now - (this._lastInputAt ??= now)) / 1000,
      moving: this.player.moving || Math.abs(v?.speed || 0) > 0.5 || this.keys.size > 0
        || Boolean(this.touchMove.x || this.touchMove.y) || Boolean(this.activeRide || this.ridingCar || this.ridingPeerId),
      measuring: Boolean(this.perf),
    });
  }

  /** The MeoOS menu opened or closed. */
  setMenuOpen(open) { this.menuOpen = Boolean(open); }

  stop() {
    this.running = false;
    this.book.flush(true);
    this.stories?.stop(); // V_104: the song ends with the city
    this.photo?.clip.cancel(); // V_107
    this._releaseMouseLook();
    cancelAnimationFrame(this.raf);
    this._doorToken++;
    this._doorBusy = false;
    this.cb.onDoorFade?.(false);
    this._clearInputs();
  }

  /**
   * V_63: drop a world that failed to open (setup or wiring threw): stop it, remove every listener
   * and observer, and dispose the renderer (no context loss: the next try builds on the same canvas).
   */
  dispose() {
    this.stop();
    this._life?.abort();
    this.ro?.disconnect();
    this.mp?.leave?.(true);
    this.renderer?.dispose();
    this.disposed = true;
  }

  _readInput() {
    if (this.photoMode) {
      return { forward: 0, right: 0, climb: 0, sprint: false, jump: false, nitro: false, drift: false };
    }
    const arrows = !this._arrowsLook();
    const up = this.keys.has('w') || (arrows && this.keys.has('arrowup'));
    const down = this.keys.has('s') || (arrows && this.keys.has('arrowdown'));
    const left = this.keys.has('a') || (arrows && this.keys.has('arrowleft'));
    const right = this.keys.has('d') || (arrows && this.keys.has('arrowright'));
    const pad = this.pad?.input();
    let forward = (up ? 1 : 0) - (down ? 1 : 0) - this.touchMove.y + this.touchDrive.throttle + (pad?.forward || 0);
    const strafe = (right ? 1 : 0) - (left ? 1 : 0) + this.touchMove.x + this.touchDrive.steer + (pad?.right || 0);
    const climb = (this.keys.has(' ') ? 1 : 0) - (this.keys.has('shift') ? 1 : 0) + this.touchDrive.climb + (pad?.climb || 0);
    const isAir = Boolean(this.inCar && (this.inCar.kind === 'heli' || this.inCar.kind === 'plane'));
    const nitro = isAir
      ? (this.keys.has('n') || !!this.touchDrive.nitro)
      : (this.keys.has('shift') || this.keys.has('n') || !!this.touchDrive.nitro);
    const drift = isAir ? false : (this.keys.has(' ') || !!this.touchDrive.drift);
    // V_78: auto gas (touch, on the ground or on water): the thumb only steers and brakes.
    const auto = autoGas(this._autoGasHeld, {
      on: this.comfort.autoGas && Boolean(this.inCar) && !isAir && !this.menuOpen && !pad && Boolean(this.cb.isTouchLayout?.()),
      throttle: forward, steer: strafe, speed: this.inCar?.speed || 0,
    });
    this._autoGasHeld = auto.held;
    forward = auto.throttle;
    return {
      forward: Math.max(-1, Math.min(1, forward)),
      right: Math.max(-1, Math.min(1, strafe)),
      climb: Math.max(-1, Math.min(1, climb)),
      sprint: this.keys.has('shift') || this.touchSprint || Boolean(pad?.sprint),
      dive: this.keys.has('shift') || !!this.touchDive || Boolean(pad?.dive),
      jump: this.keys.has(' ') || this.touchJump || Boolean(pad?.jump),
      nitro: nitro || Boolean(pad?.nitro),
      drift: drift || Boolean(pad?.drift),
    };
  }

  _applyTimeOfDay(force = false) {
    const basePal = getTimeOfDayPalette(this.timePhase);
    const reg = blendRegionAtmosphere(basePal, this._regionMix);
    const pal = {
      ...basePal,
      skyTop: reg.skyTop,
      skyHorizon: reg.skyHorizon,
      fog: reg.fog,
      sunColor: reg.sunColor,
      hemiSky: reg.hemiSky,
      hemiGround: reg.hemiGround,
    };
    this._lastRegionMoteRgb = reg.moteRgb;
    this._lastRegionQuantKey = reg.quantKey;
    this.nightFactor = pal.nightFactor || 0;
    const atmos = getWeatherAtmosphere(this.weatherState, pal);
    if (atmos.gloom) { // V_79: storm clouds
      pal.skyTop = lerpHexColor(pal.skyTop, '#4a5470', atmos.gloom);
      pal.skyHorizon = lerpHexColor(pal.skyHorizon, '#7b8496', atmos.gloom);
      pal.fog = lerpHexColor(pal.fog, '#7b8496', atmos.gloom);
    }
    this._lastAtmos = atmos;

    const key = `${pal.mode}|${pal.skyTop}|${pal.skyHorizon}|${this.weatherState.active}|${Math.round(atmos.rainbowAlpha * 100)}|${atmos.fogNear}|${atmos.puddleBoost}|${reg.quantKey}`;
    if (!force && key === this.lastSkyKey) return;
    this.lastSkyKey = key;

    this.outsideVista?.applyTimeOfDay?.(pal, this.timePhase);
    this.outsideVista?.setRainbowAlpha?.(atmos.rainbowAlpha);

    this.scene.fog.color.set(pal.fog);
    const fog = this.view.fog(atmos.fogNear * reg.fogNearMul, atmos.fogFar * reg.fogNearMul);
    this.scene.fog.near = fog.near;
    this.scene.fog.far = fog.far;
    this.sunLight.color.set(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity * atmos.lightMul;
    this.hemiLight.color.set(pal.hemiSky);
    this.hemiLight.groundColor.set(pal.hemiGround);
    this.hemiBase = pal.hemiIntensity * (1 - atmos.gloom * 0.35);
    this.hemiLight.intensity = this.hemiBase;
    if (this.sunGroup && pal.mode === 'night') this.sunGroup.visible = false;

    for (const list of [this.nightGlowList, this.interiorGlowList]) {
      for (const m of list) {
        if ('opacity' in m && m.transparent) {
          const minOp = m.userData?.minOpacity ?? 0.25;
          const maxOp = m.userData?.maxOpacity ?? 1.0;
          m.opacity = minOp + pal.nightFactor * (maxOp - minOp);
        }
      }
    }
    for (const p of this.nightPuddles) {
      p.opacity = Math.min(0.95, 0.06 + pal.nightFactor * 0.42 + (atmos.puddleBoost || 0));
    }

    const refPos = this.getWorldAnchorPos();
    const nearWater = !this.activeDoorBuilding && (refPos.x > 165 || (refPos.x < -118 && refPos.z > 118));
    const moodKey = `${pal.mode}|${this.weatherState.active}|${nearWater ? 1 : 0}`;
    if (force || moodKey !== this._lastBgmMoodKey) {
      this._lastBgmMoodKey = moodKey;
      audio.setBgmMood({
        timeMode: pal.mode,
        weather: this.weatherState.active,
        nearWater,
      });
    }
  }

  _step(dt) {
    this.elapsed += dt;
    if (this._trauma > 0) this._trauma = stepShake(this._trauma, dt);
    if (this._kick > 0) this._kick = stepKick(this._kick, dt);
    this._stepArrowLook(dt);
    const inp = this._readInput();
    if (this.combat?.blocksMove() || this.stories.open || this.kitchen.open || this.karaoke.open || this.party.holds || this.range.on) { inp.forward = 0; inp.right = 0; inp.jump = false; inp.sprint = false; inp.dive = false; }

    if (this.buffs.speed > 0) this.buffs.speed = Math.max(0, this.buffs.speed - dt);
    if (this.buffs.jump > 0) this.buffs.jump = Math.max(0, this.buffs.jump - dt);
    if (this._taxiFootWarnCooldown > 0) this._taxiFootWarnCooldown = Math.max(0, this._taxiFootWarnCooldown - dt);
    if (this._nitroSfxCd > 0) this._nitroSfxCd = Math.max(0, this._nitroSfxCd - dt);
    if (this._driftSfxCd > 0) this._driftSfxCd = Math.max(0, this._driftSfxCd - dt);
    if (this._puffSpawnCd > 0) this._puffSpawnCd = Math.max(0, this._puffSpawnCd - dt);

    // Step Toy Wheel cooldowns & active durations (Hover-Skate / Boombox)
    this.toyState = stepToyState(this.toyState, dt);
    this._syncHoverSkateMesh();
    if (this.hoverSkateMesh?.visible) {
      this.hoverSkateMesh.update?.(this.elapsed);
    }

    if (this.timeMode === 'auto') {
      this.timePhase = (this.timePhase + dt / 150) % 1;
    }
    const curPal = getTimeOfDayPalette(this.timePhase);
    // V_58: a guest's weather comes from the host.
    if (!this._isGuest()) this.weatherState = stepWeatherState(this.weatherState, dt, { timeMode: curPal.mode });
    this._applyTimeOfDay(false);

    const moodRef = this.getWorldAnchorPos();
    const nearWaterNow = !this.activeDoorBuilding && (moodRef.x > 165 || (moodRef.x < -118 && moodRef.z > 118));
    const moodKeyNow = `${curPal.mode}|${this.weatherState.active}|${nearWaterNow ? 1 : 0}`;
    if (moodKeyNow !== this._lastBgmMoodKey) {
      this._lastBgmMoodKey = moodKeyNow;
      audio.setBgmMood({
        timeMode: curPal.mode,
        weather: this.weatherState.active,
        nearWater: nearWaterNow,
      });
    }

    // V_47: one method per part, in the same order as before.
    this._stepPlayer(dt, inp, curPal);
    this._stepBoarding(dt);
    this._stepStuntDetector(dt);
    this.roads.step(dt);
    this.boards.step();
    this.karaoke.step(dt);
    this.kitchen.step(dt);
    this.festival.step(dt);
    this.tet.step(dt); // V_112
    this.range.step(dt); // V_101
    this.neighbours.step(dt);
    this.stories.step(dt);
    this.home.step(dt); // V_116
    this.tables.step(dt); // V_118
    this.rescue.step(dt);
    this.party.step(dt); // V_98: before the traffic, which moves the borrowed cars' meshes
    this.challenges.step(dt);
    const { ewLight, nsLight } = this._stepTrafficLights(dt);
    this._stepPoliceResponse(dt);
    this.bus.step(dt);
    this._stepTraffic(dt, ewLight, nsLight);
    this._stepNpcs(dt);
    this.animals.step(dt); // after the walkers: ducks join their list of crossers
    this.people.step(dt);
    this.night.step(dt);
    this.storm.step(dt);
    this._stepCaptions(dt);
    this._stepRemotePlayers(dt);
    this._stepPrizes(dt);
    this._stepTask(dt);
    this._stepStreetEvents(dt);
    this._stepSoccer(dt);
    this._stepToys(dt);
    this._stepActivities(dt);
    this._stepAmbient(dt);
    this._stepRegions(dt);
    this._stepNetwork(dt);
    this.book.step(dt);
    this.guide.tick(dt);
    this._stepCamera(dt);
    this.photo.step(dt);
    this.album.step(dt);
    this._stepHud(dt);
  }

  /** V_47 (from _step) 1. Player (Photo Mode Paused, Scenic Ride, Door Interior Room, Passenger Seat, Driven Vehicle, or Exterior Foot) */
  _stepPlayer(dt, inp, curPal) {
    if (this.photoMode) {
      // Freeze local walking/driving cleanly while allowing full free 360° camera orbit!
    } else if (this.activeRide) {
      this.activeRide.elapsed += dt;
    } else if (this.activeDoorBuilding && this.interiorState && (this.timingGame || this.karaoke.open || this.kitchen.open || this._tickRoomSeat(inp, dt))) {
      // V_21: seated, or busy with the timing game: the body stays put.
      if (this.timingGame && !this.timingGame.done) {
        this.timingGame = stepTimingGame(this.timingGame, dt);
        this.cb.onTimingGame?.(this.timingGame);
      }
      animateInterior(this.interiorState.anims, this.elapsed, this._reducedMotion);
    } else if (this.activeDoorBuilding && this.interiorState) {
      const next = stepPlayer(this.player, {
        forward: inp.forward,
        right: inp.right,
        sprint: inp.sprint,
        dive: inp.dive,
        jump: inp.jump,
        cameraYaw: this.cameraYaw,
        speedMul: (this.buffs.speed > 0 ? 1.35 : 1) * (this.toyState.skateActive ? 1.35 : 1),
        jumpMul: this.buffs.jump > 0 ? 1.3 : 1,
      }, dt, [], []);
      if (next.jumped) audio.play('jump');

      const bounds = this.interiorState.bounds || { minX: -7, maxX: 7, minZ: -6, maxZ: 6 };
      // V_20: walk around the furniture, not through it.
      const moved = resolveInteriorMove(next.x, next.z, this.interiorState.colliders || [], PLAYER_RADIUS, bounds);
      next.x = moved.x;
      next.z = moved.z;
      this.player = next;
      animateInterior(this.interiorState.anims, this.elapsed, this._reducedMotion);
      const npcSpot = this.interiorState.npcPos || { x: 0, z: -2.0 };
      // A spot wins when you are closer to it than to the worker (beds and seats can be near the counter).
      const workerD = Math.hypot(next.x - npcSpot.x, next.z - npcSpot.z);
      const cand = nearestRoomSpot(this.roomSpots, next.x, next.z);
      const nearSpot = this.home.spotFor(cand && Math.hypot(cand.x - next.x, cand.z - next.z) < workerD ? cand : null, next.z);
      if (nearSpot !== this._nearRoomSpot) {
        this._nearRoomSpot = nearSpot;
        this._emitHud();
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.y = this.player.yaw;
        this.playerMesh.root.scale.set(1, 1, 1);
        const swing = this.player.moving && !this.toyState.skateActive ? Math.sin(this.elapsed * 11) * 0.65 : 0;
        this.playerMesh.legL.rotation.x = swing;
        this.playerMesh.legR.rotation.x = -swing;
        this.playerMesh.armL.rotation.x = -swing * 0.8;
        this.playerMesh.armR.rotation.x = swing * 0.8;
        this.playerMesh.body.position.y = this.toyState.skateActive
          ? 0.24 + Math.sin(this.elapsed * 9) * 0.06
          : (this.player.moving ? Math.abs(Math.sin(this.elapsed * 10)) * 0.06 : 0);
      }

      if (this.interiorState.worker) {
        this.interiorState.worker.armR.rotation.x = -0.5 + Math.sin(this.elapsed * 3.5) * 0.35;
      }

      if (!this._doorBusy && this.player.z > 5.75 && Math.abs(this.player.x) < 2.6) {
        this.exitDoorBuilding();
      }
    } else if (this.ridingCar) {
      const car = this.ridingCar;
      const seatIdx = this.ridingSeatIndex ?? 1;
      const pos = this._seatPos(car, seatIdx);
      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * this.storm.wave : 0;
      this.player.x = pos.x;
      this.player.y = pos.y;
      this.player.z = pos.z;
      this.player.yaw = pos.yaw;
      this.ridingPeerId = car.remoteDriverId || null;

      if (!this._followPaused() && !this._recentMouseLook() && (Math.abs(car.speed) > 1.5 || car.kind === 'heli' || car.kind === 'plane')) {
        const targetYaw = vehicleCameraYaw(car.yaw, this.cameraMode);
        this.cameraYaw = followYaw(this.cameraYaw, targetYaw, 0, dt);
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(pos.x, pos.y + bob, pos.z);
        this.playerMesh.root.rotation.y = pos.yaw;
        this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        this.playerMesh.legL.rotation.x = -1.1;
        this.playerMesh.legR.rotation.x = -1.1;
        this.playerMesh.armL.rotation.x = -0.45;
        this.playerMesh.armR.rotation.x = -0.45;
      }
    } else if (this.ridingPeerId) {
      const rp = this.remotePlayers.get(this.ridingPeerId);
      if (rp && rp.inCarId) {
        this.player.x = rp.x + Math.cos(rp.yaw) * 0.8;
        this.player.y = rp.y + 0.45;
        this.player.z = rp.z - Math.sin(rp.yaw) * 0.8;
        this.player.yaw = rp.yaw;
        if (this.playerMesh) {
          this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
          this.playerMesh.root.rotation.y = this.player.yaw;
          this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        }
      } else {
        this.ridingPeerId = null;
      }
    } else if (this.inCar) {
      const car = this.inCar;
      const isGroundCar = car.kind !== 'heli' && car.kind !== 'plane' && car.kind !== 'boat';
      const speedBefore = car.speed || 0;
      const yawBefore = car.yaw || 0;
      this.player.vx = 0; this.player.vz = 0; // V_89: no leftover step when you get out
      this._steer = smoothSteer(this._steer || 0, -inp.right, dt, steerClass(car));
      this.pedal = inp.forward; // V_98: a wedged racer is one with the pedal down
      const next = stepVehicle(car, {
        throttle: inp.forward,
        steer: this._steer,
        nitro: inp.nitro,
        drift: inp.drift,
        push: this.roads.push,
        handbrake: false,
        boost: false,
        climb: inp.climb,
      }, dt);
      Object.assign(car, next);
      car.braking = inp.forward < -0.15 || car.drifting;
      if (next.hitWall) audio.play('thud');
      if (isGroundCar && this.wrecks) {
        // V_26: small street props fly away (they stop blocking) and the car loses a little speed.
        car.speed *= this.wrecks.carHitsProps(car);
      }
      let crashed = Boolean(next.hitWall);
      if (isGroundCar) {
        // Poles, lamps, palms and power lines stop a car like a small wall.
        const bump = resolvePropCollisions(car.x, car.z, VEHICLE_PROP_RADIUS, this.propGrid, car.y || 0);
        if (bump.hit) {
          // V_89: a car that brushes a post slides round it.
          const at = hitWall(car, bump.x - car.x, bump.z - car.z, dt);
          crashed ||= at.crash;
          car.scrape ||= at.scrape;
          car.yaw = at.yaw; car.touch = at.touch;
          car.x = bump.x;
          car.z = bump.z;
          if (at.crash && Math.abs(car.speed) > 4 && (this._propThudCd || 0) <= 0) {
            audio.play('thud');
            this._propThudCd = 0.4;
          }
          car.speed = at.speed;
        }
      }
      if (this._propThudCd > 0) this._propThudCd -= dt;
      // V_26: hitting a wall or a post hard dents the engine (only the speed lost in the hit counts).
      // V_53: only a real hit dents the engine; a speed drop alone (nitro released) is no crash.
      if (crashed) this.wrecks?.crash(car, speedBefore, car.speed);
      if (crashed) this._fareBump(speedBefore, car.speed);
      const knock = crashed ? crashShake(Math.abs(speedBefore) - Math.abs(car.speed)) : 0;
      if (knock) { this.shake(knock); this.buzz('crash'); }
      if (isGroundCar) {
        this._stepDriftCombo(dt, car, crashed);
        this.roads.slide(dt, car, crashed);
      }

      // Smooth ramp climbing & airborne arc physics for ground vehicles on STUNT_RAMPS!
      if (isGroundCar) {
        const floorY = getGroundHeight(car.x, car.y || 0, car.z, PLATFORMS);
        const { fall, ...air } = stepCarHeight(car, floorY, dt);
        Object.assign(car, air);
        if (fall) this.roads.landed(fall);
        car.landing = fall;
      }
      if (car.scrape && Math.abs(car.speed) > 5 && this._puffSpawnCd <= 0) { // V_89: sparks along the wall
        this._puffSpawnCd = 0.05;
        this._spawnPuff(car.x + (Math.random() - 0.5) * 2, (car.y || 0) + 0.7, car.z + (Math.random() - 0.5) * 2, { color: '#ffd84a', vy: 1.6, scale: 0.35, life: 0.22 });
        if (this._driftSfxCd <= 0) { audio.play('drift'); this._driftSfxCd = 0.4; }
      }

      // Nitro & Drift audio + speed sparks / tire smoke VFX!
      if (car.boosting || this.roads.boosting) {
        if (this._nitroSfxCd <= 0) {
          audio.play('nitro');
          this._nitroSfxCd = 0.48;
        }
        if (this._puffSpawnCd <= 0) {
          const bx = car.x - Math.sin(car.yaw) * 2.5 + (Math.random() - 0.5) * 0.8;
          const bz = car.z - Math.cos(car.yaw) * 2.5 + (Math.random() - 0.5) * 0.8;
          this._spawnPuff(bx, (car.y || 0) + 0.55, bz, {
            color: Math.random() > 0.45 ? '#4df5ff' : '#ff944d',
            vy: 0.7,
            scale: 0.72,
            life: 0.3,
          });
          this._puffSpawnCd = 0.06;
        }
      } else if (car.drifting) {
        if (this._driftSfxCd <= 0) {
          audio.play('drift');
          this._driftSfxCd = 0.36;
        }
        if (this._puffSpawnCd <= 0) {
          for (const side of [-0.85, 0.85]) {
            const rx = car.x - Math.sin(car.yaw) * 1.9 + Math.cos(car.yaw) * side;
            const rz = car.z - Math.cos(car.yaw) * 1.9 - Math.sin(car.yaw) * side;
            this._spawnPuff(rx, (car.y || 0) + 0.28, rz, {
              color: this.roads.smoke, // V_82: the charge shows in the smoke
              vy: 1.3,
              scale: 1.05,
              life: 0.45,
            });
          }
          this._puffSpawnCd = 0.07;
        }
      }

      this._stepCarBody(car, dt);
      const pos = this._seatPos(car, 0);
      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * this.storm.wave : 0;
      this.player.x = pos.x;
      this.player.y = pos.y;
      this.player.z = pos.z;
      this.player.yaw = pos.yaw;

      if (!this._followPaused() && !this._recentMouseLook() && (Math.abs(car.speed) > 1.5 || car.kind === 'heli' || car.kind === 'plane')) {
        const targetYaw = vehicleCameraYaw(car.yaw, this.cameraMode);
        this.cameraYaw = followYaw(this.cameraYaw, targetYaw, turnTo(yawBefore, car.yaw), dt);
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(pos.x, pos.y + bob, pos.z);
        this.playerMesh.root.rotation.y = pos.yaw;
        this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        this.playerMesh.legL.rotation.x = -1.1;
        this.playerMesh.legR.rotation.x = -1.1;
        this.playerMesh.armL.rotation.x = -0.9;
        this.playerMesh.armR.rotation.x = -0.9;
        const lean = car.kind === 'bike' ? car.body?.roll || 0 : 0; // V_89: the rider leans with the bike
        const side = -Math.sin(lean) * (pos.y - (car.y || 0));
        this.playerMesh.root.position.x += Math.cos(pos.yaw) * side;
        this.playerMesh.root.position.z -= Math.sin(pos.yaw) * side;
        this.playerMesh.root.rotation.z = lean;
      }
    } else if (!this.activeDoorBuilding && this.roomSeat && this._tickRoomSeat(inp, dt)) {
      // V_64: seated outdoors or inside a walk-in building: hold pose and rest until moving or jumping.
    } else {
      if (this.fishingState.phase !== 'idle' && (Math.abs(inp.forward) > 0.12 || Math.abs(inp.right) > 0.12)) {
        this.cancelFishing();
      }
      const skateMul = this.toyState.speedMultiplier || (this.toyState.skateActive ? 1.65 : 1);
      const buffMul = this.buffs.speed > 0 ? 1.5 : 1;
      const haloMul = this.accessory === 'halo' ? 1.12 : 1;
      // V_25: stamina gates sprinting on foot (the parachute dive and driving cost nothing).
      const footSprint = inp.sprint && (!this.combat || this.combat.canSprint || this.player.parachute);
      const next = stepPlayer(this.player, {
        forward: inp.forward,
        right: inp.right,
        sprint: footSprint,
        dive: inp.dive,
        jump: this.fishingState.phase === 'idle' ? inp.jump : false,
        cameraYaw: this.cameraYaw,
        speedMul: this.party.pace || buffMul * skateMul * haloMul * (this.animals.mounted ? BUFFALO.speedMul : 1) * (this.combat ? this.combat.moveMul() : 1),
        jumpMul: (this.buffs.jump > 0 ? 1.5 : 1) * (this.toyState.skateActive ? 1.18 : 1) * haloMul * (this.combat ? this.combat.jumpMul : 1),
        allowSwim: true,
      }, dt);
      if (next.jumped) audio.play('jump');
      this.combat?.stepStamina(dt, {
        sprinting: footSprint && next.moving && !next.parachute && !next.swimming && !onSkateStamina(this.toyState),
        jumped: Boolean(next.jumped) && !next.swimming,
      });
      if (next.moving && next.grounded && !next.swimming) { // V_116
        const want = this._wantAt || (this._wantAt = { x: 0, z: 0 });
        const step = Math.min(dt, 0.05);
        want.x = this.player.x + next.vx * step;
        want.z = this.player.z + next.vz * step;
        if (want.x !== next.x || want.z !== next.z) {
          roundCorner(this.player, want, next, this._cornerFree || (this._cornerFree = (x, z) => !resolveBuildingCollisions(x, z, PLAYER_RULES.radius - 0.02, undefined, this.player.y).hit
            && !resolvePropCollisions(x, z, PLAYER_RULES.radius, this.propGrid, this.player.y).hit));
        }
      }
      const propHit = resolvePropCollisions(next.x, next.z, PLAYER_RULES.radius, this.propGrid, next.y);
      if (propHit.hit) {
        slipAround(this.player, next, propHit); // V_109
        next.x = propHit.x;
        next.z = propHit.z;
      }
      if (next.moving && this.footFollow && !this._followPaused() && !this._recentMouseLook() && this.cameraMode !== 'firstperson'
        && this.cameraMode !== 'lookback') { // V_100: laptops too, when the player turns it on
        this.cameraYaw = stepFootCameraFollow(this.cameraYaw, next.yaw, dt);
      }
      if (next.swimming !== Boolean(this.player.swimming)) this._onSwimChange(next.swimming);
      // A hard landing kicks up dust and squashes the body for a moment.
      if ((this.player.vy || 0) < -LANDING_FX.minFallSpeed && (next.vy || 0) === 0 && !next.swimming) {
        audio.play('thud');
        this._landSquash = Math.min(1, -(this.player.vy || 0) / LANDING_FX.fullSquashSpeed);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          this._spawnPuff(next.x + Math.cos(a) * 0.5, next.y + 0.15, next.z + Math.sin(a) * 0.5, {
            color: '#f3e6cf', vx: Math.cos(a) * 2.2, vy: 0.6, vz: Math.sin(a) * 2.2, scale: 0.75, life: 0.4,
          });
        }
      }
      if (next.parachute && !this.player.parachute) { audio.play('whoosh'); this.cb.onToast?.(this._ctl('🪂 Bung dù! WASD để lượn • Giữ Shift để hạ nhanh', '🪂 Bung dù! Kéo cần để lượn • Đẩy cần hết cỡ để hạ nhanh')); }
      const floorY = getGroundHeight(next.x, next.y, next.z, PLATFORMS);
      next.grounded = next.y <= floorY + 0.18 && (next.vy || 0) <= 0.1;
      if (this.accessory === 'jetpack' && !next.grounded && inp.jump && (next.vy || 0) < -3.2) {
        next.vy = -3.2;
        if (this._puffSpawnCd <= 0) {
          this._puffSpawnCd = 0.08;
          this._spawnPuff(next.x, next.y + 0.9, next.z, {
            color: Math.random() > 0.5 ? '#4df5ff' : '#ffe14d',
            vy: -0.9,
            scale: 0.65,
            life: 0.28,
          });
        }
      }
      this.player = next;
      const nearSpot = (!next.swimming && !next.parachute && !this._deadLock() && this.fishingState.phase === 'idle')
        ? queryWorldSpotGrid(this._worldSpotGrid, next.x, next.y || 0, next.z, 2.3, 1.4)
        : null;
      if (nearSpot !== this._nearRoomSpot) {
        this._nearRoomSpot = nearSpot;
        this._emitHud();
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.y = this.player.yaw;
        this.playerMesh.root.rotation.z = 0;
        const sq = this._landSquash || 0;
        this.playerMesh.root.scale.set(1 + sq * 0.22, 1 - sq * 0.28, 1 + sq * 0.22);
        if (sq > 0) this._landSquash = Math.max(0, sq - dt * 6);
        const onSkate = this.toyState.skateActive;
        // V_89: the legs go as fast as the ground does.
        const pace = Math.min(20, Math.hypot(this.player.vx || 0, this.player.vz || 0));
        this._stride = ((this._stride || 0) + pace * dt * 0.95) % (Math.PI * 2);
        const swing = onSkate ? 0 : Math.sin(this._stride) * 0.7 * Math.min(1, pace / 5);
        this.playerMesh.legL.rotation.x = onSkate ? -0.18 : swing;
        this.playerMesh.legR.rotation.x = onSkate ? 0.18 : -swing;
        this.playerMesh.armL.rotation.x = onSkate ? -0.35 : -swing * 0.8;
        this.playerMesh.armR.rotation.x = onSkate ? -0.35 : swing * 0.8;
        this.playerMesh.body.position.y = onSkate
          ? 0.24 + Math.sin(this.elapsed * 9) * 0.08
          : Math.abs(Math.sin(this._stride)) * 0.08 * Math.min(1, pace / 5);
        if (this.player.swimming) this._poseSwimmer(dt);
        // Sprinting kicks up little dust clouds at the heels.
        if (this.player.moving && inp.sprint && !onSkate && !this.player.swimming && !this.player.parachute
          && (this.player.vy || 0) === 0 && this._puffSpawnCd <= 0) {
          this._puffSpawnCd = 0.14;
          this._spawnPuff(
            this.player.x - Math.sin(this.player.yaw) * 0.5, this.player.y + 0.12, this.player.z - Math.cos(this.player.yaw) * 0.5,
            { color: '#f1e3c8', vy: 0.5, scale: 0.45, life: 0.32 },
          );
        }
        if (this.player.parachute) {
          // Both hands up on the risers, legs dangling.
          applyLimbPose(this.playerMesh, chutePose(this.elapsed));
        }
      }
    }
    if (this._swimRing) this._updateSwimRing(dt);
    this._updateEjectedDrivers(dt);
    this.streetLife?.update(dt, this.elapsed, {
      playerX: this.player.x,
      playerZ: this.player.z,
      player: (this.inCar || this.ridingCar || this.activeRide) ? null : this.player,
      nightFactor: curPal.nightFactor || 0,
      sunUp: (curPal.nightFactor || 0) < 0.5,
      indoors: Boolean(this.activeDoorBuilding),
      cam: this.camera.position,
      detail: this.view.v.detail,
    });
  }

  /** V_47 (from _step) 1b. Stunt Jump Detector (runs for both ground vehicles & on-foot / hover-skate!) */
  _stepStuntDetector(dt) {
    const groundCar = this.inCar && this.inCar.kind !== 'heli' && this.inCar.kind !== 'plane' && this.inCar.kind !== 'boat';
    if (!groundCar && this.driftCombo.active) {
      this.driftCombo = driftComboStart();
      this.cb.onDrift?.(null);
    }
    if (!this.activeDoorBuilding && !this.photoMode && !this.activeRide && !this.ridingCar && !this.ridingPeerId) {
      const stuntEntity = this.inCar || this.player;
      const { rampId } = this.stuntState; // V_82: a landing clears it
      const stuntRes = stepStuntJump(this.stuntState, stuntEntity, dt, PLATFORMS);
      if (stuntRes.completed) {
        this.cash = earnCash(this.cash, stuntRes.reward);
        this.note('stunts');
        this.note('jumpBest', stuntRes.distance);
        saveJSON('w3d-cash', this.cash);
        audio.play('stunt');
        this.fireConfetti();
        if (!this.roads.jumped(rampId, stuntRes.distance)) this.cb.onStuntJump?.(stuntRes);
        this.cb.onToast?.(`${stuntRes.title} (${stuntRes.distance}m • +💵 ${stuntRes.reward})`);
        this._emitHud();
      }
    }

    if (this.localBubble) {
      this.localBubbleTimer -= dt;
      if (this.localBubbleTimer <= 0) {
        this.playerMesh?.root.remove(this.localBubble);
        this.localBubble = null;
      }
    }
  }

  /** V_89: the body leans, dives and lands, the nose points into a slide, the front wheels turn. Friends' cars too. */
  _stepCarBody(car, dt) {
    const mine = car === this.inCar;
    const st = (car.body ||= bodyStart(car));
    stepBody(st, car, { steer: mine ? this._steer || 0 : null, fall: car.landing || 0 }, dt);
    car.landing = 0;
    const over = !mine && !car.remoteDriverId && bodyRests(st);
    const { chassis, wheels } = car.mesh;
    chassis.rotation.x = over ? 0 : st.pitch;
    chassis.rotation.z = (car.dentRoll || 0) + (over ? 0 : st.roll);
    if (car.kind === 'car') {
      for (let i = 0; i < 2 && i < wheels.length; i++) { wheels[i].rotation.order = 'YXZ'; wheels[i].rotation.y = over ? 0 : st.wheel * BODY.wheel; }
    }
    if (over) car.body = null;
  }

  /** V_89: a seat of a car as it is drawn: in a slide the body points further in than the car goes. */
  _seatPos(car, seat) {
    const slip = car.body?.slip;
    if (!slip) return getSeatWorldPos(car, seat);
    const { yaw } = car;
    car.yaw = yaw + slip;
    const pos = getSeatWorldPos(car, seat);
    car.yaw = yaw;
    return pos;
  }

  /** V_49: score the drift, bank it as cash when it ends, lose it on a crash. */
  _stepDriftCombo(dt, car, crashed) {
    const out = stepDriftCombo(this.driftCombo, { drifting: car.drifting, steer: this._steer, speed: car.speed, crashed }, dt);
    if (out.st.mul > (this.driftCombo?.mul || 1)) this.buzz('drift');
    this.driftCombo = out.st;
    if (out.banked) {
      const b = out.banked;
      this.cash = earnCash(this.cash, b.cash);
      this.note('drift', b.points);
      this.note('driftBest', b.points);
      saveJSON('w3d-cash', this.cash);
      audio.play('ding');
      this.cb.onDrift?.(null);
      if (this.elapsed < this.roads.quietUntil) this.cb.onToast?.(`🔥 DRIFT x${b.mul} • +💵 ${b.cash}`);
      else this.cb.onStuntJump?.({ title: `🔥 DRIFT x${b.mul}!`, distance: b.points, airTime: b.time, reward: b.cash, isDrift: true });
      this._emitHud();
    } else if (out.lost) {
      this.cb.onDrift?.(null);
      if (out.lost.points >= 20) this.cb.onToast?.(`💥 Mất combo drift (${out.lost.points} điểm)`);
    } else if (out.st.active) {
      const { level } = this.roads.boost;
      const label = `x${out.st.mul} · ${Math.round(out.st.points)} · ${level}`;
      if (label !== this._driftShown) {
        this._driftShown = label;
        this.cb.onDrift?.({ mul: out.st.mul, points: Math.round(out.st.points), level });
      }
      return;
    }
    this._driftShown = '';
  }

  /** V_47 (from _step) 1c. Synced 8-Second Intersection Traffic Light Cycle (N-S vs E-W!) */
  _stepTrafficLights(dt) {
    // V_56: a guest's lights follow the host's clock (offset from the `cars` packets), so the
    // host's cars stop where the guest sees red.
    if (!this.mp?.connected || this.mp.isHost) this._lightOffset = 0;
    const { nsLight, ewLight } = lightsAt(this.elapsed + (this._lightOffset || 0));
    this.trafficCycle = { ns: nsLight, ew: ewLight };

    const tlKey = `${nsLight}|${ewLight}`;
    if (tlKey !== this._lastTrafficKey) {
      this._lastTrafficKey = tlKey;
      for (const tl of this.trafficLights) {
        const state = tl.axis === 'ew' ? ewLight : nsLight;
        const lights = tl.group?.userData?.lights || tl.lights;
        if (lights) {
          lights.redMat.color.setHex(state === 'red' ? 0xff2244 : 0x3b1118);
          lights.yellowMat.color.setHex(state === 'yellow' ? 0xffe14d : 0x3b3511);
          lights.greenMat.color.setHex(state === 'green' ? 0x44ff66 : 0x113b1a);
        }
      }
    }
    return { ewLight, nsLight };
  }

  /** V_47 (from _step) 2. AI Traffic (10 Cruisers Obeying Red Lights & Pedestrians), Co-Op Cars, Nitro/Lights VFX & Passengers */
  _stepTraffic(dt, ewLight, nsLight) {
    const headlightsBright = this.nightFactor > 0.18;
    for (const car of this.cars) {
      const netFresh = car.net && !car.remoteDriverId && car !== this.inCar && this._isGuest()
        && this.elapsed - car.net.at < CAR_SYNC.staleS;
      if (netFresh) {
        // V_56: a host-run car on a guest's screen: glide along the host's rows.
        const at = stepRemote(car, car.net.track, this.elapsed, dt);
        car.x = at.x;
        car.z = at.z;
        car.y += ((car.net.y || 0) - (car.y || 0)) * Math.min(1, dt * REMOTE_SMOOTH.rate);
        car.yaw = lerpAngle(car.yaw, car.net.yaw, Math.min(1, dt * REMOTE_SMOOTH.rate));
        car.speed = car.net.speed;
        car.braking = Math.abs(car.speed) < 1;
        car.boosting = false;
        car.drifting = false;
      } else if (car.remoteDriverId && car.remoteTarget) {
        const t = Math.min(1, dt * REMOTE_SMOOTH.rate);
        const at = stepRemote(car, car.remoteTarget.track, this.elapsed, dt);
        car.x = at.x;
        car.y += ((car.remoteTarget.y || 0) - (car.y || 0)) * t;
        car.z = at.z;
        car.yaw = lerpAngle(car.yaw, car.remoteTarget.yaw, t);
        car.speed = car.remoteTarget.speed || 0;
        car.boosting = !!car.remoteTarget.boosting;
        car.drifting = !!car.remoteTarget.drifting;
        car.braking = car.drifting;
      } else if (this.party.drives(car)) { // V_98: a computer racer: world3d-party.js moved it already
      } else if (car.ai && car.loop && trafficLane(car.loop, car.kind)) {
        let pts = trafficLane(car.loop, car.kind);
        // V_58: police chase the nearest wanted player (on the host that includes friends).
        const chaseT = car.police ? wantedTarget(this._worldPlayers(), car) : null;
        const chasing = Boolean(chaseT);
        if (!chasing && car.chaseId) {
          // V_59: a chase ended off the road: join the nearest right-hand lane again (not the old waypoint).
          // V_61: the nearest lane of any loop, reached along the roads (a straight line ran into buildings).
          const back = nearestLaneEntry(trafficLanes(car.kind), car.x, car.z);
          if (back) {
            car.loop = back.loop; car.waypointIdx = back.waypointIdx; car.entryPt = back.pt; car.rejoin = false;
            const r = planRoute(car.x, car.z, back.pt[0], back.pt[1]);
            car.homeRoute = { points: r.points, i: 1 };
            car.homeStuck = null;
            pts = trafficLane(car.loop, car.kind);
          }
          car.chaseRoute = null; car.chaseStuck = null; car.chaseMode = null; car.ramBackUntil = 0; // V_60
        }
        car.chaseId = chaseT ? chaseT.id : null;
        let tx, tz;
        let chaseAt = null;
        let joinedNow = false; // V_61: the frame it reaches its entry point is not a corner reached
        if (chasing) {
          // V_60: road route from afar, its own slot near the target, ram up close, back out when stuck.
          chaseAt = this._policeChaseAim(car, chaseT, dt);
          tx = chaseAt.x; tz = chaseAt.z;
        } else if (car.entryPt) {
          [tx, tz] = car.entryPt;
          // V_61: back from a chase: along the road route first, then swing onto the lane.
          const home = car.homeRoute ? homeAim(car, car.homeRoute) : null;
          if (home && !home.done) { tx = home.x; tz = home.z; car.homeRoute.i = home.i; } else car.homeRoute = null;
          if (Math.hypot(tx - car.x, tz - car.z) < 4.5 && !car.homeRoute) { car.entryPt = null; car.rejoin = true; joinedNow = true; }
        } else {
          [tx, tz] = pts[car.waypointIdx];
          if (car.rejoin) {
            // V_60: still swinging in from the entry point: rejoined once it is on the lane line, facing along it.
            const a = pts[(car.waypointIdx - 1 + pts.length) % pts.length];
            const ldx = tx - a[0]; const ldz = tz - a[1];
            const t = Math.max(0, Math.min(1, ((car.x - a[0]) * ldx + (car.z - a[1]) * ldz) / (ldx * ldx + ldz * ldz || 1)));
            const off = Math.hypot(car.x - a[0] - ldx * t, car.z - a[1] - ldz * t);
            const turn = Math.abs(Math.atan2(Math.sin(car.yaw - Math.atan2(ldx, ldz)), Math.cos(car.yaw - Math.atan2(ldx, ldz))));
            if (off < 1.5 && turn < 0.3) { car.rejoin = false; car.rejoinedAt = this.elapsed; } // on the line and facing along it
          }
        }
        const dist = Math.hypot(tx - car.x, tz - car.z);
        if (chasing) car.pass = null;
        const round = car.pass && car.pass.phase !== 'wait' ? car.pass : null; // V_106
        if (round) ({ x: tx, z: tz } = passAim(round, car, PASS_AT));
        const dx = tx - car.x;
        const dz = tz - car.z;
        // V_61: never on the frame it joins: that skipped a corner and sent it diagonally through the buildings.
        if (!chasing && !car.entryPt && !joinedNow && dist < 5.5) {
          car.waypointIdx = (car.waypointIdx + 1) % pts.length;
          car.pass = null;
        }

        // Check obstacles ahead: player, nearby cars, or RED traffic light at approaching intersection!
        const fx = Math.sin(car.yaw);
        const fz = Math.cos(car.yaw);
        let shouldBrake = false;
        let beside = false; // V_108: another car next to it wants the same lane
        let policeJam = false; // V_61: held up by a stopped police car (cars back from a chase can pack up)
        if (!chasing && !this.activeDoorBuilding) {
          const pdx = this.player.x - car.x;
          const pdz = this.player.z - car.z;
          if (this.inCar) {
            if (round?.o !== this.inCar && Math.hypot(pdx, pdz) < 7.8 && (pdx * fx + pdz * fz) > -1.0) shouldBrake = true;
          } else if (!this.ridingCar && personInLane(pdx, pdz, fx, fz)) shouldBrake = true; // V_80: not for someone on the sidewalk
          // V_56: the host runs the traffic for everyone, so it stops for friends on foot too.
          if (!shouldBrake && this.remotePlayers?.size) {
            for (const rp of this.remotePlayers.values()) {
              if (rp.inCarId || rp.interiorId) continue;
              const rdx = (rp.x ?? 1e4) - car.x;
              const rdz = (rp.z ?? 1e4) - car.z;
              if (personInLane(rdx, rdz, fx, fz)) { shouldBrake = true; break; }
            }
          }

          // V_57: a walker on a zebra crossing in front (a car turning across it, or late on amber).
          if (!shouldBrake && this._crossers?.length) {
            for (const w of this._crossers) {
              const wdx = w.x - car.x;
              const wdz = w.z - car.z;
              const wAhead = wdx * fx + wdz * fz;
              if (wAhead > 0 && wAhead < 10 && Math.abs(wdx * fz - wdz * fx) < 2.6) { shouldBrake = true; break; }
            }
          }

          // Red-light obedience at major intersections
          if (!shouldBrake) {
            const movingNS = Math.abs(fz) >= Math.abs(fx);
            const myLight = movingNS ? nsLight : ewLight;
            if (myLight === 'red' && crossingAhead(car, INTERSECTIONS, fx, fz)) shouldBrake = true;
          }

          // Maintain safe gap behind other road vehicles
          if (!shouldBrake) {
            const other = carAhead(car, this.cars, fx, fz, round?.o);
            if (other || car.pass) car.pass = stepPass(car.pass, car, other, this.cars, dt); // V_106
            if (other && !(car.pass?.phase === 'out' && car.pass.o === other)) {
              shouldBrake = true;
              policeJam = Boolean(car.police && other.police && Math.abs(other.speed || 0) < 0.5); // V_61
            } else beside = givesWay(car, this.cars, fx, fz, round?.o); // V_108
          }
        }

        // V_61: a car driving back onto its lane watches for being stuck too, and backs out.
        let backing = false;
        if (!chasing && (car.homeRoute || car.entryPt || car.rejoin)) {
          // Waiting behind a stopped police car counts as stuck too: two cars back from a chase used to wait on each other forever.
          const st = stepStuck(car.homeStuck, { speed: car.speed, want: shouldBrake && !policeJam ? 0 : CHASE.speed, hitWall: car.chaseHitWall, dt });
          car.homeStuck = st.st;
          backing = st.reverse;
          if (backing) shouldBrake = false;
        } else car.homeStuck = null;
        if (car._busHold) shouldBrake = true; // V_80: the bus stands at a stop
        // V_97: a siren behind it: pull over to the right and crawl until it is past.
        const way = !chasing && !car.bus && (this.rescue.clears(car) || this.party.clears(car));
        const wayM = Math.max(0, Math.min(RESCUE.pullM, (car.wayM || 0) + dt * (way ? 2.6 : -1.2)));
        if (wayM !== (car.wayM || 0)) {
          car.x -= Math.cos(car.yaw) * (wayM - (car.wayM || 0));
          car.z += Math.sin(car.yaw) * (wayM - (car.wayM || 0));
          car.wayM = wayM;
        }
        if (car._boardHold) shouldBrake = true; // V_61: the player is pulling this driver out
        car.braking = shouldBrake;
        car.boosting = false;
        car.drifting = false;
        // A car backing out turns its nose toward the aim more slowly (a three-point turn); one backing into its slot points its tail at it.
        car.yaw = lerpAngle(car.yaw, chaseAt?.tail ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz), Math.min(1, dt * (chaseAt?.reverse || backing ? 1.6 : chasing ? 3.5 : 4.2)));
        const targetSpd = shouldBrake ? 0 : way ? 3 : round ? passSpeed(round, car) : (chaseAt ? chaseAt.speed : backing ? CHASE.reverseSpeed : (car.bus ? 10 : car.kind === 'bike' ? 9.8 : 11.2) * (beside ? 0.45 : 1));
        car.speed += (targetSpd - car.speed) * Math.min(1, dt * (shouldBrake ? 7 : 3.8));
        const next = moveVehicle(car, COAST, dt);
        car.x = next.x;
        car.z = next.z;
        car.chaseHitWall = Boolean(next.hitWall);
        if (next.hitWall) car.speed *= 0.3;
        if (chasing) {
          // V_60: a chaser never ends up inside another one, nor pushed into a wall.
          const out = pushApart(car, car.chaseBody ? [...(this._chasers || []), car.chaseBody] : (this._chasers || []));
          const col = resolveBuildingCollisions(out.x, out.z, 1.9, BUILDINGS, car.y || 0, { solidEnterable: true });
          car.x = col.x; car.z = col.z;
        }
      } else if (car.heliChase && car !== this.inCar) {
        this._stepPoliceHeli(car, dt);
      } else if (car !== this.inCar) {
        car.boosting = false;
        car.drifting = false;
        car.braking = false;
        // A car nobody drives stands still (its wheels used to keep spinning at the exit speed).
        if (car.kind !== 'boat' && !car.remoteDriverId) car.speed = 0;
        if (this._ownsCar(car) && !this.garage.has(car.id)) this._tickAbandonedCar(car, dt); // V_56: only the owner hands it to an NPC
        const groundY = car.kind === 'boat' ? 0 : getGroundHeight(car.x, car.y || 0, car.z, PLATFORMS);
        if ((car.y || 0) > groundY + 0.05) {
          car.vy = (car.vy || 0) - 20 * dt;
          car.y = Math.max(groundY, (car.y || 0) + car.vy * dt);
          if (car.y <= groundY) {
            car.vy = 0;
            car.grounded = true;
          }
        }
      }

      // Apply Vehicle Nitro Flames, Headlights (Night/Sunset), & Taillights (Brake/Drift)!
      const ud = car.mesh.userData;
      if (ud?.nitroFlames) {
        ud.nitroFlames.visible = !!car.boosting;
        if (car.boosting) {
          ud.nitroFlames.scale.set(
            0.92 + Math.sin(this.elapsed * 32) * 0.14,
            0.92 + Math.cos(this.elapsed * 28) * 0.14,
            0.85 + Math.sin(this.elapsed * 42) * 0.38,
          );
        }
      }
      if (ud?.headlights?.length) {
        const hlHex = headlightsBright ? 0xfff8b0 : 0xe8e0b5;
        ud.headlights[0].material.color.setHex(hlHex);
      }
      if (ud?.taillights?.length) {
        const tlHex = (car.braking || car.drifting) ? 0xff1128 : (headlightsBright ? 0xc82233 : 0x7a1a22);
        ud.taillights[0].material.color.setHex(tlHex);
      }

      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * this.storm.wave : 0;
      car.mesh.root.position.set(car.x, (car.y || 0) + bob, car.z);
      if (car !== this.inCar && (car.remoteDriverId || car.body)) this._stepCarBody(car, dt);
      car.mesh.root.rotation.y = car.yaw + (car.body?.slip || 0);
      // V_21: far vehicles are a few pixels in the haze; skip their draws (phones sooner).
      const carCamSq = (car.x - this.camera.position.x) ** 2 + (car.z - this.camera.position.z) ** 2;
      const carShown = car === this.inCar || car === this.ridingCar || inRange(carCamSq, this.view.v.cars);
      car.mesh.root.visible = carShown;
      if (car.npcDriver) car.npcDriver.mesh.root.visible = carShown;
      if (car.kind === 'car') {
        car.mesh.chassis.position.y = (Math.abs(car.speed) > 1 ? Math.sin(this.elapsed * 22) * 0.03 : 0) + (car.body?.y || 0);
      }
      for (const w of car.mesh.wheels) w.rotation.x += car.speed * dt * 1.4;
      if (car.mesh.rotor) {
        const active = car === this.inCar || !!car.remoteDriverId || car.heliChase || (car.y || 0) > (car.wkHome?.y ?? 0) + 0.2;
        const spin = active ? 20 : 2.5;
        if (car.kind === 'heli') car.mesh.rotor.rotation.y += dt * spin;
        else car.mesh.rotor.rotation.z += dt * spin;
      }

      if (car.mesh.sirenL && (car.police || car.firetruck || car.ambulance)) {
        // parked station vehicles keep their lights dim until someone drives them
        const live = !car.parked || Math.abs(car.speed || 0) > 0.5 || car === this.inCar || car.remoteDriverId;
        const flash = live && Math.floor(this.elapsed * 8) % 2 === 0;
        const rightRed = car.firetruck;
        car.mesh.sirenL.material.color.setHex(flash ? 0xff2244 : 0x551122);
        car.mesh.sirenR.material.color.setHex(rightRed ? (live && !flash ? 0xff2244 : 0x551122) : (flash || !live ? 0x112255 : 0x2288ff));
      }

      if (car.npcDriver) {
        const dm = car.npcDriver.mesh;
        const seatPos = getSeatWorldPos(car, 0);
        dm.root.position.set(seatPos.x, seatPos.y + bob, seatPos.z);
        dm.root.rotation.y = seatPos.yaw;
        // Hands on the wheel, steering a little with the road.
        const steer = Math.sin(this.elapsed * 1.7 + car.npcDriver.seed) * 0.12;
        dm.armL.rotation.x = -1.15 + steer;
        dm.armR.rotation.x = -1.15 - steer;
      }

      // Position seated NPC/VIP passengers visibly inside their vehicle seats
      if (car.npcPassengers.length) {
        for (const p of car.npcPassengers) {
          const seatPos = this._seatPos(car, p.seatIndex);
          p.mesh.root.position.set(seatPos.x, seatPos.y + bob, seatPos.z);
          p.mesh.root.rotation.y = seatPos.yaw;
          p.mesh.legL.rotation.x = -1.1;
          p.mesh.legR.rotation.x = -1.1;
          p.mesh.armL.rotation.x = -0.45;
          p.mesh.armR.rotation.x = -0.45 + Math.sin(this.elapsed * 3 + p.seatIndex) * 0.15;
        }
      }

      if (!this.activeDoorBuilding && this.inCar && car !== this.inCar && (car.y || 0) < 2 && (this.inCar.y || 0) < 2) {
        const d = Math.hypot(car.x - this.inCar.x, car.z - this.inCar.z);
        if (d < 3.4) {
          const push = (3.4 - d) * 0.5;
          const ang = Math.atan2(this.inCar.x - car.x, this.inCar.z - car.z);
          this.inCar.x += Math.sin(ang) * push;
          this.inCar.z += Math.cos(ang) * push;
          // V_60: a police car ramming you is their crash, not yours: it hits your car at its own speed
          // (once a second) and gives no star. Bumping into police yourself still does.
          const policeRam = car.police && car.chaseId && car.chaseMode === 'ram';
          if (policeRam) {
            if ((car.ramCd || 0) <= this.elapsed) {
              car.ramCd = this.elapsed + 1;
              car.ramBackUntil = this.elapsed + CHASE.ramBackS; // pull back, then come again
              audio.play('bonk');
              this.wrecks?.crash(this.inCar, Math.abs(car.speed), 0);
              this._fareBump(car.speed, 0);
              this.shake?.(0.35);
              car.speed *= 0.3;
            }
          } else {
            const before = this.inCar.speed;
            const again = this.inCar.touch > 0;
            const at = hitWall(this.inCar, Math.sin(ang), Math.cos(ang), dt); // V_89: brushing past is no crash
            Object.assign(this.inCar, { speed: at.speed, yaw: at.yaw, touch: at.touch });
            if (at.crash || !again) {
              audio.play('bonk');
              // V_26: both cars take the crash (the other one takes a bit less).
              this.wrecks?.crash(this.inCar, before, this.inCar.speed, car);
              this._fareBump(before, this.inCar.speed);
              if (car.police) this._triggerWanted();
            }
          }
        }
      }
    }
    this._separatePolice();
  }

  /** V_61 (end of _stepTraffic): police cars on the road never end inside each other (a chase packs them round the player): a few symmetric passes, walls checked each time. */
  _separatePolice() {
    // Every ground police car on the road: two that rejoined traffic while packed used to stay merged.
    const list = this.cars.filter((c) => c.police && c.ai
      && c !== this.inCar && !c.remoteDriverId && !c.net && c.kind !== 'heli' && c.kind !== 'plane' && c.kind !== 'boat');
    if (list.length < 2) return;
    for (let pass = 0; pass < 3; pass++) {
      const next = separateCars(list);
      let moved = false;
      list.forEach((c, i) => {
        if (next[i].x === c.x && next[i].z === c.z) return;
        const col = resolveBuildingCollisions(next[i].x, next[i].z, 1.9, BUILDINGS, c.y || 0, { solidEnterable: true });
        c.x = col.x; c.z = col.z; moved = true;
      });
      if (!moved) break;
    }
  }

  /** V_47 (from _step) 3. 92 Crowded Living NPCs (4 Roles + Boombox Dance Attraction + 140m LOD Optimization!) & Shop Workers */
  _stepNpcs(dt) {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const npcLodSq = 140 * 140;

    for (const sw of this.shopWorkers) {
      sw.mesh.armR.rotation.x = -0.5 + Math.sin(this.elapsed * 3.5 + sw.shop.x) * 0.35;
    }
    const npcDrawSq = this.view.v.people ** 2;
    // V_57: walkers on a zebra crossing now (cars brake for them). Same light clock as the cars.
    const crossers = (this._crossers ||= []);
    crossers.length = 0;
    const cycleT = this.elapsed + (this._lightOffset || 0);
    // V_57: the host runs the NPCs near every friend too (it is their only copy that thinks).
    const friends = this.mp?.connected && this.mp.isHost && this.remotePlayers?.size
      ? [...this.remotePlayers.values()].filter((rp) => !rp.interiorId) : null;
    const guest = this._isGuest();
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      if (npc.crossing && !npc.dead) crossers.push(npc);

      const dCamSq = (npc.x - camX) * (npc.x - camX) + (npc.z - camZ) * (npc.z - camZ);
      // A far walker is a few pixels inside the fog: skip its ~10 draw calls.
      npc.mesh.root.visible = dCamSq <= npcDrawSq;
      // V_57 (guest): an NPC the host sends rows for is drawn from them, not run here.
      if (guest && rowFresh(npc.net, this.elapsed)) {
        if (!npc.dead) this._stepNetNpc(npc, dt);
        continue;
      }
      let simSq = dCamSq;
      if (friends && simSq > npcLodSq) {
        for (const rp of friends) simSq = Math.min(simSq, (npc.x - rp.x) ** 2 + (npc.z - rp.z) ** 2);
      }
      if (simSq > npcLodSq) {
        // V_57: a far sidewalk walker keeps walking (position only, 5 times a second), so nobody
        // freezes in the middle of a zebra crossing and holds the cars up for good.
        if (npc.walk && !npc.dead) {
          const far = hiddenNpcStep(npc._farDt, dt, true);
          npc._farDt = far.saved;
          if (far.run) {
            this._stepSidewalkWalker(npc, far.dt, cycleT);
            npc.mesh.root.position.set(npc.x, npc.y, npc.z);
          }
        } else if (npc.resident && !npc.dead) this.neighbours.far(npc);
        continue;
      }
      if (this.photo.holds(npc)) continue; // V_107: posing with you
      if (this.combat?.ownsNpc(npc, dt)) continue;
      // V_31: past the people draw distance (70 m on phones) an NPC is hidden, but it was still fully
      // simulated out to 140 m: about 3 of every 4 simulated NPCs on a phone. A hidden NPC now only
      // moves, about 5 times a second, with the time it saved up.
      const hidden = !npc.mesh.root.visible;
      const far = hiddenNpcStep(npc._farDt, dt, hidden);
      npc._farDt = far.saved;
      if (!far.run) continue;
      const ndt = far.dt;

      // Check if an active exterior Boombox (<= 16m) or dance_flashmob ring (<= 18m) is nearby: turn & dance!
      let nearDance = null;
      for (const bb of this.activeBoomboxes) {
        if (!bb.inInterior && Math.hypot(bb.x - npc.x, bb.z - npc.z) <= 16) {
          nearDance = bb;
          break;
        }
      }
      if (!nearDance && this.streetEventState?.activeEvent?.type === 'dance_flashmob') {
        const fe = this.streetEventState.activeEvent;
        if (Math.hypot(fe.x - npc.x, fe.z - npc.z) <= 18) nearDance = fe;
      }

      if (nearDance && !npc.crossing) { // V_106: off the zebra first: a dancer on it held the cars up for the whole song
        npc.yaw = lerpAngle(npc.yaw, Math.atan2(nearDance.x - npc.x, nearDance.z - npc.z), Math.min(1, ndt * 6));
      } else if ((npc.role === 'patrol' || npc.role === 'guard') && npc.route) {
        // walk the beat or precinct loop; if bumped off it, head back to the next corner
        const st = stepPatrol({ leg: npc.routeLeg, x: npc.x, z: npc.z, yaw: npc.yaw }, npc.route, npc.speed, ndt);
        const col = resolveBuildingCollisions(st.x, st.z, 0.6, BUILDINGS, 0, { solidEnterable: true });
        npc.x = col.x;
        npc.z = col.z;
        npc.routeLeg = st.leg;
        npc.netMoving = true;
        npc.yaw = lerpAngle(npc.yaw, st.yaw, Math.min(1, ndt * 8));
      } else if (npc.role === 'guard') {
        // stationed guard: stand alert at post, gently turning toward a nearby visitor
        const pd = !this.activeDoorBuilding ? Math.hypot(this.player.x - npc.x, this.player.z - npc.z) : 99;
        const targetYaw = pd < 8.5 ? Math.atan2(this.player.x - npc.x, this.player.z - npc.z) : (npc.postYaw ?? npc.yaw);
        npc.yaw = lerpAngle(npc.yaw, targetYaw, Math.min(1, ndt * 4));
        npc.netMoving = false;
      } else if (npc.resident) {
        this.neighbours.walk(npc, ndt);
      } else if (npc.walk) {
        this._stepSidewalkWalker(npc, ndt, cycleT);
      } else if (npc.role === 'walker' || npc.role === 'beachgoer') {
        npc.turnTimer -= ndt;
        if (npc.turnTimer <= 0) {
          const backAng = Math.atan2(npc.homeX - npc.x, npc.homeZ - npc.z);
          const distHome = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
          npc.yaw = distHome > 9.5 ? backAng : npc.yaw + (Math.random() - 0.5) * 2.2;
          npc.turnTimer = 2.2 + Math.random() * 2.5;
        }
        const pace = npc.speed * rainPace(npc, this.people.raining(), this.people.storm());
        const nx = npc.x + Math.sin(npc.yaw) * pace * ndt;
        const nz = npc.z + Math.cos(npc.yaw) * pace * ndt;
        const col = resolveBuildingCollisions(nx, nz, 0.75, BUILDINGS, 0, { solidEnterable: true });
        // V_57: a stroller never steps onto a road (they cross only at the zebras, on the sidewalks).
        if (col.hit || onRoad(nx, nz, this._roadSegs ||= roadSegments(WORLD))) {
          npc.yaw += Math.PI * 0.75;
          npc.turnTimer = Math.max(npc.turnTimer, 1.2);
          npc.netMoving = false;
        } else {
          npc.netMoving = true;
          npc.x = col.x;
          npc.z = col.z;
        }
      }

      if (npc.y > 0 || npc.vy > 0) {
        npc.vy -= 22 * ndt;
        npc.y = Math.max(0, npc.y + npc.vy * ndt);
        if (npc.y === 0) npc.vy = 0;
      }
      // V_31: nobody sees a hidden NPC, so it skips the bump check and its pose.
      if (hidden) continue;

      if (!this.activeDoorBuilding) {
        const pd = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
        const bumpR = this.inCar ? 2.8 : 1.4;
        if (pd < bumpR && npc.y < 0.2 && this.player.y < 2) {
          npc.vy = 7.5;
          const away = Math.atan2(npc.x - this.player.x, npc.z - this.player.z);
          npc.x += Math.sin(away) * 1.1;
          npc.z += Math.cos(away) * 1.1;
          npc.yaw = away;
          this._showNpcBubble(npc, this.people.line(npc));
          audio.play('pop');
          if (this.inCar && Math.abs(this.inCar.speed) > 8) this._triggerWanted();
        }
      }

      stepNpcBubble(npc, ndt);

      npc.walkPhase += ndt * (nearDance || npc.role === 'dancer' ? 11 : 7);
      if (nearDance || npc.role === 'dancer') {
        const bounce = Math.abs(Math.sin(npc.walkPhase)) * 0.26;
        const wave = Math.sin(npc.walkPhase * 1.2) * 0.9;
        npc.mesh.root.position.set(npc.x, npc.y + bounce, npc.z);
        npc.mesh.root.rotation.y = npc.yaw + Math.sin(npc.walkPhase * 0.5) * 0.25;
        npc.mesh.legL.rotation.x = wave * 0.35;
        npc.mesh.legR.rotation.x = -wave * 0.35;
        npc.mesh.armL.rotation.x = -2.2 + wave * 0.5;
        npc.mesh.armR.rotation.x = -2.2 - wave * 0.5;
      } else if (npc.role === 'sitter') {
        const sway = Math.sin(npc.walkPhase * 0.45) * 0.25;
        npc.mesh.root.position.set(npc.x, npc.y, npc.z);
        npc.mesh.root.rotation.y = npc.yaw;
        npc.mesh.legL.rotation.x = -0.9;
        npc.mesh.legR.rotation.x = -0.9;
        npc.mesh.armL.rotation.x = -0.35 + sway;
        npc.mesh.armR.rotation.x = -0.35 - sway;
      } else if (npc.role === 'guard' && !npc.route) {
        const breath = Math.sin(npc.walkPhase * 0.28) * 0.04;
        npc.mesh.root.position.set(npc.x, npc.y, npc.z);
        npc.mesh.root.rotation.y = npc.yaw;
        npc.mesh.legL.rotation.x = 0;
        npc.mesh.legR.rotation.x = 0;
        npc.mesh.armL.rotation.x = 0.05 + breath;
        npc.mesh.armR.rotation.x = -0.18 + breath;
      } else if (!npc.resident || !this.neighbours.pose(npc)) { // V_103: hands at work
        const s = npc.standing ? 0 : Math.sin(npc.walkPhase) * 0.55; // V_57: still while waiting at the curb
        npc.mesh.root.position.set(npc.x, npc.y, npc.z);
        npc.mesh.root.rotation.y = npc.yaw;
        npc.mesh.legL.rotation.x = s;
        npc.mesh.legR.rotation.x = -s;
        npc.mesh.armL.rotation.x = -s * 0.7;
        npc.mesh.armR.rotation.x = npc.waveT > 0 ? -2.7 + Math.sin(npc.walkPhase * 2.4) * 0.35 : s * 0.7;
      }
    }
  }

  /**
   * V_57: a walker on the sidewalk graph. It waits at the curb for the cars' red, then crosses on
   * the zebra. Knocked off its path (a bump, a fight), it walks back to where it left off first.
   */
  _stepSidewalkWalker(npc, dt, cycleT) {
    const graph = this._sidewalkGraph();
    let back = walkPoint(graph, npc.walk);
    let off = Math.hypot(back.x - npc.x, back.z - npc.z);
    if (off > 0.6) {
      // V_114: something else moved it (a chase, a fright): the straight way back may lead through a house now.
      const { backAt } = npc;
      if (!backAt || Math.hypot(backAt.x - npc.x, backAt.z - npc.z) > 1.5) {
        if (off > 6 || !this._clearWalk(npc, back.x, back.z)) {
          npc.walk = joinWalk(graph, npc.x, npc.z, (x, z) => this._clearWalk(npc, x, z)) || npc.walk;
          back = walkPoint(graph, npc.walk);
          off = Math.hypot(back.x - npc.x, back.z - npc.z) || 1;
        }
        npc.backAt = { x: npc.x, z: npc.z };
      }
      const k = Math.min(1, (npc.speed * dt) / off);
      npc.x += (back.x - npc.x) * k;
      npc.z += (back.z - npc.z) * k;
      npc.yaw = lerpAngle(npc.yaw, Math.atan2(back.x - npc.x, back.z - npc.z), Math.min(1, dt * 8));
      npc.backAt.x = npc.x;
      npc.backAt.z = npc.z;
      npc.crossing = Boolean(npc.walk.light) && !npc.walk.waiting;
      npc.standing = false;
      npc.netMoving = true;
      return;
    }
    npc.backAt = null;
    const out = stepWalk(graph, npc.walk, npc.speed * rainPace(npc, this.people.raining(), this.people.storm()), dt, cycleT);
    npc.walk = out.walk;
    npc.x = out.x;
    npc.z = out.z;
    npc.crossing = out.crossing;
    npc.standing = !out.moving;
    npc.netMoving = out.moving;
    npc.yaw = lerpAngle(npc.yaw, out.yaw, Math.min(1, dt * 8));
  }

  /** V_114: no house and no water on the straight way from `o` to (x, z). */
  _clearWalk(o, x, z) {
    const n = Math.max(1, Math.ceil(Math.hypot(x - o.x, z - o.z) / 1.2));
    for (let i = 1; i <= n; i++) {
      const px = o.x + ((x - o.x) * i) / n;
      const pz = o.z + ((z - o.z) * i) / n;
      if (resolveBuildingCollisions(px, pz, 0.35, BUILDINGS, 0, { solidEnterable: true }).hit) return false;
    }
    return true;
  }

  /** V_57 (guest): an NPC drawn from the host's rows: glide there, face its way, show what it does. */
  _stepNetNpc(npc, dt) {
    const net = npc.net;
    const at = stepRemote(npc, net.track, this.elapsed, dt);
    npc.x = at.x;
    npc.z = at.z;
    npc.yaw = lerpAngle(npc.yaw, net.yaw, Math.min(1, dt * 10));
    npc.crossing = Boolean(net.flags & NPC_FLAG.crossing);
    // V_62: a honk or splash on a guest's screen shows a bubble and a hop on a host-driven NPC:
    // both run here too (the bubble used to stay up for as long as the host sent rows).
    stepNpcHop(npc, dt);
    stepNpcBubble(npc, dt);
    if (!npc.mesh.root.visible) return;
    const m = npc.mesh;
    const moving = Boolean(net.flags & NPC_FLAG.moving);
    const flee = Boolean(net.flags & NPC_FLAG.flee);
    npc.walkPhase += dt * (moving ? (flee ? 12 : 7) : 3);
    m.root.position.set(npc.x, npc.y || 0, npc.z);
    m.root.rotation.y = npc.yaw;
    if (npc.role === 'sitter') {
      m.legL.rotation.x = -0.9; m.legR.rotation.x = -0.9;
      return;
    }
    if (npc.role === 'dancer') {
      const wave = Math.sin(npc.walkPhase * 1.2) * 0.9;
      m.armL.rotation.x = -2.2 + wave * 0.5; m.armR.rotation.x = -2.2 - wave * 0.5;
      return;
    }
    if (npc.resident && !moving && !flee && !(net.flags & NPC_FLAG.punch) && this.neighbours.netPose(npc)) return; // V_103
    const swing = moving ? Math.sin(npc.walkPhase) * (flee ? 0.8 : 0.55) : 0;
    m.legL.rotation.x = swing;
    m.legR.rotation.x = -swing;
    if (flee) {
      m.armL.rotation.x = -2.6 + Math.sin(npc.walkPhase * 1.3) * 0.4;
      m.armR.rotation.x = -2.6 - Math.sin(npc.walkPhase * 1.3) * 0.4;
    } else if (net.flags & NPC_FLAG.armed) {
      this.combat?._npcGun(npc);
      m.armR.rotation.x = -1.5;
      m.armL.rotation.x = -swing * 0.5;
    } else if (net.flags & NPC_FLAG.punch) {
      m.armR.rotation.x = -1.6;
      m.armL.rotation.x = -0.9;
    } else {
      m.armL.rotation.x = -swing * 0.7;
      m.armR.rotation.x = swing * 0.7;
    }
  }

  /** V_57 (guest): rows for the host's NPCs near me; on a full packet, every knocked-out NPC in town. */
  _applyNpcRows(rows, dead) {
    if (!this._isGuest()) return;
    for (const row of rows) {
      const npc = this.npcs[row.i];
      if (!npc || npc.seatedCarId) continue;
      const isDead = Boolean(row.flags & NPC_FLAG.dead);
      if (isDead && !npc.dead) this.combat?.netDie(npc);
      else if (!isDead && npc.dead) this.combat?.netRespawn(npc, row);
      if (!isDead && (!npc.net || Math.hypot(row.x - npc.x, row.z - npc.z) > NPC_SYNC.snapM)) {
        npc.x = row.x;
        npc.z = row.z;
      }
      npc.net = {
        x: row.x, z: row.z, yaw: row.yaw, flags: row.flags, at: this.elapsed,
        track: trackRemote(npc.net?.track || null, { x: row.x, y: 0, z: row.z }, this.elapsed),
      };
      if (npc.cs && npc.cs.f.hp !== row.hp) {
        npc.cs.f = { ...npc.cs.f, hp: Math.min(npc.cs.f.maxHp, row.hp) };
        if (npc.cs.barT > 0) this.combat?._drawBar(npc);
      }
    }
    if (dead) {
      // Listed: down on the host. Down here but not listed: the keeper brought them back out of
      // our range; they wait at home until their rows (within NPC_SYNC.radiusM) say where they are.
      const set = new Set(dead);
      for (const npc of this.npcs) {
        if (set.has(npc.index)) { if (!npc.dead) this.combat?.netDie(npc); }
        else if (npc.dead && !rowFresh(npc.net, this.elapsed)) this.combat?.netRespawn(npc, { x: npc.homeX, z: npc.homeZ });
      }
    }
  }

  /** Where people may appear unseen depends on this: every player, and what the camera looks at. */
  _crowdView() {
    const players = [{ x: this.player.x, z: this.player.z }];
    for (const rp of this.remotePlayers?.values() || []) players.push({ x: rp.x ?? rp.tx, z: rp.z ?? rp.tz });
    const cp = this.camera.position;
    const yaw = this.cameraYaw ?? 0;
    // Facing: the camera looks from its spot towards the player.
    let fx = this.player.x - cp.x;
    let fz = this.player.z - cp.z;
    const fl = Math.hypot(fx, fz);
    if (fl > 0.01) { fx /= fl; fz /= fl; } else { fx = -Math.sin(yaw); fz = -Math.cos(yaw); }
    return { players, cam: { x: cp.x, z: cp.z, fx, fz } };
  }

  /** V_57 (crowd keeper): where a knocked-out person comes back, or null to wait. */
  crowdSpotFor(npc) {
    if (npc.resident) return this.neighbours.backSpot(npc);
    const { players, cam } = this._crowdView();
    const { fx, fz } = cam;
    if (npc.walk) {
      const graph = this._sidewalkGraph();
      const at = pickCrowdSpot(graph, players, cam);
      if (at < 0) return null;
      return { x: graph.nodes[at].x, z: graph.nodes[at].z, walk: newWalk(graph, at) };
    }
    const far = players.every((p) => Math.hypot(p.x - npc.homeX, p.z - npc.homeZ) >= CROWD.respawnMinM);
    const dx = npc.homeX - cam.x;
    const dz = npc.homeZ - cam.z;
    const d = Math.hypot(dx, dz) || 1;
    const seen = d < CROWD.hiddenM && (dx * fx + dz * fz) / d > CROWD.viewCos;
    return far && !seen ? { x: npc.homeX, z: npc.homeZ, walk: null } : null;
  }

  /** V_47 (from _step) 4. Interpolate Remote Co-Op Friends (seated neatly inside any seat 0..5!) */
  _stepRemotePlayers(dt) {
    const localInteriorId = this._roomId();
    for (const rp of this.remotePlayers.values()) {
      const k = Math.min(1, dt * REMOTE_SMOOTH.rate);
      const at = stepRemote(rp, rp.track || { x: rp.tx, z: rp.tz, vx: 0, vz: 0, at: this.elapsed }, this.elapsed, dt);
      rp.x = at.x;
      rp.y += (rp.ty - rp.y) * k;
      rp.z = at.z;
      rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 12));

      // V_26: a friend who is down vanishes (their death puff showed) until they respawn.
      rp.mesh.root.visible = (rp.interiorId || null) === localInteriorId && !rp.dead && !this.party.hides(rp.id);

      const drivenCar = rp.inCarId ? this.cars.find((c) => c.id === rp.inCarId) : null;
      if (drivenCar && !rp.interiorId) {
        const seatIdx = Number.isInteger(rp.seatIndex) ? rp.seatIndex : 0;
        const pos = getSeatWorldPos(drivenCar, seatIdx);
        const bob = drivenCar.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + drivenCar.x) * this.storm.wave : 0;
        rp.mesh.root.position.set(pos.x, pos.y + bob, pos.z);
        rp.mesh.root.rotation.set(0, pos.yaw, 0, 'XYZ');
        rp.mesh.root.scale.set(0.88, 0.88, 0.88);
        rp.mesh.legL.rotation.x = -1.1;
        rp.mesh.legR.rotation.x = -1.1;
        rp.mesh.armL.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
        rp.mesh.armR.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
      } else {
        rp.mesh.root.position.set(rp.x, rp.y, rp.z);
        rp.mesh.root.rotation.set(0, rp.yaw, 0, 'XYZ');
        rp.mesh.root.scale.set(1, 1, 1);
        const t = this.elapsed + rp.phase;
        if (rp.pose === 'swim') {
          const pose = swimPose(t, rp.moving);
          rp.mesh.root.position.y = rp.y + pose.sinkY;
          applyLimbPose(rp.mesh, pose);
        } else if (rp.pose === 'chute') {
          applyLimbPose(rp.mesh, chutePose(t));
        } else if (rp.pose === 'sit' || rp.pose === 'sleep') {
          // V_21: a friend sitting or sleeping in the same room (their y is the seat height).
          // Same room layout on both screens: use the local bed spot for the pillow point.
          const bed = rp.pose === 'sleep'
            ? (this.roomSpots || []).find((s) => s.type === 'sleep' && Math.hypot(s.x - rp.x, s.z - rp.z) < 0.3)
            : null;
          applyRoomPose(rp.mesh, rp.pose, rp.x, rp.y, rp.z, rp.yaw, t, bed);
        } else {
          const sw = rp.moving ? Math.sin(this.elapsed * 11) * 0.65 : 0;
          rp.mesh.legL.rotation.x = sw;
          rp.mesh.legR.rotation.x = -sw;
          rp.mesh.armL.rotation.x = -sw * 0.7;
          rp.mesh.armR.rotation.x = sw * 0.7;
          this.photo.poseFriend(rp, rp.shot, dt); // V_107
        }
      }
      if (rp.chute) {
        const glide = rp.pose === 'chute' && rp.mesh.root.visible;
        rp.chute.visible = glide;
        if (glide) {
          rp.chute.position.set(rp.x, rp.y + PARACHUTE_SHAPE.handY, rp.z);
          rp.chute.rotation.y = rp.yaw;
          rp.chute.rotation.z = Math.sin(this.elapsed * 1.7 + rp.phase) * 0.06;
        }
      }
      if (rp.bubble) {
        rp.bubbleTimer -= dt;
        if (rp.bubbleTimer <= 0) {
          rp.mesh.root.remove(rp.bubble);
          rp.bubble = null;
        }
      }
    }
  }

  /** V_47 (from _step) 5. Prizes: animate beacons + lock state + check 3D pickup + unlock Endless Tasks at 3/3! */
  _stepPrizes(dt) {
    this.prizes.forEach((p, i) => {
      const pm = this.prizeMeshes[i];
      if (!pm) return;
      pm.group.visible = !p.collected;
      if (!p.collected) {
        const unlocked = isPrizeUnlocked(p, this.prizes);
        pm.label.visible = unlocked;
        if (pm.lockedLabel) pm.lockedLabel.visible = !unlocked;
        pm.beam.material.opacity = unlocked ? 0.26 : 0.06;
        pm.gift.rotation.y = this.elapsed * (unlocked ? 1.8 : 0.4) + i;
        pm.gift.position.y = 2.0 + Math.sin(this.elapsed * 3.2 + i) * (unlocked ? 0.35 : 0.1);
        const pulse = 1 + Math.sin(this.elapsed * 4 + i) * 0.14;
        pm.ring.scale.set(pulse, pulse, 1);
      }
    });

    if (!this.activeDoorBuilding) {
      const pickupRad = PLAYER_RULES.prizePickupRadius + (this.accessory === 'cat_ears' ? 1.5 : 0);
      const collected = checkPrizePickup(this.player.x, this.player.z, this.prizes, pickupRad, this.player.y);
      if (collected) {
        audio.play('pickup');
        this.cash = earnCash(this.cash, 300);
        saveJSON('w3d-cash', this.cash);
        const count = this.prizes.filter((p) => p.collected).length;
        this.mp.broadcastPrize(collected.index);
        this.cb.onPrize?.({
          reward: collected.reward,
          at: collected.reward.score || (count * 300),
          label: `🏆 Kho báu 3D (${count}/${this.prizes.length}) • +💵 300`,
          cinema: prizeOpensCinema(collected),
        });
        if (count === 2 && this.prizes[2] && !this.prizes[2].collected) {
          this.cb.onToast?.('🔓 Khách Sạn Meo đã mở khóa! Leo cầu thang lên sân thượng lấy Quà 3 nào! 🏨');
        }
        this._unlockEndlessTasksIfReady(false);
        this._emitHud();
      }
    }
  }

  /** V_70: the passenger aboard (null when nobody is). The chip is written only when its text changes. */
  _setFare(fare) {
    this.fare = fare;
    this._fareCrash = false;
    this._syncFareChip();
  }

  _syncFareChip() {
    const text = this.party.chip || (this.fare && this.inCar ? fareChipText(this.fare) : this.rescue.chip || this.bus.chip || this.kitchen.chip || this.festival.chip || this.tet.chip || this.range.chip || this.neighbours.chip || this.stories.chip);
    if (text === this._fareText) return;
    this._fareText = text;
    this.cb.onFare?.(text);
  }

  /** V_70: a hit the passenger feels (only one that really costs speed). */
  _fareBump(before, after) {
    if (Math.abs(before) - Math.abs(after) >= FARE.crashDropMps) { this.bus.bumped = true; this.rescue.bumped = true; this.kitchen.bump(); }
    if (Math.abs(before) - Math.abs(after) >= FARE.crashDropMps) this.book.smooth = 0; // V_78: the goal for a calm drive
    if (this.fare && Math.abs(before) - Math.abs(after) >= FARE.crashDropMps) this._fareCrash = true;
  }

  /** V_70: how the ride feels to the passenger, once per step while they sit in the player's car. */
  _stepFareRide(dt) {
    const car = this.inCar;
    if (this.fare && car && car.npcPassengers.some((p) => p.isTaxiVip)) {
      this.fare = stepFare(this.fare, {
        speed: car.speed,
        crashed: this._fareCrash,
        drifting: car.drifting,
        steer: this._steer,
        nitro: car.boosting,
        air: car.grounded === false && car.kind !== 'boat' && car.kind !== 'heli' && car.kind !== 'plane',
      }, dt);
    }
    this._fareCrash = false;
    this._syncFareChip();
  }

  /** V_47 (from _step) 6. Active Endless Randomized Task Tick + 3D Task Visuals */
  _stepTask(dt) {
    this._stepFareRide(dt);
    if (this.taskState.activeTask) {
      const curTask = this.taskState.activeTask;
      const anchor = this.getWorldAnchorPos();
      const nearBldg = this.activeDoorBuilding
        ? this.activeDoorBuilding
        : (findNearestDoorBuilding(this.player.x, this.player.z, this.player.y) || findInteriorBuilding(this.player.x, this.player.z, this.player.y));

      if (curTask.type === 'taxi' && curTask.stage === 'pickup' && !this.inCar && !this.activeDoorBuilding && curTask.target) {
        if (Math.hypot(this.player.x - curTask.target.x, this.player.z - curTask.target.z) <= 6.5 && this._taxiFootWarnCooldown <= 0) {
          this._taxiFootWarnCooldown = 4.0;
          this.cb.onToast?.('🚕 Nhiệm vụ Taxi cần lái xe có ghế khách tới đón VIP!');
        }
      }

      const activeCar = this.inCar || this.ridingCar;
      const hasTaxiVip = Boolean(this.inCar && this.inCar.npcPassengers.some((p) => p.isTaxiVip));
      const stepRes = stepActiveTask(curTask, {
        px: anchor.x,
        py: this.activeDoorBuilding ? 0 : this.player.y,
        pz: anchor.z,
        inCar: this.bus.shift ? null : this.inCar || null, // V_80: a waiting taxi customer does not get on the bus
        hasTaxiVip,
        passengerCount: activeCar ? activeCar.seatsState.filter((occ, idx) => idx >= 1 && occ != null).length : 0,
        nearBuildingId: nearBldg?.id || null,
        activeDoorBuildingId: this.activeDoorBuilding?.id || null,
        speed: this.inCar ? Math.abs(this.inCar.speed) : (this.player.speed || 0),
      }, dt);

      this.taskState.activeTask = stepRes.task;

      if (stepRes.event === 'taxi_full') {
        if (this._taxiFootWarnCooldown <= 0) {
          this._taxiFootWarnCooldown = 4.0;
          this.cb.onToast?.('🪑 Xe đang kín chỗ! Hãy đổi xe khác có ghế trống để đón VIP!');
        }
      } else if (stepRes.event === 'taxi_missing_vip') {
        if (this._taxiFootWarnCooldown <= 0) {
          this._taxiFootWarnCooldown = 4.0;
          this.cb.onToast?.('🚕 Bạn cần lái đúng chiếc xe đang chở khách VIP tới đích!');
        }
      } else if (stepRes.event === 'checkpoint') {
        audio.play('pop');
        this.cb.onToast?.(`🏁 Checkpoint ${stepRes.checkpointIndex}/${curTask.checkpoints?.length || 4}!`);
      } else if (stepRes.event === 'picked_up') {
        audio.play('pickup');
        if (curTask.type === 'taxi') {
          if (this.inCar) {
            const vipRes = assignVehicleSeat(this.inCar.seatsState, 'taxi-vip', false);
            if (vipRes.ok) {
              this.inCar.seatsState = vipRes.seatsState;
              const vipMesh = buildNpc3D('#ff4fd8', '#26221f', '#ffe14d', 99, {
                faceVariant: pickNpcFaceVariant(curTask.id || 99),
              });
              vipMesh.root.scale.set(0.84, 0.84, 0.84);
              const sPos = getSeatWorldPos(this.inCar, vipRes.seatIndex);
              vipMesh.root.position.set(sPos.x, sPos.y, sPos.z);
              vipMesh.root.rotation.y = sPos.yaw;
              this.exteriorGroup.add(vipMesh.root);
              this.inCar.npcPassengers.push({
                mesh: vipMesh,
                seatIndex: vipRes.seatIndex,
                line: 'Cảm ơn bác tài Mèowami!',
                isTaxiVip: true,
              });
            }
          }
          const mood = moodForTask(curTask.id, getTimeOfDayPalette(this.timePhase).mode);
          this._setFare(createFare(mood));
          this.cb.onToast?.(`${mood.emoji} ${mood.name}: "${mood.wish}" 📍 ${curTask.dropoff.landmark}`);
        } else if (curTask.type === 'secret_drop') {
          const targetStars = stepRes.wantedStars || curTask.wantedOnPickup || 2;
          // V_115: counted, not `while`: no star comes in calm mode or in a party game, and that froze the page.
          for (let n = this.wanted.stars; n < targetStars; n++) this._triggerWanted();
          this.cb.onToast?.(`🕶️ Đã lấy mật thư! Cắt đuôi cảnh sát giao tới ${curTask.dropoff.landmark}!`);
        } else {
          this.cb.onToast?.(`📦 Đã nhận hàng! Giao ngay tới ${curTask.dropoff.landmark}!`);
        }
      } else if (stepRes.event === 'completed') {
        // V_70: the passenger rates the ride and tips on top (the tip is not multiplied by the streak).
        const fare = curTask.type === 'taxi' ? this.fare : null;
        const { stars, tip } = settleFare(fare, curTask.baseReward);
        this._clearTaskVipFromCars();
        const applied = applyTaskResult(this.taskState, 'completed', stepRes.rewardCash);
        this.taskState = applied.state;
        this.cash = earnCash(this.cash, applied.finalReward + tip);
        this.note('tasks');
        if (fare) {
          this.note('fares');
          if (stars >= 5) this.note('fares5');
        }
        saveJSON('w3d-cash', this.cash);
        if (fare) {
          this.fareLog = logFare(this.fareLog, stars);
          saveJSON('w3d-fares', this.fareLog);
        }
        const rated = fare ? ` ${moodById(fare.mood).emoji} ${stars}★${tip ? ` tip +💵${tip}` : ''}` : '';
        this._saveTaskState();
        audio.play('taskDone');
        this.fireConfetti();
        this.mp.broadcastTaskDone(`${curTask.title} (+💵 ${applied.finalReward})`);

        if (applied.newlyUnlockedAccessory) {
          this.setAccessory(applied.newlyUnlockedAccessory.accessory, { force: true });
          this.cb.onToast?.(`🎁 Mốc ${applied.newlyUnlockedAccessory.at} nhiệm vụ! Mở khóa & đeo ${applied.newlyUnlockedAccessory.name}! (+💵 ${applied.finalReward})${rated}`);
        } else {
          this.cb.onToast?.(`🎉 Hoàn thành ${curTask.title}! +💵 ${applied.finalReward} (Chuỗi ${this.taskState.streak}🔥)!${rated}`);
        }
        this._nextTask({ silent: true });
      } else if (stepRes.event === 'failed') {
        this._clearTaskVipFromCars();
        const applied = applyTaskResult(this.taskState, 'failed', 0);
        this.taskState = applied.state;
        this._saveTaskState();
        audio.play('bonk');
        if (this.taxiShift) {
          this.cb.onToast?.('⌛ Khách chờ lâu quá bỏ đi rồi! Có khách mới đây.');
          this._nextTask({ silent: true });
        } else {
          this.cb.onToast?.('⌛ Hết giờ nhiệm vụ rồi! Mở 📱 Nhiệm vụ để nhận kèo mới nhé!');
        }
      }

      this._syncTaskVisuals(false);
    }

    for (const anim of this._taskAnimators) {
      anim.update?.(this.elapsed);
    }
    this._stepPin();
    if (this._taxiVipNpc) {
      this._taxiVipNpc.armR.rotation.x = -2.4 + Math.sin(this.elapsed * 6) * 0.4;
      this._taxiVipNpc.armL.rotation.x = -2.4 - Math.sin(this.elapsed * 6) * 0.4;
    }
  }

  /** V_47 (from _step) 6b. Dynamic Random Street Events (auto-spawn ~50s, update fleeing Mèo Vàng, complete/expire!) */
  _stepStreetEvents(dt) {
    if (this._goldenCatPuffCd > 0) this._goldenCatPuffCd = Math.max(0, this._goldenCatPuffCd - dt);
    // V_58: a guest only draws the host's event (`_applyHostEvent`); the host runs it for everyone.
    if (this._isGuest()) {
      const m = this.streetEventMesh;
      const ev = this.streetEventState.activeEvent;
      if (m && ev) {
        m.update?.(this.elapsed);
        const t = Math.min(1, dt * 8); // the host sends 4 times a second: glide, don't jump (the fleeing cat)
        m.position.x += (ev.x - m.position.x) * t;
        m.position.z += (ev.z - m.position.z) * t;
      }
      return;
    }
    if (!this.streetEventState.activeEvent) {
      if (!this.activeDoorBuilding && !this.photoMode) {
        this._streetEventTimer -= dt;
        if (this._streetEventTimer <= 0) {
          this.triggerStreetEvent();
        }
      }
    } else {
      if (this.streetEventMesh) this.streetEventMesh.update?.(this.elapsed);
      const curEv0 = this.streetEventState.activeEvent;
      // V_58: the event reacts to the nearest player outdoors (me or a friend).
      const who = nearestPlayer(this._worldPlayers(), curEv0);
      if (who) {
        const curEv = curEv0;
        const nearBoom = this.activeBoomboxes.some(
          (bb) => !bb.inInterior && Math.hypot(bb.x - curEv.x, bb.z - curEv.z) <= 16,
        );
        const reachPad = this.accessory === 'cat_ears' ? 1.5 : 0;
        const evInput = reachPad > 0 ? { ...curEv, radius: (curEv.radius || 7) + reachPad } : curEv;
        const evRes = stepStreetEvent(evInput, {
          px: who.me ? this.player.x : who.x,
          pz: who.me ? this.player.z : who.z,
          boomboxActive: nearBoom,
          confetti: this.confettiBursts.some((c) => c.parent === this.exteriorGroup),
        }, dt);

        if (evRes.completed) {
          this.streetEventState.activeEvent = null;
          this._clearStreetEventMesh();
          this._streetEventTimer = 50;
          this.mp?.sendEventDone(curEv); // V_58: each friend at it gets their own reward
          if (!who.me && !sharesEventReward(this.player, { x: curEv.x, z: curEv.z, r: curEv.radius || 7 })) {
            this.cb.onToast?.(`🎉 Bạn chơi đã xong ${curEv.title}`);
            this.cb.onStreetEvent?.({ status: 'expired', event: null, type: evRes.type, title: evRes.title });
            this._emitHud();
            return;
          }
          this.streetEventState.completedCount = (this.streetEventState.completedCount || 0) + 1;
          this.cash = earnCash(this.cash, evRes.rewardCash);
          this.note('events');
          saveJSON('w3d-cash', this.cash);
          audio.play('event');
          audio.play('stunt');
          this.fireConfetti();
          this.cb.onToast?.(evRes.message);
          this.cb.onStreetEvent?.({ status: 'completed', event: null, rewardCash: evRes.rewardCash, type: evRes.type, title: evRes.title });
          this._emitHud();
        } else if (evRes.expired) {
          this.streetEventState.activeEvent = null;
          this._clearStreetEventMesh();
          this._streetEventTimer = 50;
          this.cb.onToast?.(evRes.message);
          this.cb.onStreetEvent?.({ status: 'expired', event: null, type: evRes.type, title: evRes.title });
          this._emitHud();
        } else if (evRes.event) {
          if (reachPad > 0) evRes.event.radius = curEv.radius;
          this.streetEventState.activeEvent = evRes.event;
          if (this.streetEventMesh && evRes.event.type === 'golden_cat') {
            this.streetEventMesh.position.set(evRes.event.x, evRes.event.y || 0, evRes.event.z);
            this.streetEventMesh.rotation.y = evRes.event.yaw || 0;
            if (evRes.fleeing && this._goldenCatPuffCd <= 0) {
              this._goldenCatPuffCd = 0.18;
              this._spawnPuff(evRes.event.x, 0.7, evRes.event.z, { color: '#ffe14d', vy: 1.4, scale: 0.78, life: 0.35 });
            }
          }
        }
      }
    }
  }

  // === V_58: co-op world mirror (guest side) ===

  /** Guest: the host's weather. */
  _applyHostWeather(wx) {
    if (!this._isGuest() || !wx) return;
    const prev = this.weatherState;
    this.weatherState = { ...prev, ...wx };
    if (prev.active !== wx.active || prev.mode !== wx.mode) {
      this._applyTimeOfDay(true);
      this._emitHud();
    }
  }

  /** Guest: the host's street event (null when none). */
  _applyHostEvent(ev) {
    if (!this._isGuest()) return;
    const cur = this.streetEventState.activeEvent;
    if (!ev) {
      if (cur) {
        this.streetEventState.activeEvent = null;
        this._clearStreetEventMesh();
        this._emitHud();
      }
      return;
    }
    if (!cur || cur.id !== ev.id) {
      this._clearStreetEventMesh();
      let mesh = null;
      if (ev.type === 'food_truck') mesh = buildFoodTruck3D(this.nightGlowList);
      else if (ev.type === 'golden_cat') mesh = buildGoldenCat3D();
      else mesh = buildDanceRing3D(this.nightGlowList);
      mesh.position.set(ev.x, 0, ev.z);
      this.streetEventGroup.add(mesh);
      this.streetEventMesh = mesh;
      this.streetEventState.lastType = ev.type;
      audio.play('event');
      this.hear('event', ev);
      this.cb.onToast?.(`${ev.emoji} ${ev.title}!`);
      this.cb.onStreetEvent?.({ status: 'spawned', event: ev });
    }
    this.streetEventState.activeEvent = ev;
    if (this.streetEventMesh) this.streetEventMesh.rotation.y = ev.yaw || 0; // position glides in _stepStreetEvents
    this._emitHud();
  }

  /** Guest: the host's event was finished. A guest standing at it gets the reward too. */
  _onHostEventDone(d) {
    if (!this._isGuest()) return;
    this.streetEventState.activeEvent = null;
    this._clearStreetEventMesh();
    const me = this.inCar || this.player;
    const title = EVENT_CONFIG[d.type]?.title || '';
    if (!this.activeDoorBuilding && sharesEventReward(me, d)) {
      this.streetEventState.completedCount = (this.streetEventState.completedCount || 0) + 1;
      this.cash = earnCash(this.cash, d.reward);
      this.note('events');
      saveJSON('w3d-cash', this.cash);
      audio.play('event');
      audio.play('stunt');
      this.fireConfetti();
      this.cb.onToast?.(`🎉 ${title} xong! +💵 ${d.reward}`);
      this.cb.onStreetEvent?.({ status: 'completed', event: null, rewardCash: d.reward, type: d.type, title });
    } else {
      this.cb.onToast?.(`🎉 Bạn chơi đã xong ${title}`);
      this.cb.onStreetEvent?.({ status: 'expired', event: null, type: d.type, title });
    }
    this._emitHud();
  }

  /** Guest: the host's stadium ball. A goal while I stand by the pitch pays me too. */
  _applyHostBall(b) {
    if (!this._isGuest() || !b) return;
    const s = this.soccerState;
    this._hostBallAt = this.elapsed;
    const far = Math.hypot(b.x - s.x, b.z - s.z) > WORLD_SYNC.ballSnapM;
    const scored = b.goals > (s.goals || 0) && Number.isFinite(this._hostGoals);
    const gained = b.goals - (this._hostGoals ?? b.goals);
    this._hostGoals = b.goals;
    this.soccerState = {
      ...s,
      x: far ? b.x : s.x + (b.x - s.x) * 0.5,
      z: far ? b.z : s.z + (b.z - s.z) * 0.5,
      vx: b.vx, vz: b.vz, goals: b.goals, celebrateTimer: b.celebrateTimer,
    };
    this.soccerBallMesh?.position.set(this.soccerState.x, 0.52, this.soccerState.z);
    if (scored && gained > 0 && this.party.st?.game !== 'ball') {
      audio.play('goal');
      const me = this.inCar || this.player;
      const near = !this.activeDoorBuilding && Math.hypot(me.x - SOCCER_PITCH.cx, me.z - SOCCER_PITCH.cz) <= WORLD_SYNC.goalShareM;
      if (near) {
        const reward = SOCCER_GOAL_REWARD;
        this.cash = earnCash(this.cash, reward);
        this.note('goals');
        saveJSON('w3d-cash', this.cash);
        this.fireConfetti({ x: SOCCER_PITCH.cx, y: 1.8, z: SOCCER_PITCH.cz });
        this.cb.onToast?.(`⚽ VÀO RỒI! Bàn thắng #${b.goals} (+💵 ${reward})!`);
        this._emitHud();
      }
    }
  }

  /** The players the host's world reacts to: me and every friend (V_58). */
  /**
   * V_59 (from _step): more police by wanted stars. Station cars join the chase from 3 stars, the
   * helicopter takes off from 4. The car owner (solo or the host) runs them; guests follow the rows.
   */
  _stepPoliceResponse(dt) {
    if (this._isGuest() || !this.cars) return;
    const wanted = this._worldPlayers().filter((p) => p.stars > 0 && !p.dead);
    const top = wanted.reduce((a, p) => (!a || p.stars > a.stars ? p : a), null);
    const stars = top ? top.stars : 0;
    for (const car of pickStationCars(this.cars, top, stationCarsFor(stars))) this._sendOutPoliceCar(car);
    // V_59/V_60: one police helicopter at 4 stars, a second at 5.
    this._policeHelis ||= this.cars.filter((c) => c.policeHeli).sort((a, b) => (a.heliRank || 0) - (b.heliRank || 0));
    const want = helisFor(stars);
    for (const heli of this._policeHelis) {
      if ((heli.heliRank || 0) >= want || heli.heliChase || heli === this.inCar || heli.remoteDriverId
        || !vehicleDrivable(heli.wk) || (heli.seatsState || []).some((o) => o != null)) continue;
      heli.heliChase = true;
      const lead = this._policeHelis.find((h) => h !== heli && h.heliChase);
      heli.heliAng = lead ? lead.heliAng : Math.atan2(heli.z - top.z, heli.x - top.x);
      this._seatNpcDriver(heli);
      if (top.me) this.cb.onToast?.(heli.heliRank ? '🚁🚁 Thêm một trực thăng cảnh sát!' : '🚁 Trực thăng cảnh sát đang tới!');
    }
    // V_60: chasers spread around their target. A chaser keeps its ring slot (a newcomer takes the
    // nearest free one); once a second the nearest few get the right to ram.
    const chasers = this.cars.filter((c) => c.police && c.ai && c.chaseId && !c.policeHeli);
    this._chasers = chasers;
    if (this.elapsed - (this._slotAt ?? -Infinity) < 1) return;
    this._slotAt = this.elapsed;
    const pos = new Map(this._worldPlayers().map((p) => [p.id, p]));
    const byTarget = new Map();
    for (const c of chasers) {
      const t = pos.get(c.chaseId);
      c._slotD = t ? Math.hypot(t.x - c.x, t.z - c.z) : Infinity;
      if (!byTarget.has(c.chaseId)) byTarget.set(c.chaseId, []);
      byTarget.get(c.chaseId).push(c);
    }
    for (const [id, list] of byTarget) {
      const t = pos.get(id);
      if (!t) continue;
      const tv = t.me ? this.inCar : null;
      const slots = assignSlots(list.map((c) => ({ x: c.x, z: c.z, slot: c._slotFor === id ? c.chaseSlot : null })),
        { x: t.x, z: t.z, yaw: tv ? tv.yaw : t.me ? this.player.yaw : (t.rp?.yaw || 0) });
      list.forEach((c, i) => { c.chaseSlot = slots[i]; c._slotFor = id; });
      list.sort((a, b) => a._slotD - b._slotD).forEach((c, i) => { c.ramRank = i; }); // the nearest ram
    }
  }

  /**
   * V_60: where a chasing police car drives this frame. Far away or behind a building: along the road
   * route (planned again every second). Close with a clear line: its own slot around the target, and
   * into the target (ram) up close. Other chasers push it aside; stuck against something, it backs out.
   * Returns { x, z, speed, reverse, mode }.
   */
  _policeChaseAim(car, chaseT, dt) {
    const veh = chaseT.me ? this.inCar : null;
    const at = chaseT.me ? (veh || this.player) : (chaseT.rp || chaseT);
    const target = {
      x: at.x, z: at.z,
      yaw: veh ? veh.yaw : chaseT.me ? this.player.yaw : (chaseT.rp?.yaw || 0),
      speed: veh ? veh.speed || 0 : 0,
    };
    // V_61: a flying target is out of reach: wait on the road below it (the helicopters chase).
    const air = targetAirborne({
      y: at.y || 0,
      ground: getGroundHeight(at.x, (at.y || 0) + 0.5, at.z, PLATFORMS),
      aircraft: Boolean(veh && (veh.kind === 'plane' || veh.kind === 'heli')),
    });
    let hold = null;
    if (air) {
      const snap = nearestRoadPoint(target.x, target.z, (this._roadSegs ||= roadSegments(WORLD)));
      hold = snap ? { x: snap.x, z: snap.z } : { x: target.x, z: target.z };
    }
    const goal = hold || target;
    const dist = Math.hypot(target.x - car.x, target.z - car.z);
    const grid = this.combat?.grid;
    const clear = !air && dist <= CHASE.directM && (!grid || lineOfSight({ x: car.x, y: (car.y || 0) + 1, z: car.z }, { x: target.x, y: (at.y || 0) + 1, z: target.z }, grid));
    if (!clear) {
      if (chaseNeedsReplan(car.chaseRoute, goal, this.elapsed)) {
        // V_61: roads the chasers ahead of it already take cost more, so they come in from different sides.
        const avoid = chaseAvoid(car, this._chasers || []);
        const spread = avoid.size ? planRoute(car.x, car.z, goal.x, goal.z, { avoid, penalty: CHASE.sharePenalty }) : null;
        const short = !spread || spread.onRoad ? planRoute(car.x, car.z, goal.x, goal.z) : spread;
        const r = spread && spread.length <= short.length * CHASE.maxDetour ? spread : short;
        car.chaseRoute = { points: r.points, i: 1, at: this.elapsed, edges: r.edges || [] };
      }
      car.chaseRoute.i = advanceRoute(car.chaseRoute, car);
    }
    const aim = air ? holdAim(car, hold, car.chaseRoute)
      : chaseAim(car, target, car.chaseSlot || 0, clear, car.chaseRoute, { canRam: mayRam(car.ramRank ?? 0, this.elapsed, car.ramBackUntil) });
    const others = this._chasers || [];
    const p = aim.mode === 'ram' ? aim : spreadAim(aim, car, others);
    const stuck = stepStuck(car.chaseStuck, { speed: car.speed, want: aim.speed, hitWall: car.chaseHitWall, dt });
    car.chaseStuck = stuck.st;
    const ease = aim.mode !== 'ram' && chaserAhead(car, others);
    // V_60: a slot just behind: back into it instead of looping round through the target.
    const tail = !stuck.reverse && aim.mode === 'slot' && slotBehind(car, aim);
    const reverse = stuck.reverse || tail;
    car.chaseMode = reverse ? 'reverse' : aim.mode;
    car.chaseBody = aim.mode === 'ram' ? null : veh; // pushApart keeps a non-rammer off the target car
    return { x: p.x, z: p.z, speed: reverse ? CHASE.reverseSpeed : ease ? aim.speed * 0.45 : aim.speed, reverse: stuck.reverse, tail, mode: car.chaseMode };
  }

  /** V_59: a station police car leaves its bay with an officer and joins the closest lane (then the chase). */
  _sendOutPoliceCar(car) {
    const route = nearestLaneEntry(trafficLanes(car.kind), car.x, car.z);
    if (!route) return;
    Object.assign(car, { dispatched: true, loop: route.loop, waypointIdx: route.waypointIdx, entryPt: route.pt, idleS: 0, speed: 0, ai: true });
    this._seatNpcDriver(car);
  }

  /** V_59: the police helicopter circles the nearest wanted player, or flies home and lands. */
  _stepPoliceHeli(car, dt) {
    if (!vehicleDrivable(car.wk)) { car.heliChase = false; return; }
    const players = this._worldPlayers();
    const stars = Math.max(0, ...players.filter((p) => !p.dead).map((p) => p.stars || 0));
    const t = helisFor(stars) > (car.heliRank || 0) ? wantedTarget(players, car) : null;
    let target = null;
    if (t) {
      const at = t.me ? (this.inCar || this.player) : t;
      target = { x: at.x, z: at.z, ground: t.me ? (at.y || 0) : (t.rp?.y || 0) };
    }
    const home = car.wkHome || { x: car.x, y: car.y, z: car.z };
    // V_60: the second helicopter keeps the first one's angle and circles opposite it.
    const lead = car.heliRank ? this._policeHelis?.find((h) => h !== car && h.heliChase) : null;
    if (lead && target) car.heliAng = lead.heliAng;
    const next = stepHeliChase({ x: car.x, y: car.y || 0, z: car.z, yaw: car.yaw, ang: car.heliAng }, target, home, dt, car.heliRank ? Math.PI : 0);
    car.x = next.x; car.y = next.y; car.z = next.z;
    car.heliAng = next.ang;
    car.yaw = lerpAngle(car.yaw, next.yaw, Math.min(1, dt * 3));
    car.speed = 0;
    car.vy = 0;
    car.grounded = false;
    car.boosting = false; car.drifting = false; car.braking = false;
    if (next.landed) {
      car.heliChase = false;
      car.grounded = true;
      car.yaw = home.yaw ?? car.yaw;
      this._dropNpcDriver(car);
    }
  }

  /** V_59: the pilot of a landed police helicopter goes back inside (no walker left on the roof). */
  _dropNpcDriver(car) {
    const drv = car.npcDriver;
    if (!drv) return;
    car.npcDriver = null;
    this.exteriorGroup.remove(drv.mesh.root);
    disposeTransientGroup(drv.mesh.root); // V_62: a new pilot is built for every chase
  }

  _worldPlayers() {
    const me = this.inCar || this.player;
    const list = [{
      id: this.mp?.myId || 'local', x: me.x, z: me.z, indoors: Boolean(this.activeDoorBuilding),
      stars: this.wanted?.stars || 0, dead: Boolean(this.combat?.dead), inCar: Boolean(this.inCar), me: true,
    }];
    if (this.mp?.connected && this.mp.isHost) {
      for (const rp of this.remotePlayers.values()) {
        list.push({ id: rp.id, x: rp.tx ?? rp.x, z: rp.tz ?? rp.z, indoors: Boolean(rp.interiorId), stars: rp.stars || 0, dead: Boolean(rp.dead), inCar: Boolean(rp.inCarId), rp });
      }
    }
    return list;
  }

  /** V_47 (from _step) 6c. Stadium Soccer Ball Mini-Game at Sân Vận Động (56, 180) */
  _stepSoccer(dt) {
    // V_58: a guest draws the host's ball (`_applyHostBall`) and kicks it through the host.
    if (this.soccerBallMesh && this._isGuest() && this.elapsed - (this._hostBallAt ?? -Infinity) < 1.5) {
      const s = this.soccerState;
      s.x += (s.vx || 0) * dt;
      s.z += (s.vz || 0) * dt;
      this.soccerBallMesh.position.set(s.x, 0.52, s.z);
      this.soccerBallMesh.rotation.z -= (s.vx || 0) * dt * 2.2;
      this.soccerBallMesh.rotation.x += (s.vz || 0) * dt * 2.2;
      return;
    }
    // V_58: the host keeps the ball live while any friend is at the pitch, even from indoors.
    const friendsAtPitch = this.mp?.connected && this.mp.isHost
      ? [...this.remotePlayers.values()].filter((rp) => !rp.interiorId && !rp.dead && Math.hypot((rp.tx ?? rp.x) - SOCCER_PITCH.cx, (rp.tz ?? rp.z) - SOCCER_PITCH.cz) < 26)
      : [];
    if (this.soccerBallMesh && ((!this.activeDoorBuilding && !this.photoMode) || friendsAtPitch.length)) {
      const entity = this.inCar || this.player;
      const meOut = !this.activeDoorBuilding && !this.photoMode;
      const distPitch = meOut ? Math.hypot(entity.x - SOCCER_PITCH.cx, entity.z - SOCCER_PITCH.cz) : Infinity;
      const ballMoving = Math.hypot(this.soccerState.vx || 0, this.soccerState.vz || 0) > 0.05 || (this.soccerState.celebrateTimer || 0) > 0;
      if (distPitch < 26 || ballMoving || friendsAtPitch.length) {
        const kickers = [];
        const prev = this._prevKickEntityPos || { x: entity.x, z: entity.z };
        const invDt = dt > 0.002 ? 1 / dt : 60;
        const evx = Math.max(-30, Math.min(30, (entity.x - prev.x) * invDt));
        const evz = Math.max(-30, Math.min(30, (entity.z - prev.z) * invDt));
        this._prevKickEntityPos = { x: entity.x, z: entity.z };
        if (meOut && (this.player.y || 0) < 2.2) {
          kickers.push({ x: entity.x, z: entity.z, vx: evx, vz: evz, radius: this.inCar ? 1.55 : 0.78 });
        }
        for (const rp of friendsAtPitch) {
          if ((rp.ty ?? rp.y ?? 0) < 2.2) kickers.push(friendKicker({ x: rp.x, z: rp.z, vx: rp.track?.vx, vz: rp.track?.vz }, { inCar: Boolean(rp.inCarId) }));
        }
        for (const k of this.party.kickers()) kickers.push(k); // V_98
        for (const npc of this.npcs) {
          if (npc.seatedCarId || this.party.st?.game === 'ball') continue;
          if (npc.x >= SOCCER_PITCH.minX - 1 && npc.x <= SOCCER_PITCH.maxX + 1 && npc.z >= SOCCER_PITCH.minZ - 1 && npc.z <= SOCCER_PITCH.maxZ + 1) {
            kickers.push({ x: npc.x, z: npc.z, vx: Math.sin(npc.yaw) * (npc.speed || 0), vz: Math.cos(npc.yaw) * (npc.speed || 0), radius: 0.7 });
          }
        }
        const sRes = stepSoccerBall(this.soccerState, kickers, dt);
        this.soccerState = sRes.state;
        this.soccerBallMesh.position.set(this.soccerState.x, 0.52, this.soccerState.z);
        this.soccerBallMesh.rotation.z -= (this.soccerState.vx || 0) * dt * 2.2;
        this.soccerBallMesh.rotation.x += (this.soccerState.vz || 0) * dt * 2.2;
        if (sRes.kicked) audio.play('kickBall');
        if (sRes.scored && this.party.goal(sRes.side)) { // V_98: it counts for a team
        } else if (sRes.scored && !(meOut && distPitch <= WORLD_SYNC.goalShareM) && friendsAtPitch.length) {
          audio.play('goal'); // V_58: a friend's goal while I am away: they get the cash on their screen
        } else if (sRes.scored) {
          audio.play('goal');
          this.cash = earnCash(this.cash, sRes.rewardCash);
          this.note('goals');
          saveJSON('w3d-cash', this.cash);
          this.fireConfetti({ x: SOCCER_PITCH.cx, y: 1.8, z: SOCCER_PITCH.cz });
          this.cb.onStuntJump?.({
            title: '⚽ VÀO RỒI!! SIÊU PHẨM MÈOWAMI!',
            distance: sRes.goals,
            airTime: 0,
            reward: sRes.rewardCash,
            isGoal: true,
          });
          this.cb.onToast?.(`⚽ VÀO RỒI! Bàn thắng #${sRes.goals} tại Sân Vận Động (+💵 ${sRes.rewardCash})!`);
          this._emitHud();
        }
      } else {
        this._prevKickEntityPos = null;
      }
    }
  }

  /** V_47 (from _step) 7. Toy Projectiles (Water Balloons, Splash Bursts, Boomboxes), Confetti & Drift/Nitro Puffs */
  _stepToys(dt) {
    for (let i = this.confettiBursts.length - 1; i >= 0; i--) {
      const item = this.confettiBursts[i];
      item.burst.update(dt);
      item.life -= dt;
      if (item.life <= 0) {
        (item.parent || this.scene).remove(item.burst);
        disposeTransientGroup(item.burst);
        this.confettiBursts.splice(i, 1);
      }
    }

    for (let i = this.activeBalloons.length - 1; i >= 0; i--) {
      const b = this.activeBalloons[i];
      b.age += dt;
      b.vy -= 20 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.x += dt * 7;
      if (b.mesh.position.y <= 0.25 || b.age > 2.4) {
        const sx = b.mesh.position.x;
        const sz = b.mesh.position.z;
        b.parent.remove(b.mesh);
        disposeTransientGroup(b.mesh);
        this.activeBalloons.splice(i, 1);

        while (this.splashBursts.length >= 12) {
          const oldSplash = this.splashBursts.shift();
          oldSplash.parent.remove(oldSplash.splash);
          disposeTransientGroup(oldSplash.splash);
        }
        const splash = buildSplashBurst3D();
        splash.reset();
        splash.position.set(sx, 0.08, sz);
        b.parent.add(splash);
        this.splashBursts.push({ splash, parent: b.parent });
        audio.play('splash');

        if (b.snow && !b.mine && Math.hypot(this.player.x - sx, this.player.z - sz) < 3) { // V_96: a friend hit you
          this._showLocalBubble('☃️ Trúng rồi!');
          this.shake(0.2);
          this.buzz('bite');
        }
        if (!b.inInterior) {
          for (const npc of this.npcs) {
            if (npc.seatedCarId) continue;
            if (Math.hypot(npc.x - sx, npc.z - sz) <= 7.5) {
              npc.vy = 7.2;
              this._showNpcBubble(npc, b.snow ? '☃️ Lạnh quá trời!' : '💧 Ướt mát quá!');
            }
          }
        }
      }
    }

    for (let i = this.splashBursts.length - 1; i >= 0; i--) {
      const s = this.splashBursts[i];
      if (!s.splash.update(dt)) {
        s.parent.remove(s.splash);
        disposeTransientGroup(s.splash);
        this.splashBursts.splice(i, 1);
      }
    }

    for (let i = this.activeBoomboxes.length - 1; i >= 0; i--) {
      const bb = this.activeBoomboxes[i];
      bb.life -= dt;
      bb.pulseCd -= dt;
      bb.mesh.update?.(this.elapsed);
      if (bb.pulseCd <= 0 && bb.life > 0.5) {
        bb.pulseCd = 2.4;
        if (Math.hypot(bb.x - this.player.x, bb.z - this.player.z) < 24) audio.play('boombox');
      }
      if (bb.life <= 0) {
        bb.parent.remove(bb.mesh);
        disposeTransientGroup(bb.mesh);
        this.activeBoomboxes.splice(i, 1);
      }
    }

    for (let i = this.vfxPuffs.length - 1; i >= 0; i--) {
      const p = this.vfxPuffs[i];
      p.age += dt;
      const frac = Math.min(1, p.age / p.maxLife);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.baseScale * (1 + frac * 1.4));
      p.mat.opacity = 0.72 * (1 - frac);
      if (p.age >= p.maxLife) {
        p.mesh.visible = false;
        this.vfxPuffs.splice(i, 1);
        (this._puffPool ||= []).push(p);
      }
    }
  }

  /** V_47 (from _step) 7b. Cozy Mèowami Activities (Fishing, Butterflies/Fireflies, Present Balloons, Pet Companion, Landmarks & Fireworks) */
  _stepActivities(dt) {
    const stepPal = getTimeOfDayPalette(this.timePhase);
    if (!this.photoMode && this.fishingState.phase !== 'idle') {
      const prevFishPhase = this.fishingState.phase;
      const over = this.angler.step(dt);
      if (over) this._fishDone(over);
      this.cb.onFight?.(this.fishingState.phase === 'fight' ? this.fishingState.fight : null);
      if (prevFishPhase === 'waiting' && this.fishingState.phase === 'bite') {
        audio.play('fishingBite');
        this.hear('bite', this.player);
        this.buzz('bite');
        this._emitHud();
      } else if (prevFishPhase === 'bite' && this.fishingState.event === 'escaped') {
        audio.play('bonk');
        this.cb.onToast?.(this._ctl('🐟 Cá bơi mất rồi! Lần sau bấm F / Space nhanh hơn nhé!', '🐟 Cá bơi mất rồi! Lần sau chạm 🎣 nhanh hơn nhé!'));
        this._emitHud();
      }
    }

    if (!this.activeDoorBuilding && !this.photoMode) {
      this.critters = stepCritters(this.critters, dt, this.elapsed, stepPal.mode);

      this.balloonState = stepPresentBalloon(this.balloonState, dt);
      if (!this.balloonState.active && this.balloonState.spawnCooldown <= 0) {
        this.balloonState = spawnPresentBalloon(this.getWorldAnchorPos(), Math.random, this.balloonState);
      }
      if (this.balloonState.active && this.balloonState.balloon) {
        let popRes = null;
        for (const b of this.activeBalloons) {
          if (b.inInterior) continue;
          const hit = tryPopPresentBalloon(this.balloonState, b.mesh.position, 4.8);
          if (hit.popped) { popRes = hit; break; }
        }
        if (!popRes) {
          for (const c of this.confettiBursts) {
            if (c.parent !== this.exteriorGroup) continue;
            const hit = tryPopPresentBalloon(this.balloonState, c.burst.position, 7);
            if (hit.popped) { popRes = hit; break; }
          }
        }
        if (!popRes) {
          // V_21: stand in the ring under it for a second.
          const hold = stepBalloonGroundHold(this.balloonState, {
            x: this.player.x, y: this.player.y, z: this.player.z,
            inVehicle: Boolean(this.inCar || this.ridingCar),
          }, dt);
          this.balloonState = hold.state;
          if (hold.popped) popRes = hold;
          const hb = this.balloonState.balloon;
          if (!popRes && hb && hb.id !== this._balloonHintId
            && Math.hypot(hb.x - this.player.x, hb.z - this.player.z) < 16) {
            this._balloonHintId = hb.id;
            this.cb.onToast?.('🎈 Đứng vào vòng hồng dưới bóng bay 1 giây để mở quà!');
          }
        }
        if (!popRes && (this.player.y || 0) > 2.4) {
          const hit = tryPopPresentBalloon(
            this.balloonState,
            { x: this.player.x, y: (this.player.y || 0) + 1.2, z: this.player.z },
            4.8,
          );
          if (hit.popped) popRes = hit;
        }
        if (popRes?.popped) {
          this.balloonState = popRes.state;
          this.cash = earnCash(this.cash, popRes.reward);
          saveJSON('w3d-cash', this.cash);
          this.note('balloons');
          this.collection = recordBalloonPop(this.collection).state;
          this._saveCollection();
          audio.play('confetti');
          audio.play('pickup');
          this._petHeartSeq += 1;
          this._showLocalBubble(`🎈 +💵 ${popRes.reward}!`);
          this.cb.onToast?.(`🎁 Mở được Bóng Bay Quà Tặng! +💵 ${popRes.reward}!`);
          this._emitHud();
        }
      }

      for (const spot of FAST_TRAVEL_SPOTS) {
        if (this.collection.landmarks.includes(spot.id)) continue;
        if (Math.hypot(this.player.x - spot.x, this.player.z - spot.z) <= 16) {
          const visitRes = recordLandmarkVisit(this.collection, spot.id);
          if (visitRes.isNew) {
            this.collection = visitRes.state;
            this._saveCollection();
            audio.play('wishChime');
            this.cb.onToast?.(`🗺️ Khám phá địa danh mới: ${spot.name} (${visitRes.landmarksVisited}/${FAST_TRAVEL_SPOTS.length})!`);
          }
          break;
        }
      }
    }

    this._petPos = stepPetFollow(
      this._petPos,
      this.player,
      this.player.yaw,
      dt,
      Boolean(this.inCar || this.ridingCar || this.ridingPeerId || this.activeRide || this.activeDoorBuilding),
      {
        carry: this.player.parachute ? 'chute' : (this.player.swimming ? 'swim' : null),
        groundAt: (x, z) => getGroundHeight(x, this.player.y || 0, z, PLATFORMS),
      },
    );

    this.activitiesSys?.update?.(dt, this.elapsed, {
      timeMode: stepPal.mode,
      indoors: Boolean(this.activeDoorBuilding),
      fishing: this.fishingState,
      playerPos: this.player,
      playerYaw: this.player.yaw,
      inVehicle: Boolean(this.inCar || this.ridingCar || this.ridingPeerId || this.activeRide),
      critters: this.critters,
      activeRide: this.activeRide ? { id: this.activeRide.id, elapsed: this.activeRide.elapsed } : null,
      presentBalloon: this.balloonState,
      petId: this.petId,
      petPos: this._petPos,
      petHeartSeq: this._petHeartSeq,
      fireworkSalvoSeq: this._fireworkSalvoSeq,
      fireworkOrigin: this._fireworkOrigin,
    });
  }

  /** V_47 (from _step) 8. Ambient World Animations (Roller Coaster, Observatory, Ferris Wheel, Cruise Ship) */
  _stepAmbient(dt) {
    this.wanted = stepWanted(this.wanted, dt);
    this.combat?.step(dt);
    this.wrecks?.step(dt);
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    if (this.ferris) this.ferris.wheel.rotation.z = this.elapsed * 0.22;
    if (this.rollerCoaster) this.rollerCoaster.update(this.elapsed);
    if (this.observatory) this.observatory.update(this.elapsed);
    if (this.cruiseShip) this.cruiseShip.position.y = 0.1 + Math.sin(this.elapsed * 1.4) * 0.18;
    if (this._vietnamJunkBoats) {
      for (const jb of this._vietnamJunkBoats) {
        jb.mesh.position.y = jb.baseY + Math.sin(this.elapsed * 1.3 + jb.phase) * 0.16;
        jb.mesh.rotation.z = Math.sin(this.elapsed * 0.9 + jb.phase) * 0.03;
      }
    }
    if (this._vietnamLanterns) {
      for (const fl of this._vietnamLanterns) {
        fl.mesh.position.y = fl.baseY + Math.sin(this.elapsed * 2.0 + fl.phase) * 0.05;
        fl.mesh.position.z = fl.baseZ + Math.sin(this.elapsed * 0.7 + fl.phase) * 0.45;
      }
    }
  }

  /** V_67 (from _step): smooth regional atmosphere lerp, arrival banner, audio motif & beacons. */
  _stepRegions(dt) {
    const refPos = this.getWorldAnchorPos();
    const district = this.activeDoorBuilding
      ? getDistrictAt(this.activeDoorBuilding.x, this.activeDoorBuilding.z)
      : getDistrictAt(refPos.x, refPos.z);
    const dId = district?.id || 'trung-tam';

    // 1. Advance smooth sky/fog/light blend across region borders
    this._regionMix = stepRegionMix(this._regionMix, dId, dt);
    const qStep = Math.round(this._regionMix.t * 16);
    const nextQKey = `${this._regionMix.fromId}>${this._regionMix.toId}:${qStep}`;
    if (nextQKey !== this._lastRegionQuantKey) {
      this._applyTimeOfDay();
    }

    // 2. Sync regional music motif immediately on district switch
    if (dId !== this._lastRegionAudioId) {
      this._lastRegionAudioId = dId;
      audio.setRegionTheme(dId);
    }

    // 3. Debounced region arrival banner + synthesized arrival chime
    const bannerRes = stepRegionBanner(this._regionBannerState, dId, this.elapsed, {
      indoors: Boolean(this.activeDoorBuilding),
    });
    this._regionBannerState = bannerRes.state;
    if (bannerRes.trigger) {
      audio.playRegionChime(dId);
      this.cb.onRegionEnter?.({
        ...bannerRes.trigger,
        unlockedCount: this.unlockedBeacons.size,
        totalBeacons: REGION_BEACONS.length,
      });
    }

    // 4. Animate all 16 Waypoint / Protocol Beacons (3 draw calls total)
    this._regionsSys?.updateBeacons?.(this.elapsed, this.unlockedBeacons, this._reducedMotion);
  }

  /** V_67: Activate the nearest Waypoint / Protocol Beacon within interaction range. */
  activateNearbyBeacon() {
    if (this.activeDoorBuilding || this.inCar || this.ridingCar || this.activeRide || this._deadLock?.()) return false;
    const beacon = findNearestBeacon(this.player.x, this.player.z);
    if (!beacon) return false;
    const res = activateRegionBeacon([...this.unlockedBeacons], beacon.id);
    if (!res.isNew) {
      this.cb.onToast?.(`⚡ Trụ ${beacon.name} đã kết nối (${res.count}/${res.total}) • Mở điện thoại (P) > Map để dịch chuyển!`);
      return false;
    }
    this.unlockedBeacons = new Set(res.unlocked);
    saveJSON('w3d-beacons', res.unlocked);
    this.cash = earnCash(this.cash, res.reward);
    saveJSON('w3d-cash', this.cash);
    this._regionsSys?.syncBeaconColors?.(this.unlockedBeacons);
    this._regionsSys?.updateBeacons?.(this.elapsed, this.unlockedBeacons, this._reducedMotion);

    const ft = FAST_TRAVEL_SPOTS.find((s) => s.district === beacon.district);
    if (ft && !this.collection.landmarks.includes(ft.id)) {
      const visitRes = recordLandmarkVisit(this.collection, ft.id);
      if (visitRes.isNew) {
        this.collection = visitRes.state;
        this._saveCollection();
      }
    }
    audio.playRegionChime(beacon.district);
    audio.play('pickup');
    this.shake?.(0.28);
    this._showLocalBubble(`⚡ +💵 ${res.reward}!`);
    this.cb.onToast?.(`⚡ Kích hoạt Trụ ${beacon.name}! (+💵 ${res.reward} • ${res.count}/${res.total}) • Giờ có thể dịch chuyển tới đây`);
    this._emitHud();
    return true;
  }

  /** V_47 (from _step) 9. Co-Op Network Tick (multi-seat, interiors, accessories, driven vehicle state + Nitro/Drift flags!) */
  /** V_56: connected as a guest (the host runs the shared world). */
  _isGuest() { return Boolean(this.mp?.connected && !this.mp.isHost); }

  /** V_56: who owns a car here: 'me', or the id of the player (or host) who does. */
  _carOwner(car) {
    const mp = this.mp;
    return carOwner(car, { connected: Boolean(mp?.connected), isHost: Boolean(mp?.isHost), myId: mp?.myId, hostId: mp?.hostId, iDrive: car === this.inCar });
  }

  _ownsCar(car) { return this._carOwner(car) === 'me'; }

  /** V_56 (guest): the host's rows for the cars near me. */
  _applyCarRows(rows, lt, full = false) {
    if (!this._isGuest()) return;
    if (lt != null) this._lightOffset = lightOffset(lt, this.elapsed);
    if (!this._carById) this._carById = new Map(this.cars.map((c) => [c.id, c]));
    for (const row of rows) {
      const car = this._carById.get(row.id);
      if (!car || car === this.inCar || car.remoteDriverId) continue;
      if (!car.net || Math.hypot(row.x - car.x, row.z - car.z) > CAR_SYNC.snapM) {
        Object.assign(car, { x: row.x, y: row.y, z: row.z, yaw: row.yaw });
      }
      car.net = { x: row.x, y: row.y, z: row.z, yaw: row.yaw, speed: row.speed, at: this.elapsed,
        track: trackRemote(car.net?.track || null, { x: row.x, y: row.y, z: row.z, yaw: row.yaw, speed: row.speed }, this.elapsed) };
      this.wrecks?.applyOwnerWreck(car, row);
      if (row.npc && !car.npcDriver && car.wk?.state === 'ok') this._seatNpcDriver(car);
      else if (!row.npc && car.npcDriver) this._ejectNpcDriver(car, { silent: true });
    }
    // A full packet lists every damaged car: one we still show damaged but it no longer lists was
    // respawned or repaired while we were too far for its rows. It goes back home (not to a stale row).
    if (full) {
      const listed = new Set(rows.map((r) => r.id));
      for (const car of staleDamaged(this.cars, listed, { ownsCar: (c) => this._ownsCar(c) || c === this.inCar })) {
        car.net = null;
        this.wrecks?.applyOwnerWreck(car, { state: 'ok', hp: car.wk.max, fuse: 0 });
      }
    }
  }

  /** V_56: someone sent damage for a car. Apply it if I own it; the host passes on what it does not own. */
  _onCarDmg(d, from) {
    const car = (this._carById ||= new Map(this.cars.map((c) => [c.id, c]))).get(d.car);
    if (!car) return;
    const owner = this._carOwner(car);
    if (owner === 'me') this.wrecks?.damageCar(car, d.n, { remote: true });
    else if (this.mp?.isHost && owner !== from) this.mp.sendCarDmg(car.id, d.n, owner);
  }

  /** V_56: the host gave this car to the friend who got there first. */
  _onSeatDeny(carId) {
    if (this.inCar?.id !== carId) return;
    this.toggleVehicle?.();
    this.cb.onToast?.('🚗 Bạn chơi đã lái xe này trước rồi.');
  }

  _stepNetwork(dt) {
    if (!this.mp?.connected) return; // V_62: solo play builds no state packet (mp.tick drops it anyway)
    const activeVeh = this.inCar || this.ridingCar;
    const mySeatIndex = this.inCar ? 0 : (this.ridingCar ? this.ridingSeatIndex : null);
    this.mp.tick(dt, {
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      moving: this.player.moving,
      skin: this.skin?.id || 'bale',
      accessory: this.accessory,
      inCarId: activeVeh?.id || null,
      seatIndex: mySeatIndex,
      interiorId: this._roomId(),
      carX: this.inCar ? this.inCar.x : null,
      carY: this.inCar ? (this.inCar.y || 0) : null,
      carZ: this.inCar ? this.inCar.z : null,
      carYaw: this.inCar ? this.inCar.yaw : null,
      carSpeed: this.inCar ? this.inCar.speed : 0,
      carColor: this.inCar?.customColor || null,
      // V_56: I drive it, so I own its engine: everyone else's copy follows these.
      carHp: this.inCar?.wk ? Math.round(this.inCar.wk.hp) : null,
      carSt: this.inCar?.wk ? this.inCar.wk.state : null,
      carFuse: this.inCar?.wk ? Math.round(this.inCar.wk.fuse * 100) / 100 : null,
      boosting: Boolean(this.inCar?.boosting) || this.roads.boosting, // V_82: a friend sees the push too
      drifting: Boolean(this.inCar?.drifting),
      parachute: Boolean(this.player.parachute) && !activeVeh,
      swimming: Boolean(this.player.swimming) && !activeVeh,
      roomPose: this.roomSeat ? this.roomSeat.spot.type : null,
      shot: this.photo.shown, // V_107: my pose in photo mode
      wpn: this.combat?.gunFor || null,
      dead: Boolean(this.combat?.dead),
      stars: this.wanted?.stars || 0, // V_58
    }, {
      timePhase: this.timePhase,
      // V_58: the host's shared world (weather, street event; the ball rides in the npcs rows).
      wx: packWeather(this.weatherState),
      ev: packEvent(this.streetEventState.activeEvent),
    });
  }

  /** V_47 (from _step) 10. Mèowami Camera Follow (Normal / Wide / Scenic / First-Person / Lookback / Scenic Ride / Photo Orbit) + Outside Vista + Weather! */
  /**
   * V_62: hide café canopies that stand between the camera and the player (the camera only
   * slides in front of buildings). Restores every canopy that no longer blocks.
   */
  _stepViewFade() {
    const faded = this._viewFaded || (this._viewFaded = new Set());
    const hits = this._viewFadeHits || (this._viewFadeHits = []);
    hits.length = 0;
    const fp = this.cameraMode === 'firstperson' || this.combat?.scoped;
    if (!fp && !this.activeDoorBuilding && !this.activeRide) {
      const v = this.inCar || this.ridingCar;
      const fx = v ? v.x : this.player.x;
      const fz = v ? v.z : this.player.z;
      const fy = (v ? v.y || 0 : this.player.y || 0) + 1.2;
      const f = this._viewFadeFocus || (this._viewFadeFocus = { x: 0, y: 0, z: 0 });
      f.x = fx; f.y = fy; f.z = fz;
      viewBlockingProps(this.camera.position, f, this.propGrid, undefined, hits);
    }
    for (const it of faded) {
      if (hits.includes(it)) continue;
      const part = it.obj?.userData?.viewFade;
      if (part) part.visible = true;
      faded.delete(it);
    }
    for (const it of hits) {
      const part = it.obj?.userData?.viewFade;
      if (!part || faded.has(it)) continue;
      part.visible = false;
      faded.add(it);
    }
  }

  _stepCamera(dt) {
    this._syncScopeView();
    this._syncLocalPlayerVisibility();
    if (this.home.edit >= 0 && this.activeDoorBuilding) this.home.camera(this.camera, dt); // V_116
    else if (this.activeRide && !this.photoMode) {
      const elapsedForRide = (this.activeRide.id === 'ferris' || this.activeRide.id === 'coaster')
        ? this.elapsed
        : this.activeRide.elapsed;
      const pose = computeRidePose(
        this.activeRide.id,
        elapsedForRide,
        this.activeRide.viewYaw,
        this.activeRide.viewPitch,
      );
      this._lastRidePose = pose;
      this._camTarget.set(pose.camPos.x, pose.camPos.y, pose.camPos.z);
      this.camera.position.lerp(this._camTarget, Math.min(1, dt * 14));
      this.camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);

      const targetFov = pose.fov ?? this.baseFov;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }
    } else {
      const indoors = !!this.activeDoorBuilding || (!this.inCar && !this.ridingCar && !!findInteriorBuilding(this.player.x, this.player.z, this.player.y));
      const camVeh = this.inCar || this.ridingCar;
      // V_53: a vehicle camera never looks up from below (on foot it may): snap back on boarding.
      if (camVeh && this.cameraMode !== 'firstperson' && !this.photoMode) {
        const vLim = cameraPitchLimits(this.cameraMode, false, { vehicle: true });
        if (this.cameraPitch < vLim.min) this.cameraPitch = vLim.min;
      }
      const orbitFocus = (this.photoMode && this.activeRide && this._lastRidePose)
        ? this._lastRidePose.seatPos
        : this.player;
      const rig = computeCameraRig({
        photoMode: this.photoMode, photoDist: this.photoOrbitDist, indoors,
        mode: this.cameraMode, vehicleKind: camVeh?.kind || null, pitch: this.cameraPitch,
        zoom: this.cameraZoom, focusY: orbitFocus.y || 0,
        swimming: orbitFocus === this.player && Boolean(this.player.swimming),
      });
      if (this.photoMode) rig.targetY += this.photo.high; // V_107
      // V_44: speed feel: a driven land car or boat widens the view and pulls back near top speed.
      const feelVeh = this.inCar && this.inCar.kind !== 'heli' && this.inCar.kind !== 'plane'
        && !this.photoMode && this.cameraMode !== 'firstperson' && !this.combat?.scoped ? this.inCar : null;
      this._speedFeel = feelVeh
        ? speedFeel(feelVeh.speed, feelVeh.maxSpeed, { boosting: Boolean(feelVeh.boosting) || this.roads.boosting, reducedMotion: this.comfort.shake !== 'full' })
        : null;
      const pitch = rig.pitch;
      // V_51: over the shoulder while a weapon is in hand on foot, so the centre crosshair clears
      // the player's head (shots follow the crosshair). Eases in and out; never into a wall.
      const armed = orbitFocus === this.player && !indoors && !this.photoMode && this.cameraMode !== 'firstperson' && Boolean(this.combat?.armedOnFoot);
      this._shoulderK = (this._shoulderK || 0) + ((armed ? 1 : 0) - (this._shoulderK || 0)) * Math.min(1, dt * 8);
      let sh = shoulderOffset(this.cameraYaw, this._shoulderK);
      if (sh && isPointInsideBuilding(orbitFocus.x + sh.x, rig.targetY + sh.y, orbitFocus.z + sh.z)) sh = null;
      const focus = sh ? { x: orbitFocus.x + sh.x, y: orbitFocus.y, z: orbitFocus.z + sh.z } : orbitFocus;
      const camTargetY = rig.targetY + (sh ? sh.y : 0);
      // V_53: looking up slides the camera in toward the player so it stays above their floor.
      // V_89: a turn of the view shows in this frame. Only the point the camera hangs on runs after the player, and
      // the distance eases. Rooms and photos keep the old ease of the whole camera.
      const free = !this.photoMode && !this.activeDoorBuilding;
      if (!free || !this._camAt) this._camRest(focus, camTargetY, rig.dist);
      else {
        chase(this._camAt, { x: focus.x, y: camTargetY, z: focus.z }, camVeh ? FOLLOW.ride : FOLLOW.walk, dt);
        this._camDist += (rig.dist - this._camDist) * ease(FOLLOW.dist, dt);
      }
      const hang = this._camAt;
      const camDist = lowPitchDist(this._camDist + (this._speedFeel?.dist || 0), pitch, camTargetY, orbitFocus.y || 0);

      let ahead = 0;
      let desiredX = hang.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * camDist;
      let desiredY = Math.max(0.8, hang.y + Math.sin(pitch) * camDist);
      let desiredZ = hang.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * camDist;
      if (this.activeDoorBuilding) {
        // V_63: the player's body never hides the worker: slide the camera to one side of them.
        const npc = this.interiorState?.worker ? this.interiorState.npcPos : null;
        const view = npc && !this.photoMode ? roomViewClear({ x: desiredX, z: desiredZ }, focus, npc, { prefer: this._roomViewSign }) : null;
        if (view) { desiredX = view.x; desiredZ = view.z; }
        this._roomViewSign = view?.sign || 0;
        desiredX = Math.max(-(ROOM.halfW - 1.0), Math.min(ROOM.halfW - 1.0, desiredX));
        desiredY = Math.max(1.4, Math.min(INDOOR_CAMERA.maxY, desiredY));
        desiredZ = Math.max(-(ROOM.halfD - 1.0), Math.min(ROOM.halfD - 0.9, desiredZ));
      } else if (!this.photoMode && !indoors && camDist > 2) {
        // Keep the camera out of walls: slide it in front of the first building in the way.
        const from = { x: focus.x, y: camTargetY, z: focus.z };
        const way = clearWay(from, { x: desiredX, y: desiredY, z: desiredZ }, isPointInsideBuilding);
        const frac = this._camClear = easeClear(this._camClear ?? 1, way, dt);
        if (frac < 1) {
          desiredX = focus.x + (desiredX - focus.x) * frac;
          // Lift as the camera slides in: it peeks over the shoulder, and right at a wall it looks ahead from above the head.
          desiredY = camTargetY + (desiredY - camTargetY) * frac + (1 - frac) * 0.7 + (ahead = Math.max(0, 0.4 - frac)) * 4;
          desiredZ = focus.z + (desiredZ - focus.z) * frac;
        }
      }
      if (this.combat?.scoped && !this.photoMode && this.cameraMode !== 'firstperson') {
        // V_24 fallback (V_30 scopes through first person): the camera sits at the eyes and looks where the third-person camera looked.
        const eyeY = (this.player.y || 0) + 1.62;
        this.camera.position.set(this.player.x, eyeY, this.player.z);
        const fx = -Math.sin(this.cameraYaw) * Math.cos(pitch);
        const fz = -Math.cos(this.cameraYaw) * Math.cos(pitch);
        this.camera.lookAt(this.player.x + fx * 10, eyeY + (camTargetY - desiredY) / Math.max(1, camDist) * 10, this.player.z + fz * 10);
      } else if (!this._applyFirstPersonCamera(orbitFocus, camTargetY)) {
        this._camTarget.set(desiredX, desiredY, desiredZ);
        if (free) this.camera.position.copy(this._camTarget);
        else this.camera.position.lerp(this._camTarget, ease(this.photoMode ? 12 : 8, dt));
        this.camera.lookAt(focus.x - Math.sin(this.cameraYaw) * ahead * 14, camTargetY, focus.z - Math.cos(this.cameraYaw) * ahead * 14);
      }

      // Smooth Nitro & Camera FOV kick (baseFov -> baseFov + 8 during boost!)
      const narrowRoom = indoors && this.camera.aspect < 0.78 && this.cameraMode !== 'firstperson';
      const targetFov = this.combat?.scoped
        ? this.baseFov / this.combat.scopeZoom
        : this._speedFeel
        ? this.baseFov + (this.cameraMode === 'wide' || this.cameraMode === 'scenic' ? 4 : 0) + this._speedFeel.fov
        : this.inCar?.boosting
        ? this.baseFov + 8
        : narrowRoom
          ? this.baseFov + INDOOR_CAMERA.portraitFovBoost
          : (this.cameraMode === 'wide' || this.cameraMode === 'scenic' ? this.baseFov + 4 : this.baseFov);
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }
    }

    this.festival.frame(this.camera, dt); // V_99
    this.tet.frame(this.camera, dt); // V_112
    this.range.frame(this.camera);
    this._stepViewFade();
    this._stepLuckyCats(dt);
    const skidCar = this.inCar && this.inCar.kind !== 'heli' && this.inCar.kind !== 'plane' && this.inCar.kind !== 'boat' ? this.inCar : null;
    this._stepSkidMarks(dt, skidCar);
    if (this.parachuteMesh) {
      const chute = Boolean(this.player.parachute) && !this.inCar && !this.ridingCar;
      this.parachuteMesh.visible = chute;
      if (chute) {
        this.parachuteMesh.position.set(this.player.x, (this.player.y || 0) + PARACHUTE_SHAPE.handY, this.player.z);
        this.parachuteMesh.rotation.y = this.player.yaw || 0;
        this.parachuteMesh.rotation.z = Math.sin(this.elapsed * 1.7) * 0.06;
        // The canopy breathes a little, like air filling the cloth.
        const breathe = 1 + Math.sin(this.elapsed * 2.3) * 0.035;
        this.parachuteMesh.userData.canopy?.scale.set(1, breathe, 1);
      }
    }

    const wAnchor = (this.activeRide && this._lastRidePose) ? this._lastRidePose.camPos : this.player;
    this.weatherSys?.update?.(dt, this.elapsed, {
      indoors: Boolean(this.activeDoorBuilding),
      anchorX: wAnchor.x,
      anchorY: wAnchor.y || 0,
      anchorZ: wAnchor.z,
      nightFactor: this.nightFactor,
      weather: this.weatherState.active,
      reducedMotion: this._reducedMotion,
      regionMoteRgb: this._lastRegionMoteRgb,
    });

    this.outsideVista?.update?.(dt, this.elapsed, {
      camera: this.camera,
      timePhase: this.timePhase,
      rainbowAlpha: this._lastAtmos?.rainbowAlpha ?? 0,
      reducedMotion: this._reducedMotion,
    });

    // Distance LOD toggle for all 180 buildings (throttled ~5 Hz)
    // V_88: one part of the check a frame, so no frame pays for all of it.
    this._lodTick += dt;
    if (!this._lodPart && this._lodTick >= 0.18) { this._lodTick = 0; this._lodPart = 1; }
    if (this._lodPart) {
      const part = this._lodPart;
      this._lodPart = (part + 1) % 5;
      if (part === 1) this._updateBuildingLod(false);
      else if (part === 2) this._updateDetailCull();
      else if (part === 3) this._updateInkCull();
      else { this.cityBatch?.queueStill(); this._checkSleepers(); }
    }
    this.houses.step();

    // Keep shadow frustum snapped cleanly around the player across the 705m city
    const sx = Math.round(this.player.x / 8) * 8;
    const sz = Math.round(this.player.z / 8) * 8;
    const sunKey = `${sx}|${sz}`;
    if (sunKey !== this._lastSunSnap) {
      this._lastSunSnap = sunKey;
      this.sunLight.position.set(sx + 90, 140, sz + 70);
      this.sunLight.target.position.set(sx, 0, sz);
      this.sunLight.target.updateMatrixWorld();
    }
  }

  /** V_47 (from _step) 11. HUD (~8.3 Hz) & Minimap Refresh (~15 Hz) */
  _stepHud(dt) {
    this.hudTick += dt;
    if (this.hudTick >= 0.12) {
      this.hudTick = 0;
      // A menu or dialog opened over the view: give the mouse back so it can click.
      if (document.pointerLockElement === this.canvas
        && document.querySelector('#screen-3d .w3d-overlay-open, #w3d-phone:not([hidden]), #w3d-toy-wheel:not([hidden]), dialog[open]')) {
        this._releaseMouseLook();
      }
      this._emitHud();
    }
    this._mapTick += dt;
    if (this._mapTick >= 0.066) {
      this._mapTick = 0;
      this._drawMap(this.minimap);
      if (this.fullMapCanvas) this._drawMap(this.fullMapCanvas);
    }
  }

  _triggerWanted() {
    if (this.comfort.calm || this.party.on) return; // V_78: calm mode has no police. V_98: neither has a party game
    this.wanted = addWantedStar(this.wanted, WANTED_MAX); // V_59: up to 5 stars
    if (this.sirenCooldown <= 0) {
      audio.play('siren');
      this.sirenCooldown = 3.5;
    }
    this._emitHud();
  }

  _emitHud() {
    const onFoot = !this.inCar && !this.ridingCar && !this.ridingPeerId;
    const nearCar = (onFoot && !this.activeDoorBuilding)
      ? findNearestCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y)
      : null;

    let nearPeerCar = null;
    if (onFoot && !this.activeDoorBuilding) {
      const peer = this._findNearestDrivingPeer();
      if (peer) {
        nearPeerCar = peer.name;
      } else {
        const boardable = findNearestBoardableCar(this.player.x, this.player.z, this.cars, PLAYER_RULES.enterCarRadius, this.player.y);
        if (boardable && boardable.seatsState?.[0] != null) {
          nearPeerCar = boardable.name;
        }
      }
    }

    let nearShop = null;
    if (onFoot) {
      if (this.activeDoorBuilding && this.interiorState) {
        const npcPos = this.interiorState.npcPos || { x: 0, z: -2.0 };
        if (Math.hypot(this.player.x - npcPos.x, this.player.z - npcPos.z) <= 3.8) {
          nearShop = getBuildingInteraction(this.activeDoorBuilding.id);
        }
      } else if (this.nearVendor()) {
        const v = this.nearVendor();
        if (this._vendorHud?.vendorKind !== v.kind) this._vendorHud = this.vendorInteraction(v);
        nearShop = this._vendorHud;
      } else {
        this._vendorHud = null;
        const s = findNearestShop(this.player.x, this.player.z, this.player.y);
        if (s) nearShop = getBuildingInteraction(s.id) || s;
      }
    }

    const nearDoor = (onFoot && !this.activeDoorBuilding)
      ? this.home.door(findNearestDoorBuilding(this.player.x, this.player.z, this.player.y))
      : null;

    const nearRide = (onFoot && !this.activeDoorBuilding && !this.activeRide)
      ? findNearestScenicRide(this.player.x, this.player.z, this.player.y || 0)
      : null;

    const nearFishingSpot = (onFoot && !this.activeDoorBuilding && !this.activeRide)
      ? findNearestFishingSpot(this.player.x, this.player.z, this.player.y || 0)
      : null;

    const nearCritter = (onFoot && !this.activeDoorBuilding && !this.activeRide)
      ? findNearestCritter(this.player.x, this.player.z, this.player.y || 0, this.critters)
      : null;

    const nearFireworkStand = (onFoot && !this.activeDoorBuilding && !this.activeRide
      && Math.abs((this.player.y || 0) - (FIREWORK_STAND_POS.y || 0)) <= 4.0
      && Math.hypot(this.player.x - FIREWORK_STAND_POS.x, this.player.z - FIREWORK_STAND_POS.z) <= 4.5)
      ? FIREWORK_STAND_POS
      : null;

    const nearKiosk = (onFoot && !this.activeDoorBuilding && !nearShop && !nearDoor)
      ? this.findNearestKiosk(this.player.x, this.player.z, this.player.y)
      : null;

    const nearInteriorExit = Boolean(
      this.activeDoorBuilding && this.interiorState && this.player.z >= (this.interiorState.exitPos?.z ?? 5.4) - 1.5,
    );

    const activeVeh = this.inCar || this.ridingCar;
    const hasOpenPassSeat = Boolean(this.inCar && this.inCar.seatsState?.some((occ, idx) => idx >= 1 && occ == null));
    const nearNpcObj = hasOpenPassSeat ? this._findNearestNpcForRide() : null;
    const nearNpcForRide = nearNpcObj ? { name: nearNpcObj.name, line: nearNpcObj.line } : null;

    const passengerCount = activeVeh
      ? activeVeh.seatsState.filter((occ, idx) => idx >= 1 && occ != null).length
      : 0;
    const seatCount = activeVeh ? (activeVeh.seatCount || activeVeh.seatsState?.length || 2) : 0;

    const refPos = this.getWorldAnchorPos();
    const district = this.activeDoorBuilding
      ? getDistrictAt(this.activeDoorBuilding.x, this.activeDoorBuilding.z)
      : getDistrictAt(this.player.x, this.player.z);

    const activeEvt = this.streetEventState?.activeEvent || null;
    const streetEvent = activeEvt
      ? {
          id: activeEvt.id,
          type: activeEvt.type,
          title: activeEvt.title,
          icon: activeEvt.emoji,
          landmark: activeEvt.landmark,
          distance: Math.round(Math.hypot(activeEvt.x - refPos.x, activeEvt.z - refPos.z)),
          arrow: compassArrow(activeEvt.x - refPos.x, activeEvt.z - refPos.z),
          timeLeft: Math.max(0, activeEvt.timeLeft),
          progress: Math.min(1, (activeEvt.progress || 0) / (activeEvt.targetProgress || 1)),
        }
      : null;

    const activeToyId = this.toyState?.activeId || 'confetti';
    const activeToyObj = this.toyItem(activeToyId);
    const rawCd = this.toyState?.cooldowns?.[activeToyId] || 0;
    const maxCd = activeToyObj?.cooldown || 1;

    const pal = getTimeOfDayPalette(this.timePhase);
    const atmos = this._lastAtmos || getWeatherAtmosphere(this.weatherState, pal);

    this.cb.onHud?.({
      luckyCats: this.luckyCats
        ? { found: this.luckyCats.found.size, total: this.luckyCats.total, radar: this._luckyRadar ?? null }
        : null,
      collected: this.prizes.filter((p) => p.collected).length,
      total: this.prizes.length,
      cash: this.cash,
      wanted: this.wanted.stars,
      combat: this.combat?.hud() || null,
      inCar: this.inCar ? this.inCar.name : null,
      vehicleKind: activeVeh ? activeVeh.kind : null,
      ridingPeer: this.ridingPeerId ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi') : null,
      ridingCar: this.ridingCar ? this.ridingCar.name : null,
      nearCar: nearCar ? nearCar.name : null,
      bus: this.bus.hud(),
      buffalo: this.animals.hud(),
      festival: this.festival.hud() || this.tet.hud(), // V_96, V_112
      range: this.range.hud(), // V_101
      neighbour: this.neighbours.hud(), // V_102
      story: this.stories.hud(), // V_104
      rescue: this.rescue.hud(), // V_97
      nearPeerCar,
      nearShop,
      nearDoor,
      doorLocked: doorLocked(this.wanted?.stars), // V_61
      boarding: this._boarding ? { jack: this._boarding.jack, p: boardingProgress(this._boarding) } : null, // V_61
      nearKiosk,
      nearRide,
      nearFishingSpot,
      nearCritter,
      nearFireworkStand,
      activeAccessory: this.accessory,
      activeInterior: this.activeDoorBuilding
        ? { id: this.activeDoorBuilding.id, label: this.home.at ? this.home.name() : this.activeDoorBuilding.label, theme: this.activeDoorBuilding.roomTheme }
        : null,
      nearInteriorExit,
      // V_21: room actions
      nearRoomSpot: (this.inCar || this.ridingCar || this.ridingPeerId || this.activeRide || this.fishingState.phase !== 'idle')
        ? null
        : this.home.hud(this._nearRoomSpot) || spotHud(this._nearRoomSpot, this.interiorState?.layout?.kind),
      roomSeated: this.roomSeat ? (this.tables.seat && !this.party.on ? 'table' : this.roomSeat.spot.type) : null,
      nearNpcForRide,
      passengerCount,
      seatCount,
      speedKmh: activeVeh ? Math.round(Math.abs(activeVeh.speed) * 3.6) : 0,
      nitro: Math.round(this.inCar ? (this.inCar.nitro ?? 100) : 100),
      boosting: Boolean(this.inCar?.boosting),
      drifting: Boolean(this.inCar?.drifting),
      activeToy: activeToyId,
      activeToyIcon: activeToyObj.icon,
      toyCooldown: Number(rawCd.toFixed(1)),
      toyCooldownRatio: Math.max(0, Math.min(1, rawCd / maxCd)),
      steerMode: this.steerMode,
      photoMode: this.photoMode,
      cameraMode: this.cameraMode,
      streetEvent,
      timeLabel: pal.label,
      weather: {
        mode: this.weatherState.mode,
        active: this.weatherState.active,
        icon: atmos.weatherIcon,
        label: atmos.weatherLabel,
        rainbowActive: atmos.rainbowAlpha > 0.35,
      },
      nowPlaying: audio.getNowPlayingLabel(),
      fishing: {
        phase: this.fishingState.phase,
        spotId: this.fishingState.spot?.id || null,
        spotName: this.fishingState.spot?.name || '',
      },
      activeRide: this.activeRide
        ? { id: this.activeRide.id, name: this.activeRide.ride.name, emoji: this.activeRide.ride.emoji }
        : null,
      petId: this.petId,
      collection: getCollectionSummary(this.collection),
      district: district ? {
        ...district,
        code: getRegionTheme(district.id).code,
        accent: getRegionTheme(district.id).accent,
        badgeBg: getRegionTheme(district.id).badgeBg,
        badgeFg: getRegionTheme(district.id).badgeFg,
      } : null,
      nearBeacon: (() => {
        if (!onFoot || this.activeDoorBuilding || this.activeRide) return null;
        const nb = findNearestBeacon(this.player.x, this.player.z);
        return nb ? { id: nb.id, name: nb.name, district: nb.district, unlocked: this.unlockedBeacons.has(nb.id) } : null;
      })(),
      beaconsUnlocked: this.unlockedBeacons.size,
      beaconsTotal: REGION_BEACONS.length,
      peersCount: this.remotePlayers.size,
      peers: [...this.remotePlayers.values()].map((rp) => ({ id: rp.id, name: rp.name || 'Bạn chơi' })),
      mpRoom: Boolean(this.mp?.connected), mpHost: Boolean(this.mp?.isHost), pvp: Boolean(this.mp?.pvp),
      hints: getPrizeHints(refPos.x, refPos.z, this.prizes),
      tasks: this.getTaskSnapshot(),
      goal: this._goalForHud(refPos),
    });
  }

  _goalForHud(refPos) {
    if (this.activeDoorBuilding || this.activeRide || this.photoMode) return null;
    const gate = this.party.nextGate() || this.roads.nextGate() || this.challenges.nextGate();
    if ((this.party.on || this.range?.on) && !gate) return null; // V_98: in a game nothing else asks for your eyes
    const goal = gate
      ? { kind: 'trial', emoji: '⏱️', x: gate.x, z: gate.z }
      : this.pin || this._ringPlace
      ? { kind: 'pin', emoji: '📍', x: (this.pin || this._ringPlace).x, z: (this.pin || this._ringPlace).z }
      : this._jobGoal()
      ? { kind: 'task', emoji: '🚏', ...this._jobGoal() }
      : pickGoal(this.prizes, this.taskState.activeTask, refPos.x, refPos.z);
    if (!goal) return null;
    const dx = goal.x - refPos.x;
    const dz = goal.z - refPos.z;
    return {
      kind: goal.kind,
      emoji: goal.emoji,
      dist: Math.round(Math.hypot(dx, dz)),
      bearing: Math.round(goalBearingDeg(dx, dz, this.cameraYaw)),
    };
  }

  _getStaticMapBase(W, H) {
    if (!this._mapBaseCache) this._mapBaseCache = new Map();
    const key = `${W}x${H}`;
    if (this._mapBaseCache.has(key)) return this._mapBaseCache.get(key);

    const base = document.createElement('canvas');
    base.width = W;
    base.height = H;
    const g = base.getContext('2d');
    const scale = W / MAP_FRAME.span;
    const mx = (wx) => (wx + MAP_FRAME.ox) * scale;
    const mz = (wz) => (wz + MAP_FRAME.oz) * scale;

    // Ocean base
    g.fillStyle = '#56ccf2';
    g.fillRect(0, 0, W, H);

    // Mainland Grass
    g.fillStyle = '#9be077';
    g.fillRect(mx(WORLD.minX), mz(WORLD.minZ), (WORLD.beachStartX - WORLD.minX) * scale, (WORLD.maxZ - WORLD.minZ) * scale);

    // V_67: Subtle regional biome tint & dashed sector border for all 16 districts
    g.save();
    g.setLineDash([Math.max(3, 6 * scale), Math.max(2, 4 * scale)]);
    g.lineWidth = Math.max(1.0, 1.5 * scale);
    for (const d of DISTRICTS) {
      const rt = getRegionTheme(d.id);
      g.fillStyle = rt.mapFill;
      g.fillRect(mx(d.minX), mz(d.minZ), (d.maxX - d.minX) * scale, (d.maxZ - d.minZ) * scale);
      g.strokeStyle = rt.mapBorder;
      g.strokeRect(mx(d.minX), mz(d.minZ), (d.maxX - d.minX) * scale, (d.maxZ - d.minZ) * scale);
    }
    g.restore();

    // Đồi Hoàng Hôn (West)
    g.fillStyle = '#7ec85c';
    g.fillRect(mx(WORLD.sunsetHills.minX), mz(WORLD.sunsetHills.minZ), (WORLD.sunsetHills.maxX - WORLD.sunsetHills.minX) * scale, (WORLD.sunsetHills.maxZ - WORLD.sunsetHills.minZ) * scale);

    // Đầm Lầy Cá Sấu Xanh (SW)
    g.fillStyle = '#4ea885';
    g.fillRect(mx(WORLD.swamp.minX), mz(WORLD.swamp.minZ), (WORLD.swamp.maxX - WORLD.swamp.minX) * scale, (WORLD.swamp.maxZ - WORLD.swamp.minZ) * scale);

    // Công Viên Nhào Lộn (NW)
    g.fillStyle = '#68646e';
    g.fillRect(mx(WORLD.stuntPark.minX), mz(WORLD.stuntPark.minZ), (WORLD.stuntPark.maxX - WORLD.stuntPark.minX) * scale, (WORLD.stuntPark.maxZ - WORLD.stuntPark.minZ) * scale);

    // Đường Băng Meo Air (North)
    g.fillStyle = '#4a4850';
    g.fillRect(mx(WORLD.airport.minX), mz(WORLD.airport.minZ), (WORLD.airport.maxX - WORLD.airport.minX) * scale, (WORLD.airport.maxZ - WORLD.airport.minZ) * scale);

    // Bãi Biển Mèo Vàng
    g.fillStyle = '#ffe28a';
    g.fillRect(mx(WORLD.beachStartX), mz(WORLD.minZ), (WORLD.oceanStartX - WORLD.beachStartX) * scale, (WORLD.maxZ - WORLD.minZ) * scale);

    // Bến Tàu Giải Trí
    g.fillStyle = '#f2b5d4';
    g.fillRect(mx(WORLD.amusementPier.minX), mz(WORLD.amusementPier.minZ), (WORLD.amusementPier.maxX - WORLD.amusementPier.minX) * scale, (WORLD.amusementPier.maxZ - WORLD.amusementPier.minZ) * scale);

    // Cầu Gỗ, Đảo Đôi Mèo Con + Cầu Treo
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(WORLD.pier.minX), mz(WORLD.pier.minZ), (WORLD.pier.maxX - WORLD.pier.minX) * scale, (WORLD.pier.maxZ - WORLD.pier.minZ) * scale);

    g.fillStyle = '#ffe599';
    g.fillRect(mx(WORLD.keysNorth.minX), mz(WORLD.keysNorth.minZ), (WORLD.keysNorth.maxX - WORLD.keysNorth.minX) * scale, (WORLD.keysNorth.maxZ - WORLD.keysNorth.minZ) * scale);
    g.fillRect(mx(WORLD.keysSouth.minX), mz(WORLD.keysSouth.minZ), (WORLD.keysSouth.maxX - WORLD.keysSouth.minX) * scale, (WORLD.keysSouth.maxZ - WORLD.keysSouth.minZ) * scale);
    g.fillStyle = '#9be077';
    g.fillRect(mx(WORLD.keysNorth.minX + 8), mz(WORLD.keysNorth.minZ + 8), (WORLD.keysNorth.maxX - WORLD.keysNorth.minX - 16) * scale, (WORLD.keysNorth.maxZ - WORLD.keysNorth.minZ - 16) * scale);
    g.fillRect(mx(WORLD.keysSouth.minX + 8), mz(WORLD.keysSouth.minZ + 8), (WORLD.keysSouth.maxX - WORLD.keysSouth.minX - 16) * scale, (WORLD.keysSouth.maxZ - WORLD.keysSouth.minZ - 16) * scale);

    g.fillStyle = '#ff7eb6';
    g.fillRect(mx(WORLD.keysBridge.minX), mz(WORLD.keysBridge.minZ), (WORLD.keysBridge.maxX - WORLD.keysBridge.minX) * scale, (WORLD.keysBridge.maxZ - WORLD.keysBridge.minZ) * scale);

    // Cảng Mèowami + Du Thuyền Meo
    g.fillStyle = '#c9c5bc';
    g.fillRect(mx(WORLD.portPier.minX), mz(WORLD.portPier.minZ), (WORLD.portPier.maxX - WORLD.portPier.minX) * scale, (WORLD.portPier.maxZ - WORLD.portPier.minZ) * scale);
    g.fillStyle = '#fbf7ec';
    g.fillRect(mx(316), mz(161), 16 * scale, 44 * scale);

    // V_64: Hồ Hoàn Kiếm, Đảo Ngọc Sơn, Tháp Rùa, Cầu Thê Húc & Sông Hoài
    g.fillStyle = '#2f9e84';
    g.fillRect(mx(WORLD.hoanKiemLake.minX), mz(WORLD.hoanKiemLake.minZ), (WORLD.hoanKiemLake.maxX - WORLD.hoanKiemLake.minX) * scale, (WORLD.hoanKiemLake.maxZ - WORLD.hoanKiemLake.minZ) * scale);
    g.fillStyle = '#7ec85c';
    g.fillRect(mx(-204), mz(376), 28 * scale, 32 * scale);
    g.fillRect(mx(-242), mz(388), 20 * scale, 20 * scale);
    g.fillStyle = '#e03a2e';
    g.fillRect(mx(-178), mz(389), 30 * scale, 6 * scale);
    g.fillStyle = '#d4b986';
    g.fillRect(mx(-236), mz(394), 8 * scale, 8 * scale);
    // Chùa Một Cột + Khuê Văn Các
    g.fillStyle = '#46b8b0';
    g.fillRect(mx(-285), mz(491), 26 * scale, 26 * scale);
    g.fillStyle = '#c9342b';
    g.fillRect(mx(-277), mz(499), 10 * scale, 10 * scale);
    g.fillStyle = '#d8ccb8';
    g.fillRect(mx(-192), mz(487), 48 * scale, 46 * scale);
    g.fillStyle = '#d43428';
    g.fillRect(mx(-173), mz(499), 10 * scale, 10 * scale);
    // Ngọ Môn Huế & Sông Hoài Hội An
    g.fillStyle = '#b55343';
    g.fillRect(mx(-78), mz(382), 44 * scale, 20 * scale);
    g.fillStyle = '#f1c40f';
    g.fillRect(mx(-64), mz(387), 16 * scale, 10 * scale);
    g.fillStyle = '#2b8fa8';
    g.fillRect(mx(-95), mz(497), 78 * scale, 14 * scale);
    g.fillStyle = '#a84232';
    g.fillRect(mx(-60), mz(491), 8 * scale, 26 * scale);
    // Chợ Bến Thành, Landmark 81, Nhà Thờ Đức Bà, Tháp Bitexco
    g.fillStyle = '#f5dca0';
    g.fillRect(mx(36), mz(378), 40 * scale, 28 * scale);
    g.fillStyle = '#5ba4d9';
    g.fillRect(mx(43), mz(495), 26 * scale, 26 * scale);
    g.fillStyle = '#b84432';
    g.fillRect(mx(129), mz(375), 22 * scale, 34 * scale);
    g.fillStyle = '#4f9fe0';
    g.fillRect(mx(132), mz(496), 16 * scale, 16 * scale);
    g.fillStyle = '#ffe14d';
    g.beginPath();
    g.arc(mx(128), mz(504), 8 * scale, 0, Math.PI * 2);
    g.fill();
    // V_66: Viền tường bao quần thể di tích trên bản đồ (Hoàng Thành Huế, Văn Miếu, Chùa Một Cột, Công Trường Đức Bà)
    g.save();
    g.lineWidth = Math.max(1.2, 1.4 * scale);
    g.strokeStyle = '#9e2620';
    g.strokeRect(mx(-83.5), mz(353.5), 55 * scale, 79 * scale);
    g.strokeStyle = '#b54534';
    g.strokeRect(mx(-195.5), mz(481.5), 54 * scale, 58 * scale);
    g.strokeStyle = '#a86b3a';
    g.strokeRect(mx(-291), mz(483.5), 40 * scale, 44 * scale);
    g.strokeStyle = '#4c494d';
    g.strokeRect(mx(124.5), mz(353), 31 * scale, 78 * scale);
    g.restore();
    // Cầu Vàng, Đảo Hạ Long, Cầu Tàu & Hòn Trống Mái / núi đá vôi
    g.fillStyle = '#ffd84a';
    g.fillRect(mx(WORLD.goldenBridge.minX), mz(WORLD.goldenBridge.minZ + 2), (WORLD.goldenBridge.maxX - WORLD.goldenBridge.minX) * scale, 12 * scale);
    g.fillStyle = '#ffe599';
    g.fillRect(mx(WORLD.haLongIsland.minX), mz(WORLD.haLongIsland.minZ), (WORLD.haLongIsland.maxX - WORLD.haLongIsland.minX) * scale, (WORLD.haLongIsland.maxZ - WORLD.haLongIsland.minZ) * scale);
    g.fillStyle = '#84d168';
    g.fillRect(mx(WORLD.haLongIsland.minX + 7), mz(WORLD.haLongIsland.minZ + 7), (WORLD.haLongIsland.maxX - WORLD.haLongIsland.minX - 14) * scale, (WORLD.haLongIsland.maxZ - WORLD.haLongIsland.minZ - 14) * scale);
    g.fillStyle = '#b57b45';
    g.fillRect(mx(WORLD.haLongDock.minX), mz(WORLD.haLongDock.minZ), (WORLD.haLongDock.maxX - WORLD.haLongDock.minX) * scale, (WORLD.haLongDock.maxZ - WORLD.haLongDock.minZ) * scale);
    g.fillStyle = '#4ca852';
    for (const k of VIETNAM_KARSTS) {
      g.beginPath();
      g.arc(mx(k.x), mz(k.z), k.r * scale, 0, Math.PI * 2);
      g.fill();
    }

    // Sân Vận Động Mèowami
    g.fillStyle = '#59c959';
    g.fillRect(mx(39), mz(169), 34 * scale, 22 * scale);

    // Roads (single source of truth: roadSegments(WORLD))
    g.fillStyle = '#6b6770';
    for (const seg of roadSegments(WORLD)) {
      if (seg.axis === 'x') {
        g.fillRect(mx(seg.at - 8), mz(seg.min), 16 * scale, (seg.max - seg.min) * scale);
      } else {
        g.fillRect(mx(seg.min), mz(seg.at - 8), (seg.max - seg.min) * scale, 16 * scale);
      }
    }

    // All 200 Buildings (walk-in enterable highlighted in gold!)
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      g.strokeStyle = b.enterable ? '#ffe14d' : '#26221f';
      g.lineWidth = b.enterable ? 1.6 : 0.7;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    this._mapBaseCache.set(key, base);
    return base;
  }

  _drawMap(targetCanvas) {
    if (!targetCanvas) return;
    const g = targetCanvas.getContext('2d');
    if (!g) return;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    // V_43: the minimap is a radar centred on the player; the full map shows the whole world.
    const pos = this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
    const radar = targetCanvas === this.minimap;
    const view = mapView(W, H, radar ? RADAR.zoom : 1, pos.x, pos.z);
    const mx = (wx) => (wx + MAP_FRAME.ox) * view.k + view.offX;
    const mz = (wz) => (wz + MAP_FRAME.oz) * view.k + view.offY;
    // Blips for goals and friends stay on the radar's rim when they are off it.
    const blip = (wx, wz) => (radar ? clampBlip(mx(wx), mz(wz), W, H) : { x: mx(wx), y: mz(wz), clamped: false });
    const dot = radar ? 1.35 : 1;

    g.clearRect(0, 0, W, H);
    g.fillStyle = '#56ccf2';
    g.fillRect(0, 0, W, H);
    g.drawImage(this._getStaticMapBase(Math.round(W * view.zoom), Math.round(H * view.zoom)), view.offX, view.offY);

    // 18 Vehicles
    g.strokeStyle = '#26221f';
    g.lineWidth = 0.8;
    for (const c of this.cars) {
      // V_79: every marker has its own shape, so nobody needs the colours. Police: square. Aircraft: triangle.
      g.fillStyle = c.kind === 'plane' || c.kind === 'heli' ? '#ffe14d' : c.kind === 'boat' ? '#ff5d73' : c.police ? '#2288ff' : '#ffffff';
      const cx = mx(c.x);
      const cy = mz(c.z);
      const cr = 2.1 * dot;
      g.beginPath();
      if (c.police && c.kind === 'car') g.rect(cx - cr, cy - cr, cr * 2, cr * 2);
      else if (c.kind === 'plane' || c.kind === 'heli') { g.moveTo(cx, cy - cr * 1.5); g.lineTo(cx + cr * 1.3, cy + cr); g.lineTo(cx - cr * 1.3, cy + cr); g.closePath(); } else g.arc(cx, cy, cr, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Remote Co-Op Friends (map indoor peers to their building exterior position!)
    for (const rp of this.remotePlayers.values()) {
      if (this.party.hides(rp.id)) continue; // V_98: no peeking at the map
      const b = rp.interiorId ? BUILDING_BY_ID.get(rp.interiorId.split('#')[0]) : null;
      const rx = b ? b.x : rp.x;
      const rz = b ? b.z : rp.z;
      g.fillStyle = '#4df5ff';
      g.beginPath();
      const fb = blip(rx, rz);
      g.arc(fb.x, fb.y, 3.6 * dot, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes
    const pulse = 4.2 + Math.sin(this.elapsed * 6) * 1.2;
    for (const p of this.prizes) {
      if (p.collected) continue;
      const unlocked = isPrizeUnlocked(p, this.prizes);
      g.fillStyle = unlocked ? p.beaconColor : '#b5b0a8';
      g.beginPath();
      const pb = blip(p.x, p.z);
      // V_79: a gift box: a square with a ribbon.
      const ps = (unlocked ? pulse : 3.2) * dot * 0.95;
      g.rect(pb.x - ps, pb.y - ps, ps * 2, ps * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.4;
      g.moveTo(pb.x, pb.y - ps); g.lineTo(pb.x, pb.y + ps);
      g.moveTo(pb.x - ps, pb.y); g.lineTo(pb.x + ps, pb.y);
      g.stroke();
    }

    // Active Dynamic Street Event (Pulsing Gold/Pink Marker!)
    const activeEvt = this.streetEventState?.activeEvent;
    if (activeEvt) {
      const ePulse = 5.0 + Math.sin(this.elapsed * 9) * 1.8;
      g.strokeStyle = '#ff4fd8';
      g.lineWidth = 2.0;
      const eb = blip(activeEvt.x, activeEvt.z);
      g.beginPath();
      // V_79: a burst with eight points (the task keeps the ring).
      for (let i = 0; i < 16; i++) {
        const er = ePulse * dot * (i % 2 ? 0.55 : 1.15);
        const ea = (i / 16) * Math.PI * 2;
        if (i) g.lineTo(eb.x + Math.cos(ea) * er, eb.y + Math.sin(ea) * er); else g.moveTo(eb.x + er, eb.y);
      }
      g.closePath();
      g.fillStyle = '#ffe14d';
      g.fill();
      g.stroke();
    }

    // Active Task Target (Pulsing Cyan Marker!)
    const activeTarget = this.taskState.activeTask?.target;
    if (activeTarget) {
      const tPulse = 4.6 + Math.sin(this.elapsed * 8) * 1.6;
      g.strokeStyle = '#00f5ff';
      g.lineWidth = 2.0;
      const tb = blip(activeTarget.x, activeTarget.z);
      g.beginPath();
      g.arc(tb.x, tb.y, tPulse * dot, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#00f5ff';
      g.beginPath();
      g.arc(tb.x, tb.y, 2.3 * dot, 0, Math.PI * 2);
      g.fill();
    }

    // V_43: GPS route to the goal (V_48: pin, task or prize, by colour), then the pin itself.
    const route = this._pinRoute?.points;
    if (route && route.length > 1) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const lw = Math.max(2.6, W / 60);
      for (const [col, wdt] of [['#26221f', lw + 2.4], [NAV_COLORS[this._pinRoute.kind] || NAV_COLORS.pin, lw]]) {
        g.strokeStyle = col;
        g.lineWidth = wdt;
        g.beginPath();
        route.forEach((p, i) => (i ? g.lineTo(mx(p.x), mz(p.z)) : g.moveTo(mx(p.x), mz(p.z))));
        g.stroke();
      }
      g.restore();
    }
    if (this.pin) {
      const r = Math.max(3.5, W / 40) * (radar ? 1.3 : 1);
      // The pin's head sits above its point: keep the whole teardrop inside the radar.
      const pp = radar ? clampBlip(mx(this.pin.x), mz(this.pin.z) + r * 1.6, W, H, r * 1.6 + 4) : { x: mx(this.pin.x), y: mz(this.pin.z) + r * 1.6 };
      pp.y -= r * 1.6;
      g.fillStyle = '#b45cff';
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(pp.x, pp.y);
      g.arc(pp.x, pp.y - r * 1.6, r, Math.PI * 0.8, Math.PI * 0.2);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(pp.x, pp.y - r * 1.6, r * 0.4, 0, Math.PI * 2);
      g.fill();
    }

    // V_67: All 16 Waypoint / Protocol Beacons (diamond markers) + full-map region sector labels
    if (!radar) {
      g.save();
      g.setLineDash([4, 3]);
      g.lineWidth = 1.1;
      g.font = 'bold 10px Pangolin, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const d of DISTRICTS) {
        const rt = getRegionTheme(d.id);
        const rx = mx(d.minX);
        const rz = mz(d.minZ);
        const rw = (d.maxX - d.minX) * view.k;
        const rh = (d.maxZ - d.minZ) * view.k;
        g.strokeStyle = rt.mapBorder;
        g.strokeRect(rx, rz, rw, rh);
        const label = `${d.icon} ${rt.code}`;
        const lx = rx + rw * 0.5;
        const ly = rz + Math.min(12, rh * 0.22);
        g.lineWidth = 2.6;
        g.lineJoin = 'round';
        g.miterLimit = 2;
        g.strokeStyle = 'rgba(251, 247, 236, 0.92)';
        g.setLineDash([]);
        g.strokeText(label, lx, ly);
        g.fillStyle = rt.badgeFg;
        g.fillText(label, lx, ly);
        g.setLineDash([4, 3]);
        g.lineWidth = 1.1;
      }
      g.restore();
    }
    // V_80: bus stops on the full map.
    if (!radar) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '11px sans-serif';
      for (const st of BUS_STOPS_AT) g.fillText('🚏', mx(st.side.x), mz(st.side.z));
    }
    // V_83: smash boards of the districts you know: a hollow board to find, a filled one with a cross when smashed.
    if (!radar) {
      g.lineWidth = 1.4;
      g.strokeStyle = '#26221f';
      for (const b of this.boards.marks()) {
        const [x, y] = [mx(b.x), mz(b.z)];
        g.fillStyle = b.found ? '#b9874a' : '#fff3c4';
        g.fillRect(x - 4, y - 3, 8, 6);
        g.strokeRect(x - 4, y - 3, 8, 6);
        if (b.found) { g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 4, y + 3); g.moveTo(x + 4, y - 3); g.lineTo(x - 4, y + 3); g.stroke(); }
      }
    }
    // V_96: the festival's square, and the presents that still wait on a roof.
    const fair = !radar && (this.festival.marks() || this.tet.marks());
    if (fair) {
      g.font = '10px sans-serif';
      for (const q of fair.gifts) g.fillText('🎁', mx(q.x), mz(q.z));
      g.font = '20px sans-serif';
      g.fillText(fair.icon, mx(fair.area.x), mz(fair.area.z));
    }
    // V_77: star courses: a star at each start, gold once it has a star.
    if (!radar) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 15px Pangolin, sans-serif';
      g.lineWidth = 3;
      g.strokeStyle = '#26221f';
      for (const c of CHALLENGES) {
        const won = starsFor(c, this.challenges.best.get(c.id)) > 0;
        g.fillStyle = won ? '#ffd84a' : '#ffffff';
        g.strokeText(won ? '★' : '☆', mx(c.x), mz(c.z));
        g.fillText(won ? '★' : '☆', mx(c.x), mz(c.z));
      }
    }
    for (const b of REGION_BEACONS) {
      const rt = getRegionTheme(b.district);
      const on = this.unlockedBeacons.has(b.id);
      const bb = blip(b.x, b.z);
      const sz = (radar ? 4.2 : 4.8) * (on ? 1.15 : 0.92);
      g.save();
      g.translate(bb.x, bb.y);
      g.beginPath();
      g.moveTo(0, -sz);
      g.lineTo(sz * 0.78, 0);
      g.lineTo(0, sz);
      g.lineTo(-sz * 0.78, 0);
      g.closePath();
      g.fillStyle = on ? rt.accent : '#eef2f6';
      g.fill();
      g.lineWidth = on ? 1.5 : 1.1;
      g.strokeStyle = '#26221f';
      g.stroke();
      if (on) { g.fillStyle = '#26221f'; g.beginPath(); g.arc(0, 0, sz * 0.28, 0, Math.PI * 2); g.fill(); } // V_79: connected has a dot
      g.restore();
    }

    // Local Player Arrow
    g.save();
    g.translate(mx(pos.x), mz(pos.z));
    g.rotate(-pos.yaw);
    if (radar) g.scale(1.6, 1.6);
    g.fillStyle = '#e5322d';
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 5.5);
    g.lineTo(-3.8, -3.8);
    g.lineTo(3.8, -3.8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  /** V_44: frozen objects that moved anyway (must be empty: a mover inside a building would stick). */
  frozenAudit() {
    return frozenAudit(this._frozenRoots || [], THREE);
  }

  /** V_79: a sound with a meaning happened at `at`: people who asked for captions read it. */
  hear(kind, at) {
    if (!this.comfort.captions || !at) return;
    const me = this.getWorldAnchorPos();
    const dx = at.x - me.x;
    const dz = at.z - me.z;
    if (Math.hypot(dx, dz) <= SOUNDS.get(kind).far) this.cb.onCaption?.(kind, soundArrow(dx, dz, this.viewYaw()));
  }

  /** Where the camera looks, as a yaw (0 = +z), like a car's. */
  viewYaw() {
    const d = this.camera.getWorldDirection(this._viewDir ||= new THREE.Vector3());
    return Math.atan2(d.x, d.z);
  }

  /** V_79: a chase is a sound that goes on: say where the nearest siren is. */
  _stepCaptions(dt) {
    if (!this.comfort.captions || !this.wanted.stars) return;
    this._captionT = (this._captionT || 0) + dt;
    if (this._captionT < CAPTION.repeatS) return;
    this._captionT = 0;
    const me = this.getWorldAnchorPos();
    let near = null;
    let best = Infinity;
    for (const c of this.cars) {
      if (!c.police || !(c.chaseId || c.heliChase)) continue;
      const d = (c.x - me.x) ** 2 + (c.z - me.z) ** 2;
      if (d < best) { best = d; near = c; }
    }
    this.hear('siren', near);
  }

  /** V_39: knock the camera (see CAMERA_SHAKE). Shots, hits, blasts and crashes call this. */
  shake(amount) {
    this._trauma = addShake(this._trauma, amount * shakeMul(this.comfort));
  }

  /** V_100: a shot pushes the picture up and lets it settle (the draw only, never the aim). */
  kick(shake) { this._kick = addKick(this._kick, shake * shakeMul(this.comfort)); }

  /** V_86: every picture of the city goes through here: refresh what moved, shadows when due, draw. */
  _draw(cam) {
    if (this.exteriorGroup.visible) this.cityBatch?.pace(cam);
    refreshMatrices(this.scene);
    if (this.exteriorGroup.visible) this.cityBatch?.sync();
    if (this.cityBatch) this.playerBatch.sync(); // V_98
    this.view.shadows(performance.now(), this._lastSunSnap);
    const ext = this.exteriorGroup;
    const { children } = ext;
    if (this.cityBatch) ext.children = this.cityBatch.toWalk(children); // for the draw only
    try { this.renderer.render(this.scene, cam); } finally { ext.children = children; }
  }

  _render() {
    if (this._boarding) this._poseBoarding();
    bendKnees(this.playerMesh);
    for (const rp of this.remotePlayers.values()) bendKnees(rp.mesh);
    // V_39: the shake is laid on for the draw only, so the follow camera's lerp never sees it.
    const cam = this.camera;
    const sh = this._trauma > 0 && !this.photoMode
      ? shakeOffset(this._trauma, this.elapsed, { reducedMotion: this.comfort.shake === 'off' })
      : null;
    this.roads.follow(cam);
    const tip = this.photoMode ? 0 : this.roads.roll; // V_82: a hard landing
    const kick = this.photoMode ? 0 : this._kick;
    if (tip || kick || (sh && (sh.x || sh.roll))) {
      this._shakePos ||= new THREE.Vector3();
      this._shakeQuat ||= new THREE.Quaternion();
      this._shakePos.copy(cam.position);
      this._shakeQuat.copy(cam.quaternion);
      if (sh) {
        cam.position.x += sh.x; cam.position.y += sh.y; cam.position.z += sh.z;
      }
      cam.rotateZ((sh?.roll || 0) + tip);
      if (sh || kick) cam.rotateX((sh?.pitch || 0) + kick);
      this._draw(cam);
      cam.position.copy(this._shakePos);
      cam.quaternion.copy(this._shakeQuat);
      cam.updateMatrixWorld();
      return;
    }
    this._draw(cam);
  }
}
