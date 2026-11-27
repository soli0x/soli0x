#!/usr/bin/env node
// Usage: node build.mjs <data.json> [outDir]
// Reads Toll's README stats JSON and writes <outDir>/<chart>-dark.svg and -light.svg.
// A chart whose data section is missing or empty is skipped (and any stale copy
// of it in outDir is left alone), never drawn with made-up numbers.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './lib/common.mjs';
import * as stats from './lib/stats.mjs';
import * as planet from './lib/planet.mjs';
import * as city from './lib/city.mjs';
import * as river from './lib/river.mjs';
import * as donut from './lib/donut.mjs';
import * as clock from './lib/clock.mjs';

const CHARTS = [stats, planet, city, river, donut, clock];
const BANNED = /0x[0-9a-fA-F]{8,}|\$[A-Za-z][A-Za-z0-9]{1,11}\b/; // no contract addresses or tickers in output

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) { console.error('usage: node build.mjs <data.json> [outDir]'); process.exit(2); }
const outDir = resolve(process.argv[3] || join(here, 'out'));

let data;
try { data = JSON.parse(readFileSync(src, 'utf8')); } catch (e) { console.error(`cannot read ${src}: ${e.message}`); process.exit(1); }
if (!data || typeof data !== 'object') { console.error('data is not an object'); process.exit(1); }
mkdirSync(outDir, { recursive: true });

let wrote = 0;
for (const c of CHARTS) {
  for (const mode of ['dark', 'light']) {
    let svg;
    try { svg = c.render(data, THEMES[mode]); } catch (e) { console.error(`${c.name}-${mode}: render failed: ${e.message}`); svg = null; }
    if (!svg) { if (mode === 'dark') console.log(`skip  ${c.name} (no data)`); break; }
    const m = svg.match(BANNED);
    if (m) { console.error(`${c.name}-${mode}: refused, output contains "${m[0]}"`); break; }
    const file = join(outDir, `${c.name}-${mode}.svg`);
    writeFileSync(file, svg);
    wrote++;
    console.log(`wrote ${c.name}-${mode}.svg  ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
  }
}
console.log(`${wrote} files in ${outDir}`);
