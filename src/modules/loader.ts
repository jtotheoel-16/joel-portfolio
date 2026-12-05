/**
 * Page loader (partials/loader.html), shown on the first page of a visit only. The faces cycle in CSS;
 * this module waits for two full cycles (~2.4s) AND the page being ready (load event + fonts).
 * Then the star morphs into the page's white frame, the overlay steps aside to reveal the page, and the
 * page's own build-ins start. `loaderDone` resolves as the page is revealed
 * (immediately when no loader shows).
 */
const MIN_MS = 2440; // two full cycles of the three faces (1.26s each), exiting on the last face
const MAX_MS = 5000; // never hold the page longer than this
const MORPH_MS = 600; // star → page frame
const FADE_MS = 350; // overlay fades to reveal the page's content

const pageReady = (): Promise<unknown> =>
  Promise.all([
    document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })),
    document.fonts?.ready ?? Promise.resolve(),
  ]);

const wait = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

/** Remove the loader at once (no loader this page, or restored from the back/forward cache). */
function skip(el: HTMLElement | null): void {
  document.documentElement.classList.remove('is-loading');
  el?.remove();
}

const MORPH_POINTS = 240;

const CYCLE_MS = 1260; // one loop of the three faces (loader.css)
// Within a loop, the last face is fully on screen from ~0.95s to ~1.21s; exit in that window.
const LAST_FACE_FROM = 960;
const LAST_FACE_TO = 1180;

/**
 * Wait (at most one loop) until the last face is fully showing, so the exit never cuts a face swap
 * in half. The loop's position comes from the faces' own CSS animation clock.
 */
