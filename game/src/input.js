// Keyboard and mouse input. Arrows/WASD fly, Shift/Ctrl throttle, F flaps,
// B or Space brake/drop context, C view, M mouse-steer, P pause, H help.
export const keys = {};
export const mouse = { x: 0.5, y: 0.5, down: false, steer: false };

export function initInput(canvas, onAction) {
  addEventListener('keydown', e => {
    if (e.repeat) return;
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    onAction(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width; mouse.y = (e.clientY - r.top) / r.height;
  });
  canvas.addEventListener('pointerdown', e => { mouse.down = true; onAction('PointerDown', e); });
  addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); onAction(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); }, { passive: false });
}

// Continuous flight controls sampled each frame.
export function readControls() {
  let roll = 0, pitch = 0, yaw = 0;
  if (keys.ArrowLeft || keys.KeyA) roll -= 1;
  if (keys.ArrowRight || keys.KeyD) roll += 1;
  if (keys.ArrowUp || keys.KeyW) pitch += 1;        // pull back = climb (flight-sim convention noted in help)
  if (keys.ArrowDown || keys.KeyS) pitch -= 1;
  if (keys.KeyQ) yaw -= 1;
  if (keys.KeyE) yaw += 1;
  if (mouse.steer) {
    roll += (mouse.x - 0.5) * 2.6;
    pitch += (0.5 - mouse.y) * 2.4;
  }
  const cl = v => Math.max(-1, Math.min(1, v));
  return {
    roll: cl(roll), pitch: cl(pitch), yaw,
    throttleUp: !!(keys.ShiftLeft || keys.ShiftRight || keys.Equal),
    throttleDown: !!(keys.ControlLeft || keys.ControlRight || keys.Minus),
    brake: !!(keys.KeyB || keys.Space),
  };
}
