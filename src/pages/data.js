/**
 * "Privacy and your data" page: My codes list, Export / Import JSON and
 * Reset all data (with a confirmation step).
 */
import '../common/boot.js';
import { loadCodes, deleteCode, exportData, importData, resetAll } from '../lib/storage.js';
import { typeById } from '../lib/types.js';
import { SITE } from '../site/pages.js';
import { h, toast, downloadBlob, readAsText } from '../common/ui.js';

const $ = (id) => document.getElementById(id);
const status = $('data-status');

function renderCodes() {
  const codes = loadCodes();
  $('codes-empty').hidden = codes.length > 0;
  $('codes-list').replaceChildren(
    ...codes.map((c) => {
      const t = typeById(c.type);
      const when = new Date(c.updated);
      return h(
        'li',
        { class: 'code-item' },
        h('div', {}, h('strong', {}, c.name), h('span', { class: 'muted small' }, ` ${t.name}${Number.isNaN(when.getTime()) ? '' : ` · ${when.toLocaleDateString()}`}${c.logo ? ' · logo' : ''}`)),
        h(
          'div',
          { class: 'input-row' },
          h('a', { class: 'btn btn-small', href: `${SITE.base}${t.slug}/#load=${c.id}` }, 'Open'),
          h('button', {
            type: 'button',
            class: 'btn btn-ghost btn-small',
            'aria-label': `Delete ${c.name}`,
            onclick: () => {
              if (deleteCode(c.id)) {
                toast(`Deleted "${c.name}".`);
                renderCodes();
              }
            }
          }, 'Delete')
        )
      );
    })
  );
}

$('export-btn').addEventListener('click', () => {
  const data = exportData();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `qraft-backup-${stamp}.json`);
  status.textContent = `Exported ${data.codes.length} saved code${data.codes.length === 1 ? '' : 's'} and your style.`;
});

$('import-file').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  let data;
  try {
    if (f.size > 20 * 1024 * 1024) throw new Error('too big');
    data = JSON.parse(await readAsText(f));
  } catch {
    status.textContent = 'That file could not be read as JSON.';
    return;
  }
  const res = importData(data);
  status.textContent = res.ok ? `Imported ${res.imported} code${res.imported === 1 ? '' : 's'}${res.skipped ? ` (${res.skipped} skipped as invalid)` : ''}.` : res.error;
  renderCodes();
});

const confirmBox = $('reset-confirm');
$('reset-btn').addEventListener('click', () => {
  confirmBox.hidden = false;
  $('reset-no').focus();
});
$('reset-no').addEventListener('click', () => {
  confirmBox.hidden = true;
  $('reset-btn').focus();
});
$('reset-yes').addEventListener('click', () => {
  const ok = resetAll();
  confirmBox.hidden = true;
  status.textContent = ok ? 'All QRaft data was deleted from this browser.' : 'Could not clear storage in this browser.';
  renderCodes();
  $('reset-btn').focus();
});

renderCodes();
