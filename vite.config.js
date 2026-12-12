import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { renderPage, sitemapXml } from './src/site/render.js';
import { SUB_PAGES, SITE, GENERATORS } from './src/site/pages.js';
import { csp } from './src/site/csp.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const BASE = SITE.base; // '/qr-studio/' - must match the GitHub repo name

/* ------------------------------------------------------------------ */
/* Multi-page inputs: one real, static HTML page per QR type and tool.  */
/* ------------------------------------------------------------------ */
const input = { home: resolve(root, 'index.html'), notfound: resolve(root, '404.html') };
for (const p of SUB_PAGES) input[p.slug] = resolve(root, p.slug, 'index.html');

/** Shared head/header/tool/footer markup + sitemap. */
const layoutPlugin = {
  name: 'qraft-layout',
  transformIndexHtml(html) {
    return renderPage(html, pkg.version);
  },
  generateBundle() {
    if (this.meta?.watchMode) return;
    const today = new Date().toISOString().slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(today) });
  }
};

/** Production Content-Security-Policy as a <meta> tag right after <meta charset>. */
const cspPlugin = {
  name: 'qraft-csp',
  apply: 'build',
  transformIndexHtml(html) {
    const marker = '<meta charset="UTF-8" />';
    if (!html.includes(marker)) throw new Error('Page is missing <meta charset="UTF-8" />');
    return html.replace(marker, `${marker}\n    <meta http-equiv="Content-Security-Policy" content="${csp()}" />`);
  }
};

/**
 * Ship the exact license texts of the bundled third-party code
 * (third-party-licenses.txt), read from node_modules at build time.
 */
const BUNDLED = [
  { name: 'qrcode', note: 'QR encoder (soldair/node-qrcode)' },
  { name: 'dijkstrajs', note: 'used by qrcode to pick the smallest encoding' },
  { name: 'jsqr', note: 'QR decoder (cozmo/jsQR)' },
  { name: 'workbox-core', note: 'service worker runtime (Google Workbox)', optional: true }
];
const licensesPlugin = {
  name: 'qraft-licenses',
  apply: 'build',
  generateBundle() {
    const parts = [
      'QRaft bundles the following open-source software. Their licenses apply to that code only.',
      'QRaft itself: PolyForm Noncommercial 1.0.0, see https://github.com/lance6x5/qr-studio/blob/main/LICENSE.md',
      ''
    ];
    for (const { name, note, optional } of BUNDLED) {
      const dir = join(root, 'node_modules', name);
      if (!existsSync(dir)) {
        if (optional) continue;
        throw new Error(`licenses: ${name} is not installed`);
      }
      const meta = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      const file = readdirSync(dir).find((f) => /^(license|licence|copying)(\.(md|txt))?$/i.test(f));
      if (!file && optional) {
        parts.push('='.repeat(72), `${name} ${meta.version} (${meta.license}) - ${note}`, meta.homepage || '', '='.repeat(72), `Licensed under ${meta.license}.`, '');
        continue;
      }
      if (!file) throw new Error(`licenses: no license file found for ${name}`);
      parts.push('='.repeat(72), `${name} ${meta.version} (${meta.license}) - ${note}`, meta.homepage || '', '='.repeat(72), readFileSync(join(dir, file), 'utf8').trim(), '');
    }
    this.emitFile({ type: 'asset', fileName: 'third-party-licenses.txt', source: parts.join('\n') });
  }
};

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  build: {
    target: 'es2022',
    rollupOptions: { input }
  },
  worker: {
    format: 'es'
  },
  plugins: [
    layoutPlugin,
    cspPlugin,
    licensesPlugin,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['favicon.svg', 'logo.svg', 'logo-mark.svg', 'silverlight-mark.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'QRaft – QR Code Studio',
        short_name: 'QRaft',
        description: 'Free static QR codes that never expire, plus a safe scanner. Made and scanned on your device.',
        id: BASE,
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: SITE.themeDark,
        theme_color: SITE.themeLight,
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ],
        shortcuts: [
          { name: 'Scan a QR code', url: `${BASE}scan-qr-code/` },
          ...GENERATORS.slice(0, 3).map((g) => ({ name: `${g.nav} QR code`, url: `${BASE}${g.slug}/` }))
        ]
      },
      workbox: {
        // Every page and the app shell are precached, so QRaft works offline.
        globPatterns: ['**/*.{html,js,css,svg,png,webmanifest,txt,woff2}'],
        globIgnores: ['og/**'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        // Never cache or serve the anonymous visit counter from the cache.
        // (A RegExp, because workbox copies the pattern into sw.js and a closure variable would not exist there.)
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/abacus\.jasoncameron\.dev\//,
            handler: 'NetworkOnly'
          }
        ]
      }
    })
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    testTimeout: 30000
  }
});
