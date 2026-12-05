/**
 * Page loader (partials/loader.html), shown on the first page of a visit only. The faces cycle in CSS;
 * this module waits for two full cycles (~2.4s) AND the page being ready (load event + fonts).
 * Then the star morphs into the page's white frame, the overlay steps aside to reveal the page, and the
 * page's own build-ins start. `loaderDone` resolves as the page is revealed
 * (immediately when no loader shows).
 */
const MIN_MS = 2440; // two full cycles of the three faces (1.26s each), exiting on the last face
const MAX_MS = 5000; // never hold the page longer than this
const MORPH_MS = 750; // star → page frame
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

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Morph the (turning) star into the page's white card: both outlines are sampled to the same number of
 * points, the card's points are rotated to line up with the star's, and the shape is blended from one to
 * the other. When it lands it IS the card, so the overlay simply steps aside and the page builds in.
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

  // Where the card is: its outline in screen space.
  const rect = card.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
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

  const draw = (t: number) => {
    let d = '';
    for (let i = 0; i < MORPH_POINTS; i++) {
      const x = from[i][0] + (to[i][0] - from[i][0]) * t;
      const y = from[i][1] + (to[i][1] - from[i][1]) * t;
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
      draw(easeInOut(p));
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
  return Promise.race([Promise.all([pageReady(), wait(MIN_MS - elapsed)]), wait(MAX_MS - elapsed)]).then(() => exit(el));
})();

// Restored from the back/forward cache: the page is already built, so skip the loader.
addEventListener('pageshow', (e) => {
  if (e.persisted) skip(document.querySelector<HTMLElement>('[data-loader]'));
});
