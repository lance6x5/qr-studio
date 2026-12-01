<p align="center"><img src="public/logo.svg" alt="QRaft logo" width="360"></p>

# QRaft

**Static QR codes, crafted to last.**

![Visits](https://abacus.jasoncameron.dev/get/lance6x5.github.io/qr-studio/shield)

A **Silverlight DevTech** project · © 2026 Silverlight DevTech. Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

More apps: https://lance6x5.github.io/

QRaft (repo: `qr-studio`) is a free QR code generator and scanner with no sign-up, no tracking redirects and no expiring codes. Your content goes straight into the code, so it works for as long as the content is valid, and every code is decoded on your device before you can download it. It runs entirely in the browser (vanilla JS + Vite), works offline, and is hosted on GitHub Pages.

**Live app:** https://lance6x5.github.io/qr-studio/

## Features

- **Nine QR types, one static page each** (for search engines and direct links): [URL](https://lance6x5.github.io/qr-studio/url-qr-code-generator/), [text](https://lance6x5.github.io/qr-studio/text-qr-code-generator/), [Wi-Fi](https://lance6x5.github.io/qr-studio/wifi-qr-code-generator/) (WPA/WPA2/WPA3, WEP, open, hidden), [contact card (vCard 3.0)](https://lance6x5.github.io/qr-studio/vcard-qr-code-generator/), [email](https://lance6x5.github.io/qr-studio/email-qr-code-generator/), [SMS](https://lance6x5.github.io/qr-studio/sms-qr-code-generator/), [phone](https://lance6x5.github.io/qr-studio/phone-qr-code-generator/), [calendar event](https://lance6x5.github.io/qr-studio/calendar-event-qr-code-generator/) (timed or all-day) and [geo location](https://lance6x5.github.io/qr-studio/location-qr-code-generator/) (with "Use my location").
- **Correct payloads:** Wi-Fi escaping of `\ ; , : "`, vCard/iCalendar text escaping and CRLF lines, mailto percent-encoding, SMSTO, tel and geo formats. Only http(s) links can be encoded.
- **Styling:** code and background colours with a contrast check (warns about low contrast, inverted light-on-dark codes and dark backgrounds), dot styles (square, rounded, dots, fluid), corner styles (square, rounded, circle), quiet zone, error correction L/M/Q/H, PNG size, and an optional centre logo (error correction is raised to H automatically).
- **Verify before download:** the exact PNG is decoded on the device with the bundled jsQR decoder (and the browser's BarcodeDetector where available) and must read back exactly the encoded text, strictly without inversion. The SVG is rasterised and decoded too. Downloads stay disabled until it passes; if it fails you are told why (inverted, low contrast, logo too big…). A small 3 px/module render warns about designs that only scan when printed large.
- **Exports:** PNG (whole pixels per module for crisp edges), SVG, and a print-ready SVG with a physical size in millimetres (vector only, no fonts or scripts).
- **Batch from CSV:** paste or upload a CSV (comma, semicolon or tab), one verified PNG + SVG per row in a ZIP with `report.csv`, up to 500 rows. Template download included.
- **Safe scanner:** camera (BarcodeDetector where available, bundled jsQR fallback in a Web Worker) or an image file / pasted screenshot. Content is shown as text, never HTML, and **links are never opened automatically**: the full URL is shown with the real site highlighted, plus warnings for punycode (`xn--`) and mixed-alphabet look-alikes, brand look-alikes and typos, brands used as subdomains, the `user@host` trick, raw IP addresses, unencrypted http, unusual ports and link shorteners. `javascript:`, `data:`, `intent:` and similar links cannot be opened at all. Wi-Fi, contacts (.vcf), events (.ics), phone, SMS, email and map locations get structured views and explicit buttons.
- **My codes:** save designs (content, style and logo) in this browser, reopen and update them, JSON export/import and "Reset all data" with a confirmation step.
- **Installable PWA** that works offline (every page is precached), with an "Install app" button when the browser allows it. Mobile-first, light and dark mode, keyboard accessible with visible focus.

## Privacy & analytics

Your QR content, Wi-Fi passwords, contacts, logos, camera frames, scanned codes and saved codes never leave your device. There is no backend and no account.

The only outside request is an anonymous visit counter, shown in the app footer:

- One anonymous page-load count per browser session, via the open-source [Abacus](https://github.com/JasonLovesDoggo/abacus) counter. Later loads in the same session only read the total.
- The request is always the same fixed URL (`/hit/lance6x5.github.io/qr-studio`). It **never** includes QR contents, scanned data or anything you typed. It is sent without cookies or credentials and with `referrerPolicy: no-referrer`. No cookies are set and no personal data is stored.
- [Do Not Track](https://developer.mozilla.org/docs/Web/HTTP/Headers/DNT) and [Global Privacy Control](https://globalprivacycontrol.org/) are respected (nothing is counted), and local development is never counted.
- Like any web request, the call reveals your IP address to the counter service.
- The count is approximate (it includes bots and is not unique visitors) and public (see the badge above).
- The production Content-Security-Policy (`connect-src 'self' https://abacus.jasoncameron.dev`) blocks connections to any other site. The service worker never caches the counter. The QR encoder and decoder are bundled, not loaded from a CDN.

## Feedback & issues

Found a bug or have an idea? Use the **Feedback** menu in the app header, or go to the [Issues page](https://github.com/lance6x5/qr-studio/issues):

- [Report a bug](https://github.com/lance6x5/qr-studio/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/lance6x5/qr-studio/issues/new?template=feature_request.yml)

The in-app links open a pre-filled GitHub issue form with only the app version, the page name and your browser, never your QR content. A free GitHub account is required. See [CONTRIBUTING.md](CONTRIBUTING.md) for how issues are triaged.

## Versioning

QRaft follows [Semantic Versioning](https://semver.org/):

- **MAJOR**: a breaking data or schema change (e.g. saved codes or export files need migration).
- **MINOR**: new features.
- **PATCH**: bug fixes.

The current version is shown in the app footer. All changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Local development

```bash
npm install
npm run dev       # http://localhost:5173/qr-studio/
npm test          # Vitest: payload builders, parsers, link safety, contrast, renderer, encode -> decode round trips, CSV/ZIP, storage, site pages
npm run build     # production build into dist/ (14 static pages, sitemap.xml, licenses) + scripts/check-dist.mjs
npm run preview   # serve the production build
```

PNG icons and Open Graph images are rendered by `scripts/make-images.ps1` (Windows PowerShell, System.Drawing) and committed.

## Deployment (GitHub Pages)

`.github/workflows/deploy.yml` runs on every push to `main` (and by hand via workflow_dispatch): `npm ci`, `npm test`, `npm run build`, then `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`.

**One-time setup:** Repo Settings → Pages → Source: **"GitHub Actions"**.

If you fork under a different name, change `SITE.base` in `src/site/pages.js` to `/<your-repo-name>/`. Crawlers only read `robots.txt` at a domain's root; the Silverlight DevTech homepage's `robots.txt` lists this app's `sitemap.xml`.

## Project structure

```
index.html, */index.html  one static page per QR type, plus scan, batch, privacy-and-data and 404
src/site/      pages.js (SEO titles, descriptions, H1s, help, FAQ), render.js (shared layout, JSON-LD, sitemap),
               markup.js (forms and tools rendered at build time), csp.js
src/lib/       pure logic: payloads, types, encode (qrcode), decode (jsQR), render (shapes -> SVG), contrast,
               parse (scanned content), url-safety + punycode, csv, zip, batch, storage, visits
src/common/    browser helpers: boot (every page), style panel, paint + verify, decoder worker client, feedback, install button
src/pages/     page scripts: generator, scan, batch, data, plain (404)
src/workers/   decode.worker.js (jsQR off the main thread)
tests/         Vitest unit and round-trip tests (tests/helpers/raster.js renders codes without a canvas)
scripts/       check-dist.mjs (post-build checks), make-images.ps1 (icons and OG images)
```

## License

QRaft is **source-available**, not open source in the OSI sense. It is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md) (SPDX: `PolyForm-Noncommercial-1.0.0`).

- **Free for noncommercial use:** personal, educational, research, nonprofit and other noncommercial use is allowed under the license terms.
- **Commercial use needs a separate license:** this includes selling it, hosting it as a paid service, or using it inside a business product. Commercial licenses are available from Silverlight DevTech; to ask, open a [GitHub issue on this repo](https://github.com/lance6x5/qr-studio/issues).
- **Redistribution:** anyone who shares a copy must keep [LICENSE.md](LICENSE.md) and its `Required Notice:` line.
- The QR codes you create with the hosted app are yours to use, including commercially.

Third-party dependencies keep their own licenses (see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

## Trademarks

QRaft and its logo are trademarks of Silverlight DevTech. The license covers the code only, not the names or logos, so forks must use a different name and logo. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
