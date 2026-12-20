// Keyboard and mouse, merged into one set of pilot intentions.
// Arrow keys and WASD-style banking, W/S throttle, mouse as a gentle
// stick when it moves away from screen centre.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, seen: 0 };

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    hooks.onKey(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
    mouse.active = true;
    mouse.seen = performance.now();
  });
  canvas.addEventListener('pointerdown', () => hooks.onPointer());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.onWheel(Math.sign(e.deltaY));
  }, { passive: false });

  const has = (...codes) => codes.some((c) => keys.has(c));
  const dead = (v, band) => (Math.abs(v) < band ? 0 : (v - Math.sign(v) * band) / (1 - band));

  return {
    sample() {
      let pitch = (has('ArrowUp') ? 1 : 0) - (has('ArrowDown') ? 1 : 0);
      let bank = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0);
      if (mouse.active && performance.now() - mouse.seen < 4000 && pitch === 0 && bank === 0) {
        pitch = -dead(mouse.y, 0.12);
        bank = dead(mouse.x, 0.12);
      }
      return {
        pitch, bank,
        throttleUp: has('KeyW', 'ShiftLeft', 'ShiftRight'),
        throttleDown: has('KeyS', 'ControlLeft'),
        brake: has('Space'),
      };
    },
  };
}
