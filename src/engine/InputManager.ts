export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  boost: boolean;
  jump: boolean;
  sprint: boolean;
  horn: boolean;
  // Touch overrides (Tablet / Mobile multi-touch)
  touchSteer: number; // -1..1
  touchThrottle: number; // 0..1
  touchBrake: number; // 0..1
  touchBoost: boolean;
  touchHandbrake: boolean;
  touchMoveX: number; // -1..1 on-foot joystick
  touchMoveY: number; // -1..1 on-foot joystick
  touchJump: boolean;
  touchSprint: boolean;
}

export type OneShotAction =
  | 'enterExit'
  | 'toggleHeadlights'
  | 'toggleHighBeams'
  | 'toggleLeftBlinker'
  | 'toggleRightBlinker'
  | 'toggleHazards'
  | 'toggleCruise'
  | 'toggleTransmission'
  | 'shiftUp'
  | 'shiftDown'
  | 'cycleCamera'
  | 'recoverVehicle'
  | 'toggleDoors'
  | 'toggleSiren'
  | 'interactZone';

export class InputManager {
  public state: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
    jump: false,
    sprint: false,
    horn: false,
    touchSteer: 0,
    touchThrottle: 0,
    touchBrake: 0,
    touchBoost: false,
    touchHandbrake: false,
    touchMoveX: 0,
    touchMoveY: 0,
    touchJump: false,
    touchSprint: false,
  };

  public orbitYawDelta = 0;
  public orbitPitchDelta = 0;
  public zoomDelta = 0;
  public isRightDragging = false;

  private listeners = new Map<OneShotAction, Set<() => void>>();
  private canvas: HTMLCanvasElement;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeTouchId: number | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  on(action: OneShotAction, cb: () => void): () => void {
    if (!this.listeners.has(action)) this.listeners.set(action, new Set());
    this.listeners.get(action)!.add(cb);
    return () => this.listeners.get(action)?.delete(cb);
  }

  emit(action: OneShotAction) {
    this.listeners.get(action)?.forEach((cb) => cb());
  }

  consumeOrbitDeltas() {
    const out = {
      yaw: this.orbitYawDelta,
      pitch: this.orbitPitchDelta,
      zoom: this.zoomDelta,
    };
    this.orbitYawDelta = 0;
    this.orbitPitchDelta = 0;
    this.zoomDelta = 0;
    return out;
  }

  private isTypingInInput(e: KeyboardEvent): boolean {
    const tag = (e.target as HTMLElement | null)?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.isTypingInInput(e)) return;

    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = true;
        break;
      case 'Space':
        this.state.handbrake = true;
        this.state.jump = true;
        break;
      case 'KeyB':
        this.state.handbrake = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.state.boost = true;
        this.state.sprint = true;
        break;
      case 'KeyN':
        this.state.boost = true;
        break;
      case 'KeyH':
      case 'KeyG':
        this.state.horn = true;
        break;
    }

    if (e.repeat) return;

    switch (e.code) {
      case 'KeyF':
        this.emit('enterExit');
        break;
      case 'KeyE':
        this.emit('shiftUp');
        this.emit('interactZone');
        break;
      case 'KeyQ':
        this.emit('shiftDown');
        break;
      case 'KeyL':
        this.emit('toggleHeadlights');
        break;
      case 'KeyJ':
        this.emit('toggleHighBeams');
        break;
      case 'KeyZ':
        this.emit('toggleLeftBlinker');
        break;
      case 'KeyC':
        this.emit('toggleRightBlinker');
        break;
      case 'KeyX':
        this.emit('toggleHazards');
        break;
      case 'KeyY':
        this.emit('toggleCruise');
        break;
      case 'KeyM':
        this.emit('toggleTransmission');
        break;
      case 'KeyV':
        this.emit('cycleCamera');
        break;
      case 'KeyR':
        this.emit('recoverVehicle');
        break;
      case 'KeyT':
        this.emit('toggleDoors');
        break;
      case 'KeyU':
        this.emit('toggleSiren');
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = false;
        break;
      case 'Space':
        this.state.handbrake = false;
        this.state.jump = false;
        break;
      case 'KeyB':
        this.state.handbrake = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.state.boost = false;
        this.state.sprint = false;
        break;
      case 'KeyN':
        this.state.boost = false;
        break;
      case 'KeyH':
      case 'KeyG':
        this.state.horn = false;
        break;
    }
  };

  private onBlur = () => {
    this.state.forward = false;
    this.state.backward = false;
    this.state.left = false;
    this.state.right = false;
    this.state.handbrake = false;
    this.state.boost = false;
    this.state.jump = false;
    this.state.sprint = false;
    this.state.horn = false;
    this.isRightDragging = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 2 || e.button === 0) {
      this.isRightDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isRightDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.orbitYawDelta -= dx * 0.0055;
    this.orbitPitchDelta += dy * 0.0045;
  };

  private onMouseUp = () => {
    this.isRightDragging = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    if (this.activeTouchId !== null || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    this.activeTouchId = t.identifier;
    this.lastPointerX = t.clientX;
    this.lastPointerY = t.clientY;
    this.isRightDragging = true;
  };

  private onTouchMove = (e: TouchEvent) => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeTouchId) {
        const dx = t.clientX - this.lastPointerX;
        const dy = t.clientY - this.lastPointerY;
        this.lastPointerX = t.clientX;
        this.lastPointerY = t.clientY;
        this.orbitYawDelta -= dx * 0.006;
        this.orbitPitchDelta += dy * 0.0045;
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeTouchId) {
        this.activeTouchId = null;
        this.isRightDragging = false;
        break;
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    this.zoomDelta += Math.sign(e.deltaY) * 0.7;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    canvas_remove: {
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
      window.removeEventListener('mousemove', this.onMouseMove);
      window.removeEventListener('mouseup', this.onMouseUp);
      this.canvas.removeEventListener('touchstart', this.onTouchStart);
      this.canvas.removeEventListener('touchmove', this.onTouchMove);
      this.canvas.removeEventListener('touchend', this.onTouchEnd);
      this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
      this.canvas.removeEventListener('wheel', this.onWheel);
      this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    }
  }
}
