/**
 * InputSystem.ts
 * Manages keyboard (with custom keybinds), mouse (with invertY), pointer lock,
 * toggle/hold crouch & sprint, corner leaning, quick-wheel slots, map toggle,
 * and touch/gamepad input state.
 */
import { DEFAULT_KEYBINDS, KeybindMap } from './SettingsStore';

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  crouch: boolean;
  holdBreath: boolean;
  interactPressed: boolean;
  interactHeld: boolean;
  flashlightPressed: boolean;
  pausePressed: boolean;
  mapPressed: boolean;
  leanLeft: boolean;
  leanRight: boolean;
  quickSlotPressed: 1 | 2 | 3 | 4 | 5 | null;
  journalPressed: boolean;
  chalkPressed: boolean;
  timerPressed: boolean;
  syringePressed: boolean;
  focusBeamPressed: boolean;
  focusBeamHeld: boolean;
  photoModePressed: boolean;
  pingWheelHeld: boolean;
  quickPeekHeld: boolean;
  saltWardPressed: boolean;
  doorWedgePressed: boolean;
  compassPressed: boolean;
  bestiaryPressed: boolean;
  smellingSaltsPressed: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

export class InputSystem {
  private keys = new Set<string>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private interactQueued = false;
  private flashlightQueued = false;
  private pauseQueued = false;
  private mapQueued = false;
  private journalQueued = false;
  private chalkQueued = false;
  private timerQueued = false;
  private syringeQueued = false;
  private focusBeamQueued = false;
  private photoModeQueued = false;
  private saltWardQueued = false;
  private doorWedgeQueued = false;
  private compassQueued = false;
  private bestiaryQueued = false;
  private smellingSaltsQueued = false;
  private quickSlotQueued: 1 | 2 | 3 | 4 | 5 | null = null;
  private isPointerLocked = false;
  private sensitivity = 0.0022;
  private invertY = false;
  private toggleCrouch = false;
  private toggleSprint = false;
  private crouchToggledOn = false;
  private sprintToggledOn = false;
  private keybinds: KeybindMap = { ...DEFAULT_KEYBINDS };
  private domElement: HTMLElement | null = null;

  // Gamepad edge-trigger tracking
  private prevGpButtons: boolean[] = [];

  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
  private onPointerLockChangeBound = () => this.handlePointerLockChange();

