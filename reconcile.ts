/** Read-only check of an approved booking export against an invoice export. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

type Charge = {
  booking_id: string;
  customer_id: string;
  currency: string;
  amount_minor: number;
};
type Booking = Charge & {request_id: string; room: string; slot: string};
type Invoice = Charge & {invoice_id: string};
type Batch = {bookings: Booking[]; invoices: Invoice[]};

function validate(input: unknown): asserts input is Batch {
  const batch = input as Record<string, unknown>;
  if (batch?.schema !== 'timbre.pilot.v1' || !Array.isArray(batch.events)) {
    throw new Error('Expected a timbre.pilot.v1 export with an events array.');
  }
  for (const key of ['bookings', 'invoices']) {
    const rows = batch[key];
    if (!Array.isArray(rows)) throw new Error('Missing array ' + key);
    const fields = ['booking_id', 'customer_id', 'currency',
      ...(key === 'bookings' ? ['request_id', 'room', 'slot'] : ['invoice_id'])];
    rows.forEach((row, index) => {
      const where = key + '[' + index + ']';
      for (const field of fields) {
        if (typeof row?.[field] !== 'string' || !row[field] || row[field].trim() !== row[field]) {
          throw new Error(where + ' requires a nonempty, trimmed ' + field);
        }
      }
      if (!Number.isSafeInteger(row.amount_minor) || row.amount_minor < 0) {
        throw new Error(where + ' requires nonnegative integer amount_minor');
      }
    });
  }
}

// Keep every row. A last-write-wins map would hide duplicate charges.
function group<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const value = key(row);
    const matches = groups.get(value);
    if (matches) matches.push(row);
    else groups.set(value, [row]);
  }
  return groups;
}

export function reconcile(input: unknown) {
  validate(input);
  const bookings = group(input.bookings, row => row.booking_id);
  const invoices = group(input.invoices, row => row.booking_id);
  const requests = group(input.bookings, row => row.request_id);
  const documents = group(input.invoices, row => row.invoice_id);
  const ids = new Set([...bookings.keys(), ...invoices.keys()]);
  const exceptions: {booking_id: string; issues: string[]}[] = [];
  let matched = 0;
  let matched_minor = 0;
  for (const booking_id of [...ids].sort()) {
    const orders = bookings.get(booking_id) ?? [];
    const bills = invoices.get(booking_id) ?? [];
    const issues: string[] = [];
    if (!orders.length) issues.push('orphan_invoice');
    if (!bills.length) issues.push('missing_invoice');
    if (orders.length > 1) issues.push('duplicate_booking');
    if (bills.length > 1) issues.push('multiple_invoices');
    if (orders.some(row => requests.get(row.request_id)!.length > 1)) issues.push('repeated_request');
    if (bills.some(row => documents.get(row.invoice_id)!.length > 1)) issues.push('reused_invoice_id');
    if ([...orders, ...bills].some(row => row.currency !== 'NOK')) issues.push('unsupported_currency');
    if (orders.length === 1 && bills.length === 1) {
      const [order] = orders;
      const [bill] = bills;
      if (order.customer_id !== bill.customer_id) issues.push('wrong_customer');
      if (order.currency !== bill.currency) issues.push('currency_mismatch');
      if (order.amount_minor !== bill.amount_minor) issues.push('amount_mismatch');
    }
    if (issues.length) {
      exceptions.push({booking_id, issues});
    } else {
      matched++;
      matched_minor += orders[0].amount_minor;
      if (!Number.isSafeInteger(matched_minor)) throw new Error('Matched total exceeds integer range');
    }
  }
  return {
    status: ids.size === 0 ? 'empty' : exceptions.length ? 'review' : 'matched',
    currency: 'NOK', bookings: input.bookings.length, invoices: input.invoices.length,
    matched, matched_minor, exceptions
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node reconcile.ts FILE.json or -');
    const source = process.argv[2];
    const report = reconcile(JSON.parse(readFileSync(source === '-' ? 0 : source, 'utf8')));
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.status === 'matched' ? 0 : 1;
  } catch (error) {
    const message = error instanceof SyntaxError ? 'Invalid JSON' : String(error);
    console.error(JSON.stringify({status: 'invalid', message}));
    process.exitCode = 2;
  }
}
