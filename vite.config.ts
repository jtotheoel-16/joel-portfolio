import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * Tiny HTML include: `<!-- @include partials/header.html key="value" -->`
 * inlines the partial and replaces each `{{key}}` with its value.
 * Lets every page share one header and footer without a framework.
 */
function htmlIncludes(): Plugin {
  const pattern = /<!--\s*@include\s+(\S+)((?:\s+\w+="[^"]*")*)\s*-->/g;
  return {
    name: 'html-includes',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(pattern, (_, file: string, attrs: string) => {
          const vars: Record<string, string> = {};
          for (const [, key, value] of attrs.matchAll(/(\w+)="([^"]*)"/g)) vars[key] = value;
          const partial = readFileSync(resolve(root, file), 'utf8');
          return partial.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => vars[key] ?? '');
        });
      },
    },
  };
}

// Relative base so the built site works from any folder (Vercel root or a Bluehost subdirectory).
export default defineConfig({
  base: './',
  plugins: [htmlIncludes()],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        tattle: resolve(root, 'work/tattle/index.html'),
        videoHighlights: resolve(root, 'work/video-highlights/index.html'),
      },
    },
  },
});
