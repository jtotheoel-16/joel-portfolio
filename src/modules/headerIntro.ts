import { gsap } from 'gsap';
import { prefersReducedMotion } from './motion';

/**
 * Home page load: the avatar pops in with a friendly bounce, then "Hi, I'm Joel" slides in beside it.
 * (Hidden before first paint by `html.anim .home …` in sections.css; opacity stays inline afterwards.)
 */
export function initHeaderIntro(): void {
  if (prefersReducedMotion()) return;
  const avatar = document.querySelector<HTMLElement>('.home .site-header__avatar');
  const greeting = document.querySelector<HTMLElement>('.home .site-header__greeting');
  if (!avatar || !greeting) return;

  gsap
    .timeline({ delay: 0.15 })
    .fromTo(
      avatar,
      { opacity: 0, scale: 0.4, rotate: -18, y: 6, transformOrigin: '50% 100%' },
      { opacity: 1, scale: 1, rotate: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.6)', clearProps: 'transform,transformOrigin' },
    )
    .fromTo(
      greeting,
      { opacity: 0, x: -14 },
      { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform' },
      0.12,
    );
}
