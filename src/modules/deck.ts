import { loaderDone } from './loader';
import { prefersReducedMotion } from './motion';

/**
 * Slide deck for case studies.
 *
 * Markup contract (see work/tattle/index.html):
 *   [data-deck]                  the deck
 *     [data-slide]               one per slide, in order; optional data-theme="dark|light|title"
 *       [data-step]              elements that build in, in order, when their slide appears
 *       [data-build="row"]       on a container whose [data-step] children sit side by side: they slide in
 *                                horizontally in the direction of travel (desktop) instead of fading up
 *     [data-deck-current|total]  slide counter in the slide's bottom-left corner ("07/20")
 *     [data-deck-prev|next]      arrow buttons
 *     [data-deck-next-study]     link shown in place of "next" on the last slide
 *     [data-deck-start]          "Start" button, shown on the cover (slide 1) in place of the arrows
 *     [data-deck-close]          ✕ that returns to the cover (only visible in the mobile full-screen view)
 *     [data-deck-status]         visually hidden "Slide 3 of 17" for screen readers
 *
 * Navigation: ←/→ keys, the arrow buttons, or a horizontal swipe. Each slide has its own URL hash (#1, #2…).
 * Past the cover, <html> gets .deck-full; on phones the CSS turns that into a full-screen view (no header).
 *
 * Transitions: slides cross-fade, except when two neighbours share a background (same data-theme and the
 * same glows, or the same data-bg value). Then the background stays put and only the text swaps.
 */
