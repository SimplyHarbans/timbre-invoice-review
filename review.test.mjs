import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reconcile} from './reconcile.ts';
import {build, browserChecker} from './build-review.mjs';
import {exercise, money, prepare, project, scopeOf} from './review/model.mjs';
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

test('contradictory recovery data cannot publish even a partial matched amount', () => {
  const [bill] = recovered.invoices;
  const other = {...bill, invoice_id: 'INV-other', booking_id: 'B-other'};
  const unexpected = () => assert.fail('Contradictory source reached the totals');
  for (const invoices of [[], [bill, bill], [bill, other]]) {
    assert.throws(() => prepare({...recovered, invoices}, 'original', unexpected),
      /Contradictory recovery file.*registered invoice/);
  }
  for (const invoice_status of ['proposed', 'conflict', 'unavailable']) {
    assert.throws(() => prepare({...recovered, invoice_status}, 'original', unexpected),
      /Contradictory recovery file/);
  }
  const mismatch = prepare({...recovered, invoices: [other]}, 'original', reconcile);
  assert.match(mismatch.scope, /disagrees/);
  assert.equal(mismatch.view.summary.matched_minor, 0);
});

test('a missing or repeated invoice in a simulation remains reviewable', () => {
  for (const action of ['remove', 'duplicate']) {
    const result = prepare(recovered, action, reconcile);
    assert.match(result.scope, /Simulation/);
    assert.equal(result.view.summary.matched_minor, 0);
    assert.equal(result.view.summary.status, 'review');
  }
  assert.equal(prepare(recovered, 'original', reconcile).view.summary.matched_minor, 54000);
});

test('selecting a specific booking focuses and announces its details, with return navigation', async () => {
  // Execute the shipped module against only the DOM operations used by the desk.
  // A real browser still owns viewport layout and actual speech delivery.
  let focused, scrolled;
  class Node {
    constructor(tag) {
      this.tag = tag;
      this.children = [];
      this.attributes = new Map();
    }
    get firstElementChild() { return this.children[0]; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this.attributes.set(key, value); }
    removeAttribute(key) { this.attributes.delete(key); }
    querySelector(selector) {
      assert.equal(selector, '[aria-current]');
      return this.children.find(node => node.attributes.has('aria-current'));
    }
    focus() { focused = this; }
    scrollIntoView() { scrolled = this; }
    click() { this.onclick(); }
  }
  const html = build();
  assert.match(html, /id="selection"[^>]*role="status"[^>]*aria-live="polite"/);
  const nodes = Object.fromEntries([...html.matchAll(/<(\w+) [^>]*?id="([^"]+)"/g)]
    .map(([, tag, id]) => [id, new Node(tag)]));
  const source = html.split('<script type="module">')[1].split('</script>')[0];
  const document = {getElementById: id => nodes[id], createElement: tag => new Node(tag)};
  const run = 'export function start(document) {\n' + source.replaceAll('export function ', 'function ') + '\n}';
  const desk = await import('data:text/javascript,' + encodeURIComponent(run));
  desk.start(document);
  const data = {...sample, bookings: [], invoices: []};
  for (let i = 1; i <= 12; i++) {
    const booking_id = 'B-' + String(i).padStart(2, '0');
    data.bookings.push({...sample.bookings[0], booking_id, request_id: 'R-' + i});
    data.invoices.push({...sample.invoices[0], booking_id, invoice_id: 'I-' + i});
  }
  const open = batch => nodes.file.onchange({target: {files: [
    {name: 'example.json', size: 5000, text: async () => JSON.stringify(batch)}
  ]}});
  await open(data);
  assert.equal(focused, undefined);
  const second = nodes.list.children[1];
  assert.equal(second.attributes.get('aria-controls'), 'detail');
  second.click();
  assert.equal(focused.tag, 'h2');
  assert.equal(scrolled, focused);
  assert.equal(nodes.list.querySelector('[aria-current]'), second);
  assert.match(nodes.selection.textContent, /B-02.*matching invoice.*540.00/);
  nodes.detail.onkeydown({key: 'Escape'});
  assert.equal(focused, second);
  second.click();
  nodes.detail.children.at(-1).click();
  assert.equal(focused, second);
  await open({...recovered, invoices: []});
  assert.match(nodes.error.textContent, /Contradictory recovery file/);
  assert.equal(nodes.review.hidden, true);
  assert.equal(nodes.amount.textContent, '');
  assert.equal(nodes.save.disabled, true);
  await open(recovered);
  assert.equal(nodes.amount.textContent, 'NOK 540.00');
  assert.equal(nodes.save.disabled, false);
});
