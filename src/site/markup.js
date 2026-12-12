/**
 * Build-time HTML for the interactive tools (generator, style panel, batch,
 * scanner, data page). Rendered into the static pages so search engines and
 * no-JS visitors see real, labelled forms; the page scripts attach to them.
 */
import { TYPES, typeById } from '../lib/types.js';
import { DEFAULT_STYLE } from '../lib/render.js';
import { INKS } from '../lib/inks.js';
import { SITE, pagePath, REPO_URL } from './pages.js';

/** Escape text for HTML element content and attribute values. */
export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const INPUT_TYPES = { text: 'text', url: 'url', email: 'email', tel: 'tel', password: 'password', datetime: 'datetime-local', decimal: 'text' };

function fieldHtml(f) {
  const id = `f-${f.id}`;
  const described = [f.help ? `${id}-hint` : '', `${id}-err`].filter(Boolean).join(' ');
  const req = f.required ? ' <span class="req" aria-hidden="true">*</span>' : '';
  const reqAttr = f.required ? ' required aria-required="true"' : '';
  const hint = f.help ? `\n            <p class="hint" id="${id}-hint">${esc(f.help)}</p>` : '';
  const err = `\n            <p class="field-error" id="${id}-err" hidden></p>`;
  const max = f.maxlength ? ` maxlength="${f.maxlength}"` : '';
  const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
  const ac = ` autocomplete="${esc(f.autocomplete || 'off')}"`;
  const wide = f.wide ? ' wide' : '';
  if (f.kind === 'checkbox') {
    return `<div class="field check${wide}">
            <input type="checkbox" id="${id}" name="${f.id}" />
            <label for="${id}">${esc(f.label)}</label>
          </div>`;
  }
  if (f.kind === 'select') {
    const opts = f.options.map(([v, l]) => `<option value="${esc(v)}"${v === f.value ? ' selected' : ''}>${esc(l)}</option>`).join('');
    return `<div class="field${wide}">
            <label for="${id}">${esc(f.label)}</label>
            <select id="${id}" name="${f.id}" aria-describedby="${described}">${opts}</select>${hint}${err}
          </div>`;
  }
  if (f.kind === 'textarea') {
    return `<div class="field${wide}">
            <label for="${id}">${esc(f.label)}${req}</label>
            <textarea id="${id}" name="${f.id}" rows="3"${max}${ph}${reqAttr} aria-describedby="${described}"></textarea>${hint}${err}
          </div>`;
  }
  const extra = f.kind === 'decimal' ? ' inputmode="decimal"' : f.kind === 'url' ? ' inputmode="url" spellcheck="false" autocapitalize="off"' : f.kind === 'email' ? ' spellcheck="false" autocapitalize="off"' : '';
  const input = `<input type="${INPUT_TYPES[f.kind] || 'text'}" id="${id}" name="${f.id}"${max}${ph}${ac}${extra}${reqAttr} aria-describedby="${described}" />`;
  const body =
    f.kind === 'password'
      ? `<div class="input-row">${input}<button type="button" class="btn btn-ghost btn-small" data-toggle-password="${id}" aria-pressed="false" aria-controls="${id}">Show</button></div>`
      : input;
  return `<div class="field${wide}">
            <label for="${id}">${esc(f.label)}${req}</label>
            ${body}${hint}${err}
          </div>`;
}

/** Links to every generator type (the current one marked). */
export function typeNav(currentType) {
  return `<nav class="type-nav" aria-label="QR code type">
          <ul>
            ${TYPES.map((t) => `<li><a href="${pagePath(t.slug)}"${t.id === currentType ? ' aria-current="page"' : ''}>${esc(t.name)}</a></li>`).join('\n            ')}
          </ul>
        </nav>`;
}

/** Inline line icons: one 24-unit grid, 1.75 stroke, drawn in currentColor. */
const ICON_PATHS = {
  download: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 19h14"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="1.5"/><path d="M5 15V6.5A1.5 1.5 0 0 1 6.5 5H15"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><path d="M7 14h10v6H7z"/>',
  vector: '<path d="M5 19 12 5l7 14"/><path d="M8.5 12h7"/><circle cx="12" cy="5" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/>',
  swap: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.6"/><path d="m5 18 5-5 3 3 2-2 4 4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  save: '<path d="M6 4h9l3 3v13H6z"/><path d="M9 4v5h6"/><path d="M9 20v-6h6v6"/>'
};