  public attach(element: HTMLElement): void {
    this.domElement = element;
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('mousemove', this.onMouseMoveBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.keys.clear();
    this.domElement = null;
  }

  public setSensitivity(value: number): void {
    this.sensitivity = value;
  }

  public getSensitivity(): number {
    return this.sensitivity;
  }

  public configureOptions(opts: {
    invertY?: boolean;
    toggleCrouch?: boolean;
    toggleSprint?: boolean;
    keybinds?: KeybindMap;
  }): void {
    if (typeof opts.invertY === 'boolean') this.invertY = opts.invertY;
    if (typeof opts.toggleCrouch === 'boolean') {
      this.toggleCrouch = opts.toggleCrouch;
      if (!opts.toggleCrouch) this.crouchToggledOn = false;
    }
    if (typeof opts.toggleSprint === 'boolean') {
      this.toggleSprint = opts.toggleSprint;
      if (!opts.toggleSprint) this.sprintToggledOn = false;
    }
    if (opts.keybinds) {
      this.keybinds = { ...DEFAULT_KEYBINDS, ...opts.keybinds };
    }
  }

  public getPointerLocked(): boolean {
    return this.isPointerLocked;
  }

  public requestPointerLock(): void {
    this.domElement?.requestPointerLock?.();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (code === this.keybinds.pingWheel && this.isPointerLocked) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      if (code === this.keybinds.interact || code === 'KeyE') this.interactQueued = true;
      if (code === this.keybinds.flashlight) this.flashlightQueued = true;
      if (code === this.keybinds.map) this.mapQueued = true;
      if (code === this.keybinds.journal) this.journalQueued = true;
      if (code === this.keybinds.chalk) this.chalkQueued = true;
      if (code === this.keybinds.timer) this.timerQueued = true;
      if (code === this.keybinds.syringe) this.syringeQueued = true;
      if (code === this.keybinds.focusBeam) this.focusBeamQueued = true;
      if (code === this.keybinds.saltWard) this.saltWardQueued = true;
      if (code === this.keybinds.doorWedge) this.doorWedgeQueued = true;
      if (code === this.keybinds.compass) this.compassQueued = true;
      if (code === this.keybinds.bestiary) this.bestiaryQueued = true;
      if (code === this.keybinds.smellingSalts) this.smellingSaltsQueued = true;
      if (code === 'KeyP') this.photoModeQueued = true;
      if (code === 'Escape') this.pauseQueued = true;
      if (code === 'Digit1') this.quickSlotQueued = 1;
      if (code === 'Digit2') this.quickSlotQueued = 2;
      if (code === 'Digit3') this.quickSlotQueued = 3;
      if (code === 'Digit4') this.quickSlotQueued = 4;
      if (code === 'Digit5') this.quickSlotQueued = 5;

      if (this.toggleCrouch && (code === this.keybinds.crouch || code === 'ControlLeft')) {
        this.crouchToggledOn = !this.crouchToggledOn;
      }
      if (this.toggleSprint && (code === this.keybinds.sprint || code === 'ShiftRight')) {
        this.sprintToggledOn = !this.sprintToggledOn;
      }
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isPointerLocked) return;
    this.lookDeltaX += e.movementX * this.sensitivity;
    this.lookDeltaY += e.movementY * this.sensitivity * (this.invertY ? -1 : 1);
  }

  private handlePointerLockChange(): void {
    this.isPointerLocked = document.pointerLockElement === this.domElement;
  }

