import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './motion';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

/** Inertial "liquid" scrolling, driven by GSAP's ticker so ScrollTrigger stays in sync. */
export function initSmoothScroll(): Lenis | null {
  if (prefersReducedMotion()) return null;

  lenis = new Lenis({
    lerp: 0.165,
    wheelMultiplier: 1,
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

function headerOffset(): number {
  const header = document.querySelector<HTMLElement>('[data-header] .site-header__panel');
  return header ? -(header.offsetHeight + 24) : 0;
}

/** Smoothly scroll to a selector, leaving room for the sticky header. */
export function scrollToTarget(selector: string): void {
  const target = document.querySelector<HTMLElement>(selector);
  if (!target) return;
  // Measure without any in-flight reveal transform so we land exactly under the header.
  const revealY = Number(gsap.getProperty(target, 'y')) || 0;
  const top = target.getBoundingClientRect().top + window.scrollY - revealY + headerOffset();
  if (lenis) {
    lenis.scrollTo(top, { duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
  } else {
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
  target.setAttribute('tabindex', '-1');
  // focusVisible: false — screen readers follow the jump, but no outline is drawn (CSS covers older browsers).
  target.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
}

/**
 * Smooth-scroll in-page links (e.g. About → "A born hybrid"). Any link whose URL points at this
 * page with a #hash that exists here is handled; links to other pages navigate normally.
 */
export function initAnchorLinks(onNavigate?: () => void): void {
  document.querySelectorAll<HTMLAnchorElement>('a[href*="#"]').forEach((link) => {
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || url.hash.length < 2) return;

    link.addEventListener('click', (event) => {
      event.preventDefault();
      onNavigate?.();
      if (url.hash === '#top') {
        if (lenis) lenis.scrollTo(0, { duration: 1.2 });
        else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        return;
      }
      if (!document.querySelector(url.hash)) return;
      scrollToTarget(url.hash);
      history.replaceState(null, '', url.hash);
    });
  });
}

/** Arriving from another page with a #hash (e.g. a case study's "About" link): glide to it once laid out. */
export function scrollToHashOnArrival(): void {
  const hash = location.hash;
  if (hash.length < 2 || hash === '#top' || !document.querySelector(hash)) return;
  history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  const go = () => setTimeout(() => scrollToTarget(hash), 150);
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  Promise.all([fontsReady, new Promise((r) => (document.readyState === 'complete' ? r(null) : addEventListener('load', r, { once: true })))]).then(go);
}
