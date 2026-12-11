// Assemble the review desk from the same TypeScript function as the CLI.
// Only static local sources are bundled. A user file is never part of the build.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {pathToFileURL} from 'node:url';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

export function browserChecker() {
  const source = read('reconcile.ts');
  const core = source.slice(source.indexOf('type Charge ='), source.indexOf('if (process.argv[1]'));
  if (!core.startsWith('type Charge =') || !core.includes('export function reconcile(') ||
      !core.trim().endsWith('}')) throw Error('Review the reconciliation module boundaries.');
  return stripTypeScriptTypes(core, {mode: 'transform'});
}

export function build() {
  const sample = JSON.stringify(JSON.parse(read('booking-sample.json'))).replaceAll('<', '\\u003c');
  const script = [browserChecker(), read('review/model.mjs'), 'const sample = ' + sample + ';',
    read('review/app.mjs')].join('\n');
  if (/<\/script/i.test(script)) throw Error('Unexpected script ending.');
  return read('review/index.html')
    .replace('/* STYLE */', () => read('review/style.css'))
    .replace('/* MODULE */', () => script);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = build();
  mkdirSync(new URL('dist/', import.meta.url), {recursive: true});
  const target = new URL('dist/invoice-review.html', import.meta.url);
  writeFileSync(target, html);
  console.log('Open ' + target.href);
}
