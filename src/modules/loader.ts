/**
 * Page loader (partials/loader.html). The faces play once in CSS (~1.2s); this module waits until
 * that has played AND the page is ready (load event + fonts), then fades the loader out and lets the
 * page's own build-ins start. `loaderDone` resolves at that moment (immediately if no loader shows).
 */
const MIN_MS = 1250; // three faces at 0.4s each, plus the first pop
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
  const showing = !!el && document.documentElement.classList.contains('anim');
  if (!showing) {
    finish(el);
    el?.remove();
    return Promise.resolve();
  }
  const elapsed = performance.now();
  return Promise.race([Promise.all([pageReady(), wait(MIN_MS - elapsed)]), wait(MAX_MS - elapsed)]).then(() => finish(el));
})();

// Restored from the back/forward cache: the page is already built, so skip the loader.
addEventListener('pageshow', (e) => {
  if (e.persisted) finish(document.querySelector<HTMLElement>('[data-loader]'));
});
