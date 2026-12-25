// V_78: a game controller plays the city (rules: gamepad-logic.js). The browser is asked for the pad once a
// frame and only while one is plugged in. Menus belong to the page: cb.onPadMenu(state) answers true when one is open.
import { pickPad, readPad, padInput, PAD } from './gamepad-logic.js?v=120';
import { padHelp } from './world3d-look-logic.js?v=120';

export class PadControls {
  constructor(world, signal) {
    this.w = world;
    this.state = null;   // the last reading
    this.using = false;  // the player's last input came from the pad
    this.plugged = Boolean(pickPad(this._list()));
    this.menu = false;
    this.trigger = false;
    this.scope = false;
    this.pad = null;
    const look = () => { this.plugged = Boolean(pickPad(this._list())); if (!this.plugged) this.release(); };
    window.addEventListener('gamepadconnected', look, { signal });
    window.addEventListener('gamepaddisconnected', look, { signal });
  }

  _list() { try { return navigator.getGamepads?.() || []; } catch { return []; } } // a page policy may forbid it

  /** Another device took over (a key, a finger, the mouse): labels and thumb buttons come back. */
  release() {
    this.state = null;
    this._hold(false, false);
    if (!this.using) return;
    this.using = false;
    this.w.cb.onPad?.(false);
  }

  /** What the sticks and held buttons ask for this frame, or null. */
  input() {
    if (!this.using || this.menu || !this.state) return null;
    return padInput(this.state, this.w.inCar?.kind || null);
  }

  poll(dt) {
    if (!this.plugged) return;
    this.pad = pickPad(this._list());
    if (!this.pad) return;
    const w = this.w;
    const s = readPad(this.pad, this.state);
    this.state = s;
    if (s.active) {
      w._lastInputAt = performance.now();
      if (!this.using) { this.using = true; w.cb.onPad?.(true); }
    }
    if (!this.using) return;
    this.menu = Boolean(w.cb.onPadMenu?.(s, dt));
    if (this.menu) { this._hold(false, false); return; }
    const foot = !w.inCar && !w.ridingCar && !w.ridingPeerId;
    if (s.look.mag) {
      const k = PAD.lookPxPerS * s.look.mag * dt * padHelp(w.combat?.onCrosshair && w.combat.aimTarget && foot) * (w.lookSens || 1); // _dragLook slows it in a scope
      w._dragLook(s.look.x * k, s.look.y * k * 0.7);
    }
    if (w.photoMode) { for (const b of s.pressed) w.cb.onPhotoPad?.(b); return; } // V_107
    const hands = foot && !w.kitchen.open && !w.stories.open; // V_91: a cook holds a bowl, not a weapon
    this._hold(hands && s.gas > 0.3, hands && s.brake > 0.3);
    for (const b of s.pressed) this._press(b, foot);
  }

  _hold(fire, aim) {
    const w = this.w;
    if (fire !== this.trigger) { this.trigger = fire; w.setTrigger(fire); }
    if (aim !== this.scope) {
      this.scope = aim;
      if (Boolean(w.combat?.scoped) !== aim) w.toggleScope();
    }
  }

  _press(b, foot) {
    const w = this.w;
    if (w.karaoke.pad(b) || w.kitchen.pad(b) || w.stories.pad(b) || w.party.pad(b)) return;
    if (b === 'a') {
      if (w.timingGame) w.pressTimingGame();
      else if (w.fishingState.phase !== 'idle') w.reelFishing();
    } else if (b === 'x') w.pressAction();
    else if (b === 'y') w.useVehicle();
    else if (b === 'b') w.togglePassenger();
    else if (b === 'back' || b === 'rs') w.cycleCameraMode();
    else if (b === 'lb' && foot) w.reloadWeapon();
    else if (b === 'lb' && w.inCar && w.inCar.kind !== 'heli' && w.inCar.kind !== 'plane') w.honk();
    else if (b === 'rb' && foot) w.useActiveToy();
    else if (b === 'left' || b === 'right') w.combat?.cycleWeapon(b === 'right' ? 1 : -1);
    else if (b === 'down') w.callMyCar();
  }

  /** A short rumble next to the phone's own vibration. */
  rumble(ms, strength = 0.5) {
    if (!this.using) return;
    try {
      this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 3, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
    } catch { /* no rumble on this pad */ }
  }
}
