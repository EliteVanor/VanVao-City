// V_121 (out of world3d.js): body poses that you and your friends share: arms and legs from a pose table, a seat, a bed, the knees.
import { LIE_FIT, SEAT_FIT, kneeBend, lyingRoot, seatedRootY } from './world3d-logic.js?v=120';

/** Set arm and leg swing from a pose table (swimPose, chutePose) and keep the body centred. */
export function applyLimbPose(m, pose) {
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
export function applyRoomPose(m, type, x, y, z, yaw, t = 0, spot = null) {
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
export function bendKnees(m) {
  if (!m?.kneeL) return;
  m.kneeL.rotation.x = kneeBend(m.legL.rotation.x);
  m.kneeR.rotation.x = kneeBend(m.legR.rotation.x);
}
