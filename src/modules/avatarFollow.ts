import { hasFinePointer, prefersReducedMotion } from './motion';

/**
 * The nav memoji turns toward the cursor, as if looking at it.
 * The transform lives on the [data-avatar-follow] wrapper so the image's own hover tilt still layers on top.
 * Mouse/trackpad only; reduced-motion visitors get a still face.
 */
export function initAvatarFollow(): void {
  const face = document.querySelector<HTMLElement>('[data-avatar-follow]');
  if (!face || !hasFinePointer() || prefersReducedMotion()) return;

  const MAX_Y = 30; // turn left/right (deg)
  const MAX_X = 20; // look up/down (deg)
  const MAX_Z = 9; // head tilt (deg)
  const MAX_T = 4; // drift (px)
  const EASE = 0.14;
  const CURVE = 0.6; // <1 = front-loaded: small cursor moves still turn the head visibly

  let nx = 0, ny = 0; // current, -1…1
  let tx = 0, ty = 0; // target
  let raf = 0;

  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const shape = (v: number) => Math.sign(v) * Math.abs(clamp(v)) ** CURVE;

  const render = () => {
    face.style.transform =
      `perspective(120px) translate(${(nx * MAX_T).toFixed(2)}px, ${(ny * MAX_T).toFixed(2)}px) ` +
      `rotateY(${(nx * MAX_Y).toFixed(2)}deg) rotateX(${(-ny * MAX_X).toFixed(2)}deg) rotate(${(nx * MAX_Z).toFixed(2)}deg)`;
  };

  const loop = () => {
    nx += (tx - nx) * EASE;
    ny += (ty - ny) * EASE;
    if (Math.abs(tx - nx) < 0.001 && Math.abs(ty - ny) < 0.001) {
      nx = tx;
      ny = ty;
      render();
      raf = 0;
      return;
    }
    render();
    raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      const r = face.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // Scale each side by its own room to the viewport edge: the avatar sits top-left, so a full
      // turn happens at whichever edge the cursor heads for, left as much as right.
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      tx = shape(dx / Math.max(60, dx < 0 ? cx : window.innerWidth - cx));
      ty = shape(dy / Math.max(60, dy < 0 ? cy : window.innerHeight - cy));
      kick();
    },
    { passive: true },
  );

  const recenter = () => {
    tx = ty = 0;
    kick();
  };
  document.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget) recenter();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recenter();
  });
}
