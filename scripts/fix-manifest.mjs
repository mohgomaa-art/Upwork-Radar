// @crxjs/vite-plugin auto-generates web_accessible_resources for content
// scripts and always sets use_dynamic_url to false, which exposes the
// content script bundle at a fixed, guessable chrome-extension:// URL that
// any page script on a matched site could reference. There's no manifest
// source option to change this behavior, so we patch the built manifest
// after `vite build` runs. See SEC-004 in the security audit.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const manifestPath = resolve(__dirname, '../dist/manifest.json');

const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

let patched = 0;
for (const entry of manifest.web_accessible_resources ?? []) {
  if (entry.use_dynamic_url === false) {
    entry.use_dynamic_url = true;
    patched++;
  }
}

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`[fix-manifest] Patched use_dynamic_url -> true on ${patched} entr${patched === 1 ? 'y' : 'ies'}.`);
