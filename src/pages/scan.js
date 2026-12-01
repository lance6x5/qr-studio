/**
 * Scanner page: camera (BarcodeDetector where available, bundled jsQR as a
 * fallback) or an image file / pasted screenshot.
 *
 * Safety rules: decoded content is only ever inserted as text (never HTML),
 * links are NEVER opened automatically, the full URL is shown with the real
 * domain highlighted and look-alike/punycode warnings, and code-running
 * schemes cannot be opened at all. Nothing is uploaded or stored.
 */
import '../common/boot.js';
import { classify } from '../lib/parse.js';
import { analyzeUrl, splitHost } from '../lib/url-safety.js';
import { decodeImageData, detectWithBrowser, getBarcodeDetector } from '../common/decoder.js';
import { h, toast, copyText, downloadBlob } from '../common/ui.js';

const $ = (id) => document.getElementById(id);
const els = {
  start: $('cam-start'), stop: $('cam-stop'), select: $('cam-select'), file: $('scan-file'),
  vf: $('viewfinder'), video: $('cam-video'), status: $('scan-status'), result: $('scan-result'),
  history: $('scan-history'), historyList: $('scan-history-list'), zone: $('scan-zone')
};

const history = [];
let stream = null;
let looping = false;
let busy = false;
let lastFrame = 0;
const frameCanvas = document.createElement('canvas');

const setStatus = (t) => (els.status.textContent = t);

/* ------------------------------------------------------------------ */
/* Camera                                                               */
/* ------------------------------------------------------------------ */
async function startCamera(deviceId) {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus('This browser cannot use the camera here. Take a photo with your camera app and choose “Scan an image”.');
    return;
  }
  stopCamera();
  setStatus('Asking for camera permission…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } },
      audio: false
    });
  } catch (err) {
    stream = null;
    setStatus(err?.name === 'NotAllowedError' ? 'Camera permission was denied. You can still scan an image.' : 'Could not start the camera. You can still scan an image.');
    return;
  }
  els.video.srcObject = stream;
  els.vf.hidden = false;
  els.start.hidden = true;
  els.stop.hidden = false;
  try {
    await els.video.play();
  } catch {
    /* autoplay of a muted inline video is allowed; ignore */
  }
  await listCameras(stream.getVideoTracks()[0]?.getSettings?.().deviceId);
  const native = await getBarcodeDetector();
  setStatus(`Point the camera at a QR code${native ? '' : ' (using the built-in decoder)'}…`);
  looping = true;
  requestAnimationFrame(tick);
}

function stopCamera() {
  looping = false;
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  els.video.srcObject = null;
  els.vf.hidden = true;
  els.start.hidden = false;
  els.stop.hidden = true;
}

async function listCameras(activeId) {
  try {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    els.select.hidden = cams.length < 2;
    els.select.replaceChildren(...cams.map((c, i) => h('option', { value: c.deviceId, selected: c.deviceId === activeId }, c.label || `Camera ${i + 1}`)));
  } catch {
    els.select.hidden = true;
  }
}

async function tick(now) {
  if (!looping) return;
  if (!busy && now - lastFrame > 160 && els.video.readyState >= 2 && els.video.videoWidth) {
    lastFrame = now;
    busy = true;
    try {
      const text = await decodeFrame();
      if (text != null && looping) {
        stopCamera();
        showResult(text, 'camera');
      }
    } finally {
      busy = false;
    }
  }
  if (looping) requestAnimationFrame(tick);
}

async function decodeFrame() {
  const v = els.video;
  const native = await detectWithBrowser(v);
  if (native && native.length) return native[0];
  const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
  frameCanvas.width = Math.round(v.videoWidth * scale);
  frameCanvas.height = Math.round(v.videoHeight * scale);
  const ctx = frameCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(v, 0, 0, frameCanvas.width, frameCanvas.height);
  const res = await decodeImageData(ctx.getImageData(0, 0, frameCanvas.width, frameCanvas.height), 'attemptBoth');
  return res ? res.text : null;
}

