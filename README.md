# Timbre invoice review · TypeScript

[Portfolio in one minute](https://simplyharbans.github.io/#overview) · [When matching totals hide a different customer](https://simplyharbans.github.io/blog/counts-match/)

<a id="challenge-the-invoice-with-a-second-source"></a>

## What if the total is right and the customer is wrong?

I check the identity of the booking as well as its price. For a useful negative control, change the customer in the offline review while keeping the total fixed. The amount still looks right. The invoice must be investigated.

[Reconciliation logic](reconcile.ts) · [Comparison tests](reconcile.test.mjs) · [Offline review tests](review.test.mjs)

The original desk and current Studio export have different contracts. Use the pilot data here. Send full workspace cases to the independent Python checker.

[Open the Python pilot](https://github.com/SimplyHarbans/timbre-studio) · [Verify a current Studio export](https://github.com/SimplyHarbans/timbre-acceptance/tree/master/workspace-review)

## Run the tests

Run `node --test reconcile.test.mjs review.test.mjs` on Node 24.

---

A band approves Cedar for NOK 540. The booking goes through and the studio loses the reply. After a restart, how can the coordinator tell whether the correct invoice was registered?

[Studio desk](https://github.com/SimplyHarbans/timbre-studio) · [Independent acceptance](https://github.com/SimplyHarbans/timbre-acceptance) · [Interactive price comparison](https://simplyharbans.github.io/engineering/#microfrontends)

In the [React and Angular demo](https://simplyharbans.github.io/studio-workspace/), choose **Cedar at 10:00** in React, then **Add NOK 0.01** in Angular. The booking stays at NOK 540.00. The invoice rises to NOK 540.01 and needs review. Select **Restore original** to match the amounts again. [See the recorded TypeScript and Python checks](https://simplyharbans.github.io/decision-study/?case=invoice).

## Review a booking on your own computer

Run this from the repository root with Node 24. The [builder](build-review.mjs) packages the same TypeScript checker used by the command line into one offline HTML file. It needs no package installation or running server.

```sh
node build-review.mjs
```

1. Open `dist/invoice-review.html` in a modern browser. The synthetic Cedar example matches at NOK 540.00.
2. Choose **Change customer**. The price stays the same, but the pair drops out of the matched total. Try **Add NOK 0.01**, **Duplicate invoice** and **Remove invoice**. Select **Original records** to undo the simulation.
3. Use **Open JSON** with a full pilot report or the [recovered booking example](https://github.com/SimplyHarbans/timbre-acceptance/blob/master/sample-recovered.json). Choose a flagged booking to compare the records and see the next check. The desk lists exceptions first and preserves duplicate rows in ordinary batches. Activate a row to focus its comparison. Press Escape or choose **Back to bookings** to return to the selected row.
4. **Save review** writes a local JSON summary with booking IDs and discrepancy codes. Simulations have a separate filename and a named scenario. The original file stays untouched.

Use synthetic data only. The browser accepts up to 2 MB and 2,000 combined booking and invoice rows. It uses the browser’s standard JSON number and object parsing. Supply integer minor units and unique keys. For stricter input checks use [Timbre Acceptance](https://github.com/SimplyHarbans/timbre-acceptance).

## What a recovery file proves

The [restarted coordinator desk](https://github.com/SimplyHarbans/timbre-studio/tree/a7f64f03f9e9138d6ba22830f7dc3e7fda74dd4f) can save one recovered confirmation. Until registration, the export contains the booking and no invoice. A proposed invoice, a register conflict and an unavailable register each need a different follow-up. Save another handoff after registration to compare the invoice with the booking.

A recovered file marked registered must supply exactly one invoice. Other register states must supply none. If these statements conflict, the desk explains the contradiction and withholds the totals and download. A recovered file has no complete event history. A full pilot report may include invoices awaiting registration. A match here means only that the available records agree. The [Python checker](https://github.com/SimplyHarbans/timbre-acceptance/blob/master/check_recovered.py) also checks this exercise’s expected terms independently. Two matching but incorrect prices are a useful example of why both checks matter.

## Does every booking have one matching invoice?

A musician retries a confirmation after losing the reply. Two activity events appear, but only one approved booking should reach billing. The independent [TypeScript reconciliation tool](reconcile.ts) checks this handoff using a [synthetic example](booking-sample.json) from the [Timbre studio pilot](https://github.com/SimplyHarbans/timbre-studio).

Run from the repository root on Node 24 or later. No dependency installation is needed.

```sh
node reconcile.ts booking-sample.json
node --test reconcile.test.mjs review.test.mjs
```

Replace the filename with a `timbre.pilot.v1` export, or use `-` to read JSON from standard input. The example should match one booking for NOK 540.00 (`matched_minor: 54000`). Change the invoice customer to `BAND-05` to reproduce a discrepancy that comparing totals alone would miss.

With both repositories checked out side by side and Python 3.11+ installed, run this from their parent directory to reconcile a fresh export after an interrupted booking.

```sh
python3 -B timbre-studio/pilot.py | node timbre-invoice-review/reconcile.ts -
```

The tool joins by booking ID and separately compares customer ID, currency and the integer amount in minor units. Each request can produce one booking and each invoice ID must be unique across the batch. If several rows share an identifier, the affected records stay out of the matched total. The report lists booking IDs and reasons for review. Event counts never determine the amount.

| Exit | Interpretation |
| --- | --- |
| 0 | Every row matched, and the batch contained at least one booking. |
| 1 | Inspect the exceptions or obtain a nonempty export. |
| 2 | Correct the file, input format or integer range. |

This read-only check covers a single NOK batch. The invoices in the pilot are simulated. A match establishes agreement within the supplied data only. A missing record in both systems is invisible. Payment, tax, split billing and the original Angular interface remain outside the tool.

## Earlier Angular application

Which orders fall inside a customer's date range, and what should they be charged? This Angular 8 exercise separates item totals from the amount invoiced and makes the date and rounding rules independently testable.

### A regression you can reproduce

The 14 orders in the bundled fixture add up to EUR 128.14. Rounding to the nearest whole unit loses 14 cents. The [calculation module](src/app/shared/invoice.ts) sums two-decimal charges in integer cents, checks for mixed currencies and applies inclusive local calendar dates, even across a daylight-saving transition.

To test the rules independently, use Node 24 or later and run the command from the repository root. No package install is needed for this check.

```sh
node check.mjs
```

### Explore the original UI

The application uses an older Angular 8 toolchain. Use a compatible isolated development environment for the UI, separate from the current Node installation for the standalone tests. In one terminal run `npm ci` and `npm start`. In another terminal run the mock API.

```sh
npx json-server@0.17.4 --watch src/app/db-json/db.json --port 3000
```

Open [the application](http://localhost:4200). Search all orders, choose a single customer, change the date range and expand an individual order. The latest results and summary are cached locally. Reset clears the form and results.

### Assumptions

The demo loads a small fixture into the browser. Its original single-customer lookup equates the order ID with the chosen customer ID. Seven customer options exist alongside 14 order IDs. No additional ownership relationships are inferred. A production integration would need a separate customer reference, explicit currency and time-zone rules, server-side filtering and an agreed retention policy.

The local rule tests cover currency precision, mixed amounts, invalid values, reversed dates, inclusive end dates, customer selection and the actual fixture total. They are independent of the Angular component build.

---

[Harbans Singh Grewal](https://github.com/SimplyHarbans) · [Software Delivery Intelligence](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Studio architecture](https://simplyharbans.github.io/timbre/) · [All components](https://simplyharbans.github.io/#projects) · [Engineering blog](https://simplyharbans.github.io/blog/) · [CV](https://simplyharbans.github.io/cv/)
