// Black Friday deal finder — entrypoint (Node 22, standard library only).
//
// What it does, in order:
//   1. Loads the checked deal snapshot from app/deals.js and validates every
//      deal (required fields, sane prices, discount percent matching the
//      prices within one point, https store link, known verdict, known
//      category). A bad deal fails the build loudly instead of shipping.
//   2. Copies app/ and screenshots/ from beside this file into the output
//      directory (/output in the grader, MAKEFUN_OUTPUT_DIR outside it).
//   3. Writes /output/dossier.json with buildDossier from the vendored
//      make.fun library (vendor/makefun-frontend.ts, unchanged kit copy):
//      the judge's view of the site — screenshots, first-load bytes, source.
//
// Run it outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEALS } from './app/deals.js';
import { buildDossier } from './vendor/makefun-frontend.ts';

const VERDICTS = new Set(['REAL DEAL', 'OK', 'WEAK']);

function fail(message) {
  throw new Error('main.ts: ' + message);
}

function validateDeals(deals) {
  if (!Array.isArray(deals) || deals.length === 0) fail('no deals in app/deals.js');
  const seen = new Set();
  for (const [i, d] of deals.entries()) {
    const where = 'deal ' + (i + 1) + ' (' + (d.product ?? 'unnamed') + ')';
    for (const field of ['product', 'store', 'url', 'category', 'verdict', 'reason', 'checked', 'source']) {
      if (typeof d[field] !== 'string' || d[field].length === 0) fail(where + ' is missing ' + field);
    }
    if (typeof d.sale !== 'number' || typeof d.usual !== 'number' || typeof d.pct !== 'number') {
      fail(where + ' needs numeric sale/usual/pct');
    }
    if (!(d.sale > 0) || !(d.usual > d.sale)) fail(where + ' has impossible prices');
    const computed = Math.round((1 - d.sale / d.usual) * 100);
    if (Math.abs(computed - d.pct) > 1) fail(where + ': pct ' + d.pct + ' does not match prices (' + computed + ')');
    if (!d.url.startsWith('https://')) fail(where + ' store link is not https');
    if (!VERDICTS.has(d.verdict)) fail(where + ' has unknown verdict ' + d.verdict);
    const key = d.product + '|' + d.store;
    if (seen.has(key)) fail('duplicate deal: ' + key);
    seen.add(key);
  }
  return deals.length;
}

function handIn(repoDir, outDir) {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoDir, 'app'), join(outDir, 'app'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoDir, 'screenshots'))) {
    cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  // The scorer's own caps (reference/gate.json): only text_max_bytes shapes
  // the bytes; the others refuse an entry the scorer would refuse.
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return dossier.length;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const count = validateDeals(DEALS);
const dossierBytes = handIn(here, out);
console.log('handed in ' + count + ' validated deals; dossier.json is ' + dossierBytes + ' bytes in ' + out);
