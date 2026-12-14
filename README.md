# Joel Kennedy — Portfolio

Static portfolio site built with **Vite + vanilla TypeScript**, **GSAP/ScrollTrigger** for build-in motion and **Lenis** for smooth scrolling. `npm run build` outputs plain HTML/CSS/JS in `dist/`, which runs on any static host.

## Develop

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build → dist/
npm run preview   # serve dist/ locally
```

## Structure

```
index.html                 page markup (all content lives here)
src/main.ts                boots everything
src/styles/tokens.css      colors, type, spacing, easing (desktop overrides ≥768px)
src/styles/sections.css    header, hero, case studies, about, bites, footer, cursor
src/modules/               smoothScroll, reveal, heroPills, nav (mobile menu), cursor, bites (drag)
public/                    fonts, images, video (served as-is)
```

- Case-study cards use `data-cursor="Label ↗"` for the hover cursor. Their `href="#"` is a placeholder until the case-study pages exist.
- Anything with `data-reveal` animates in on scroll; `data-reveal-stagger` staggers its children.
- Motion turns off automatically for visitors with *Reduce motion* enabled.

## Case studies

Each case study is a slide deck at `work/<name>/index.html`: `work/video-highlights/` (14 slides) and `work/tattle/` (20 slides). Either works as the template.

- **Navigation:** ←/→ keys, the on-screen arrows, or swiping on touch screens. Each slide has its own link (`/work/tattle/#5`).
- **Progress:** a slide counter ("07/20") sits in each slide's bottom-left corner, level with the arrows; it updates automatically from the number of slides.
- **Header and footer** are shared from `partials/` through a small include in `vite.config.ts`, so edit them in one place.
- **Logic and styles:** `src/modules/deck.ts` (behavior) and `src/styles/deck.css` (layouts, documented at the top of the file).

### Add a new case study

1. Copy `work/tattle/` to `work/<name>/`.
2. On the `<html>` tag, set `--page-bg` (the color around the card) and `--accent` (eyebrows, highlights, glows). Optional: `--slide-light` (light slide background), `--title-bg` (cover gradient), `--glow` (glow color) and `--chip` (step chips). `work/video-highlights/` sets all of them.
3. Edit the slides. Each `<article class="slide …">` is one slide. Pick a layout class (`slide--statement`, `slide--cards`, `slide--steps`, `slide--media`, `slide--logo`, `slide--equation`, `slide--identity`, `slide--cta`, `slide--closing`) and a `data-theme` (`dark`, `light` or `title`). Mark the elements that should fade in with `data-step`.
4. Put images in `public/images/work/<name>/` and clips in `public/video/<name>/` (muted MP4 + WebM, plus a first-frame poster). Wrap each clip in a `.media__player` with its play/pause and sound buttons (copy one from `work/video-highlights/`). A slide video plays only while its slide is showing and restarts on each visit. It starts muted, because browsers block autoplay with sound; once a visitor turns sound on, it stays on for the deck's other clips. With reduced motion, clips wait on their poster for the play button (`src/modules/deck.ts`). Files under `/video/` are cached for a week (`vercel.json`), so a replaced clip needs a new filename (for example `-v3`), or returning visitors keep the old one.
5. Add the page to `build.rollupOptions.input` in `vite.config.ts`.
6. Point the home page card at `./work/<name>/`, and set the "Next" links on each last slide (today: Video Highlights → Tattle → Video Highlights).

## Deploy

**Vercel (testing):** import the repo in Vercel. The framework preset is *Vite*, the build command is `npm run build`, and the output directory is `dist`.

**Bluehost (production):** run `npm run build`, then upload the **contents** of `dist/` into `public_html/` (or a subfolder) with File Manager or SFTP. Asset paths are relative, so the site works from a subfolder too.
