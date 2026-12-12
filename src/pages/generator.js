/**
 * Generator page (home page and one page per QR type).
 * Form -> payload -> styled code -> local decode check -> downloads.
 * Downloads stay disabled until the exact image has been decoded on this
 * device and matches the encoded text.
 */
import { APP_VERSION } from '../common/boot.js';
import { buildPayload } from '../lib/payloads.js';
import { typeById } from '../lib/types.js';
import { saveCode, loadCodes, newId } from '../lib/storage.js';
import { initStylePanel } from '../common/style-panel.js';
import { makeAndVerify } from '../common/make.js';
import { canvasToBlob } from '../common/paint.js';
import { toast, downloadBlob } from '../common/ui.js';
import { safeFileName } from '../lib/zip.js';

const $ = (id) => document.getElementById(id);
const section = document.querySelector('.generator');
const typeId = section?.dataset.type || 'url';
const type = typeById(typeId);
const form = $('qr-form');
const preview = $('preview');
const empty = $('preview-empty');
const status = $('verify-status');
const meta = $('out-meta');
const payloadEl = $('payload-text');
const sheet = $('sheet');
const btn = { png: $('dl-png'), svg: $('dl-svg'), print: $('dl-print'), copy: $('copy-png'), save: $('save-btn') };
const canCopyImage = typeof window.ClipboardItem === 'function' && Boolean(navigator.clipboard?.write);
btn.copy.hidden = !canCopyImage;
const motionOk = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const touched = new Set();
let current = null; // last verified result for the current inputs
let token = 0;
let previewUrl = '';
let editingId = '';

const fieldEl = (id) => $(`f-${id}`);

function readFields() {
  const out = {};
  for (const f of type.fields) {
    const el = fieldEl(f.id);
    if (!el) continue;
    out[f.id] = f.kind === 'checkbox' ? (el.checked ? 'true' : '') : el.value;
  }
  return out;
}

function writeFields(values) {
  for (const f of type.fields) {
    const el = fieldEl(f.id);
    if (!el || !(f.id in values)) continue;
    if (f.kind === 'checkbox') el.checked = values[f.id] === true || values[f.id] === 'true';
    else el.value = String(values[f.id] ?? '');
  }
  syncEventInputs();
  syncWifiInputs();
}

function showFieldError(fieldId, message) {
  for (const f of type.fields) {
    const err = $(`f-${f.id}-err`);
    const el = fieldEl(f.id);
    const show = f.id === fieldId && message && touched.has(f.id);
    if (err) {
      err.hidden = !show;
      err.textContent = show ? message : '';
    }
    if (el) {
      if (show) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    }
  }
}

function setDownloads(enabled, svgEnabled = enabled) {
  btn.png.disabled = !enabled;
  btn.svg.disabled = !svgEnabled;
  btn.print.disabled = !svgEnabled;
  btn.copy.disabled = !enabled;
  btn.save.disabled = !enabled;
}

function setStatus(state, text) {
  status.dataset.state = state;
  status.textContent = text;
  sheet.dataset.proof = state;
}

/** The sheet dips under the platen for a moment: the visible half of "pull a print". */
function pullPrint() {
  if (!motionOk()) return;
  sheet.classList.remove('pulling');
  void sheet.offsetWidth; // restart the animation on repeat clicks
  sheet.classList.add('pulling');
}
sheet.addEventListener('animationend', (e) => {
  if (e.animationName === 'pull') sheet.classList.remove('pulling');
});

function clearPreview() {
  preview.hidden = true;
  empty.hidden = false;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  preview.removeAttribute('src');
}

let timer = 0;
function schedule(delay = 200) {
  clearTimeout(timer);
  // Anything that changes invalidates the last verification immediately.
  current = null;
  setDownloads(false);
  timer = setTimeout(update, delay);
}

