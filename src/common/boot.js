/**
 * Runs on every page: styles, Install button, version label, feedback links
 * and the anonymous visit count in the footer.
 */
import '../styles.css';
import { initInstallButton } from './install.js';
import { buildIssueUrl } from './feedback.js';
import { fetchVisits, formatVisits } from '../lib/visits.js';

// Offer an "Install app" button when the browser allows it and the app isn't installed yet.
// Called before anything else renders, because beforeinstallprompt can fire right after load.
initInstallButton({ appName: 'QRaft', selector: '.header-bar' });

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
export const PAGE_ID = document.body.dataset.page || 'home';

const versionEl = document.getElementById('app-version');
if (versionEl && APP_VERSION) versionEl.textContent = `v${APP_VERSION}`;

// Only the app version, the page name and the browser go into the URL. Never QR content.
const info = { version: APP_VERSION, userAgent: navigator.userAgent, page: PAGE_ID };
const bug = document.getElementById('fb-bug');
const feature = document.getElementById('fb-feature');
if (bug) bug.href = buildIssueUrl('bug', info);
if (feature) feature.href = buildIssueUrl('feature', info);

document.addEventListener('keydown', (e) => {
  const fb = document.getElementById('feedback');
  if (e.key === 'Escape' && fb?.open) {
    fb.open = false;
    fb.querySelector('summary').focus();
  }
});
document.addEventListener('click', (e) => {
  const fb = document.getElementById('feedback');
  if (fb?.open && !fb.contains(e.target)) fb.open = false;
});

// Anonymous visit count (no QR data is ever sent). Hidden unless a value arrives.
fetchVisits().then((n) => {
  const el = document.getElementById('visits');
  if (el && n !== null) {
    el.textContent = `${formatVisits(n)} visits`;
    el.hidden = false;
  }
});
