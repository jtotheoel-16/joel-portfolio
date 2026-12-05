/**
 * Page loader (partials/loader.html), shown on the first page of a visit only. The faces cycle in CSS;
 * this module waits for at least one full cycle (~1.25s) AND the page being ready (load event + fonts),
 * then fades the loader out and lets the page's own build-ins start. `loaderDone` resolves at that
 * moment (immediately when no loader shows).
 */
const MIN_MS = 1200; // one full cycle of the three faces (0.42s each), exiting on the last face
const MAX_MS = 4000; // never hold the page longer than this
const FADE_MS = 450;

const pageReady = (): Promise<unknown> =>
  Promise.all([
    document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })),
    document.fonts?.ready ?? Promise.resolve(),
  ]);

const wait = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

function finish(el: HTMLElement | null): void {
  document.documentElement.classList.remove('is-loading');
  if (!el) return;
  el.classList.add('is-done');
  setTimeout(() => el.remove(), FADE_MS + 50);
}

export const loaderDone: Promise<void> = (() => {
  const el = document.querySelector<HTMLElement>('[data-loader]');
  // The inline head script sets is-loading only on the first page of a visit (and not for reduced motion).
  const showing = !!el && document.documentElement.classList.contains('is-loading');
  if (!showing) {
    finish(el);
    el?.remove();
    return Promise.resolve();
  }
  try {
    sessionStorage.setItem('jk-loader-seen', '1');
  } catch {
    /* storage unavailable: the loader just shows again next page */
  }
  const elapsed = performance.now();
  return Promise.race([Promise.all([pageReady(), wait(MIN_MS - elapsed)]), wait(MAX_MS - elapsed)]).then(() => finish(el));
})();

// Restored from the back/forward cache: the page is already built, so skip the loader.
addEventListener('pageshow', (e) => {
  if (e.persisted) finish(document.querySelector<HTMLElement>('[data-loader]'));
});
