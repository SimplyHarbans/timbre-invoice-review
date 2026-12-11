/** The CLI owns reconciliation. This view retains every source row for the operator. */
export function project(batch, checker) {
  const summary = checker(batch);
  const entries = new Map();
  for (const kind of ['bookings', 'invoices']) {
    for (const row of batch[kind]) {
      if (!entries.has(row.booking_id)) {
        entries.set(row.booking_id, {id: row.booking_id, bookings: [], invoices: [], issues: []});
      }
      entries.get(row.booking_id)[kind].push(row);
    }
  }
  for (const issue of summary.exceptions) entries.get(issue.booking_id).issues = issue.issues;
  const rows = [...entries.values()].sort((a, b) =>
    Number(!!b.issues.length) - Number(!!a.issues.length) || a.id.localeCompare(b.id));
  return {summary, rows};
}

// Exact even at Number.MAX_SAFE_INTEGER. A decimal fraction is never computed.
export function money(minor, currency = 'NOK') {
  const digits = String(minor).padStart(3, '0');
  return currency + ' ' + digits.slice(0, -2) + '.' + digits.slice(-2);
}

export function exercise(source, action) {
  const data = structuredClone(source);
  const bill = data.invoices[0];
  switch (action) {
    case 'original': break;
    case 'amount':
      if (!Number.isSafeInteger(bill.amount_minor + 1)) throw Error('Amount is at the integer limit.');
      bill.amount_minor += 1;
      break;
    case 'customer': bill.customer_id += '-other'; break;
    case 'duplicate': data.invoices.push({...bill}); break;
    case 'remove': data.invoices.shift(); break;
    default: throw Error('Unknown exercise.');
  }
  return data;
}

// Restrict the narrower recovered view before offering any simulations.
// Its invoice can be absent legitimately, but cannot be presented as registered.
export function scopeOf(batch) {
  if (!batch || batch.schema !== 'timbre.pilot.v1' || !Array.isArray(batch.events) ||
      !Array.isArray(batch.bookings) || !Array.isArray(batch.invoices)) {
    throw Error('Choose a timbre.pilot.v1 report or a recovered handoff.');
  }
  if (batch.scope === undefined && batch.invoice_status === undefined) return 'Booking export';
  if (batch.scope !== 'recovered_confirmation' || batch.events.length || 'metrics' in batch ||
      batch.bookings.length !== 1) {
    throw Error('Expected one recovered booking, no shift events and no metrics.');
  }
  const status = batch.invoice_status;
  if (!['proposed', 'registered', 'conflict', 'unavailable'].includes(status)) {
    throw Error('Unknown invoice status. Obtain a fresh handoff.');
  }
  const count = batch.invoices.length;
  if (status === 'registered' && count !== 1) {
    const evidence = count === 0 ? 'no invoice row' : count + ' invoice rows';
    throw Error('Contradictory recovery file. The desk reports one registered invoice but supplies ' +
      evidence + '. Obtain a fresh handoff before any retry.');
  }
  if (status !== 'registered' && count) {
    throw Error('Contradictory recovery file. The desk reports “' + status +
      '” but supplies invoice data. Check the register with the coordinator.');
  }
  return 'Recovered booking · Register reports ' + status;
}

// A partial match plus an unrelated invoice cannot count as a recovered pair.
// Validate the real handoff before altering a copy for the training exercises.
export function prepare(source, scenario, checker) {
  const label = scopeOf(source);
  const report = exercise(source, scenario);
  const view = project(report, checker);
  let scope = label;
  if (scenario !== 'original') scope = 'Simulation · First invoice only';
  else if (source.invoice_status === 'registered' && view.summary.status !== 'matched') {
    scope = 'Recovered booking · Registered invoice disagrees with the booking';
  }
  return {report, view, scope};
}