/* ------------------------------------------------------------------ */
/* Images                                                               */
/* ------------------------------------------------------------------ */
async function scanBlob(blob) {
  if (!blob || !/^image\//.test(blob.type || 'image/')) {
    setStatus('That is not an image.');
    return;
  }
  setStatus('Reading the image…');
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    setStatus('Could not open that image. Try a PNG or JPG.');
    return;
  }
  const native = await detectWithBrowser(bitmap);
  if (native && native.length) {
    bitmap.close?.();
    showResult(native[0], 'image');
    return;
  }
  // Try a few sizes: jsQR copes best when modules are a few pixels wide.
  const longest = Math.max(bitmap.width, bitmap.height);
  for (const target of [1600, 1000, 600, 2400]) {
    if (target > longest * 1.5 && target !== 600) continue;
    const k = Math.min(target / longest, 4);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bitmap.width * k));
    c.height = Math.max(1, Math.round(bitmap.height * k));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; // transparent PNGs: decode on white
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const res = await decodeImageData(ctx.getImageData(0, 0, c.width, c.height), 'attemptBoth');
    if (res) {
      bitmap.close?.();
      showResult(res.text, 'image');
      return;
    }
  }
  bitmap.close?.();
  setStatus('No QR code found in that image. Try a sharper, closer or better-lit picture.');
}

/* ------------------------------------------------------------------ */
/* Result display (text only, never HTML; nothing opens by itself)      */
/* ------------------------------------------------------------------ */
function row(label, value, { mono = false, secret = false } = {}) {
  if (secret) {
    const mask = '•'.repeat(Math.min(16, String(value).length || 1));
    const span = h('span', {}, mask);
    const btn = h('button', { type: 'button', class: 'btn btn-ghost btn-small', 'aria-pressed': 'false', 'aria-label': `Show ${label.toLowerCase()}` }, 'Show');
    btn.addEventListener('click', () => {
      const show = btn.getAttribute('aria-pressed') !== 'true';
      span.textContent = show ? value : mask;
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(show));
    });
    return [h('dt', {}, label), h('dd', { class: 'mono' }, span, ' ', btn)];
  }
  return [h('dt', {}, label), h('dd', { class: mono ? 'mono' : '' }, value)];
}

const copyBtn = (label, text) =>
  h('button', { type: 'button', class: 'btn btn-small', onclick: async () => toast((await copyText(text)) ? 'Copied.' : 'Could not copy.') }, label);

/** Show the URL broken into parts, with the real site in bold. */
function urlBlock(a) {
  const hostShown = a.hostUnicode || a.hostAscii;
  const reg = a.registrable && hostShown.endsWith(splitHost(hostShown).registrable) ? splitHost(hostShown).registrable : '';
  const before = reg ? hostShown.slice(0, hostShown.length - reg.length) : hostShown;
  const parts = [
    h('span', { class: 'u-scheme' }, `${a.scheme}//`),
    a.userinfo ? h('span', { class: 'u-userinfo', title: 'Not part of the website address' }, a.userinfo) : null,
    before ? h('span', { class: 'u-sub' }, before) : null,
    reg ? h('strong', { class: 'u-site' }, reg) : null,
    a.port ? h('span', { class: 'u-port' }, `:${a.port}`) : null,
    h('span', { class: 'u-rest' }, a.rest)
  ];
  return h('p', { class: 'url-display', translate: 'no' }, parts);
}

function renderUrl(text) {
  const a = analyzeUrl(text);
  const nodes = [];
  if (a.scheme === 'http:' || a.scheme === 'https:') {
    nodes.push(urlBlock(a));
    const dl = h('dl', { class: 'kv' }, ...row('Website', a.hostUnicode !== a.hostAscii ? `${a.hostUnicode} (really ${a.hostAscii})` : a.registrable || a.hostAscii, { mono: true }));
    nodes.push(dl);
  } else {
    nodes.push(h('p', { class: 'url-display mono' }, text));
  }
  const levelText = { ok: 'No common warning signs found. That does not prove it is safe: only open links you expected.', info: 'Check the notes below before opening.', caution: 'Be careful: check the warnings below.', danger: 'Warning: this link shows signs of a scam or is unsafe to open.' };
  nodes.push(h('p', { class: `safety safety-${a.level}` }, levelText[a.level]));
  if (a.warnings.length) nodes.push(h('ul', { class: 'warnings' }, a.warnings.map((w) => h('li', { class: `warn-${w.level}` }, w.message))));
  const actions = h('div', { class: 'input-row wrap' });
  if (a.canOpen) {
    const open = h('button', { type: 'button', class: `btn ${a.level === 'danger' ? 'btn-danger' : 'btn-primary'}` }, 'Open link');
    open.addEventListener('click', () => {
      window.open(a.href, '_blank', 'noopener,noreferrer');
    });
    if (a.level === 'danger') {
      open.disabled = true;
      const id = `risk-${Date.now()}`;
      const cb = h('input', { type: 'checkbox', id });
      cb.addEventListener('change', () => (open.disabled = !cb.checked));
      actions.append(h('div', { class: 'field check' }, cb, h('label', { for: id }, 'I understand the risk and still want to open it')));
    }
    actions.append(open);
  }
  actions.append(copyBtn('Copy link', text.trim()));
  nodes.push(actions);
  return nodes;
}

