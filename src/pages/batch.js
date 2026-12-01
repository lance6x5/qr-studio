/**
 * Batch page: CSV -> one verified PNG + SVG per row -> ZIP (with report.csv).
 * Rows that do not decode back exactly are left out of the ZIP and listed.
 * Everything runs on the device.
 */
import '../common/boot.js';
import { csvToJobs, SAMPLE_CSV, MAX_ROWS } from '../lib/batch.js';
import { toCsv } from '../lib/csv.js';
import { createZip } from '../lib/zip.js';
import { initStylePanel } from '../common/style-panel.js';
import { makeAndVerify } from '../common/make.js';
import { canvasToBlob } from '../common/paint.js';
import { h, toast, downloadBlob, readAsText } from '../common/ui.js';

const $ = (id) => document.getElementById(id);
const els = {
  text: $('csv-text'), file: $('csv-file'), sample: $('csv-sample'), template: $('csv-template'), summary: $('csv-summary'),
  run: $('batch-run'), cancel: $('batch-cancel'), progress: $('batch-progress'), result: $('batch-result')
};
const bar = els.progress.querySelector('progress');
const label = els.progress.querySelector('.progress-label');

let parsed = { jobs: [], truncated: false, headers: [] };
let cancelled = false;
let running = false;

function analyse() {
  parsed = csvToJobs(els.text.value);
  const { jobs, truncated } = parsed;
  const bad = jobs.filter((j) => j.error).length;
  if (!els.text.value.trim()) els.summary.textContent = '';
  else if (!jobs.length) els.summary.textContent = 'No data rows found. The first row must be the column names.';
  else {
    els.summary.textContent = `${jobs.length} row${jobs.length === 1 ? '' : 's'} found${bad ? `, ${bad} with problems (they will be skipped)` : ''}.${truncated ? ` Only the first ${MAX_ROWS} rows are used.` : ''}`;
  }
  els.run.disabled = running || !jobs.some((j) => !j.error);
}

els.text.addEventListener('input', analyse);
els.file.addEventListener('change', async () => {
  const f = els.file.files?.[0];
  els.file.value = '';
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) {
    toast('That file is over 5 MB.');
    return;
  }
  els.text.value = await readAsText(f);
  analyse();
});
els.sample.addEventListener('click', () => {
  els.text.value = SAMPLE_CSV;
  analyse();
});
els.template.addEventListener('click', () => downloadBlob(new Blob([SAMPLE_CSV], { type: 'text/csv' }), 'qraft-batch-template.csv'));
els.cancel.addEventListener('click', () => (cancelled = true));

const panel = initStylePanel({ onChange: () => {} });

els.run.addEventListener('click', async () => {
  if (running) return;
  running = true;
  cancelled = false;
  els.run.disabled = true;
  els.cancel.hidden = false;
  els.progress.hidden = false;
  els.result.hidden = true;
  const style = panel.get();
  const logo = panel.logo();
  const jobs = parsed.jobs;
  const files = [];
  const report = [['row', 'file', 'type', 'status', 'detail']];
  const failures = [];
  bar.max = jobs.length;
  for (let i = 0; i < jobs.length; i++) {
    if (cancelled) break;
    const job = jobs[i];
    bar.value = i;
    label.textContent = `Creating and verifying ${i + 1} of ${jobs.length}…`;
    if (job.error) {
      report.push([job.row, '', job.type, 'skipped', job.error]);
      failures.push(job);
      continue;
    }
    try {
      const out = await makeAndVerify(job.text, style, logo, { title: `${job.type} QR code`, smallCheck: false });
      if (!out.verdict.ok) throw new Error(out.verdict.message);
      const png = new Uint8Array(await (await canvasToBlob(out.canvas)).arrayBuffer());
      files.push({ name: `${job.name}.png`, data: png });
      if (out.svgOk !== false) files.push({ name: `${job.name}.svg`, data: out.svg });
      report.push([job.row, job.name, job.type, 'verified', out.svgOk === false ? 'PNG only (SVG did not decode)' : 'PNG + SVG']);
    } catch (err) {
      const message = err?.message || 'Failed';
      report.push([job.row, '', job.type, 'failed', message]);
      failures.push({ ...job, error: message });
    }
    // Let the page breathe between codes.
    await new Promise((r) => setTimeout(r, 0));
  }
  bar.value = jobs.length;
  const done = files.filter((f) => f.name.endsWith('.png')).length;
  running = false;
  els.cancel.hidden = true;
  els.run.disabled = false;
  els.progress.hidden = true;

  const children = [h('h2', {}, cancelled ? 'Cancelled' : 'Batch finished'), h('p', {}, `${done} code${done === 1 ? '' : 's'} verified${failures.length ? `, ${failures.length} skipped or failed` : ''}.`)];
  if (done) {
    files.push({ name: 'report.csv', data: toCsv(report) });
    const zip = createZip(files);
    const blob = new Blob([zip], { type: 'application/zip' });
    const btn = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => downloadBlob(blob, 'qraft-batch.zip') }, `Download ZIP (${(blob.size / 1024 / 1024).toFixed(1)} MB)`);
    children.push(btn);
  }
  if (failures.length) {
    children.push(h('h3', {}, 'Rows not included'), h('ul', { class: 'warnings' }, failures.map((f) => h('li', { class: 'warn-caution' }, `Row ${f.row}${f.type ? ` (${f.type})` : ''}: ${f.error}`))));
  }
  els.result.replaceChildren(...children);
  els.result.hidden = false;
  els.result.focus();
});

analyse();
