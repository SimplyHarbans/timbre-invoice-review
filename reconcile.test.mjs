import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {reconcile} from './reconcile.ts';
import sample from './booking-sample.json' with {type: 'json'};

const [order] = sample.bookings;
const [bill] = sample.invoices;
const second = {...order, booking_id: 'B-102', request_id: 'R-102', slot: '13:00'};
const other = {...bill, booking_id: 'B-102', invoice_id: 'I-102'};

test('two events for one booking count once and repeated checks leave input intact', () => {
  const original = structuredClone(sample);
  const result = reconcile(sample);
  assert.deepEqual(result, {
    status: 'matched', currency: 'NOK', bookings: 1, invoices: 1,
    matched: 1, matched_minor: 54000, exceptions: []
  });
  assert.deepEqual(reconcile(sample), result);
  assert.deepEqual(sample, original);
});

test('two invoices for one booking are ambiguous even with distinct invoice IDs', () => {
  const duplicate = reconcile({...sample, invoices: [bill, bill]});
  assert.deepEqual(duplicate.exceptions[0].issues, ['multiple_invoices', 'reused_invoice_id']);
  const repeat = reconcile({...sample, invoices: [bill, {...bill, invoice_id: 'I-102'}]});
  assert.deepEqual(repeat.exceptions[0].issues, ['multiple_invoices']);
  assert.equal(repeat.matched_minor, 0);
});

test('duplicated bookings, reused request IDs and reused invoices do not inflate totals', () => {
  const same = reconcile({...sample, bookings: [order, order]});
  assert.deepEqual(same.exceptions[0].issues, ['duplicate_booking', 'repeated_request']);
  const crossed = reconcile({...sample,
    bookings: [order, {...second, request_id: order.request_id}],
    invoices: [{...other, invoice_id: bill.invoice_id}, bill]});
  assert.equal(crossed.matched, 0);
  assert.deepEqual(crossed.exceptions.map(row => row.issues), [
    ['repeated_request', 'reused_invoice_id'], ['repeated_request', 'reused_invoice_id']
  ]);
});

test('one minor unit and the customer identity matter independently', () => {
  const result = reconcile({...sample, bookings: [order, second],
    invoices: [{...other, amount_minor: 53999, customer_id: 'BAND-05'}, bill]});
  assert.deepEqual(result.exceptions, [{booking_id: 'B-102', issues: ['wrong_customer', 'amount_mismatch']}]);
  assert.equal(result.status, 'review');
  assert.equal(result.matched_minor, 54000);
});

test('foreign currencies require review even when nominal amounts agree', () => {
  const foreign = {...bill, currency: 'EUR'};
  const mixed = reconcile({...sample, invoices: [foreign]});
  assert.deepEqual(mixed.exceptions[0].issues, ['unsupported_currency', 'currency_mismatch']);
  const euro = reconcile({...sample, bookings: [{...order, currency: 'EUR'}], invoices: [foreign]});
  assert.deepEqual(euro.exceptions[0].issues, ['unsupported_currency']);
  assert.equal(euro.matched_minor, 0);
});

test('equal aggregate totals can conceal both a missing and an orphan invoice', () => {
  assert.deepEqual(reconcile({...sample, invoices: [other]}).exceptions, [
    {booking_id: 'B-101', issues: ['missing_invoice']},
    {booking_id: 'B-102', issues: ['orphan_invoice']}
  ]);
});

test('invalid rows and unsafe sums fail before a partial total can be published', () => {
  for (const input of [null, {}, {...sample, schema: 'v2'}, {...sample, events: {}},
    {...sample, bookings: [null]}, {...sample, invoices: [{}]}]) {
    assert.throws(() => reconcile(input));
  }
  for (const value of [{customer_id: ''}, {booking_id: ' leading'}, {currency: null},
      ...[null, '54000', -1, 0.25, true, 2 ** 53].map(amount_minor => ({amount_minor}))]) {
    assert.throws(() => reconcile({...sample, invoices: [{...bill, ...value}]}));
  }
  const large = {amount_minor: Number.MAX_SAFE_INTEGER};
  assert.throws(() => reconcile({...sample, bookings: [order, {...second, ...large}],
    invoices: [bill, {...other, ...large}]}), /integer range/);
});

test('CLI accepts a file or stdin and distinguishes empty, mismatched and invalid data', () => {
  function run(file, input) {
    return spawnSync(process.execPath, ['reconcile.ts', file],
      {cwd: import.meta.dirname, encoding: 'utf8', input});
  }
  const file = run('booking-sample.json');
  assert.equal(file.status, 0);
  assert.deepEqual(JSON.parse(file.stdout), reconcile(sample));
  assert.equal(run('-', JSON.stringify({...sample, bookings: [], invoices: []})).status, 1);
  assert.equal(run('-', JSON.stringify({...sample, invoices: []})).status, 1);
  const invalid = run('-', '{');
  assert.equal(invalid.status, 2);
  assert.equal(invalid.stdout, '');
  assert.equal(JSON.parse(invalid.stderr.trim().split('\n').pop()).status, 'invalid');
});
