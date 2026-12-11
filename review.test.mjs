import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reconcile} from './reconcile.ts';
import {build, browserChecker} from './build-review.mjs';
import {exercise, money, project, scopeOf} from './review/model.mjs';
import sample from './booking-sample.json' with {type: 'json'};

const recovered = {...sample, scope: 'recovered_confirmation', invoice_status: 'registered', events: []};
const compiled = await import('data:text/javascript,' + encodeURIComponent(browserChecker()));

test('the offline module agrees with the CLI for every simulation and preserves the source', () => {
  const original = structuredClone(sample);
  const results = {
    original: [], amount: ['amount_mismatch'], customer: ['wrong_customer'],
    duplicate: ['multiple_invoices', 'reused_invoice_id'], remove: ['missing_invoice']
  };
  for (const [action, issues] of Object.entries(results)) {
    const input = exercise(sample, action);
    const {summary, rows} = project(input, compiled.reconcile);
    assert.deepEqual(summary, reconcile(input));
    assert.deepEqual(rows[0].issues, issues);
    assert.equal(rows[0].invoices.length, input.invoices.length);
    assert.equal(summary.matched_minor, action === 'original' ? 54000 : 0);
  }
  assert.deepEqual(sample, original);
});

test('the review queue lists exceptions first and retains orphaned invoices', () => {
  const batch = {...sample, invoices: [...sample.invoices,
    {...sample.invoices[0], booking_id: 'B-888', invoice_id: 'I-888'}]};
  const {summary, rows} = project(batch, reconcile);
  assert.deepEqual(rows.map(row => row.id), ['B-888', 'B-101']);
  assert.deepEqual(rows[0].issues, ['orphan_invoice']);
  assert.equal(rows[0].bookings.length, 0);
  assert.equal(summary.matched, 1);
  assert.equal(summary.matched_minor, 54000);
});

test('pending and conflicting registers cannot supply a matched invoice', () => {
  assert.match(scopeOf(recovered), /registered/);
  for (const status of ['proposed', 'conflict', 'unavailable']) {
    const batch = {...recovered, invoice_status: status, invoices: []};
    assert.ok(scopeOf(batch).includes(status));
    assert.equal(project(batch, reconcile).summary.status, 'review');
    assert.throws(() => scopeOf({...batch, invoices: sample.invoices}));
  }
  for (const fields of [{scope: 'unknown'}, {events: [{}]}, {metrics: {}}, {bookings: []},
                         {invoice_status: 'paid'}, {scope: undefined}]) {
    assert.throws(() => scopeOf({...recovered, ...fields}));
  }
});

test('minor units display exactly, even past the safe range of fractional division', () => {
  assert.equal(money(1), 'NOK 0.01');
  assert.equal(money(54000), 'NOK 540.00');
  assert.equal(money(Number.MAX_SAFE_INTEGER), 'NOK 90071992547409.91');
  const huge = {...sample, invoices: [{...sample.invoices[0], amount_minor: Number.MAX_SAFE_INTEGER}]};
  assert.throws(() => exercise(huge, 'amount'));
});

test('the build is deterministic and self-contained', () => {
  const html = build();
  assert.equal(build(), html);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /export function reconcile/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link\b|\/\* (MODULE|STYLE) \*\//);
  assert.equal(html.match(/<script/g).length, 1);
});
