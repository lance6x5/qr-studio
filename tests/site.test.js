/**
 * Every static page renders with the shared layout: one H1, unique SEO
 * title/description, canonical URL, OG image, FAQ JSON-LD, Feedback menu,
 * footer credit, version and visit counter slot.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { renderPage, sitemapXml, pageIdOf, ogName } from '../src/site/render.js';
import { SUB_PAGES, GENERATORS, SITE_URL } from '../src/site/pages.js';
import { TYPES } from '../src/lib/types.js';
import { csp } from '../src/site/csp.js';

const root = new URL('../', import.meta.url);
const files = ['index.html', '404.html', ...SUB_PAGES.map((p) => `${p.slug}/index.html`)];
const rendered = Object.fromEntries(files.map((f) => [f, renderPage(readFileSync(new URL(f, root), 'utf8'), '9.9.9')]));

describe('static pages', () => {
  it('there is one generator page per QR type', () => {
    expect(GENERATORS.map((g) => g.type)).toEqual(TYPES.map((t) => t.id));
  });

  for (const f of files) {
    it(`${f} has the full layout`, () => {
      const html = rendered[f];
      expect((html.match(/<h1[\s>]/g) || []).length).toBe(1);
      expect(html).toMatch(/<title>[^<]+QRaft[^<]*<\/title>|<title>QRaft[^<]+<\/title>/);
      expect(html).toContain('<meta name="description"');
      expect(html).toContain('id="fb-bug"');
      expect(html).toContain('id="fb-feature"');
      expect(html).toContain('Opens GitHub — a free GitHub account is required. Don\'t include personal data.');
      expect(html).toMatch(/class="studio-credit"[\s\S]*silverlight-mark\.svg[\s\S]*A Silverlight DevTech project[\s\S]*© 2026 Silverlight DevTech[\s\S]*Noncommercial license[\s\S]*More apps/);
      expect(html).toContain('href="https://lance6x5.github.io/">More apps</a>');
      expect(html).toContain('QRaft <span id="app-version">v9.9.9</span>');
      expect(html).toContain('id="visits" aria-live="polite" hidden');
      expect(html).toContain('og:image');
      expect(html).not.toContain('<!-- qr:');
      const id = pageIdOf(html);
      expect(existsSync(new URL(`public/og/${ogName({ kind: id === 'home' ? 'home' : id === '404' ? '404' : 'page', slug: id })}.png`, root))).toBe(true);
    });
  }

  it('titles and descriptions are unique', () => {
    const titles = files.map((f) => /<title>([^<]+)<\/title>/.exec(rendered[f])[1]);
    const descs = files.map((f) => /<meta name="description" content="([^"]+)"/.exec(rendered[f])[1]);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descs).size).toBe(descs.length);
    for (const d of descs) expect(d.length).toBeLessThanOrEqual(200);
  });

  it('generator, scan and batch pages carry valid FAQPage JSON-LD', () => {
    for (const p of SUB_PAGES.filter((x) => x.faq)) {
      const html = rendered[`${p.slug}/index.html`];
      const m = /<script type="application\/ld\+json">([^<]+)<\/script>/.exec(html);
      const data = JSON.parse(m[1]);
      expect(data['@type']).toBe('FAQPage');
      expect(data.mainEntity.length).toBe(p.faq.length);
      expect(html).toContain(`<link rel="canonical" href="${SITE_URL}${p.slug}/" />`);
    }
  });

  it('generator pages render the right form and the style panel', () => {
    for (const g of GENERATORS) {
      const html = rendered[`${g.slug}/index.html`];
      expect(html).toContain(`data-type="${g.type}"`);
      for (const f of TYPES.find((t) => t.id === g.type).fields) expect(html).toContain(`id="f-${f.id}"`);
      expect(html).toContain('id="style-panel"');
      expect(html).toContain('id="dl-png"');
      expect(html).toMatch(new RegExp(`<a href="/qr-studio/${g.slug}/" aria-current="page">`));
    }
  });

  it('404 is not indexed; others are', () => {
    expect(rendered['404.html']).toContain('<meta name="robots" content="noindex" />');
    expect(rendered['index.html']).not.toContain('noindex');
    expect(pageIdOf(rendered['404.html'])).toBe('404');
  });

  it('sitemap lists the home page and every sub-page', () => {
    const xml = sitemapXml('2026-11-27');
    expect(xml).toContain(`<loc>${SITE_URL}</loc>`);
    for (const p of SUB_PAGES) expect(xml).toContain(`<loc>${SITE_URL}${p.slug}/</loc>`);
    expect((xml.match(/<url>/g) || []).length).toBe(SUB_PAGES.length + 1);
  });

  it('CSP only allows the site itself and the visit counter to be contacted', () => {
    const policy = csp();
    expect(policy).toContain("connect-src 'self' https://abacus.jasoncameron.dev;");
    expect(policy).toContain("script-src 'self';");
    expect(policy).toContain("object-src 'none'");
  });
});
