// All keyboard and mouse handling lives here: pointer lock, WASD axes, the
// gravity flip key, the five-block palette and mouse buttons for mine/place.

export class Input {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.jumpQueued = false;
    this.primaryHeld = false;
    this.locked = false;
    this.hasLocked = false;
    this.enabled = true;

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onMouseDown = this.onMouseDown.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
    this.onLockChange = this.onLockChange.bind(this);
    this.onWheel = this.onWheel.bind(this);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.primaryHeld = false;
    });
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onLockChange);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    this.keys.add(event.code);

    if (event.code === 'Space') this.jumpQueued = true;
    if (event.code === 'KeyG') this.callbacks.onFlip?.();
    if (event.code === 'KeyR') this.callbacks.onRestart?.();
    if (event.code === 'KeyM') this.callbacks.onMute?.();
    if (event.code === 'Enter' && this.callbacks.onEnter) this.callbacks.onEnter();
    if (event.code.startsWith('Digit')) {
      const slot = Number(event.code.slice(5));
      if (slot >= 1 && slot <= 5) this.callbacks.onSelect?.(slot - 1);
    }
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  onMouseMove(event) {
    if (!this.locked) return;
    this.lookX += event.movementX || 0;
    this.lookY += event.movementY || 0;
  }

  onMouseDown(event) {
    if (event.button === 0) {
      this.primaryHeld = true;
      this.callbacks.onPrimary?.();
    } else if (event.button === 2) {
      this.callbacks.onPlace?.();
    }
  }

  onMouseUp(event) {
    if (event.button === 0) this.primaryHeld = false;
  }

  onWheel(event) {
    if (this.callbacks.onScroll) {
      event.preventDefault();
      this.callbacks.onScroll(event.deltaY > 0 ? 1 : -1);
    }
  }

  onLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    if (this.locked) this.hasLocked = true;
    this.callbacks.onLockChange?.(this.locked, this.hasLocked);
  }

  requestLock() {
    if (!this.canvas.requestPointerLock) return;
    try {
      const result = this.canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Pointer lock is optional: the game still plays with keys if refused.
    }
  }

  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  consumeLook() {
    const look = { dx: this.lookX, dy: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  consumeJump() {
    const value = this.jumpQueued;
    this.jumpQueued = false;
    return value;
  }

  forwardAxis() {
    let value = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) value += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) value -= 1;
    return value;
  }

  strafeAxis() {
    let value = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) value += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) value -= 1;
    return value;
  }
}
