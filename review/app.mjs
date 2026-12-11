// Built into the same module as reconcile, project, money, scopeOf and exercise.
const el = id => document.getElementById(id);
const make = (tag, text, className = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};

const guidance = {
  missing_invoice: ['Missing invoice', 'Ask the coordinator to verify the register before any retry.'],
  orphan_invoice: ['Unlinked invoice', 'Find the original booking. Hold this invoice until the reference is confirmed.'],
  duplicate_booking: ['Repeated booking', 'Compare the calendar receipts before counting either row.'],
  multiple_invoices: ['Several invoices', 'Reconcile invoice IDs with the register. A retry can repeat a row.'],
  repeated_request: ['Repeated request', 'Compare the booking IDs against the original request.'],
  reused_invoice_id: ['Invoice ID reused', 'Ask the issuer to resolve the repeated invoice reference.'],
  unsupported_currency: ['Unsupported currency', 'Review this record separately. This desk compares NOK amounts.'],
  wrong_customer: ['Different customer', 'Verify the intended recipient even when the amounts agree.'],
  currency_mismatch: ['Different currencies', 'Confirm the currency on the accepted offer with the desk.'],
  amount_mismatch: ['Different amounts', 'Check the original approved price. Ask the issuer to correct the discrepancy.']
};
const outstanding = {
  proposed: ['Awaiting registration', 'The booking is confirmed. The desk has only proposed an invoice.'],
  unavailable: ['Register unavailable', 'No invoice can be verified. Obtain a fresh handoff when the register returns.'],
  conflict: ['Register conflict', 'The register could not confirm this claim. Ask the coordinator to reconcile it.']
};

let source, filename, view, report, generation = 0;

function column(title, rows, isBooking, issues) {
  const group = make('div', '');
  group.append(make('h3', title));
  if (!rows.length) group.append(make('p', 'No row in this file.'));
  for (const row of rows) {
    const record = make('dl', '');
    const field = (label, value, keys = [], type = '') => {
      const warn = keys.some(key => issues.includes(key));
      record.append(make('dt', label), make('dd', value, type + (warn ? ' warn' : '')));
    };
    if (isBooking) {
      field('Request', row.request_id, ['repeated_request']);
    } else {
      field('Invoice ID', row.invoice_id, ['reused_invoice_id', 'multiple_invoices']);
    }
    field('Customer', row.customer_id, ['wrong_customer']);
    field('Amount', money(row.amount_minor, row.currency),
      ['currency_mismatch', 'unsupported_currency', 'amount_mismatch'], 'total');
    group.append(record);
  }
  return group;
}

function show(row, current, selected = false) {
  el('list').querySelector('[aria-current]')?.removeAttribute('aria-current');
  current.setAttribute('aria-current', 'true');
  const pair = make('div', '', 'details');
  pair.append(column('Booking', row.bookings, true, row.issues),
    column('Invoice', row.invoices, false, row.issues));
  const notice = make('div', '', row.issues.length ? 'notice warn' : 'notice');
  for (const code of row.issues) {
    const pending = code === 'missing_invoice' && outstanding[report.invoice_status];
    const [title, action] = pending || guidance[code] || [code, 'Hold for desk review.'];
    notice.append(make('strong', title), make('p', action));
  }
  if (!row.issues.length) {
    notice.append(make('strong', 'One matching invoice'),
      make('p', 'Booking ID, customer, currency and amount agree within the supplied records.'));
  }
  const heading = make('div', '', 'record');
  const first = row.bookings[0];
  const title = make('h2', first ? first.room + ' · ' + first.slot : 'Booking missing');
  const back = make('button', 'Back to bookings', 'back');
  back.onclick = () => current.focus();
  title.tabIndex = -1;
  heading.append(title, make('code', row.id));
  el('detail').replaceChildren(heading, pair, notice, back);
  // Never steal focus when the file loads or the simulation changes.
  if (selected) {
    title.focus({preventScroll: true});
    title.scrollIntoView({block: 'start'});
    const result = row.issues.length ? 'Needs review. ' + notice.firstElementChild.textContent :
      'One matching invoice. ' + money(first.amount_minor, first.currency);
    el('selection').textContent = 'Booking ' + row.id + '. ' + result;
  }
}

