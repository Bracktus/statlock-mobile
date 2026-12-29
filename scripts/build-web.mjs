// Builds the installable web app into dist/. Set BASE_PATH=/repo-name when it isn't served from the domain root.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.env.BASE_PATH ?? '').replace(/\/$/, '');
execSync('npx expo export -p web --output-dir dist --clear', { stdio: 'inherit', env: { ...process.env, BASE_PATH: base } });
cpSync('web', 'dist', { recursive: true });

const head = `
    <meta name="description" content="Look up Deadlock players: win/loss, KDA, rank and items." />
    <meta name="theme-color" content="#12100e" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Deadlock Stats" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />
    <style>body { background: #12100e; }</style>
    <script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('${base}/sw.js'));</script>
  </head>`;
const page = readFileSync('dist/index.html', 'utf8').replace('</head>', () => head.trimStart());
writeFileSync('dist/index.html', page);
// GitHub Pages serves 404.html for unknown paths, which lets links to a player or match open directly.
writeFileSync('dist/404.html', page);
writeFileSync('dist/.nojekyll', '');

const files = readdirSync('dist', { recursive: true })
  .filter((f) => statSync(join('dist', f)).isFile() && !/^(sw\.js|404\.html|index\.html|metadata\.json|\.nojekyll)$/.test(f))
  .sort();
const hash = createHash('sha256').update(page);
for (const f of files) hash.update(f).update(readFileSync(join('dist', f)));
const urls = [`${base}/`, ...files.map((f) => `${base}/${f}`)];
const sw = readFileSync('web/sw.js', 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 12))
  .replace('__FILES__', () => JSON.stringify(urls));
writeFileSync('dist/sw.js', sw);
console.log(`dist/ ready, ${urls.length} files saved for offline use`);
