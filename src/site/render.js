/**
 * Build-time page layout. vite.config.js runs every HTML entry through
 * renderPage(), which replaces the <!-- qr:... --> markers with the shared
 * head tags (SEO, Open Graph, JSON-LD), header (nav + Feedback menu), intro,
 * tool markup, help/FAQ, related links and footer (version, visit count,
 * studio credit). renderPage() throws if a marker is missing.
 */
import { SITE, SITE_URL, REPO_URL, BADGE_TEXT, GENERATORS, SCAN, BATCH, PRIVACY, HOME, NOT_FOUND, SUB_PAGES, pageBySlug, pagePath, pageUrl } from './pages.js';
import { esc, generatorTool, batchTool, scanTool, privacyTool } from './markup.js';
import { buildIssueUrl } from '../common/feedback.js';

export { esc };
export const MARKERS = ['head', 'header', 'intro', 'tool', 'help', 'footer'];

/** Serialize JSON-LD safely for embedding in a <script> element. */
export function jsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

/** Look up the content record for a page id ('home', '404' or a slug). */
export function pageInfo(id) {
  if (id === 'home') return HOME;
  if (id === '404') return NOT_FOUND;
  const p = pageBySlug(id);
  if (!p) throw new Error(`Unknown page id "${id}"`);
  return p;
}

/** Open Graph image name for a page. */
export const ogName = (page) => (page.kind === 'home' || page.kind === '404' ? 'home' : page.slug);

const B = SITE.base;

function headTags(page, version) {
  const url = page.kind === 'home' || page.kind === '404' ? SITE_URL : pageUrl(page.slug);
  const ogImage = `${SITE_URL}og/${ogName(page)}.png`;
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    page.kind === '404' ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${esc(url)}" />`,
    '<meta name="author" content="Silverlight DevTech" />',
    '<meta name="copyright" content="© 2026 Silverlight DevTech" />',
    `<meta name="generator" content="QRaft ${esc(version)}" />`,
    '<meta name="referrer" content="strict-origin-when-cross-origin" />',
    `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${SITE.themeLight}" />`,
    `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${SITE.themeDark}" />`,
    `<link rel="icon" type="image/svg+xml" href="${B}favicon.svg" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${B}icon-192.png" />`,
    `<link rel="apple-touch-icon" href="${B}apple-touch-icon.png" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="QRaft" />',
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(page.h1)} – QRaft" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`
  ];
  if (page.faq) {
    tags.push(
      `<script type="application/ld+json">${jsonLd({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: page.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
      })}</script>`
    );
  }
  if (page.kind === 'home') {
    tags.push(
      `<script type="application/ld+json">${jsonLd({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'QRaft',
        alternateName: 'QRaft QR Code Studio',
        url: SITE_URL,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (runs in a web browser)',
        description: HOME.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@type': 'Organization', name: SITE.studio, url: SITE.homepage }
      })}</script>`
    );
  }
  return tags.join('\n    ');
}

