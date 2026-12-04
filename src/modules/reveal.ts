import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './motion';

gsap.registerPlugin(ScrollTrigger);

const EASE = 'expo.out';
/** A soft spring: overshoots a hair and settles, so shapes feel like they flow into place. */
const LIQUID = 'elastic.out(1, 0.9)';
const FADE = 'power2.out';

type LiquidFrom = { x?: number; y?: number; scaleX?: number; scaleY?: number; origin?: string; blur?: number };

/**
 * "Droplet" build-in: the element arrives stretched and slightly out of focus, then springs back to
 * its shape and sharpens. Shape and position use the spring; opacity and blur ease out quickly so
 * the content is readable early.
 */
function liquidIn(
  targets: HTMLElement | HTMLElement[],
  from: LiquidFrom,
  opts: { duration?: number; stagger?: number; delay?: number; scrollTrigger?: ScrollTrigger.Vars } = {},
): gsap.core.Timeline {
  const { x = 0, y = 0, scaleX = 1, scaleY = 1, origin = '50% 0%', blur = 8 } = from;
  const { duration = 1.6, stagger = 0, delay = 0, scrollTrigger } = opts;
  const tl = gsap.timeline({ scrollTrigger, delay });
  tl.fromTo(
    targets,
    { x, y, scaleX, scaleY, transformOrigin: origin },
    { x: 0, y: 0, scaleX: 1, scaleY: 1, duration, ease: LIQUID, stagger, clearProps: 'transform,transformOrigin' },
    0,
  ).fromTo(
    targets,
    { opacity: 0, filter: `blur(${blur}px)` },
    { opacity: 1, filter: 'blur(0px)', duration: duration * 0.55, ease: FADE, stagger, clearProps: 'filter' },
    0,
  );
  return tl;
}

/**
 * Scroll build-ins.
 *  [data-reveal]          liquid rise: arrives stretched and soft, springs into shape
 *  [data-reveal="card"]   opens from a soft rounded blob into the card while the image settles
 *  [data-reveal="scale"]  grows in from a slightly smaller, rounder shape (hero, on load)
 *  [data-reveal-stagger]  reveals its children one after another (Creative Bites flow in sideways)
 */
export function initReveals(): void {
  if (prefersReducedMotion()) return;

  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    const kind = el.dataset.reveal;
    const trigger = { trigger: el, start: 'top 88%', once: true };

    if (kind === 'card') {
      const img = el.querySelector('img');
      const tl = gsap.timeline({ scrollTrigger: trigger });
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: FADE }, 0)
        .fromTo(
          el,
          { clipPath: 'inset(14% 12% 14% 12% round 50%)' },
          { clipPath: 'inset(0% 0% 0% 0% round 0%)', duration: 1.5, ease: EASE, clearProps: 'clipPath' },
          0,
        )
        .fromTo(el, { y: 70, scaleY: 1.06, transformOrigin: '50% 100%' }, { y: 0, scaleY: 1, duration: 1.8, ease: LIQUID, clearProps: 'transform,transformOrigin' }, 0);
      if (img) tl.fromTo(img, { scale: 1.22 }, { scale: 1.001, duration: 2, ease: EASE, clearProps: 'transform' }, 0);
      return;
    }

    if (kind === 'scale') {
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.94, y: 24 },
        { opacity: 1, scale: 1, y: 0, duration: 1.4, ease: EASE, delay: 0.1, clearProps: 'transform' },
      );
      return;
    }

    liquidIn(el, { y: 48, scaleY: 1.08 }, { scrollTrigger: trigger });
  });

  gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((group) => {
    const children = Array.from(group.children) as HTMLElement[];
    const scrollTrigger = { trigger: group, start: 'top 88%', once: true };
    if (group.hasAttribute('data-bites')) {
      // Tiles flow in from the right, stretched sideways, and spring into place one after another.
      liquidIn(children, { x: 110, scaleX: 1.12, origin: '0% 50%', blur: 10 }, { duration: 1.7, stagger: 0.09, scrollTrigger });
    } else {
      liquidIn(children, { y: 36, scaleY: 1.1, blur: 6 }, { duration: 1.5, stagger: 0.1, scrollTrigger });
    }
  });

  // Images and fonts change layout heights after load; re-measure trigger points.
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
