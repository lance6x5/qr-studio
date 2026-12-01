/**
 * Local data: the last-used style and "My codes" (saved QR designs).
 * Stored in localStorage on this device only; never sent anywhere.
 * Every call is wrapped in try/catch (private mode, quota, disabled storage).
 */
import { normalizeStyle, isSafeLogoDataUrl } from './render.js';
import { TYPES } from './types.js';

export const PREFIX = 'qr-studio:';
export const KEYS = { style: `${PREFIX}style`, codes: `${PREFIX}codes` };
export const EXPORT_FORMAT = 'qraft-export';
export const EXPORT_VERSION = 1;
export const MAX_CODES = 200;
export const MAX_LOGO_CHARS = 400_000; // ~300 KB image

const TYPE_IDS = new Set(TYPES.map((t) => t.id));

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Clean a saved code record; returns null when it is not usable. */
export function sanitizeCode(c) {
  if (!c || typeof c !== 'object' || !TYPE_IDS.has(c.type)) return null;
  const fields = {};
  if (c.fields && typeof c.fields === 'object') {
    const allowed = new Set(TYPES.find((t) => t.id === c.type).fields.map((f) => f.id));
    for (const [k, v] of Object.entries(c.fields)) {
      if (allowed.has(k) && (typeof v === 'string' || typeof v === 'boolean')) fields[k] = typeof v === 'string' ? v.slice(0, 4000) : v;
    }
  }
  const logo = isSafeLogoDataUrl(c.logo) && c.logo.length <= MAX_LOGO_CHARS ? c.logo : '';
  return {
    id: typeof c.id === 'string' && /^[a-z0-9-]{1,40}$/i.test(c.id) ? c.id : newId(),
    name: String(c.name ?? '').trim().slice(0, 100) || 'Untitled code',
    type: c.type,
    fields,
    style: normalizeStyle(c.style || {}),
    logo,
    created: typeof c.created === 'string' ? c.created.slice(0, 40) : new Date().toISOString(),
    updated: typeof c.updated === 'string' ? c.updated.slice(0, 40) : new Date().toISOString()
  };
}

export function newId() {
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadStyle(storage = defaultStorage()) {
  return normalizeStyle(readJson(storage, KEYS.style, {}));
}

export function saveStyle(style, storage = defaultStorage()) {
  return writeJson(storage, KEYS.style, normalizeStyle(style));
}

export function loadCodes(storage = defaultStorage()) {
  const list = readJson(storage, KEYS.codes, []);
  return Array.isArray(list) ? list.map(sanitizeCode).filter(Boolean) : [];
}

/**
 * Add or update a saved code (matched by id).
 * @returns {{ok: boolean, code?: object, error?: string}}
 */
export function saveCode(code, storage = defaultStorage()) {
  const clean = sanitizeCode({ ...code, updated: new Date().toISOString() });
  if (!clean) return { ok: false, error: 'Nothing to save.' };
  const list = loadCodes(storage);
  const i = list.findIndex((c) => c.id === clean.id);
  if (i >= 0) list[i] = { ...clean, created: list[i].created };
  else {
    if (list.length >= MAX_CODES) return { ok: false, error: `You can keep up to ${MAX_CODES} codes. Delete some first.` };
    list.unshift(clean);
  }
  if (!writeJson(storage, KEYS.codes, list)) {
    return { ok: false, error: 'Could not save: this browser’s storage is full or switched off. Try removing the logo.' };
  }
  return { ok: true, code: clean };
}

export function deleteCode(id, storage = defaultStorage()) {
  const list = loadCodes(storage).filter((c) => c.id !== id);
  return writeJson(storage, KEYS.codes, list);
}

/** Everything QRaft stores, as a JSON-serialisable object. */
export function exportData(storage = defaultStorage(), now = new Date()) {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    style: loadStyle(storage),
    codes: loadCodes(storage)
  };
}

/**
 * Import a previously exported file. Codes are merged by id (imported wins);
 * the style is replaced.
 * @param {unknown} data parsed JSON
 * @returns {{ok: boolean, imported?: number, skipped?: number, error?: string}}
 */
export function importData(data, storage = defaultStorage()) {
  if (!data || typeof data !== 'object' || data.format !== EXPORT_FORMAT) {
    return { ok: false, error: 'This is not a QRaft export file.' };
  }
  if (typeof data.version !== 'number' || data.version > EXPORT_VERSION) {
    return { ok: false, error: 'This file was made by a newer version of QRaft. Update the app and try again.' };
  }
  const incoming = Array.isArray(data.codes) ? data.codes : [];
  const clean = incoming.map(sanitizeCode).filter(Boolean);
  const byId = new Map(loadCodes(storage).map((c) => [c.id, c]));
  for (const c of clean) byId.set(c.id, c);
  const merged = [...byId.values()].slice(0, MAX_CODES);
  if (!writeJson(storage, KEYS.codes, merged)) return { ok: false, error: 'Could not save: browser storage is full or switched off.' };
  if (data.style) saveStyle(data.style, storage);
  return { ok: true, imported: clean.length, skipped: incoming.length - clean.length };
}

/** Delete everything QRaft stored in this browser. */
export function resetAll(storage = defaultStorage()) {
  try {
    const keys = [];
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const k = storage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