el('detail').onkeydown = event => {
  if (event.key === 'Escape') {
    el('list').querySelector('[aria-current]')?.focus();
  }
};

function render() {
  const scenario = el('scenario').value;
  const prepared = prepare(source, scenario, reconcile);
  report = prepared.report;
  view = prepared.view;
  const {summary, rows} = view;
  el('selection').textContent = '';
  el('error').hidden = true;
  el('review').hidden = false;
  el('save').disabled = false;
  el('source').textContent = filename;
  el('scope').textContent = prepared.scope;
  el('hint').textContent = source.invoices.length
    ? 'Works on a copy of the first invoice.' : 'No invoice available to change.';
  el('scenario').disabled = !source.invoices.length;
  el('status').textContent = {matched: 'Matched', empty: 'No records', review: 'Needs review'}[summary.status];
  el('status').className = summary.status === 'matched' ? '' : 'warn';
  el('bookings').textContent = summary.bookings;
  el('invoices').textContent = summary.invoices;
  el('amount').textContent = money(summary.matched_minor);
  el('count').textContent = summary.exceptions.length + ' to review';
  const list = el('list');
  list.replaceChildren();
  list.scrollTop = 0;
  el('detail').replaceChildren(make('h2', 'No bookings or invoices'),
    make('p', 'Open another export to compare the records.'));
  for (const row of rows) {
    const button = make('button', '');
    const booking = row.bookings[0];
    button.append(make('span', booking ? booking.room + ' · ' + booking.slot : 'Unlinked invoice'),
      make('small', row.id), make('span', row.issues.length ? 'Review' : 'Matched',
        row.issues.length ? 'tag warn' : 'tag'));
    button.setAttribute('aria-controls', 'detail');
    button.onclick = () => show(row, button, true);
    list.append(button);
  }
  if (rows.length) show(rows[0], list.firstElementChild);
}

function failed(message) {
  el('selection').textContent = '';
  el('error').textContent = message;
  el('error').hidden = false;
  el('review').hidden = true;
  el('save').disabled = true;
  for (const id of ['source', 'scope', 'status', 'bookings', 'invoices', 'amount', 'count']) {
    el(id).textContent = '';
  }
  el('list').replaceChildren();
  el('detail').replaceChildren();
  source = report = view = null;
}

function openBatch(input, name) {
  source = input;
  filename = name;
  el('scenario').value = 'original';
  try {
    render();
  } catch (error) {
    failed(error.message);
  }
}

el('scenario').onchange = () => {
  try { render(); }
  catch (error) {
    el('scenario').value = 'original';
    render();
    el('error').textContent = error.message;
    el('error').hidden = false;
  }
};
el('sample').onclick = () => {
  generation++;
  openBatch(sample, 'Cedar · Synthetic example');
};
el('open').onclick = () => el('file').click();
el('file').onchange = async event => {
  const [file] = event.target.files;
  if (!file) return;
  event.target.value = '';
  const ticket = ++generation;
  el('review').hidden = el('error').hidden = true;
  if (file.size > 2_000_000) return failed('Choose a JSON file smaller than 2 MB.');
  try {
    const data = JSON.parse(await file.text());
    if (ticket !== generation) return;
    if (data?.bookings?.length + data?.invoices?.length > 2000) {
      return failed('This desk supports up to 2,000 combined rows. Use the CLI for larger batches.');
    }
    openBatch(data, file.name);
  } catch {
    if (ticket === generation) failed('Could not read JSON. Choose a valid synthetic export.');
  }
};

el('save').onclick = () => {
  if (!view || el('review').hidden) return;
  const audit = {
    schema: 'timbre.invoice-review.v1',
    source: source === sample ? 'example' : 'local_file',
    input_scope: source.scope || 'booking_export',
    input_invoice_status: source.invoice_status || null,
    simulation: el('scenario').value === 'original' ? null : el('scenario').value,
    reconciliation: view.summary
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(audit, null, 2) + '\n'],
    {type: 'application/json'}));
  const link = make('a', '');
  link.href = url;
  link.download = audit.simulation ? 'invoice-simulation.json' : 'invoice-review.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
el('sample').click();
