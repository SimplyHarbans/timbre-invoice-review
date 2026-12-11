# Invoice enquiry · Angular and a local order API

Which orders fall inside a customer's date range, and what should they be charged? This Angular 8 exercise separates item totals from the amount invoiced and makes the date and rounding rules independently testable.

## Does every booking have one matching invoice?

A musician retries a confirmation after losing the reply. Two activity events appear, but only one approved booking should reach billing. The independent [TypeScript reconciliation tool](reconcile.ts) checks this handoff using a [synthetic example](booking-sample.json) from the [Timbre studio pilot](https://github.com/SimplyHarbans/timbre-studio).

Run from the repository root on Node 24 or later. No dependency installation is needed.

```sh
node reconcile.ts booking-sample.json
node --test reconcile.test.mjs
```

Replace the filename with a `timbre.pilot.v1` export, or use `-` to read JSON from standard input. The example should match one booking for 54,000 øre (NOK 540.00). Change the invoice customer to `BAND-05` to reproduce a discrepancy that comparing totals alone would miss.

With both repositories checked out side by side and Python 3.11+ installed, run this from their parent directory to reconcile a fresh export after an interrupted booking.

```sh
python3 -B timbre-studio/pilot.py | node Angular2-/reconcile.ts -
```

The tool joins by booking ID and separately compares customer ID, currency and the integer amount in minor units. Each request can produce one booking and each invoice ID must be unique across the batch. If several rows share an identifier, the affected records stay out of the matched total. The report lists booking IDs and reasons for review. Event counts never determine the amount.

| Exit | Interpretation |
| --- | --- |
| 0 | Every row matched, and the batch contained at least one booking. |
| 1 | Inspect the exceptions or obtain a nonempty export. |
| 2 | Correct the file, input format or integer range. |

This read-only check covers a single NOK batch. The invoices in the pilot are simulated. A match establishes agreement within the supplied data only. A missing record in both systems is invisible. Payment, tax, split billing and the original Angular interface remain outside the tool.

## A regression you can reproduce

The 14 orders in the bundled fixture add up to EUR 128.14. Rounding to the nearest whole unit loses 14 cents. The [calculation module](src/app/shared/invoice.ts) sums two-decimal charges in integer cents, checks for mixed currencies and applies inclusive local calendar dates, even across a daylight-saving transition.

To test the rules independently, use Node 24 or later and run the command from the repository root. No package install is needed for this check.

```sh
node check.mjs
```

## Explore the original UI

The application uses an older Angular 8 toolchain. Use a compatible isolated development environment for the UI, separate from the current Node installation for the standalone tests. In one terminal run `npm ci` and `npm start`. In another terminal run the mock API.

```sh
npx json-server@0.17.4 --watch src/app/db-json/db.json --port 3000
```

Open [the application](http://localhost:4200). Search all orders, choose a single customer, change the date range and expand an individual order. The latest results and summary are cached locally. Reset clears the form and results.

## Assumptions

The demo loads a small fixture into the browser. Its original single-customer lookup equates the order ID with the chosen customer ID. Seven customer options exist alongside 14 order IDs. No additional ownership relationships are inferred. A production integration would need a separate customer reference, explicit currency and time-zone rules, server-side filtering and an agreed retention policy.

The local rule tests cover currency precision, mixed amounts, invalid values, reversed dates, inclusive end dates, customer selection and the actual fixture total. They are independent of the Angular component build.
