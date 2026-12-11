# Invoice enquiry · Angular and a local order API

Which orders fall inside a customer's date range, and what should they be charged? This Angular 8 exercise separates item totals from the amount invoiced and makes the date and rounding rules independently testable.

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
