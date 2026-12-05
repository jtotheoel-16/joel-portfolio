/**
 * Page loader (partials/loader.html), shown on the first page of a visit only. The faces cycle in CSS;
 * this module waits for two full cycles (~2.4s) AND the page being ready (load event + fonts).
 * Then the star grows to fill the screen (its white becomes the page's white frame), the overlay fades
 * to reveal the page, and the page's own build-ins start. `loaderDone` resolves as the page is revealed
 * (immediately when no loader shows).
 */
const MIN_MS = 2440; // two full cycles of the three faces (1.26s each), exiting on the last face
const MAX_MS = 5000; // never hold the page longer than this
const EXPAND_MS = 600; // star grows to cover the screen (overlay starts fading just before it finishes)
const FADE_MS = 400; // overlay fades to reveal the page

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

/** Grow the star until it covers the viewport, then fade the overlay and hand over to the page. */
function exit(el: HTMLElement): Promise<void> {
  const mark = el.querySelector<HTMLElement>('.loader__grow');
  if (mark) {
    // The star's scallops dip to ~0.42 of its width from the centre; scale until that circle covers the corners.
    const r = mark.getBoundingClientRect().width * 0.42;
    el.style.setProperty('--cover', String(Math.hypot(innerWidth, innerHeight) / 2 / r + 0.3));
  }
  el.classList.add('is-expanding');
  return wait(EXPAND_MS).then(() => {
    document.documentElement.classList.remove('is-loading');
    el.classList.add('is-done');
    setTimeout(() => el.remove(), FADE_MS + 50);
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
