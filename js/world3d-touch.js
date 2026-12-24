import { inStickArea, ghostFingers } from './world3d-touch-logic.js?v=110';

// Mobile & Pointer Touch Controls for Mèowami City 3D.
// Includes floating auto-sprint joystick, multi-style vehicle steering (arrows | wheel | stick)
// with keyboard slider accessibility, dual-hold pedals/altitude, and automatic stick-release cleanup.

export function createTouchController({
  $,
  getWorld3D,
  audio,
  STEER_MODES = ['arrows', 'wheel', 'stick'],
  applySteerMode,
  getSteerMode,
  onOpenShop,
  onDoorAction,
  onKioskAction,
  onContextAction,
  getSide = () => 'right',
}) {
  const resets = [];

  function holdBtn(el, onStart, onEnd) {
    if (!el) return () => {};
    el.dataset.hold = ''; // V_27: main.js leaves hold buttons out of its touch-tap handler
    let activePtr = null;
    const forceReset = () => {
      if (activePtr === null) return;
      activePtr = null;
      el.classList.remove('active');
      onEnd();
    };
    el.addEventListener('pointerdown', (e) => {
      if (activePtr !== null) return;
      e.preventDefault();
      e.stopPropagation();
      activePtr = e.pointerId;
      try { el.setPointerCapture?.(e.pointerId); } catch {}
      el.classList.add('active');
      onStart();
    });
    const finish = (e) => {
      if (activePtr === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== activePtr) return;
      forceReset();
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('lostpointercapture', finish);
    resets.push(forceReset);
    return forceReset;
  }

  // 1. Floating Virtual Joystick (#w3d-joy-zone -> #w3d-joy -> #w3d-joy-knob) with outer-ring auto-sprint
  const joyZone = $('w3d-joy-zone') || $('w3d-joy');
  const joy = $('w3d-joy');
  const knob = $('w3d-joy-knob');
  let joyPtrId = null;
  let originX = 0;
  let originY = 0;
  let autoSprint = false;
  // V_39: the knob's travel follows the drawn ring (108 px, 92 px on small phones, scaled by --k),
  // so a full push is the same thumb move on every screen. Read on each touch-down.
  let maxR = 44;

  // V_27: no sprint button. A full push (outer ring) sprints on foot and dives the parachute.
  const syncSprint = () => {
    joy?.classList.toggle('sprinting', autoSprint);
    joyZone?.classList.toggle('sprinting', autoSprint);
    getWorld3D()?.setTouchSprint?.(autoSprint);
    getWorld3D()?.setTouchDive?.(autoSprint);
  };

  const updateJoy = (e) => {
    const dx = e.clientX - originX;
    const dy = e.clientY - originY;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const nx = d > 0 ? (dx / d) * clamped : 0;
    const ny = d > 0 ? (dy / d) * clamped : 0;
    if (knob) knob.style.transform = `translate(${nx}px, ${ny}px)`;
    const mag = clamped / maxR;
    if (mag >= 0.82) autoSprint = true;
    else if (mag < 0.72) autoSprint = false;
    syncSprint();
    getWorld3D()?.setTouchMove?.(nx / maxR, ny / maxR);
  };

  const clearJoy = () => {
    joyPtrId = null;
    joyZone?.classList.remove('held');
    autoSprint = false;
    if (knob) knob.style.transform = '';
    if (joy && joy !== joyZone) {
      joy.style.left = '';
      joy.style.top = '';
    }
    syncSprint();
    getWorld3D()?.setTouchMove?.(0, 0);
  };

  // V_40: the stick starts where the thumb lands (origin = the finger, so landing near the zone's edge
  // no longer pushes at once), and its moves and lift are read on window: a thumb that landed on the 3D
  // view left of the zone (stickArea) is captured by the canvas, not the zone.
  const startJoy = (e) => {
    joyPtrId = e.pointerId;
    joyZone.classList.add('held');
    maxR = Math.max(32, (joy?.getBoundingClientRect().width || 104) * 0.41);
    const zr = joyZone.getBoundingClientRect();
    const halfJoy = (joy?.offsetWidth || 104) * 0.5;
    const pad = Math.min(halfJoy * 0.72, Math.min(zr.width, zr.height) * 0.45);
    const cx = Math.max(pad, Math.min(zr.width - pad, e.clientX - zr.left));
    const cy = Math.max(pad, Math.min(zr.height - pad, e.clientY - zr.top));
    if (joy && joy !== joyZone) {
      joy.style.left = `${cx}px`;
      joy.style.top = `${cy}px`;
    }
    originX = e.clientX;
    originY = e.clientY;
    updateJoy(e);
  };
  /** Right edge of the joystick zone while it is on screen (V_78: mirrored for a left-handed player), else 0. */
  const stickZoneRight = () => {
    // (offsetParent is always null: the zone is position: fixed. A hidden zone, in cars, has a 0 box.)
    if (!joyZone) return 0;
    const r = joyZone.getBoundingClientRect();
    if (!(r.width > 0)) return 0;
    return getSide() === 'left' ? window.innerWidth - r.left : r.right;
  };
  joyZone?.addEventListener('pointerdown', (e) => {
    if (joyPtrId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    try { joyZone.setPointerCapture?.(e.pointerId); } catch {}
    startJoy(e);
  });
  window.addEventListener('pointerdown', (e) => {
    if (!joyZone || joyPtrId !== null || e.pointerType !== 'touch' || e.target?.id !== 'world3d-canvas') return;
    if (!inStickArea({ x: e.clientX, zoneRight: stickZoneRight(), viewW: window.innerWidth, side: getSide() })) return;
    startJoy(e);
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (joyPtrId !== null && e.pointerId === joyPtrId) updateJoy(e);
  });
  const onJoyUp = (e) => {
    if (joyPtrId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== joyPtrId) return;
    clearJoy();
  };
  window.addEventListener('pointerup', onJoyUp);
  window.addEventListener('pointercancel', onJoyUp);
  joyZone?.addEventListener('lostpointercapture', onJoyUp);

  // 2. Multi-Style Driving Steering Switcher (arrows | wheel | stick)
  const currentInitialMode = getSteerMode?.() || STEER_MODES[0] || 'arrows';
  applySteerMode?.(currentInitialMode, true);

  // 2a. Arrow Buttons Steering (dual-hold safe)
  let steerLeft = false;
  let steerRight = false;
  const syncArrowSteer = () => {
    getWorld3D()?.setTouchDrive?.({ steer: (steerRight ? 1 : 0) - (steerLeft ? 1 : 0) });
  };
  holdBtn($('w3d-steer-left'), () => { steerLeft = true; syncArrowSteer(); }, () => { steerLeft = false; syncArrowSteer(); });
  holdBtn($('w3d-steer-right'), () => { steerRight = true; syncArrowSteer(); }, () => { steerRight = false; syncArrowSteer(); });

  // 2b. Virtual Rotatable Crayon Steering Wheel (#w3d-steer-wheel) + Keyboard Slider
  const wheelEl = $('w3d-steer-wheel');
  let wheelPtrId = null;
  let wheelCx = 0;
  let wheelCy = 0;
  let wheelPrevAngle = 0;
  let wheelAccum = 0;
  let wheelStartX = 0;
  let wheelUsedAngle = false;
  let wheelSteer = 0;

  const setWheelVisual = (steer) => {
    wheelSteer = Math.max(-1, Math.min(1, steer));
    const deg = wheelSteer * 110;
    if (wheelEl) {
      wheelEl.style.setProperty('--steer-angle', `${deg.toFixed(1)}deg`);
      wheelEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      wheelEl.setAttribute('aria-valuenow', String(Math.round(wheelSteer * 100)));
    }
    getWorld3D()?.setTouchDrive?.({ steer: wheelSteer });
  };

  const updateWheel = (e) => {
    const dx = e.clientX - wheelCx;
    const dy = e.clientY - wheelCy;
    const dist = Math.hypot(dx, dy);
    let steer = 0;
    if (dist >= 14) {
      const ang = Math.atan2(dy, dx);
      if (!wheelUsedAngle) {
        wheelPrevAngle = ang;
        wheelUsedAngle = true;
      } else {
        const da = Math.atan2(Math.sin(ang - wheelPrevAngle), Math.cos(ang - wheelPrevAngle));
        wheelAccum = Math.max(-Math.PI * 0.72, Math.min(Math.PI * 0.72, wheelAccum + da));
        wheelPrevAngle = ang;
      }
      steer = Math.max(-1, Math.min(1, wheelAccum / (Math.PI * 0.52)));
    } else {
      steer = Math.max(-1, Math.min(1, (e.clientX - wheelStartX) / 48));
    }
    setWheelVisual(steer);
  };

  const clearWheel = () => {
    wheelPtrId = null;
    wheelAccum = 0;
    setWheelVisual(0);
  };

  wheelEl?.addEventListener('pointerdown', (e) => {
    if (wheelPtrId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    wheelPtrId = e.pointerId;
    try { wheelEl.setPointerCapture?.(wheelPtrId); } catch {}
    const r = wheelEl.getBoundingClientRect();
    wheelCx = r.left + r.width / 2;
    wheelCy = r.top + r.height / 2;
    wheelStartX = e.clientX;
    wheelAccum = 0;
    wheelUsedAngle = Math.hypot(e.clientX - wheelCx, e.clientY - wheelCy) >= 14;
    wheelPrevAngle = Math.atan2(e.clientY - wheelCy, e.clientX - wheelCx);
  });
  wheelEl?.addEventListener('pointermove', (e) => {
    if (wheelPtrId !== null && e.pointerId === wheelPtrId) updateWheel(e);
  });
  const onWheelUp = (e) => {
    if (wheelPtrId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== wheelPtrId) return;
    clearWheel();
  };
  wheelEl?.addEventListener('pointerup', onWheelUp);
  wheelEl?.addEventListener('pointercancel', onWheelUp);
  wheelEl?.addEventListener('lostpointercapture', onWheelUp);
  wheelEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setWheelVisual(wheelSteer - 0.25); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setWheelVisual(wheelSteer + 0.25); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setWheelVisual(0); }
  });
  wheelEl?.addEventListener('blur', () => {
    if (wheelPtrId === null && wheelSteer !== 0) clearWheel();
  });

  // 2c. Compact Vehicle Thumbstick (#w3d-steer-stick -> #w3d-steer-stick-knob) + Keyboard Slider
  const stickEl = $('w3d-steer-stick');
  const stickKnob = $('w3d-steer-stick-knob');
  let stickPtrId = null;
  let stickSteer = 0;

  const setStickVisual = (steer) => {
    stickSteer = Math.max(-1, Math.min(1, steer));
    const r = stickEl?.getBoundingClientRect();
    const maxX = Math.max(24, ((r?.width || 128) / 2) - 26);
    if (stickKnob) stickKnob.style.transform = stickSteer === 0 ? '' : `translateX(${stickSteer * maxX}px)`;
    stickEl?.setAttribute('aria-valuenow', String(Math.round(stickSteer * 100)));
    getWorld3D()?.setTouchDrive?.({ steer: stickSteer });
  };

  const updateStick = (e) => {
    const r = stickEl.getBoundingClientRect();
    const maxX = Math.max(24, r.width / 2 - 26);
    const dx = Math.max(-maxX, Math.min(maxX, e.clientX - (r.left + r.width / 2)));
    setStickVisual(dx / maxX);
  };

  const clearStick = () => {
    stickPtrId = null;
    setStickVisual(0);
  };

  stickEl?.addEventListener('pointerdown', (e) => {
    if (stickPtrId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    stickPtrId = e.pointerId;
    try { stickEl.setPointerCapture?.(stickPtrId); } catch {}
    updateStick(e);
  });
  stickEl?.addEventListener('pointermove', (e) => {
    if (stickPtrId !== null && e.pointerId === stickPtrId) updateStick(e);
  });
  const onStickUp = (e) => {
    if (stickPtrId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== stickPtrId) return;
    clearStick();
  };
  stickEl?.addEventListener('pointerup', onStickUp);
  stickEl?.addEventListener('pointercancel', onStickUp);
  stickEl?.addEventListener('lostpointercapture', onStickUp);
  stickEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setStickVisual(stickSteer - 0.25); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setStickVisual(stickSteer + 0.25); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setStickVisual(0); }
  });
  stickEl?.addEventListener('blur', () => {
    if (stickPtrId === null && stickSteer !== 0) clearStick();
  });

  const resetSteerInputs = () => {
    steerLeft = false;
    steerRight = false;
    clearWheel();
    clearStick();
    getWorld3D()?.setTouchDrive?.({ steer: 0 });
  };

  $('w3d-steer-mode-btn')?.addEventListener('click', () => {
    resetSteerInputs();
    const cur = getSteerMode?.() || STEER_MODES[0];
    const next = STEER_MODES[(STEER_MODES.indexOf(cur) + 1) % STEER_MODES.length];
    applySteerMode?.(next, true);
    audio?.play?.('pop');
  });

  // 3. On-foot & context action buttons
  $('w3d-touch-act')?.addEventListener('click', () => {
    onContextAction?.();
  });
  $('w3d-touch-shop')?.addEventListener('click', () => {
    const openedShop = onOpenShop?.();
    if (!openedShop) onKioskAction?.();
  });
  $('w3d-touch-door')?.addEventListener('click', () => {
    onDoorAction?.();
  });
  $('w3d-touch-car')?.addEventListener('click', () => getWorld3D()?.useVehicle?.()); // V_61: boarding takes a moment
  $('w3d-touch-pass')?.addEventListener('click', () => getWorld3D()?.togglePassenger?.());
  $('w3d-touch-honk')?.addEventListener('click', () => getWorld3D()?.honk?.());
  $('w3d-touch-confetti')?.addEventListener('click', () => getWorld3D()?.fireConfetti?.());
  // V_27: no camera-mode buttons on touch; pinch zooms (all the way in = first person).
  $('w3d-touch-toy')?.addEventListener('click', () => getWorld3D()?.useActiveToy?.());
  holdBtn($('w3d-touch-jump'), () => getWorld3D()?.setTouchJump?.(true), () => getWorld3D()?.setTouchJump?.(false));
  // V_23: hold to attack (automatic weapons keep firing, charge weapons fire on release); tap to reload.
  holdBtn($('w3d-touch-attack'), () => getWorld3D()?.setTrigger?.(true), () => getWorld3D()?.setTrigger?.(false));
  $('w3d-touch-reload')?.addEventListener('click', () => getWorld3D()?.reloadWeapon?.());
  $('w3d-touch-scope')?.addEventListener('click', () => getWorld3D()?.toggleScope?.());

  // V_55: the scope zoom slider (PUBG style): the finger's height picks the zoom; the HUD moves the knob.
  const ssEl = $('w3d-scope-slider');
  let ssPtrId = null;
  const updateSlider = (e) => {
    const r = ssEl.getBoundingClientRect();
    const pad = Math.min(38, r.height * 0.2);
    const v = 1 - (e.clientY - r.top - pad) / Math.max(1, r.height - pad * 2);
    getWorld3D()?.setScopeSlider?.(v);
  };
  ssEl?.addEventListener('pointerdown', (e) => {
    if (ssPtrId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    ssPtrId = e.pointerId;
    try { ssEl.setPointerCapture?.(ssPtrId); } catch {}
    updateSlider(e);
  });
  ssEl?.addEventListener('pointermove', (e) => {
    if (ssPtrId !== null && e.pointerId === ssPtrId) updateSlider(e);
  });
  const onSsUp = (e) => {
    if (ssPtrId === null || (e && e.pointerId !== undefined && e.pointerId !== ssPtrId)) return;
    ssPtrId = null;
  };
  ssEl?.addEventListener('pointerup', onSsUp);
  ssEl?.addEventListener('pointercancel', onSsUp);
  ssEl?.addEventListener('lostpointercapture', onSsUp);
  ssEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); getWorld3D()?.zoomCamera?.(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); getWorld3D()?.zoomCamera?.(1); }
  });

  // 4. Driving / Boating / Flying pedals, Drift, Nitro & Altitude (dual-hold safe)
  let gasHeld = false;
  let brakeHeld = false;
  const syncThrottle = () => {
    getWorld3D()?.setTouchDrive?.({ throttle: (gasHeld ? 1 : 0) - (brakeHeld ? 1 : 0) });
  };
  holdBtn($('w3d-touch-gas'), () => { gasHeld = true; syncThrottle(); }, () => { gasHeld = false; syncThrottle(); });
  holdBtn($('w3d-touch-brake'), () => { brakeHeld = true; syncThrottle(); }, () => { brakeHeld = false; syncThrottle(); });

  holdBtn($('w3d-touch-drift'), () => getWorld3D()?.setTouchDrive?.({ drift: true }), () => getWorld3D()?.setTouchDrive?.({ drift: false }));
  holdBtn($('w3d-touch-nitro'), () => getWorld3D()?.setTouchDrive?.({ nitro: true }), () => getWorld3D()?.setTouchDrive?.({ nitro: false }));

  let upHeld = false;
  let downHeld = false;
  const syncClimb = () => {
    getWorld3D()?.setTouchDrive?.({ climb: (upHeld ? 1 : 0) - (downHeld ? 1 : 0) });
  };
  holdBtn($('w3d-touch-up'), () => { upHeld = true; syncClimb(); }, () => { upHeld = false; syncClimb(); });
  holdBtn($('w3d-touch-down'), () => { downHeld = true; syncClimb(); }, () => { downHeld = false; syncClimb(); });

  function resetTouchInputs() {
    for (const fn of resets) fn();
    steerLeft = false;
    steerRight = false;
    gasHeld = false;
    brakeHeld = false;
    upHeld = false;
    downHeld = false;
    clearJoy();
    resetSteerInputs();
    const w = getWorld3D();
    w?.setTouchMove?.(0, 0);
    w?.setTouchDrive?.({ steer: 0, throttle: 0, climb: 0, nitro: false, drift: false });
    w?.setTouchJump?.(false);
    w?.setTouchSprint?.(false);
    w?.setTouchDive?.(false);
  }

  // V_40: iOS can end a finger with no pointerup (a gesture it took over). When no finger is left on the
  // glass, nothing can still be held: a stuck stick or button would otherwise keep running.
  const noFingersLeft = (e) => {
    if (e.touches && e.touches.length === 0) resetTouchInputs();
  };
  window.addEventListener('touchend', noFingersLeft, { capture: true, passive: true });
  window.addEventListener('touchcancel', noFingersLeft, { capture: true, passive: true });
  // V_72: the same for one lost finger while others stay down. Every finger is counted from landing to
  // lift, and a lost one gets the pointercancel iOS never sent, on the element it landed on. So the
  // stick, the hold buttons, the wheel and the view (world3d.js) all let go through their own listener.
  const down = new Map();
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') down.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY, el: e.target });
  }, true);
  window.addEventListener('pointermove', (e) => {
    const f = down.get(e.pointerId);
    if (f) { f.x = e.clientX; f.y = e.clientY; }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => down.delete(e.pointerId), true);
  const freeGhosts = (e) => {
    if (down.size <= e.touches.length) return;
    const touches = [...e.touches].map((t) => ({ x: t.clientX, y: t.clientY }));
    for (const id of ghostFingers([...down.values()], touches)) {
      const { el, x, y } = down.get(id);
      down.delete(id);
      const cancel = new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true });
      (el?.isConnected ? el : window).dispatchEvent(cancel);
    }
  };
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, freeGhosts, { capture: true, passive: true });
  window.addEventListener('pagehide', resetTouchInputs);
  window.addEventListener('blur', resetTouchInputs);
  window.addEventListener('orientationchange', resetTouchInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetTouchInputs();
  });

  return {
    resetTouchInputs,
    stickZoneRight,
    stickHeld: () => joyPtrId !== null,
    onModeChange() {
      resetTouchInputs();
    },
  };
}