function untilLastFaceShowing(el: HTMLElement): Promise<void> {
  const face = el.querySelector<HTMLElement>('.loader__face');
  const anim = face?.getAnimations?.()[0];
  const now = typeof anim?.currentTime === 'number' ? anim.currentTime : null;
  if (now === null) return Promise.resolve();
  const pos = ((now % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
  if (pos >= LAST_FACE_FROM && pos <= LAST_FACE_TO) return Promise.resolve();
  const target = LAST_FACE_FROM + 60; // a beat into the window
  return wait(((target - pos) + CYCLE_MS) % CYCLE_MS).then(() => undefined);
}

/** Sample `n` evenly spaced points along an SVG path, mapped through `map` into screen space. */
function sample(path: SVGPathElement, n: number, map: (x: number, y: number) => [number, number]): [number, number][] {
  const len = path.getTotalLength();
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = path.getPointAtLength((len * i) / n);
    pts.push(map(p.x, p.y));
  }
  return pts;
}

/** Rounded-rectangle outline (clockwise from top centre), matching the page's white card. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const cx = x + w / 2;
  return [
    `M${cx},${y}`,
    `H${x + w - r}`,
    `A${r},${r} 0 0 1 ${x + w},${y + r}`,
    `V${y + h - r}`,
    `A${r},${r} 0 0 1 ${x + w - r},${y + h}`,
    `H${x + r}`,
    `A${r},${r} 0 0 1 ${x},${y + h - r}`,
    `V${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    'Z',
  ].join(' ');
}

/** Ease out with a small overshoot, so each part of the outline sloshes past and settles. */
const easeOutBack = (x: number) => {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
// Parts of the outline set off at slightly different moments (a gentle wave around the shape).
const WAVE_SPREAD = 0.18;

/**
 * Morph the (turning) star into the page's white card: both outlines are sampled to the same number of
 * points, the card's points are rotated to line up with the star's, and the shape flows from one to the
 * other: parts of the outline set off in a gentle wave and each overshoots a touch before settling, so it
 * reads as liquid. When it lands it IS the card, so the overlay simply steps aside and the page builds in.
 */
function exit(el: HTMLElement): Promise<void> {
  const star = el.querySelector<SVGPathElement>('[data-loader-star]');
  const shape = el.querySelector<SVGSVGElement>('.loader__shape');
  const card = document.querySelector<HTMLElement>('.card');
  const reveal = () => {
    document.documentElement.classList.remove('is-loading');
    el.classList.add('is-done');
    setTimeout(() => el.remove(), FADE_MS + 50);
  };
  if (!star || !shape || !card) {
    reveal();
    return Promise.resolve();
  }

  // Where the star is right now: centre, rendered size and current rotation.
  const box = (shape.parentElement as HTMLElement).getBoundingClientRect(); // unrotated wrapper
  const m = new DOMMatrixReadOnly(getComputedStyle(shape).transform === 'none' ? undefined : getComputedStyle(shape).transform);
  const angle = Math.atan2(m.b, m.a);
  const size = box.width * 0.9552; // star artwork within its frame
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const k = size / 267.454;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const from = sample(star, MORPH_POINTS, (x, y) => {
    const dx = (x - 133.727) * k;
    const dy = (y - 133.727) * k;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });

  // Where the card is: its outline in screen space. The card runs the full page height, so morph into
  // just its visible part (bottom tucked below the screen edge) — the whole outline flows into view.
  const full = card.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
  const rect = { left: full.left, top: full.top, width: full.width, height: Math.min(full.bottom, innerHeight + radius + 8) - full.top };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'loader__morph');
  svg.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
  const guide = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  guide.setAttribute('d', roundedRect(rect.left, rect.top, rect.width, rect.height, radius));
  const morph = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  morph.setAttribute('fill', '#fff');
  svg.append(guide, morph);
  el.append(svg);
  let to = sample(guide, MORPH_POINTS, (x, y) => [x, y]);
  guide.remove();

  // Line the card's points up with the star's (the star has turned), so the shape doesn't twist.
  let best = 0;
  let bestDist = Infinity;
  for (let off = 0; off < MORPH_POINTS; off += 2) {
    let d = 0;
    for (let i = 0; i < MORPH_POINTS; i += 8) {
      const a = from[i];
      const b = to[(i + off) % MORPH_POINTS];
      d += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    }
    if (d < bestDist) {
      bestDist = d;
      best = off;
    }
  }
  to = to.slice(best).concat(to.slice(0, best));

  // Per-point head start: a smooth wave (three lobes) around the outline, so it flows like liquid.
  const delay = from.map((_, i) => WAVE_SPREAD * (0.5 + 0.5 * Math.sin((i / MORPH_POINTS) * Math.PI * 6)));
  const draw = (p: number) => {
    let d = '';
    for (let i = 0; i < MORPH_POINTS; i++) {
      const e = p <= 0 ? 0 : easeOutBack(clamp01((p - delay[i]) / (1 - WAVE_SPREAD)));
      const x = from[i][0] + (to[i][0] - from[i][0]) * e;
      const y = from[i][1] + (to[i][1] - from[i][1]) * e;
      d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    morph.setAttribute('d', `${d}Z`);
  };
  draw(0);
  el.classList.add('is-morphing'); // hides the real star and fades the faces; the morph shape takes over

  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / MORPH_MS);
      draw(p);
      if (p < 1) requestAnimationFrame(tick);
      else {
        // The shape now matches the card exactly; draw the real outline and hand over to the page.
        morph.setAttribute('d', roundedRect(rect.left, rect.top, rect.width, rect.height, radius));
        reveal();
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
}

export const loaderDone: Promise<void> = (() => {
  const el = document.querySelector<HTMLElement>('[data-loader]');
  // The inline head script sets is-loading only on the first page of a visit (and not for reduced motion).
  const showing = !!el && document.documentElement.classList.contains('is-loading');
  if (!showing || !el) {
    skip(el);
    return Promise.resolve();
  }
  try {
    sessionStorage.setItem('jk-loader-seen', '1');
  } catch {
    /* storage unavailable: the loader just shows again next page */
  }
  const elapsed = performance.now();
  return Promise.race([Promise.all([pageReady(), wait(MIN_MS - elapsed)]), wait(MAX_MS - elapsed)])
    .then(() => untilLastFaceShowing(el))
    .then(() => exit(el));
})();

// Restored from the back/forward cache: the page is already built, so skip the loader.
addEventListener('pageshow', (e) => {
  if (e.persisted) skip(document.querySelector<HTMLElement>('[data-loader]'));
});
