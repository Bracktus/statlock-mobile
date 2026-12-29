import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Adds the files GitHub Pages and offline use need, once everything else is in dist/. */
function pwa(): Plugin {
  let base = '/';
  let dist = 'dist';
  return {
    name: 'pwa',
    apply: 'build',
    configResolved(config) {
      base = config.base;
      dist = config.build.outDir;
    },
    closeBundle() {
      const files = readdirSync(dist, { recursive: true, encoding: 'utf8' })
        .filter((f) => statSync(join(dist, f)).isFile() && !['sw.js', '404.html'].includes(f))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
      const urls = files.map((f) => base + (f === 'index.html' ? '' : f));
      const sw = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', () => JSON.stringify(urls));
      writeFileSync(join(dist, 'sw.js'), sw);
      // Pages serves 404.html for unknown paths, which lets links to a player or match open directly.
      copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));
    },
  };
}

export default defineConfig({
  // The folder the site is served from, e.g. /statlock-mobile/ on GitHub Pages.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), pwa()],
});
