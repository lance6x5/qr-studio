# Third-party notices

QRaft's own code, logo, icons, page text and Open Graph images are original works of Silverlight DevTech
(see [LICENSE.md](LICENSE.md)). The Silverlight DevTech "Ag" tile (`public/silverlight-mark.svg`) is the studio's mark.

## Runtime dependencies (bundled into the built app, self-hosted)

| Package | Use | License | Copyright |
| --- | --- | --- | --- |
| [qrcode](https://github.com/soldair/node-qrcode) (node-qrcode) | QR encoder: turns text into the module matrix (QRaft draws the styles itself) | MIT | Copyright (c) 2012 Ryan Day |
| [dijkstrajs](https://github.com/tcort/dijkstrajs) | Used by qrcode to choose the smallest segment encoding | MIT | Copyright (C) 2008 Wyatt Baldwin; maintained by Thomas Cort |
| [jsQR](https://github.com/cozmo/jsQR) | QR decoder: verify-before-download, image scanning and the camera fallback | Apache-2.0 | Cosmo Wolfe (cozmo) and contributors |
| [Workbox](https://github.com/GoogleChrome/workbox) (via vite-plugin-pwa) | Service worker for offline use | MIT | Copyright 2018 Google LLC |

The exact license texts of the bundled packages, read from the installed packages at build time, are published with
the app at <https://lance6x5.github.io/qr-studio/third-party-licenses.txt>. jsQR is used unmodified under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0); it ships no NOTICE file.

Nothing is loaded from a CDN: all of the above is bundled at build time and served from GitHub Pages.

## Browser features

Where available, QRaft also uses the browser's built-in `BarcodeDetector` (Shape Detection API) as a second,
independent decoder. That is part of the user's browser, not shipped by QRaft.

## Build tools (not shipped)

Vite (MIT), vite-plugin-pwa (MIT) and Vitest (MIT) are used to build and test the app.

## Fonts

QRaft does not bundle or download any font files. It uses the fonts installed on the viewer's device via system font
stacks (`system-ui`, Segoe UI, Roboto, Helvetica Neue, Arial).

## Trademarks

"QR Code" is a registered trademark of DENSO WAVE INCORPORATED. Brand names listed in `src/lib/url-safety.js` are
used only to detect look-alike phishing domains and belong to their respective owners.
