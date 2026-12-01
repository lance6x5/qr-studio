/**
 * Post-build checks (run by `npm run build`). Fails the build if any page is
 * missing the shared footer/feedback/version/visit counter or the CSP, loads
 * code from another origin, or if the service worker would not work offline.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { SUB_PAGES } from '../src/site/pages.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const errors = [];
const fail = (m) => errors.push(m);

const pages = ['index.html', '404.html', ...SUB_PAGES.map((p) => `${p.slug}/index.html`)];

for (const p of pages) {
  const file = join(dist, p);
  if (!existsSync(file)) {
    fail(`${p}: missing from the build`);
    continue;
  }
  const html = readFileSync(file, 'utf8');
  const need = {
    'CSP meta tag': /<meta http-equiv="Content-Security-Policy" content="[^"]*connect-src 'self' https:\/\/abacus\.jasoncameron\.dev;/,
    'studio credit': /class="studio-credit"[\s\S]*A Silverlight DevTech project[\s\S]*Noncommercial license[\s\S]*More apps/,
    'feedback menu': /id="fb-bug"[\s\S]*id="fb-feature"/,
    version: new RegExp(`QRaft <span id="app-version">v${pkg.version.replace(/\./g, '\\.')}</span>`),
    'visit counter slot': /id="visits"/,
    'web manifest': /<link rel="manifest"/,
    'service worker registration': /registerSW\.js/,
    'page script': /<script type="module"[^>]+src="\/qr-studio\/assets\//,
    'Open Graph image': /<meta property="og:image" content="https:\/\/lance6x5\.github\.io\/qr-studio\/og\/[a-z-]+\.png"/
  };
  for (const [label, re] of Object.entries(need)) if (!re.test(html)) fail(`${p}: missing ${label}`);
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) fail(`${p}: must have exactly one <h1>`);
  if (/<script[^>]+src="(https?:)?\/\//.test(html)) fail(`${p}: loads a script from another origin`);
  if (/<link[^>]+rel="(stylesheet|modulepreload|preload|icon|manifest)"[^>]+href="(https?:)?\/\//.test(html)) fail(`${p}: loads a resource from another origin`);
  if (/<script(?![^>]*type="application\/ld\+json")(?![^>]*src=)[^>]*>/.test(html)) fail(`${p}: has an inline script (blocked by CSP)`);
  const og = /og\/([a-z-]+)\.png/.exec(html)?.[1];
  if (og && !existsSync(join(dist, 'og', `${og}.png`))) fail(`${p}: OG image og/${og}.png is missing`);
}

for (const f of ['sitemap.xml', 'sw.js', 'manifest.webmanifest', 'registerSW.js', 'third-party-licenses.txt', 'silverlight-mark.svg', 'logo.svg', 'icon-512.png', 'icon-maskable-512.png']) {
  if (!existsSync(join(dist, f))) fail(`missing ${f}`);
}

const licenses = existsSync(join(dist, 'third-party-licenses.txt')) ? readFileSync(join(dist, 'third-party-licenses.txt'), 'utf8') : '';
for (const name of ['qrcode', 'jsqr', 'dijkstrajs']) if (!licenses.includes(`${name} `)) fail(`third-party-licenses.txt: missing ${name}`);
if (!/Apache License/i.test(licenses)) fail('third-party-licenses.txt: missing the Apache-2.0 text for jsQR');

// No CDN loading and no network calls other than the counter in the bundles.
const assets = join(dist, 'assets');
for (const f of readdirSync(assets)) {
  if (!/\.m?js$/.test(f)) continue;
  const js = readFileSync(join(assets, f), 'utf8');
  for (const cdn of ['unpkg.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'esm.sh', 'cdn.skypack.dev', 'googleapis.com']) {
    if (js.includes(cdn)) fail(`assets/${f}: references ${cdn}`);
  }
}

// Offline: every page is precached; the counter is never cached.
const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
for (const p of pages) if (!sw.includes(`"${p}"`) && !sw.includes(`'${p}'`) && !sw.includes(p)) fail(`sw.js does not precache ${p}`);
if (!/abacus(\\)?\.jasoncameron(\\)?\.dev/.test(sw) || !/NetworkOnly/.test(sw)) fail('sw.js has no NetworkOnly rule for the visit counter');
if (/og\/[a-z-]+\.png/.test(sw)) fail('sw.js precaches Open Graph images');
const workerFiles = readdirSync(assets).filter((f) => /decode\.worker/.test(f));
if (!workerFiles.length) fail('the decode worker was not emitted');
for (const w of workerFiles) if (!sw.includes(w)) fail(`sw.js does not precache ${w}`);

const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
if (manifest.start_url !== '/qr-studio/' || manifest.scope !== '/qr-studio/') fail('manifest start_url/scope must be /qr-studio/');
if (!manifest.icons.some((i) => i.purpose === 'maskable')) fail('manifest needs a maskable icon');

if (errors.length) {
  console.error(`check-dist: ${errors.length} problem(s):\n - ${errors.join('\n - ')}`);
  process.exit(1);
}
console.log(`check-dist: ${pages.length} pages OK (CSP, footer credit, feedback, v${pkg.version}, visit counter, offline precache, no third-party code).`);
