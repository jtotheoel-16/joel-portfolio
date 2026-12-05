import { gsap } from 'gsap';
import { prefersReducedMotion } from './motion';

const HIDDEN = 'inset(-20% 100% -20% 0%)';
const SHOWN = 'inset(-20% -10% -20% -10%)';

/**
 * Home page load, in sequence: the avatar pops in, then "Hi," and "I'm Joel" are written in
 * left to right. About a second in total. (Starting states are set before first paint in base.css.)
 */
export function initHeaderIntro(): void {
  if (prefersReducedMotion()) return;
  const avatar = document.querySelector<HTMLElement>('.home .site-header__avatar');
  const [hi, name] = Array.from(document.querySelectorAll<HTMLElement>('.home [data-greet]'));
  if (!avatar || !hi || !name) return;

  gsap
    .timeline({ delay: 0.1 })
    .fromTo(
      avatar,
      { opacity: 0, scale: 0.4, rotate: -18, y: 6, transformOrigin: '50% 100%' },
      { opacity: 1, scale: 1, rotate: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.6)', clearProps: 'transform,transformOrigin' },
    )
    .fromTo(hi, { clipPath: HIDDEN }, { clipPath: SHOWN, duration: 0.28, ease: 'power1.inOut' }, 0.3)
    .fromTo(name, { clipPath: HIDDEN }, { clipPath: SHOWN, duration: 0.45, ease: 'power1.inOut' }, '>0.18') // a short beat after "Hi,"
    // Leave an inline 'none' so the pre-paint hidden state in base.css can't re-apply.
    .set([hi, name], { clipPath: 'none' });
}