  public addLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx * this.sensitivity;
    this.lookDeltaY += dy * this.sensitivity * (this.invertY ? -1 : 1);
  }

  public setVirtualKey(code: string, pressed: boolean): void {
    if (pressed) {
      if (!this.keys.has(code)) {
        if (code === 'KeyE' || code === this.keybinds.interact) this.interactQueued = true;
        if (code === 'KeyF' || code === this.keybinds.flashlight) this.flashlightQueued = true;
        if (code === 'KeyM' || code === this.keybinds.map) this.mapQueued = true;
        if (code === 'KeyJ' || code === this.keybinds.journal) this.journalQueued = true;
        if (code === 'KeyK' || code === this.keybinds.chalk) this.chalkQueued = true;
        if (code === 'KeyU' || code === this.keybinds.timer) this.timerQueued = true;
        if (code === 'KeyY' || code === this.keybinds.syringe) this.syringeQueued = true;
        if (code === 'KeyV' || code === this.keybinds.focusBeam) this.focusBeamQueued = true;
        if (code === 'KeyH' || code === this.keybinds.saltWard) this.saltWardQueued = true;
        if (code === 'KeyG' || code === this.keybinds.doorWedge) this.doorWedgeQueued = true;
        if (code === 'KeyN' || code === this.keybinds.compass) this.compassQueued = true;
        if (code === 'KeyI' || code === this.keybinds.bestiary) this.bestiaryQueued = true;
        if (code === 'KeyO' || code === this.keybinds.smellingSalts) this.smellingSaltsQueued = true;
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public poll(): InputState {
    const gamepads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];
    let gpForward = false;
    let gpBackward = false;
    let gpLeft = false;
    let gpRight = false;
    let gpSprint = false;
    let gpCrouch = false;
    let gpHoldBreath = false;
    let gpLeanLeft = false;
    let gpLeanRight = false;
    let gpInteractHeld = false;

    if (gp) {
      const deadzone = 0.2;
      if (gp.axes[1] < -deadzone) gpForward = true;
      if (gp.axes[1] > deadzone) gpBackward = true;
      if (gp.axes[0] < -deadzone) gpLeft = true;
      if (gp.axes[0] > deadzone) gpRight = true;
      if (Math.abs(gp.axes[2] ?? 0) > deadzone) {
        this.lookDeltaX += (gp.axes[2] ?? 0) * 14 * this.sensitivity;
      }
      if (Math.abs(gp.axes[3] ?? 0) > deadzone) {
        this.lookDeltaY += (gp.axes[3] ?? 0) * 14 * this.sensitivity * (this.invertY ? -1 : 1);
      }

      const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
      const justPressed = (idx: number) => pressed(idx) && !this.prevGpButtons[idx];

      gpSprint = pressed(10); // L3
      gpCrouch = pressed(1) || pressed(11); // B or R3
      gpHoldBreath = pressed(6); // L2
      gpLeanLeft = pressed(4); // L1
      gpLeanRight = pressed(5); // R1
      gpInteractHeld = pressed(0); // A

      if (justPressed(0)) this.interactQueued = true;
      if (justPressed(2)) this.flashlightQueued = true; // X
      if (justPressed(3)) this.mapQueued = true; // Y
      if (justPressed(9)) this.pauseQueued = true; // Start

      this.prevGpButtons = gp.buttons.map((b) => Boolean(b?.pressed));
    }

    const crouchHeld = this.keys.has(this.keybinds.crouch) || this.keys.has('ControlLeft') || gpCrouch;
    const sprintHeld = this.keys.has(this.keybinds.sprint) || this.keys.has('ShiftRight') || gpSprint;

    const state: InputState = {
      forward: this.keys.has('KeyW') || this.keys.has('ArrowUp') || gpForward,
      backward: this.keys.has('KeyS') || this.keys.has('ArrowDown') || gpBackward,
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft') || gpLeft,
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight') || gpRight,
      sprint: this.toggleSprint ? this.sprintToggledOn : sprintHeld,
      crouch: this.toggleCrouch ? this.crouchToggledOn : crouchHeld,
      holdBreath: this.keys.has(this.keybinds.holdBreath) || gpHoldBreath,
      interactPressed: this.interactQueued,
      interactHeld: this.keys.has(this.keybinds.interact) || this.keys.has('KeyE') || gpInteractHeld,
      flashlightPressed: this.flashlightQueued,
      pausePressed: this.pauseQueued,
      mapPressed: this.mapQueued,
      leanLeft: this.keys.has(this.keybinds.leanLeft) || gpLeanLeft,
      leanRight: this.keys.has(this.keybinds.leanRight) || gpLeanRight,
      quickSlotPressed: this.quickSlotQueued,
      journalPressed: this.journalQueued,
      chalkPressed: this.chalkQueued,
      timerPressed: this.timerQueued,
      syringePressed: this.syringeQueued,
      focusBeamPressed: this.focusBeamQueued,
      focusBeamHeld: this.keys.has(this.keybinds.focusBeam),
      photoModePressed: this.photoModeQueued,
      pingWheelHeld: this.keys.has(this.keybinds.pingWheel),
      quickPeekHeld: this.keys.has('AltLeft') || this.keys.has('AltRight'),
      saltWardPressed: this.saltWardQueued,
      doorWedgePressed: this.doorWedgeQueued,
      compassPressed: this.compassQueued,
      bestiaryPressed: this.bestiaryQueued,
      smellingSaltsPressed: this.smellingSaltsQueued,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
    };

    this.interactQueued = false;
    this.flashlightQueued = false;
    this.pauseQueued = false;
    this.mapQueued = false;
    this.journalQueued = false;
    this.chalkQueued = false;
    this.timerQueued = false;
    this.syringeQueued = false;
    this.focusBeamQueued = false;
    this.photoModeQueued = false;
    this.saltWardQueued = false;
    this.doorWedgeQueued = false;
    this.compassQueued = false;
    this.bestiaryQueued = false;
    this.smellingSaltsQueued = false;
    this.quickSlotQueued = null;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    return state;
  }
}