export function initDeck(root: HTMLElement): void {
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  if (!slides.length) return;

  const prev = root.querySelector<HTMLButtonElement>('[data-deck-prev]');
  const next = root.querySelector<HTMLButtonElement>('[data-deck-next]');
  const nextStudy = root.querySelector<HTMLAnchorElement>('[data-deck-next-study]');
  const status = root.querySelector<HTMLElement>('[data-deck-status]');
  const current = root.querySelector<HTMLElement>('[data-deck-current]');
  const total = root.querySelector<HTMLElement>('[data-deck-total]');
  const start = root.querySelector<HTMLButtonElement>('[data-deck-start]');
  const close = root.querySelector<HTMLButtonElement>('[data-deck-close]');
  const last = slides.length - 1;
  let index = -1;
  let leaving: HTMLElement | null = null;
  let leaveTimer = 0;

  // A slide's background identity: explicit data-bg, or its theme plus the position of any glows.
  const bgKey = (slide: HTMLElement): string =>
    slide.dataset.bg ??
    [slide.dataset.theme ?? 'light', ...Array.from(slide.querySelectorAll(':scope > .glow'), (g) => g.getAttribute('style') ?? '')].join('|');

  const pad = (n: number) => String(n).padStart(2, '0');
  if (total) total.textContent = pad(slides.length);

  // Number each slide's build-in steps so CSS can stagger them (transition-delay uses --i).
  slides.forEach((slide, n) => {
    slide.setAttribute('aria-label', `${n + 1} of ${slides.length}`);
    const steps = slide.querySelectorAll<HTMLElement>('[data-step]');
    steps.forEach((el, i) => {
      el.style.setProperty('--i', String(i));
      el.style.setProperty('--ri', String(steps.length - 1 - i)); // reverse order, for rows built in going back
    });
  });

  const fromHash = (): number => {
    const n = Number.parseInt(location.hash.slice(1), 10);
    return Number.isFinite(n) && n >= 1 && n <= slides.length ? n - 1 : 0;
  };

  const mobile = window.matchMedia('(max-width: 767px)');
  let switching = false;

  type ViewTransitionDoc = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

  /**
   * Go to a slide. On phones, crossing between the cover and the full-screen view (header hidden, taller
   * slide) runs as a View Transition so the layout change morphs instead of jumping (CSS: ::view-transition-*).
   * `then` runs once the new slide is in place (e.g. to move focus onto a button that was hidden).
   */
  function go(target: number, { updateHash = true, then }: { updateHash?: boolean; then?: () => void } = {}): void {
    const i = Math.max(0, Math.min(last, target));
    if (i === index || switching) return;
    const doc = document as ViewTransitionDoc;
    const crossing = index >= 0 && (i === 0) !== (index === 0);
    if (crossing && mobile.matches && doc.startViewTransition && !prefersReducedMotion()) {
      switching = true;
      const vt = doc.startViewTransition(() => {
        show(i, updateHash);
        then?.();
      });
      vt.finished.finally(() => (switching = false));
      return;
    }
    show(i, updateHash);
    then?.();
  }

  // Slide videos loop while their slide is showing and restart on each visit. They start muted
  // (browsers block autoplay with sound); the sound button turns sound on for every clip in the deck.
  // With reduced motion they stay on their poster until the play button is pressed.
  const reduced = prefersReducedMotion();
  let soundOn = false;
  const players = [...root.querySelectorAll<HTMLElement>('[data-player]')];
  const syncPlayer = (player: HTMLElement) => {
    const video = player.querySelector('video');
    if (!video) return;
    const playBtn = player.querySelector('[data-video-play]');
    const muteBtn = player.querySelector('[data-video-mute]');
    player.classList.toggle('is-playing', !video.paused);
    player.classList.toggle('is-muted', video.muted);
    playBtn?.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
    muteBtn?.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off');
  };
  const playVideo = (video: HTMLVideoElement) => {
    video.muted = !soundOn;
    video.play().catch(() => {
      // Sound not allowed yet (no tap on this page): fall back to muted playback.
      if (!video.muted) {
        video.muted = true;
        video.play().catch(() => {});
      }
    });
  };
  players.forEach((player) => {
    const video = player.querySelector('video');
    if (!video) return;
    ['play', 'pause', 'volumechange'].forEach((type) => video.addEventListener(type, () => syncPlayer(player)));
    player.querySelector('[data-video-play]')?.addEventListener('click', () => {
      if (video.paused) playVideo(video);
      else video.pause();
    });
    player.querySelector('[data-video-mute]')?.addEventListener('click', () => {
      soundOn = video.muted;
      video.muted = !soundOn;
      if (soundOn && video.paused) playVideo(video);
    });
    syncPlayer(player);
  });
  const syncVideos = (slide: HTMLElement, active: boolean) => {
    slide.querySelectorAll('video').forEach((video) => {
      if (active) video.muted = !soundOn;
      if (active && !reduced) {
        playVideo(video);
      } else if (!video.paused || video.currentTime > 0) {
        video.pause();
        if (!active) video.currentTime = 0;
      }
    });
  };

  function show(i: number, updateHash: boolean): void {
    const from = index;
    index = i;
    root.dataset.dir = i > from ? 'forward' : 'back';

    // Same background → keep it still: the old slide stays on top (transparent) while its text fades out.
    const sameBg = from >= 0 && bgKey(slides[from]) === bgKey(slides[i]);
    root.classList.toggle('same-bg', sameBg);
    window.clearTimeout(leaveTimer);
    leaving?.classList.remove('is-leaving');
    leaving = sameBg ? slides[from] : null;
    if (leaving) {
      leaving.classList.add('is-leaving');
      leaveTimer = window.setTimeout(() => {
        leaving?.classList.remove('is-leaving');
        leaving = null;
      }, 450);
    }

    slides.forEach((slide, n) => {
      const active = n === i;
      slide.classList.toggle('is-active', active);
      slide.classList.toggle('is-before', n < i);
      slide.classList.toggle('is-after', n > i);
      slide.inert = !active;
      slide.setAttribute('aria-hidden', String(!active));
      syncVideos(slide, active);
    });

    root.dataset.theme = slides[i].dataset.theme ?? 'light';
    root.classList.toggle('is-first', i === 0);
    if (start) start.hidden = i !== 0;
    if (prev) {
      prev.disabled = i === 0;
      prev.hidden = i === 0 && !!start;
    }
    if (next) {
      next.disabled = i === last;
      next.hidden = (i === last && !!nextStudy) || (i === 0 && !!start);
    }
    // Entering the full-screen view (phones): start it from the top of the page.
    const wasFull = document.documentElement.classList.contains('deck-full');
    document.documentElement.classList.toggle('deck-full', i !== 0);
    if (i !== 0 && !wasFull && from >= 0) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (nextStudy) nextStudy.hidden = i !== last;
    if (status) status.textContent = `Slide ${i + 1} of ${slides.length}`;
    if (current) current.textContent = pad(i + 1);

    // replaceState: moving through slides shouldn't flood the Back button's history.
    if (updateHash) history.replaceState(null, '', `#${i + 1}`);
  }

  prev?.addEventListener('click', () => go(index - 1));
  start?.addEventListener('click', () => {
    // The Start button hides itself; keep keyboard focus in the deck.
    go(1, { then: () => next?.focus({ preventScroll: true }) });
  });
  close?.addEventListener('click', () => {
    go(0, { then: () => start?.focus({ preventScroll: true }) });
  });
  next?.addEventListener('click', () => go(index + 1));

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(index - 1);
    }
  });

  // Touch swipe: a mostly-horizontal drag of 40px or more. Vertical scrolling is left to the browser.
  let startX = 0;
  let startY = 0;
  let tracking = false;
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    tracking = true;
    startX = e.clientX;
    startY = e.clientY;
  });
  root.addEventListener('pointerup', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    go(index + (dx < 0 ? 1 : -1));
  });
  root.addEventListener('pointercancel', () => (tracking = false));

  window.addEventListener('hashchange', () => {
    const i = fromHash();
    go(i, { updateHash: false });
    if (location.hash !== `#${i + 1}`) history.replaceState(null, '', `#${i + 1}`); // tidy unknown hashes
  });

  // Phones: fit the full-screen slide to the visible screen (CSS reads --deck-vh). visualViewport leaves out
  // the browser's toolbars, so the arrows stay above them; the footer falls below the fold.
  let lastVh = 0;
  let vhFrame = 0;
  const measureVh = () => {
    vhFrame = 0;
    if (!mobile.matches) return;
    const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
    if (Math.abs(h - lastVh) < 2) return;
    lastVh = h;
    document.documentElement.style.setProperty('--deck-vh', `${h}px`);
  };
  const queueVh = () => {
    if (!vhFrame) vhFrame = requestAnimationFrame(measureVh);
  };
  measureVh();
  (window.visualViewport ?? window).addEventListener('resize', queueVh);
  window.addEventListener('orientationchange', queueVh);
  mobile.addEventListener('change', queueVh);

  // First paint: show the linked slide without sliding in from the side…
  root.classList.add('no-anim');
  go(fromHash(), { updateHash: location.hash !== '' });
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-anim')));

  // …then, once the page loader has finished, build its content in just after the stage has grown in
  // (the same load-in the home page gives its hero). Later slides use the normal short delay.
  loaderDone.then(() => {
    root.style.setProperty('--intro', '450ms');
    root.classList.add('is-ready');
    setTimeout(() => root.style.removeProperty('--intro'), 1600);
  });
}