function asCalendar(text) {
  const t = text.trim();
  if (/^BEGIN:VCALENDAR/i.test(t)) return t;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Silverlight DevTech//QRaft//EN', t.replace(/\r?\n/g, '\r\n'), 'END:VCALENDAR', ''].join('\r\n');
}

function renderStructured(c) {
  const d = c.data;
  switch (c.type) {
    case 'url':
      return renderUrl(d.url);
    case 'wifi':
      return [
        h('dl', { class: 'kv' }, ...row('Network', d.ssid, { mono: true }), ...row('Security', d.encryption === 'nopass' ? 'None (open)' : d.encryption), ...(d.password ? row('Password', d.password, { secret: true }) : []), ...(d.hidden ? row('Hidden', 'Yes') : [])),
        h('p', { class: 'muted small' }, 'Browsers cannot join Wi-Fi networks. Scan this with your phone camera, or copy the password into your Wi-Fi settings.'),
        h('div', { class: 'input-row wrap' }, d.password ? copyBtn('Copy password', d.password) : null, copyBtn('Copy network name', d.ssid))
      ];
    case 'vcard': {
      const kv = [...row('Name', d.name)];
      if (d.org) kv.push(...row('Organisation', d.org));
      if (d.title) kv.push(...row('Title', d.title));
      for (const p of d.phones) kv.push(...row(p.type, p.value, { mono: true }));
      for (const e of d.emails) kv.push(...row('Email', e, { mono: true }));
      for (const u of d.urls) kv.push(...row('Website', u, { mono: true }));
      if (d.address) kv.push(...row('Address', d.address));
      if (d.note) kv.push(...row('Note', d.note));
      const warn = d.urls.map((u) => analyzeUrl(u)).filter((a) => a.level === 'danger' || a.level === 'caution');
      return [
        h('dl', { class: 'kv' }, ...kv),
        warn.length ? h('ul', { class: 'warnings' }, warn.flatMap((a) => a.warnings.map((w) => h('li', { class: `warn-${w.level}` }, `Website: ${w.message}`)))) : null,
        h('div', { class: 'input-row wrap' }, h('button', { type: 'button', class: 'btn btn-small', onclick: () => downloadBlob(new Blob([c.text.trim().replace(/\r?\n/g, '\r\n') + '\r\n'], { type: 'text/vcard' }), 'contact.vcf') }, 'Download contact (.vcf)'))
      ];
    }
    case 'event':
      return [
        h('dl', { class: 'kv' }, ...row('Event', d.title || '(no title)'), ...row('Starts', d.start + (d.allDay ? ' (all day)' : '')), ...(d.end ? row('Ends', d.end) : []), ...(d.location ? row('Location', d.location) : []), ...(d.description ? row('Details', d.description) : [])),
        h('div', { class: 'input-row wrap' }, h('button', { type: 'button', class: 'btn btn-small', onclick: () => downloadBlob(new Blob([asCalendar(c.text)], { type: 'text/calendar' }), 'event.ics') }, 'Download event (.ics)'))
      ];
    case 'email': {
      const href = `mailto:${encodeURIComponent(d.to).replace(/%40/g, '@')}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
      return [
        h('dl', { class: 'kv' }, ...row('To', d.to, { mono: true }), ...(d.subject ? row('Subject', d.subject) : []), ...(d.body ? row('Message', d.body) : [])),
        h('div', { class: 'input-row wrap' }, h('a', { class: 'btn btn-small', href }, 'Write email'), copyBtn('Copy address', d.to))
      ];
    }
    case 'sms': {
      const num = d.phone.replace(/[^\d+*#]/g, '');
      return [
        h('dl', { class: 'kv' }, ...row('To', d.phone, { mono: true }), ...(d.message ? row('Message', d.message) : [])),
        h('p', { class: 'muted small' }, 'Messages to short or unknown numbers can be charged at premium rates.'),
        h('div', { class: 'input-row wrap' }, h('a', { class: 'btn btn-small', href: `sms:${num}${d.message ? `?body=${encodeURIComponent(d.message)}` : ''}` }, 'Open in Messages'), copyBtn('Copy number', d.phone))
      ];
    }
    case 'phone': {
      const num = d.phone.replace(/[^\d+*#,]/g, '');
      return [h('dl', { class: 'kv' }, ...row('Number', d.phone, { mono: true })), h('div', { class: 'input-row wrap' }, h('a', { class: 'btn btn-small', href: `tel:${num}` }, 'Call'), copyBtn('Copy number', d.phone))];
    }
    case 'geo': {
      const osm = `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=17/${d.lat}/${d.lng}`;
      return [
        h('dl', { class: 'kv' }, ...row('Latitude', String(d.lat), { mono: true }), ...row('Longitude', String(d.lng), { mono: true })),
        h('div', { class: 'input-row wrap' }, h('a', { class: 'btn btn-small', href: osm, target: '_blank', rel: 'noopener noreferrer' }, 'Open in OpenStreetMap'), h('a', { class: 'btn btn-small btn-ghost', href: `geo:${d.lat},${d.lng}` }, 'Open in map app'), copyBtn('Copy coordinates', `${d.lat}, ${d.lng}`))
      ];
    }
    default:
      return [h('pre', { class: 'payload-text' }, c.text), h('div', { class: 'input-row wrap' }, copyBtn('Copy text', c.text))];
  }
}

function showResult(text, source, { fromHistory = false } = {}) {
  const c = classify(text);
  els.result.replaceChildren(
    h('h2', { class: 'result-title' }, `Found: ${c.label}`),
    ...renderStructured(c).filter(Boolean),
    c.type !== 'text' ? h('details', { class: 'raw' }, h('summary', {}, 'Raw content'), h('pre', { class: 'payload-text' }, c.text)) : null,
    h('div', { class: 'input-row wrap scan-again' }, h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => startCamera(els.select.value || undefined) }, 'Scan another with the camera'))
  );
  els.result.hidden = false;
  els.result.focus();
  setStatus(`Decoded from the ${source}. Nothing has been opened.`);
  if (!fromHistory) {
    history.unshift({ text, label: c.label, at: new Date() });
    history.length = Math.min(history.length, 10);
    renderHistory();
  }
}

function renderHistory() {
  els.history.hidden = history.length < 2;
  els.historyList.replaceChildren(
    ...history.slice(1).map((item) => {
      const preview = item.text.length > 60 ? `${item.text.slice(0, 59)}…` : item.text;
      return h('li', {}, h('button', { type: 'button', class: 'linklike', onclick: () => showResult(item.text, 'history', { fromHistory: true }) }, `${item.label}: ${preview}`));
    })
  );
}

/* ------------------------------------------------------------------ */
/* Wiring                                                               */
/* ------------------------------------------------------------------ */
els.start.addEventListener('click', () => startCamera());
els.stop.addEventListener('click', () => {
  stopCamera();
  setStatus('Camera stopped.');
});
els.select.addEventListener('change', () => startCamera(els.select.value));
els.file.addEventListener('change', () => {
  const f = els.file.files?.[0];
  els.file.value = '';
  if (f) scanBlob(f);
});
els.zone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.zone.classList.add('dragging');
});
els.zone.addEventListener('dragleave', () => els.zone.classList.remove('dragging'));
els.zone.addEventListener('drop', (e) => {
  e.preventDefault();
  els.zone.classList.remove('dragging');
  const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
  if (f) scanBlob(f);
});
window.addEventListener('paste', (e) => {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) {
    e.preventDefault();
    scanBlob(item.getAsFile());
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && stream) {
    stopCamera();
    setStatus('Camera stopped because the page was hidden.');
  }
});
window.addEventListener('pagehide', stopCamera);