async function update() {
  const my = ++token;
  const fields = readFields();
  const res = buildPayload(typeId, fields);
  if (!res.ok) {
    showFieldError(res.field, res.error);
    payloadEl.textContent = '';
    meta.textContent = '';
    clearPreview();
    setStatus('idle', touched.size ? res.error : 'Fill in the details to create your code.');
    return;
  }
  showFieldError(null, '');
  payloadEl.textContent = res.text;
  setStatus('busy', 'Checking that the code scans…');
  const style = panel.get();
  const logo = panel.logo();
  let out;
  try {
    out = await makeAndVerify(res.text, style, logo, { title: `${type.name} QR code` });
  } catch (err) {
    if (my !== token) return;
    clearPreview();
    meta.textContent = '';
    setStatus('fail', err.message || 'Could not create this code.');
    return;
  }
  if (my !== token) return; // inputs changed while we were working

  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  const firstImpression = preview.hidden;
  preview.src = previewUrl;
  preview.classList.toggle('inking', firstImpression && motionOk());
  $('dl-print-size').textContent = `${style.printMm} mm wide`;
  preview.alt = `${type.name} QR code preview${out.verdict.ok ? ', verified' : ', does not scan yet'}`;
  preview.hidden = false;
  empty.hidden = true;
  const chars = [...res.text].length;
  meta.textContent = `QR version ${out.matrix.version} · ${out.matrix.size}×${out.matrix.size} modules · error correction ${out.ecc}${logo ? ' (raised for logo)' : ''} · PNG ${out.pixels}×${out.pixels} px · ${chars} character${chars === 1 ? '' : 's'}`;

  if (!out.verdict.ok) {
    setStatus('fail', `Not downloadable yet: ${out.verdict.message}`);
    setDownloads(false);
    return;
  }
  let msg = out.verdict.message;
  if (out.svgOk === false) msg += ' The SVG version did not decode, so only PNG is available.';
  if (out.verdict.smallOk === false) msg += ' Note: it did not decode at a very small size, so print it at least 3 cm wide or use simpler styles.';
  setStatus(out.verdict.smallOk === false || out.svgOk === false ? 'caution' : 'ok', msg);
  current = { ...out, text: res.text, fields, style, logo };
  setDownloads(true, out.svgOk !== false);
}