/** An inline SVG icon (decorative: the button or link text carries the name). */
export function icon(name, size = 20) {
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name]}</svg>`;
}

/** A printer's registration mark (circle and cross) for the proof sheet's margin. */
const REG_MARK =
  '<svg class="reg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 1v22M1 12h22" stroke="currentColor" stroke-width="1"/></svg>';

/** Style controls, shared by the generator and batch pages. */
export function stylePanel() {
  const d = DEFAULT_STYLE;
  const sel = (id, label, options, value, hint = '') =>
    `<div class="field">
              <label for="${id}">${label}</label>
              <select id="${id}"${hint ? ` aria-describedby="${id}-hint"` : ''}>${options.map(([v, l]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${hint ? `\n              <p class="hint" id="${id}-hint">${hint}</p>` : ''}
            </div>`;
  const color = (id, label, value) =>
    `<div class="field color-field">
              <label for="${id}-hex">${label}</label>
              <div class="input-row"><input type="color" id="${id}" value="${value}" aria-label="${label} picker" /><input type="text" id="${id}-hex" value="${value}" maxlength="7" spellcheck="false" autocomplete="off" pattern="#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?" /></div>
            </div>`;
  const cans = INKS.map(
    (i) =>
      `<li><button type="button" class="ink-can" data-ink="${i.id}" data-fg="${i.fg}" data-bg="${i.bg}" aria-pressed="false"><span class="can" aria-hidden="true" style="--can-ink:${i.fg};--can-paper:${i.bg}"></span><span class="can-name">${esc(i.name)}</span></button></li>`
  ).join('\n              ');
  return `<details class="style-panel" id="style-panel" open>
          <summary><span class="panel-title">Ink &amp; paper</span><span class="summary-note">colours, dots, size, logo</span></summary>
          <div class="style-body">
          <fieldset class="ink-shelf">
            <legend>Ink shelf</legend>
            <ul class="cans" aria-describedby="ink-shelf-hint">
              ${cans}
            </ul>
            <p class="hint" id="ink-shelf-hint">Each ready-mixed pair is dark ink on light paper, the combination phone cameras read best.</p>
          </fieldset>
          <div class="style-grid">
            ${color('s-fg', 'Ink (code colour)', d.fg)}
            ${color('s-bg', 'Paper (background)', d.bg)}
            <div class="field wide"><button type="button" class="btn btn-ghost btn-small" id="s-swap">${icon('swap', 18)}Swap ink and paper</button></div>
            <ul class="warnings wide" id="color-warnings" aria-live="polite"></ul>
            ${sel('s-dots', 'Dots', [['square', 'Square (most reliable)'], ['rounded', 'Rounded'], ['dots', 'Dots'], ['fluid', 'Fluid']], d.dots)}
            ${sel('s-corners', 'Corner eyes', [['square', 'Square'], ['rounded', 'Rounded'], ['circle', 'Circle']], d.corners)}
          </div>
          <details class="sub-panel">
            <summary>Size and sturdiness</summary>
            <div class="style-grid">
              <div class="field">
                <label for="s-quiet">Quiet zone (border): <output id="s-quiet-out" for="s-quiet">${d.quiet}</output> modules</label>
                <input type="range" id="s-quiet" min="0" max="10" step="1" value="${d.quiet}" aria-describedby="s-quiet-hint" />
                <p class="hint" id="s-quiet-hint">4 is the standard. Less may not scan next to other print.</p>
              </div>
              ${sel('s-ecc', 'Error correction', [['L', 'L – 7% (smallest)'], ['M', 'M – 15% (default)'], ['Q', 'Q – 25%'], ['H', 'H – 30% (most robust)']], d.ecc, 'Higher levels survive scuffs and logos but make the code denser.')}
              ${sel('s-size', 'PNG size', [['512', 'Small (about 512 px)'], ['1024', 'Medium (about 1024 px)'], ['2048', 'Large (about 2048 px)'], ['4096', 'Poster (about 4096 px)']], String(d.size))}
              <div class="field">
                <label for="s-print">Print SVG width (mm)</label>
                <input type="number" id="s-print" min="10" max="1000" step="1" value="${d.printMm}" inputmode="numeric" aria-describedby="s-print-hint" />
                <p class="hint" id="s-print-hint">Includes the quiet zone. 20 mm or more for business cards.</p>
              </div>
            </div>
          </details>
          <details class="sub-panel logo-field" id="logo-panel">
            <summary>Centre logo <span class="summary-note">optional</span></summary>
            <div class="field">
              <span class="label" id="logo-label">Logo image</span>
              <div class="input-row wrap">
                <label class="btn btn-small" for="s-logo">${icon('image', 18)}Choose image…</label>
                <input type="file" id="s-logo" class="visually-hidden" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-labelledby="logo-label" />
                <button type="button" class="btn btn-ghost btn-small" id="s-logo-remove" hidden>Remove logo</button>
                <span class="muted small" id="s-logo-name"></span>
              </div>
              <label for="s-logo-size" class="small">Logo size: <output id="s-logo-size-out" for="s-logo-size">${Math.round(d.logoRatio * 100)}</output>% of the code</label>
              <input type="range" id="s-logo-size" min="10" max="30" step="1" value="${Math.round(d.logoRatio * 100)}" disabled />
              <p class="hint">Error correction is raised to H automatically while a logo is used. The logo stays on this device.</p>
            </div>
          </details>
          <div class="panel-foot"><button type="button" class="btn btn-ghost btn-small" id="s-reset">${icon('reset', 18)}Reset style</button></div>
          </div>
        </details>`;
}

/** The proof sheet: cotton paper with crop and registration marks and a colour bar. */
function proofSheet(t) {
  const what = t.id === 'url' ? 'web address' : t.id === 'geo' ? 'coordinates' : `${t.name.toLowerCase()} details`;
  return `<div class="sheet" id="sheet" data-proof="idle">
              <span class="crop crop-tl" aria-hidden="true"></span><span class="crop crop-tr" aria-hidden="true"></span><span class="crop crop-bl" aria-hidden="true"></span><span class="crop crop-br" aria-hidden="true"></span>
              <span class="reg-top" aria-hidden="true">${REG_MARK}</span>
              <div class="plate preview-box" id="preview-box">
                <img id="preview" alt="" hidden width="320" height="320" />
                <div class="preview-empty" id="preview-empty">
                  <p>Fill in the ${esc(what)} and your proof prints here.</p>
                  <button type="button" class="btn btn-small" id="try-example">Try an example</button>
                </div>
              </div>
              <div class="sheet-foot" aria-hidden="true">
                <span class="colour-bar"><i></i><i></i><i></i><i></i></span>
                <span class="stamp">${icon('check', 14)}Scans</span>
              </div>
            </div>`;
}

/** The generator tool for one QR type. */
export function generatorTool(typeId) {
  const t = typeById(typeId);
  const extra =
    typeId === 'geo'
      ? `\n          <div class="field wide"><button type="button" class="btn btn-small" id="geo-locate">Use my location</button> <span class="muted small" id="geo-status" role="status" aria-live="polite"></span></div>`
      : '';
  return `<section class="tool generator" aria-label="${esc(t.name)} QR code generator" data-type="${t.id}">
        ${typeNav(t.id)}
        <div class="gen-grid">
          <div class="gen-compose panel">
            <form id="qr-form" class="fields" novalidate>
              <fieldset>
                <legend class="panel-title">${esc(t.name)} details</legend>
                <div class="field-grid">
          ${t.fields.map(fieldHtml).join('\n          ')}${extra}
                </div>
              </fieldset>
              <p class="muted small"><span class="req" aria-hidden="true">*</span> required. Nothing you type leaves this device.</p>
            </form>
          </div>
          <div class="gen-output panel" aria-label="Your QR code">
            ${proofSheet(t)}
            <p id="verify-status" class="verify" data-state="idle" role="status" aria-live="polite">Fill in the details to create your code.</p>
            <div class="pull" role="group" aria-labelledby="pull-title">
              <h2 class="pull-title" id="pull-title">Pull a print</h2>
              <div class="downloads">
                <button type="button" id="dl-png" class="btn btn-primary" disabled>${icon('download')}<span class="btn-text">Download PNG<small>for screens and documents</small></span></button>
                <button type="button" id="dl-svg" class="btn" disabled>${icon('vector')}<span class="btn-text">SVG<small>for designers</small></span></button>
                <button type="button" id="dl-print" class="btn" disabled>${icon('print')}<span class="btn-text">Print SVG<small id="dl-print-size">sized in mm</small></span></button>
                <button type="button" id="copy-png" class="btn" disabled hidden>${icon('copy')}<span class="btn-text">Copy image<small>paste into a doc</small></span></button>
              </div>
            </div>
            <p class="muted small out-meta" id="out-meta"></p>
            <details class="payload">
              <summary>Show the encoded text</summary>
              <pre id="payload-text" class="payload-text"></pre>
            </details>
            <div class="save-row">
              <label for="save-name">Name this code</label>
              <div class="input-row"><input type="text" id="save-name" maxlength="100" autocomplete="off" placeholder="e.g. Guest Wi-Fi" /><button type="button" class="btn btn-small" id="save-btn" disabled>${icon('save', 18)}Save to My codes</button></div>
              <p class="muted small">Saved only in this browser. <a href="${pagePath('privacy-and-data')}#my-codes">My codes</a></p>
            </div>
          </div>
          <div class="gen-style panel">
            ${stylePanel()}
          </div>
        </div>
      </section>`;
}

export function batchTool() {
  return `<section class="tool batch" aria-label="Batch QR code generator">
        <div class="gen-grid">
          <div class="gen-compose panel">
            <h2 class="panel-title">Your list</h2>
            <div class="field wide">
              <label for="csv-text">CSV data (first row = column names)</label>
              <textarea id="csv-text" rows="9" spellcheck="false" autocomplete="off" placeholder="type,filename,url&#10;url,menu,https://example.com/menu"></textarea>
            </div>
            <div class="input-row wrap">
              <label class="btn btn-small" for="csv-file">Choose CSV file…</label>
              <input type="file" id="csv-file" class="visually-hidden" accept=".csv,.tsv,.txt,text/csv,text/plain" />
              <button type="button" class="btn btn-ghost btn-small" id="csv-sample">Use the example</button>
              <button type="button" class="btn btn-ghost btn-small" id="csv-template">Download template</button>
            </div>
            <p class="muted small" id="csv-summary" role="status" aria-live="polite"></p>
          </div>
          <div class="gen-output panel">
            <h2 class="pull-title">Run the press</h2>
            <p class="muted small">Every row is printed, read back and checked before it goes into the ZIP.</p>
            <div class="actions">
              <button type="button" class="btn btn-primary" id="batch-run" disabled>Create and verify ZIP</button>
              <button type="button" class="btn btn-ghost" id="batch-cancel" hidden>Cancel</button>
            </div>
            <div class="progress" id="batch-progress" hidden>
              <progress max="1" value="0" aria-label="Batch progress"></progress>
              <p class="progress-label" role="status" aria-live="polite"></p>
            </div>
            <div id="batch-result" class="batch-result" hidden tabindex="-1"></div>
          </div>
          <div class="gen-style panel">
            ${stylePanel()}
          </div>
        </div>
      </section>`;
}

export function scanTool() {
  return `<section class="tool panel scanner" aria-label="QR code scanner" id="scan-zone">
        <div class="scan-actions input-row wrap">
          <button type="button" class="btn btn-primary" id="cam-start">Start camera</button>
          <button type="button" class="btn" id="cam-stop" hidden>Stop camera</button>
          <label class="btn" for="scan-file">Scan an image…</label>
          <input type="file" id="scan-file" class="visually-hidden" accept="image/*" />
          <label for="cam-select" class="visually-hidden">Camera</label>
          <select id="cam-select" hidden></select>
        </div>
        <p class="muted small">You can also drop or paste a screenshot here. Nothing is uploaded.</p>
        <div class="viewfinder" id="viewfinder" hidden>
          <video id="cam-video" playsinline muted aria-label="Camera preview"></video>
          <div class="vf-frame" aria-hidden="true"></div>
        </div>
        <p id="scan-status" class="scan-status" role="status" aria-live="polite">Start the camera or choose an image.</p>
        <div id="scan-result" class="scan-result" hidden tabindex="-1"></div>
        <details id="scan-history" class="scan-history" hidden>
          <summary>Earlier scans (this visit only, not saved)</summary>
          <ol id="scan-history-list"></ol>
        </details>
      </section>`;
}

export function privacyTool() {
  return `<section class="panel prose" aria-labelledby="stored">
        <h2 id="stored">What QRaft keeps on this device</h2>
        <ul>
          <li><strong>Your last style</strong> (colours, dot and corner style, sizes), so the next code looks the same.</li>
          <li><strong>My codes</strong>: only the codes you choose to save, including their content (for example a Wi-Fi password) and logo. They are stored in this browser’s local storage and nowhere else.</li>
        </ul>
        <p>Everything you type, every logo you add, every camera frame and every scanned code is processed in your browser. QRaft has no server and no accounts.</p>
        <h2 id="request">The one outside request</h2>
        <p>Each page load in a browser session sends one anonymous visit count to the open-source <a href="https://github.com/JasonLovesDoggo/abacus" rel="noopener" target="_blank">Abacus</a> counter. It contains no QR content, no scanned data and nothing you typed; it sets no cookies; and it is skipped when Do Not Track or Global Privacy Control is on. Like any web request, it reveals your IP address to the counter service. The count is approximate (it includes bots) and public.</p>
        <p>A strict Content-Security-Policy stops the pages from contacting any other site. The QR encoder and decoder are bundled with the app, not loaded from a CDN.</p>
        <h2 id="camera">Camera</h2>
        <p>The scanner asks for camera access only when you press “Start camera”. Frames are decoded in memory and discarded; nothing is recorded, stored or uploaded. Stop the camera, or leave the page, and access ends.</p>
      </section>
      <section class="panel" aria-labelledby="my-codes">
        <h2 id="my-codes">My codes</h2>
        <div class="empty-shelf" id="codes-empty"><p><strong>No saved codes yet.</strong> Make a code, give it a name and press “Save to My codes”. It is kept here, in this browser only, so you can reopen and reprint it later.</p><a class="btn btn-small" href="${SITE.base}">Make a code</a></div>
        <ul class="codes-list" id="codes-list"></ul>
      </section>
      <section class="panel" aria-labelledby="backup">
        <h2 id="backup">Export, import and reset</h2>
        <p>Move your saved codes and style to another browser or device with a JSON file. Exports can contain Wi-Fi passwords: store them safely.</p>
        <div class="input-row wrap">
          <button type="button" class="btn" id="export-btn">Export JSON</button>
          <label class="btn" for="import-file">Import JSON…</label>
          <input type="file" id="import-file" class="visually-hidden" accept="application/json,.json" />
          <button type="button" class="btn btn-danger" id="reset-btn">Reset all data</button>
        </div>
        <div class="confirm" id="reset-confirm" hidden role="alertdialog" aria-labelledby="reset-q">
          <p id="reset-q"><strong>Delete all saved codes and settings from this browser?</strong> This cannot be undone. Export first if you want a copy.</p>
          <div class="input-row"><button type="button" class="btn btn-danger" id="reset-yes">Yes, delete everything</button><button type="button" class="btn btn-ghost" id="reset-no">Cancel</button></div>
        </div>
        <p id="data-status" class="muted" role="status" aria-live="polite"></p>
      </section>
      <section class="panel prose" aria-labelledby="credits">
        <h2 id="credits">Open-source credits</h2>
        <p>QR encoding uses <a href="https://github.com/soldair/node-qrcode" rel="noopener" target="_blank">node-qrcode</a> (MIT) and decoding uses <a href="https://github.com/cozmo/jsQR" rel="noopener" target="_blank">jsQR</a> (Apache-2.0), both bundled. Full license texts: <a href="${SITE.base}third-party-licenses.txt">third-party-licenses.txt</a> · <a href="${REPO_URL}/blob/main/THIRD-PARTY-NOTICES.md" rel="noopener" target="_blank">THIRD-PARTY-NOTICES.md</a>.</p>
      </section>`;
}
