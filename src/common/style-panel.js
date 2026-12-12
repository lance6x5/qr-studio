/**
 * Wires up the shared Style panel (colours, dots, corners, quiet zone, error
 * correction, sizes, centre logo). Keeps the last style in localStorage and
 * calls onChange whenever something changes. The logo is held in memory only
 * (and in a saved code if the user saves one).
 */
import { DEFAULT_STYLE, normalizeStyle, isSafeLogoDataUrl } from '../lib/render.js';
import { checkColors, normalizeHex } from '../lib/contrast.js';
import { loadStyle, saveStyle } from '../lib/storage.js';
import { INKS, inkFor } from '../lib/inks.js';
import { loadImage, readAsDataUrl, toast, h } from './ui.js';

const $ = (id) => document.getElementById(id);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/**
 * @param {{onChange: () => void}} opts
 * @returns {{get: () => object, logo: () => {dataUrl: string, image: HTMLImageElement}|null, set: (style: object, logoDataUrl?: string) => Promise<void>}}
 */
export function initStylePanel({ onChange }) {
  let style = loadStyle();
  let logo = null; // { dataUrl, image, name }

  const els = {
    fg: $('s-fg'), fgHex: $('s-fg-hex'), bg: $('s-bg'), bgHex: $('s-bg-hex'),
    dots: $('s-dots'), corners: $('s-corners'), quiet: $('s-quiet'), quietOut: $('s-quiet-out'),
    ecc: $('s-ecc'), size: $('s-size'), print: $('s-print'),
    logo: $('s-logo'), logoRemove: $('s-logo-remove'), logoName: $('s-logo-name'),
    logoSize: $('s-logo-size'), logoSizeOut: $('s-logo-size-out'), warnings: $('color-warnings'),
    logoPanel: $('logo-panel'), cans: [...document.querySelectorAll('.ink-can[data-ink]')]
  };

  // The ink shelf: one tap sets a ready-mixed ink and paper pair.
  for (const can of els.cans) {
    can.addEventListener('click', () => {
      const ink = INKS.find((i) => i.id === can.dataset.ink);
      if (!ink) return;
      style.fg = ink.fg;
      style.bg = ink.bg;
      commit();
    });
  }

  function paint() {
    els.fg.value = style.fg;
    els.fgHex.value = style.fg;
    els.bg.value = style.bg;
    els.bgHex.value = style.bg;
    els.dots.value = style.dots;
    els.corners.value = style.corners;
    els.quiet.value = String(style.quiet);
    els.quietOut.textContent = String(style.quiet);
    els.ecc.value = logo ? 'H' : style.ecc;
    els.ecc.disabled = Boolean(logo);
    if (![...els.size.options].some((o) => o.value === String(style.size))) {
      els.size.append(h('option', { value: String(style.size) }, `${style.size} px`));
    }
    els.size.value = String(style.size);
    els.print.value = String(style.printMm);
    els.logoSize.value = String(Math.round(style.logoRatio * 100));
    els.logoSizeOut.textContent = els.logoSize.value;
    els.logoSize.disabled = !logo;
    els.logoRemove.hidden = !logo;
    els.logoName.textContent = logo ? `${logo.name} (error correction raised to H)` : '';
    if (logo && els.logoPanel) els.logoPanel.open = true;
    const ink = inkFor(style.fg, style.bg);
    for (const can of els.cans) can.setAttribute('aria-pressed', String(can.dataset.ink === ink?.id));
    renderWarnings();
  }

  function renderWarnings() {
    const res = checkColors(style.fg, style.bg);
    els.warnings.replaceChildren(...res.messages.map((m) => h('li', { class: `warn-${res.level}` }, m)));
    if (style.quiet < 2) els.warnings.append(h('li', { class: 'warn-caution' }, 'A quiet zone under 2 modules often fails to scan when the code is printed next to other content.'));
  }

  function commit() {
    style = normalizeStyle(style);
    saveStyle(style);
    paint();
    onChange();
  }

  const onColor = (key, picker, hexInput, fromHex) => {
    const v = normalizeHex(fromHex ? hexInput.value : picker.value);
    if (!v) {
      if (fromHex) hexInput.setAttribute('aria-invalid', 'true');
      return;
    }
    hexInput.removeAttribute('aria-invalid');
    style[key] = v;
    commit();
  };
  els.fg.addEventListener('input', () => onColor('fg', els.fg, els.fgHex, false));
  els.bg.addEventListener('input', () => onColor('bg', els.bg, els.bgHex, false));
  els.fgHex.addEventListener('change', () => onColor('fg', els.fg, els.fgHex, true));
  els.bgHex.addEventListener('change', () => onColor('bg', els.bg, els.bgHex, true));
  $('s-swap').addEventListener('click', () => {
    [style.fg, style.bg] = [style.bg, style.fg];
    commit();
  });
  els.dots.addEventListener('change', () => ((style.dots = els.dots.value), commit()));
  els.corners.addEventListener('change', () => ((style.corners = els.corners.value), commit()));
  els.quiet.addEventListener('input', () => ((style.quiet = Number(els.quiet.value)), commit()));
  els.ecc.addEventListener('change', () => ((style.ecc = els.ecc.value), commit()));
  els.size.addEventListener('change', () => ((style.size = Number(els.size.value)), commit()));
  els.print.addEventListener('change', () => ((style.printMm = Number(els.print.value)), commit()));
  els.logoSize.addEventListener('input', () => ((style.logoRatio = Number(els.logoSize.value) / 100), commit()));
  $('s-reset').addEventListener('click', () => {
    style = { ...DEFAULT_STYLE };
    commit();
    toast('Style reset.');
  });

  async function useLogo(dataUrl, name) {
    if (!isSafeLogoDataUrl(dataUrl)) throw new Error('Use a PNG, JPG, WebP or SVG image.');
    const image = await loadImage(dataUrl);
    logo = { dataUrl, image, name };
  }

  els.logo.addEventListener('change', async () => {
    const file = els.logo.files?.[0];
    els.logo.value = '';
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      toast('That image is over 2 MB. Use a smaller logo.');
      return;
    }
    try {
      await useLogo(await readAsDataUrl(file), file.name);
      commit();
    } catch (err) {
      toast(err.message || 'Could not use that image.');
    }
  });
  els.logoRemove.addEventListener('click', () => {
    logo = null;
    commit();
    els.logo.focus();
  });

  paint();

  return {
    get: () => ({ ...style }),
    logo: () => logo,
    async set(next, logoDataUrl = '') {
      style = normalizeStyle({ ...style, ...next });
      logo = null;
      if (logoDataUrl) {
        try {
          await useLogo(logoDataUrl, 'saved logo');
        } catch {
          logo = null;
        }
      }
      commit();
    }
  };
}
