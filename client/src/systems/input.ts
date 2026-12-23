import { MOUSE_SENSITIVITY, PITCH_MAX, PITCH_MIN } from '../config';

// Mutable input state read every frame by systems. Not React state: changing it never re-renders.
// Keys use KeyboardEvent.code, which is the physical key, so WASD also works on AZERTY.
const keys = new Set<string>();

export const input = {
  yaw: 0,
  pitch: -0.15,
  fireHeld: false,
  /** Left click since the last frame: a tap shorter than one frame still fires once. */
  fireTapped: false,
  jumpQueued: false,
  reloadQueued: false,
  /** Digit key pressed (1-9) since last read, or 0: picks a gun while allowed. */
  weaponKeyQueued: 0,
  /** Scoped in (aiming): right mouse button held while the pointer is locked in a fight, alive (set by FightControls). */
  aiming: false,
  /** Right mouse button held since a press with the pointer locked; FightControls turns it into `aiming`. */
  aimHeld: false,
  /** Mouse look speed multiplier: 1 / zoom while scoped (set by FightControls). */
  lookScale: 1,
  locked: false,
  isDown: (code: string): boolean => keys.has(code),
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * Wires keyboard, mouse and pointer lock to `input`. A click on the canvas locks the pointer
 * only when `canLock()` says so (during fights). Returns a cleanup function.
 */
export function attachInput(
  canvas: HTMLCanvasElement,
  onLockChange: (locked: boolean) => void,
  canLock: () => boolean,
): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) input.jumpQueued = true;
    if (e.code === 'KeyR' && !e.repeat) input.reloadQueued = true;
    if (/^Digit[1-9]$/.test(e.code) && !e.repeat) input.weaponKeyQueued = Number(e.code.slice(5));
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const onBlur = () => {
    keys.clear();
    input.fireHeld = false;
    input.fireTapped = false;
    input.aimHeld = false;
  };
  const onClick = () => {
    if (canLock() && document.pointerLockElement !== canvas) {
      // Some browsers return a promise that rejects when lock is refused; others return nothing.
      void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    }
  };
  // Ask the document, not `input.locked`: pointerlockchange can arrive after the first mousedown.
  const isLocked = () => document.pointerLockElement === canvas;
  const onMouseDown = (e: MouseEvent) => {
    if (isLocked() && e.button === 0) {
      input.fireHeld = true;
      input.fireTapped = true;
    }
    if (isLocked() && e.button === 2 && canLock()) input.aimHeld = true;
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) input.fireHeld = false;
    if (e.button === 2) input.aimHeld = false;
  };
  // Right click aims: never open the browser's menu over the game.
  const onContextMenu = (e: MouseEvent) => e.preventDefault();
  const onMouseMove = (e: MouseEvent) => {
    if (!isLocked()) return;
    const k = MOUSE_SENSITIVITY * input.lookScale;
    input.yaw -= e.movementX * k;
    input.pitch = clamp(input.pitch - e.movementY * k, PITCH_MIN, PITCH_MAX);
  };
  const onPointerLockChange = () => {
    input.locked = document.pointerLockElement === canvas;
    if (!input.locked) {
      input.fireHeld = false;
      input.fireTapped = false;
      input.aimHeld = false;
    }
    onLockChange(input.locked);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onPointerLockChange);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('click', onClick);
    canvas.removeEventListener('contextmenu', onContextMenu);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
  };
}