/** The QRaft mark (finder eyes and a raft with a sail), inked in the theme's colours. */
const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 64 64" width="36" height="36" aria-hidden="true" focusable="false">
            <rect width="64" height="64" rx="10" class="bm-plate"/>
            <g class="bm-eye" fill-rule="evenodd">
              <path d="M15 10h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5zm1 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z"/>
              <rect x="16.5" y="16.5" width="5" height="5" rx="1.2"/>
              <path d="M41 10h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5zm1 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z"/>
              <rect x="42.5" y="16.5" width="5" height="5" rx="1.2"/>
              <path d="M15 36h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5zm1 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z"/>
              <rect x="16.5" y="42.5" width="5" height="5" rx="1.2"/>
              <rect x="44" y="33" width="2" height="15"/>
              <path d="M35 49 H57 L54.5 54 H37.5 Z"/>
            </g>
            <path d="M46 33 L56 47 H46 Z" class="bm-sail"/>
            <path d="M44 37 V47 H37 Z" class="bm-jib"/>
          </svg>`;

function header(page, version) {
  const current = page.kind === 'generator' || page.kind === 'home' ? 'create' : page.slug;
  const link = (key, href, label) => `<li><a href="${href}"${key === current ? ' aria-current="page"' : ''}>${esc(label)}</a></li>`;
  const info = { version };
  return `<a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
      <div class="header-bar">
        <a class="brand" href="${B}"${page.kind === 'home' ? ' aria-current="page"' : ''}>
          ${BRAND_MARK}
          <span class="wordmark">QR<span>aft</span></span>
          <span class="visually-hidden"> home</span>
        </a>
        <nav class="main-nav" aria-label="Main">
          <ul>
            ${link('create', B, 'Create')}
            ${link(SCAN.slug, pagePath(SCAN.slug), SCAN.nav)}
            ${link(BATCH.slug, pagePath(BATCH.slug), BATCH.nav)}
            ${link(PRIVACY.slug, pagePath(PRIVACY.slug), PRIVACY.nav)}
          </ul>
        </nav>
        <details class="feedback" id="feedback">
          <summary class="btn btn-ghost btn-small">Feedback</summary>
          <div class="feedback-panel" role="group" aria-label="Send feedback">
            <a id="fb-bug" class="btn btn-small" href="${esc(buildIssueUrl('bug', info))}" target="_blank" rel="noopener">Report a bug</a>
            <a id="fb-feature" class="btn btn-small" href="${esc(buildIssueUrl('feature', info))}" target="_blank" rel="noopener">Request a feature</a>
            <p class="muted feedback-note">Opens GitHub — a free GitHub account is required. Don't include personal data. Only the app version, page name and browser are pre-filled, never your QR content.</p>
          </div>
        </details>
      </div>
    </header>`;
}

const SHIELD =
  '<svg class="badge-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z" fill="currentColor"/><path d="m8.5 12.2 2.4 2.4 4.8-5" fill="none" stroke="var(--badge-bg)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const badge = () => `<p class="privacy-badge">${SHIELD}<span>${esc(BADGE_TEXT)}</span></p>`;

function intro(page) {
  const lead = page.lead ? `\n        <p class="lead">${esc(page.lead)}</p>` : '';
  const showBadge = page.kind === 'generator' || page.kind === 'home';
  return `<div class="intro">
        <h1>${esc(page.h1)}</h1>${lead}${showBadge ? `\n        ${badge()}` : ''}
      </div>`;
}

function tool(page) {
  if (page.kind === 'generator' || page.kind === 'home') return generatorTool(page.type);
  if (page.kind === 'batch') return batchTool();
  if (page.kind === 'scan') return scanTool();
  if (page.kind === 'privacy') return privacyTool();
  return '';
}

/** Card list linking to pages by slug. */
export function cards(slugs, headingLevel = 3) {
  const h = `h${headingLevel}`;
  return `<ul class="index-list">
          ${slugs
            .map((s) => pageBySlug(s))
            .map((p) => `<li class="index-item"><a href="${pagePath(p.slug)}"><${h}>${esc(p.kind === 'generator' ? `${p.nav} QR code` : p.nav)}</${h}><span>${esc(p.card)}</span></a></li>`)
            .join('\n          ')}
        </ul>`;
}

function faqHtml(faq) {
  return `<h2 id="faq-heading">Frequently asked questions</h2>
        <div class="faq">
          ${faq.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('\n          ')}
        </div>`;
}

function help(page) {
  if (page.kind === 'home') {
    return `<section aria-labelledby="types-heading">
        <h2 id="types-heading">Every kind of QR code</h2>
        ${cards(GENERATORS.map((g) => g.slug))}
      </section>
      <section aria-labelledby="more-heading">
        <h2 id="more-heading">Scan and batch</h2>
        ${cards([SCAN.slug, BATCH.slug, PRIVACY.slug])}
      </section>
      <section class="panel prose why" aria-labelledby="why">
        <h2 id="why">Why QRaft?</h2>
        <ul class="why-list">
          <li><strong>Codes never expire.</strong> Your content goes straight into the code, with no redirect service that can be switched off or put behind a paywall.</li>
          <li><strong>No tracking.</strong> Scans go directly to your link. QRaft never sees them.</li>
          <li><strong>Verified before download.</strong> Each code is decoded on your device and must read back exactly what you typed.</li>
          <li><strong>Private.</strong> Wi-Fi passwords, contacts and logos stay on your device. Works offline once loaded.</li>
          <li><strong>Free, no sign-up, no watermark.</strong> PNG for screens, SVG and print-sized SVG for print.</li>
        </ul>
      </section>`;
  }
  if (page.kind === '404') {
    return `<nav class="related" aria-labelledby="all-heading">
        <h2 id="all-heading">All pages</h2>
        ${cards(SUB_PAGES.map((p) => p.slug))}
      </nav>`;
  }
  const helpText = page.help
    ? `<section class="help prose" aria-labelledby="help-heading">
        <h2 id="help-heading">How it works</h2>
        ${page.help.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
        ${page.faq ? faqHtml(page.faq) : ''}
      </section>`
    : '';
  const related = page.related
    ? `\n      <nav class="related" aria-labelledby="related-heading">
        <h2 id="related-heading">Related</h2>
        ${cards(page.related)}
      </nav>`
    : '';
  return helpText + related;
}

function footer(version) {
  return `<footer class="site-footer">
      <nav class="footer-nav" aria-label="All QR code generators">
        <ul>
          ${GENERATORS.map((g) => `<li><a href="${pagePath(g.slug)}">${esc(g.nav)} QR code</a></li>`).join('\n          ')}
          <li><a href="${pagePath(SCAN.slug)}">Scan a QR code</a></li>
          <li><a href="${pagePath(BATCH.slug)}">Batch from CSV</a></li>
        </ul>
      </nav>
      <p>QRaft makes and scans codes in your browser. Your QR content never leaves your device; the only outside request is an anonymous visit count. <a href="${pagePath(PRIVACY.slug)}">Privacy and your data</a></p>
      <p>QRaft <span id="app-version">v${esc(version)}</span> · <a href="${REPO_URL}/blob/main/CHANGELOG.md" target="_blank" rel="noopener">Changelog</a> · <a href="${REPO_URL}/issues" target="_blank" rel="noopener">Issues</a></p>
      <p class="visits muted" id="visits" aria-live="polite" hidden></p>
      <p class="studio-credit">
        <img src="${B}silverlight-mark.svg" alt="" width="16" height="16" />
        <span>A Silverlight DevTech project</span>
        <span aria-hidden="true">·</span>
        <span>© 2026 Silverlight DevTech</span>
        <span aria-hidden="true">·</span>
        <a href="${REPO_URL}/blob/main/LICENSE.md">Noncommercial license</a>
        <span aria-hidden="true">·</span>
        <a href="${SITE.homepage}">More apps</a>
      </p>
      <p class="colophon">Set in Ultra and Courier Prime. Printed on your own device.</p>
    </footer>
    <div id="toast" class="toast" role="status" aria-live="polite"></div>`;
}

/** Read the page id from <body data-page="...">. */
export function pageIdOf(html) {
  const m = /<body[^>]*\sdata-page="([^"]+)"/.exec(html);
  if (!m) throw new Error('HTML entry is missing <body data-page="...">');
  return m[1];
}

/**
 * Expand all layout markers in an HTML entry.
 * @param {string} html source HTML
 * @param {string} version app version from package.json
 */
export function renderPage(html, version) {
  const page = pageInfo(pageIdOf(html));
  const parts = { head: headTags(page, version), header: header(page, version), intro: intro(page), tool: tool(page), help: help(page), footer: footer(version) };
  let out = html;
  for (const key of MARKERS) {
    const marker = `<!-- qr:${key} -->`;
    if (!out.includes(marker)) throw new Error(`Page "${page.slug || page.kind}" is missing ${marker}`);
    out = out.replace(marker, () => parts[key]);
  }
  return out;
}

/** sitemap.xml for all indexable pages. */
export function sitemapXml(lastmod) {
  const urls = [SITE_URL, ...SUB_PAGES.map((p) => pageUrl(p.slug))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
}
