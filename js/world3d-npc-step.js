// V_62: small per-frame NPC steps shared by the host's NPC loop (world3d.js), the NPCs combat
// owns (world3d-combat.js) and a guest's copies of host-driven NPCs (_stepNetNpc).

/** V_62: an NPC's speech bubble counts down and leaves (host loop, combat-owned NPCs, guest copies). */
export function stepNpcBubble(npc, dt) {
  if (!npc.bubble) return;
  npc.bubbleTimer -= dt;
  if (npc.bubbleTimer <= 0) { npc.mesh.root.remove(npc.bubble); npc.bubble = null; }
}

/** V_62: a startled NPC's hop (vy set by a honk or a splash) falls back to the ground. */
export function stepNpcHop(npc, dt) {
  if (!(npc.y > 0 || npc.vy > 0)) return;
  npc.vy = (npc.vy || 0) - 22 * dt;
  npc.y = Math.max(0, (npc.y || 0) + npc.vy * dt);
  if (npc.y === 0) npc.vy = 0;
}