function baseName() {
  const fields = current?.fields || readFields();
  const first = type.id === 'wifi' ? fields.ssid : type.fields.map((f) => fields[f.id]).find((v) => v && v !== 'true');
  const hint = String($('save-name').value || first || '').replace(/^https?:\/\//i, '').slice(0, 40);
  return safeFileName(hint ? `qraft-${type.id}-${hint}` : `qraft-${type.id}`, new Set(), `qraft-${type.id}`);
}

btn.png.addEventListener('click', async () => {
  if (!current?.verdict.ok) return;
  pullPrint();
  downloadBlob(await canvasToBlob(current.canvas), `${baseName()}.png`);
});
btn.svg.addEventListener('click', () => {
  if (!current?.verdict.ok || current.svgOk === false) return;
  pullPrint();
  downloadBlob(new Blob([current.svg], { type: 'image/svg+xml' }), `${baseName()}.svg`);
});
btn.print.addEventListener('click', () => {
  if (!current?.verdict.ok || current.svgOk === false) return;
  pullPrint();
  downloadBlob(new Blob([current.printSvg], { type: 'image/svg+xml' }), `${baseName()}-${current.style.printMm}mm.svg`);
});
// Copy the verified PNG to the clipboard, ready to paste into a document or chat.
btn.copy.addEventListener('click', async () => {
  if (!current?.verdict.ok || !canCopyImage) return;
  try {
    const blob = await canvasToBlob(current.canvas);
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
    pullPrint();
    toast('Copied the verified PNG. Paste it into a document or message.');
  } catch {
    toast('This browser would not copy the image. Use Download PNG instead.');
  }
});

/* ---------------- first run: fill in a working example ---------------- */
$('try-example').addEventListener('click', () => {
  writeFields(type.sample || {});
  for (const f of type.fields) touched.add(f.id);
  schedule(0);
  const first = type.fields.find((f) => f.kind !== 'checkbox' && f.kind !== 'select');
  fieldEl(first?.id)?.focus();
});

btn.save.addEventListener('click', () => {
  if (!current) return;
  const name = $('save-name').value.trim() || baseName().replace(/^qraft-/, '');
  const res = saveCode({ id: editingId || newId(), name, type: typeId, fields: current.fields, style: current.style, logo: current.logo?.dataUrl || '' });
  if (!res.ok) {
    toast(res.error);
    return;
  }
  editingId = res.code.id;
  toast(`Saved "${res.code.name}" to My codes (this browser only).`);
});

/* ---------------- form behaviour ---------------- */

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', () => schedule());
form.addEventListener('change', (e) => {
  if (e.target.name) touched.add(e.target.name);
  syncEventInputs();
  syncWifiInputs();
  schedule(0);
});
form.addEventListener('focusout', (e) => {
  if (e.target.name && e.target.value) touched.add(e.target.name);
});

for (const b of document.querySelectorAll('[data-toggle-password]')) {
  b.addEventListener('click', () => {
    const input = $(b.dataset.togglePassword);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.textContent = show ? 'Hide' : 'Show';
    b.setAttribute('aria-pressed', String(show));
  });
}

/** Event: all-day switches the date inputs between date and date-time. */
function syncEventInputs() {
  if (typeId !== 'event') return;
  const allDay = fieldEl('allday').checked;
  for (const id of ['start', 'end']) {
    const el = fieldEl(id);
    const want = allDay ? 'date' : 'datetime-local';
    if (el.type === want) continue;
    const v = el.value;
    el.type = want;
    el.value = allDay ? v.slice(0, 10) : v ? `${v.slice(0, 10)}T09:00` : '';
  }
}

/** Wi-Fi: no password field for open networks. */
function syncWifiInputs() {
  if (typeId !== 'wifi') return;
  const open = fieldEl('encryption').value === 'nopass';
  const pw = fieldEl('password');
  pw.disabled = open;
  pw.closest('.field').classList.toggle('is-disabled', open);
}

const locate = $('geo-locate');
if (locate) {
  const geoStatus = $('geo-status');
  if (!('geolocation' in navigator)) locate.hidden = true;
  locate.addEventListener('click', () => {
    geoStatus.textContent = 'Asking your browser for your location…';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fieldEl('lat').value = pos.coords.latitude.toFixed(6);
        fieldEl('lng').value = pos.coords.longitude.toFixed(6);
        geoStatus.textContent = `Filled in (accurate to about ${Math.round(pos.coords.accuracy)} m). Nothing was sent anywhere.`;
        touched.add('lat');
        touched.add('lng');
        schedule(0);
      },
      (err) => {
        geoStatus.textContent = err.code === 1 ? 'Location permission was denied. Type the coordinates instead.' : 'Could not get your location. Type the coordinates instead.';
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}

const panel = initStylePanel({ onChange: () => schedule(0) });

/* ---------------- open a saved code (#load=<id>) ---------------- */
async function loadFromHash() {
  const m = /^#load=([a-z0-9-]{1,40})$/i.exec(location.hash);
  if (!m) return false;
  const code = loadCodes().find((c) => c.id === m[1] && c.type === typeId);
  if (!code) {
    toast('That saved code was not found in this browser.');
    return false;
  }
  editingId = code.id;
  $('save-name').value = code.name;
  writeFields(code.fields);
  for (const f of type.fields) touched.add(f.id);
  await panel.set(code.style, code.logo);
  btn.save.textContent = 'Update saved code';
  history.replaceState(null, '', location.pathname);
  return true;
}

syncEventInputs();
syncWifiInputs();
loadFromHash().then((loaded) => {
  if (!loaded) schedule(0);
});

// Exposed for debugging in the console only; never sent anywhere.
window.__qraft = { version: APP_VERSION, get current() { return current && { text: current.text, ok: current.verdict.ok, svgOk: current.svgOk }; } };
