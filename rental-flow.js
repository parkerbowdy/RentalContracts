const $ = id => document.getElementById(id);
export const DELAY = 400;
const showStatus = (text, bad = false) => { const s = $('status'); if (s) { s.textContent = text; s.className = bad ? 'error' : 'ok'; } };
export function addDollarSigns(form, make = tag => document.createElement(tag)) {
 for (const id of ['rentalPrice', 'deposit']) {
  const input = form.querySelector('#' + id);
  if (!input || input.dataset.dollar) continue;
  input.dataset.dollar = '1';
  const wrap = make('span'), sign = make('span');
  wrap.style.cssText = 'display:flex;align-items:center;gap:6px';
  sign.textContent = '$'; sign.setAttribute('aria-hidden', 'true'); sign.style.cssText = 'font-weight:bold';
  input.style.flex = '1';
  input.before(wrap); wrap.append(sign, input);
 }
}
export function install() {
 const form = $('rentalForm'), preview = $('previewButton'), canvas = $('signature');
 if (!form || !preview || !canvas || form.dataset.signatureFlow || typeof preview.onclick !== 'function') return;
 form.dataset.signatureFlow = '1';
 addDollarSigns(form);
 const runPreview = preview.onclick;
 preview.textContent = 'Recalculate rental times';
 const section = form.closest('section');
 const manual = (section ? section.textContent.slice(0, 400) : '').includes('Other / Manual');
 let timer = null, running = false, rerun = false;
 const quiet = async () => {
  timer = null;
  if (running) { rerun = true; return; }
  if (!form.isConnected || !$('outTime') || !$('outTime').value || (manual && !$('dueTime').value.trim())) return;
  running = true;
  const status = $('status'), text = status ? status.textContent : '', cls = status ? status.className : '';
  try { await runPreview.call(preview); } finally { running = false; }
  if (!form.isConnected) return;
  const summary = $('previewSummary'), ok = !!summary && summary.textContent.startsWith('Confirmed:');
  if (status) { status.textContent = text; status.className = cls; }
  if (ok) { summary.textContent = summary.textContent.replace('Confirmed:', 'Calculated:'); $('sigNote').textContent = 'Sign here.'; }
  if (rerun) { rerun = false; schedule(); }
 };
 const schedule = () => { clearTimeout(timer); timer = setTimeout(quiet, DELAY); };
 form.addEventListener('input', event => {
  if (event.target.id === 'barcode' || event.target.id === 'findCustomer') return;
  schedule();
 });
 canvas.addEventListener('pointerdown', event => {
  if (running || timer) { event.stopImmediatePropagation(); event.preventDefault(); showStatus('Updating the rental times. Touch the signature box again in a moment.'); }
 }, true);
 $('sigNote').textContent = 'Sign here. The rental information is confirmed when you press Complete rental.';
 setTimeout(quiet, 300);
}
export function enhanceModal() {
 const transaction = $('transactionForm'), form = $('rentalForm');
 if (!transaction || !form || transaction.dataset.summary) return;
 transaction.dataset.summary = '1';
 const val = id => ($(id) ? $(id).value.trim() : '');
 const section = form.closest('section'), title = section && section.querySelector('h2') ? section.querySelector('h2').textContent : '';
 const item = title.includes('—') ? title.split('—').slice(1).join('—').trim() : title;
 const when = value => value ? value.replace('T', ' ') + ' Eastern' : '';
 const money = value => value === '' ? '' : '$' + Number(value || 0).toFixed(2);
 const rows = [
  ['Item', item], ['Customer', val('name')], ['Phone', val('phone')],
  ['Address', [val('street'), val('city'), val('state'), val('zip')].filter(Boolean).join(', ')],
  ['Driver license', val('license') ? val('license') + (val('issuer') ? ' (' + val('issuer') + ')' : '') : ''],
  ['Date of birth', val('dob')], ['Time out', when(val('outTime'))], ['Due back', when(val('dueTime'))],
  ['Rental price', money(val('rentalPrice'))], ['Deposit', money(val('deposit'))]
 ].filter(row => row[1]);
 const box = document.createElement('div'), heading = document.createElement('h3'), list = document.createElement('ul');
 heading.textContent = 'Confirm rental information';
 for (const [label, value] of rows) { const li = document.createElement('li'); li.textContent = label + ': ' + value; list.append(li); }
 box.append(heading, list);
 transaction.before(box);
 const button = transaction.querySelector('button');
 if (button) button.textContent = 'Confirm and finalize';
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
 const app = $('app'), modalBody = $('modalBody');
 if (app) { new MutationObserver(install).observe(app, {childList: true, subtree: true}); install(); }
 if (modalBody) { new MutationObserver(enhanceModal).observe(modalBody, {childList: true, subtree: true}); enhanceModal(); }
}
