/**
 * InputSystem.ts
 * Manages keyboard, mouse, pointer lock, and touch/gamepad input state.
 */

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  crouch: boolean;
  holdBreath: boolean;
  interactPressed: boolean;
  flashlightPressed: boolean;
  pausePressed: boolean;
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
  private isPointerLocked = false;
  private sensitivity = 0.0022;
  private domElement: HTMLElement | null = null;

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

  public getPointerLocked(): boolean {
    return this.isPointerLocked;
  }

  public requestPointerLock(): void {
    this.domElement?.requestPointerLock?.();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (!this.keys.has(code)) {
      if (code === 'KeyE') this.interactQueued = true;
      if (code === 'KeyF') this.flashlightQueued = true;
      if (code === 'Escape' || code === 'KeyP') this.pauseQueued = true;
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isPointerLocked) return;
    this.lookDeltaX += e.movementX * this.sensitivity;
    this.lookDeltaY += e.movementY * this.sensitivity;
  }

  private handlePointerLockChange(): void {
    this.isPointerLocked = document.pointerLockElement === this.domElement;
  }

  /**
   * Injects virtual/mobile or gamepad look deltas.
   */
  public addLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx * this.sensitivity;
    this.lookDeltaY += dy * this.sensitivity;
  }

  /**
   * Injects a virtual key state (for mobile touch controls).
   */
  public setVirtualKey(code: string, pressed: boolean): void {
    if (pressed) {
      if (!this.keys.has(code)) {
        if (code === 'KeyE') this.interactQueued = true;
        if (code === 'KeyF') this.flashlightQueued = true;
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public poll(): InputState {
    // Poll first connected gamepad if available
    const gamepads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];
    let gpForward = false;
    let gpBackward = false;
    let gpLeft = false;
    let gpRight = false;
    let gpSprint = false;
    let gpCrouch = false;

    if (gp) {
      const deadzone = 0.2;
      if (gp.axes[1] < -deadzone) gpForward = true;
      if (gp.axes[1] > deadzone) gpBackward = true;
      if (gp.axes[0] < -deadzone) gpLeft = true;
      if (gp.axes[0] > deadzone) gpRight = true;
      if (Math.abs(gp.axes[2] ?? 0) > deadzone) {
        this.lookDeltaX += (gp.axes[2] ?? 0) * 12 * this.sensitivity;
      }
      if (Math.abs(gp.axes[3] ?? 0) > deadzone) {
        this.lookDeltaY += (gp.axes[3] ?? 0) * 12 * this.sensitivity;
      }
      gpSprint = Boolean(gp.buttons[10]?.pressed);
      gpCrouch = Boolean(gp.buttons[1]?.pressed);
      if (gp.buttons[0]?.pressed) this.interactQueued = true;
      if (gp.buttons[2]?.pressed) this.flashlightQueued = true;
      if (gp.buttons[9]?.pressed) this.pauseQueued = true;
    }

    const state: InputState = {
      forward: this.keys.has('KeyW') || this.keys.has('ArrowUp') || gpForward,
      backward: this.keys.has('KeyS') || this.keys.has('ArrowDown') || gpBackward,
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft') || gpLeft,
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight') || gpRight,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || gpSprint,
      crouch: this.keys.has('ControlLeft') || this.keys.has('KeyC') || gpCrouch,
      holdBreath: this.keys.has('Space'),
      interactPressed: this.interactQueued,
      flashlightPressed: this.flashlightQueued,
      pausePressed: this.pauseQueued,
      lookDeltaX: this.lookDeltaX,
      lookDeltaY: this.lookDeltaY,
    };

    this.interactQueued = false;
    this.flashlightQueued = false;
    this.pauseQueued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    return state;
  }
}
