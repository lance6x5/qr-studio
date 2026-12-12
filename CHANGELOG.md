# Changelog

All notable changes to QRaft are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-11

### Changed

- A new look: QRaft is now a letterpress print shop. Wood-type headings, typewriter-style labels, warm cotton paper with press-black ink and vermilion and cyan accents, and a press-room-at-night dark theme. The fonts are bundled with the app, so it still works offline and loads nothing from other sites.
- Your code is shown as a proof on heavy paper, with crop marks, a registration mark and a colour bar. A "Scans" stamp appears once the code has been read back on your device, and the sheet dips under the press when you download ("Pull a print").
- On phones the proof now sits right under the form, so you see the code while you type instead of scrolling past every style option first.
- The style options are grouped: ink and paper colours, dots and corner eyes up front; quiet zone, error correction and sizes under "Size and sturdiness"; the centre logo in its own section.
- Download buttons now say what each file is for (PNG for screens and documents, SVG for designers, Print SVG with its width in millimetres).
- Clearer wording: "Ink (code colour)" and "Paper (background)", "Corner eyes", "Name this code", and a status line with its own mark for checking, verified, warning and failed.
- The empty "My codes" list explains what saving does and links straight to making a code.
- Icons and the app logo are recoloured to match (press black, cotton, vermilion sail, cyan jib), including the home-screen icons and link previews.

### Added

- Ink shelf: six ready-mixed ink and paper pairs (press black, vermilion, deep cyan, indigo, oxblood, sepia), each dark-on-light and checked to scan well, set with one tap. Custom colours still work as before.
- "Try an example" on an empty proof fills in a working sample for that kind of code, so you can see the whole flow before typing anything.
- "Copy image" copies the verified PNG to the clipboard, ready to paste into a document or message (shown only in browsers that support copying images).

## [1.0.1] - 2026-12-02

### Security

- Closed GHSA-g3hv-75wg-m249 in the development-only `minimatch` dependency (vulnerable >=7.0.0 <11.0.1), which arrives through `vite-plugin-pwa` → `workbox-build` → `glob`. An npm `overrides` entry moves `workbox-build`'s `glob` from 11.1.0 to 14.0.7, which depends on the patched `minimatch` 11 line (11.0.10). This also clears the `glob` advisory GHSA-3g3m-2fjr-6pw4 (vulnerable 9.0.0–13.0.6). Forcing `minimatch` 11 under `glob` 11 was tried and rejected because it silently emptied the service worker precache. Build and test tooling only; nothing in the shipped app changes, and `npm audit` now reports 0 vulnerabilities.

## [1.0.0] - 2026-11-27

### Added

- QRaft, "Static QR codes, crafted to last.": a free QR code generator and scanner with no sign-up, no tracking redirect and no expiring codes, running entirely in the browser.
- Generators for URL, text, Wi-Fi (WPA/WPA2/WPA3, WEP, open, hidden), contact card (vCard 3.0), email, SMS, phone, calendar event (timed or all-day) and geo location (with "Use my location"), each on its own static page.
- Correct payload builders: Wi-Fi escaping, vCard/iCalendar text escaping with CRLF lines, mailto percent-encoding, SMSTO, tel and geo formats; only http(s) links can be encoded.
- Styling: colours with a contrast and inversion check, dot styles (square, rounded, dots, fluid), corner styles (square, rounded, circle), quiet zone, error correction L/M/Q/H, PNG size, print size in mm, and an optional centre logo with error correction raised to H automatically.
- Verify before download: the exact PNG (and the rasterised SVG) is decoded on the device with jsQR, plus BarcodeDetector where available, and must match the encoded text before any download is enabled; failures explain the cause; a small-size check warns about fragile designs.
- Exports: PNG, SVG and print-ready SVG (physical size in millimetres).
- Batch mode: CSV (comma, semicolon or tab) to a ZIP of verified PNG + SVG files with `report.csv`, up to 500 rows, with a template.
- Scanner: camera (BarcodeDetector or bundled jsQR in a Web Worker) or image file / pasted screenshot; links are never opened automatically; full URL with the real site highlighted and warnings for punycode and mixed-alphabet look-alikes, brand look-alikes and typos, brands in subdomains, `user@host`, IP addresses, http, ports and shorteners; code-running schemes cannot be opened; structured views for Wi-Fi, contacts (.vcf download), events (.ics download), email, SMS, phone and locations.
- My codes: save, reopen and update designs in this browser; JSON export/import; "Reset all data" with confirmation.
- SEO: unique titles, descriptions and H1s, help text and FAQ with FAQPage JSON-LD, WebApplication JSON-LD on the home page, Open Graph/Twitter image per page, canonical URLs, `sitemap.xml` and a `404.html`.
- Offline PWA with every page precached, and an "Install app" button shown only when the browser can install it (iOS gets Add-to-Home-Screen steps).
- Anonymous visit counter (Abacus) in every footer: one count per browser session, Do Not Track / Global Privacy Control respected, never sends QR content or scanned data; production CSP allows only the site and the counter.
- Branding: QRaft logo (QR finder eyes with a raft and sail) and teal palette in light and dark mode, favicon and PWA icons.
- Version in every footer; in-app Feedback menu (bug report / feature request GitHub issue forms pre-filled with version, page and browser only); `CONTRIBUTING.md`.
- Studio credit in every footer: Silverlight DevTech mark, "© 2026 Silverlight DevTech", "Noncommercial license" link and "More apps" link to https://lance6x5.github.io/; `author` and `copyright` meta tags.
- `LICENSE.md`: PolyForm Noncommercial License 1.0.0 with the `Required Notice: Copyright 2026 Silverlight DevTech` line; README License and Trademarks sections; `THIRD-PARTY-NOTICES.md` and a generated `third-party-licenses.txt`.
- Tests (Vitest) for payload builders, scanned-content parsing, punycode and link safety, contrast, renderer and SVG output, encode → render → decode round trips for every type and style, CSV, ZIP, batch jobs, storage, feedback URLs, visit counter and every static page; post-build checks in `scripts/check-dist.mjs`.
- GitHub Pages deployment via GitHub Actions.

[Unreleased]: https://github.com/lance6x5/qr-studio/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/lance6x5/qr-studio/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/lance6x5/qr-studio/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/lance6x5/qr-studio/releases/tag/v1.0.0
