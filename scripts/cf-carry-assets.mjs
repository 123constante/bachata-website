#!/usr/bin/env node
// Cloudflare Workers only. Keeps old open tabs working across a deploy.
//
// A new Worker version only holds its own static files, so a tab opened before
// a deploy would 404 on its lazy chunks. Run this AFTER a `CF_WORKERS=1` build
// and BEFORE `wrangler deploy`:
//
//   node scripts/cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk [--dir build/client]
//
// Every build publishes `cf-assets.json` ({ version: 1, files: { "<name>":
// "<ISO time it was last part of a live build>" } }, one entry per file under
// /assets/). This reads the live manifest from --from, downloads each file the
// new build lacks that was live within the last 7 days into <dir>/assets, and
// writes the new manifest into <dir>. A missing manifest (404, first run) is
// fine; any other download or parse failure exits non-zero.
//
// Exit codes: 0 done, 1 a download / manifest failed, 2 bad arguments or no build.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isEntryPoint } from './lib/entry-point.mjs';

export const MANIFEST = 'cf-assets.json';
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// Plain file names only: no slash, no backslash, no "..", no leading dot.
const SAFE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

export function safeName(name) {
  return typeof name === 'string' && SAFE_NAME.test(name) && !name.includes('..');
}

/** Files directly under <dir>/assets (the build writes no sub-folders there). */
export function listAssets(dir) {
  const assets = path.join(dir, 'assets');
  if (!existsSync(assets)) return [];
  return readdirSync(assets).filter((n) => statSync(path.join(assets, n)).isFile());
}

/** Parses a manifest body; throws on anything that is not the expected shape. */
export function parseManifest(text) {
  const m = JSON.parse(text);
  if (!m || typeof m !== 'object' || m.version !== 1 || !m.files || typeof m.files !== 'object') {
    throw new Error('manifest: unexpected shape');
  }
  const files = {};
  for (const [name, at] of Object.entries(m.files)) {
    if (!safeName(name)) throw new Error(`manifest: unsafe file name ${JSON.stringify(name)}`);
    if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) throw new Error(`manifest: bad time for ${name}`);
    files[name] = at;
  }
  return files;
}

/** Which old files to carry: not in the new build, live within MAX_AGE_MS. */
export function planCarry(oldFiles, newNames, now) {
  const have = new Set(newNames);
  return Object.entries(oldFiles)
    .filter(([name, at]) => !have.has(name) && now - Date.parse(at) < MAX_AGE_MS)
    .map(([name]) => name)
    .sort();
}

/** The new manifest: this build's files at `now`, carried files keep their time. */
export function nextManifest(newNames, carried, oldFiles, nowIso) {
  const files = {};
  for (const n of [...newNames].sort()) files[n] = nowIso;
  for (const n of carried) files[n] = oldFiles[n];
  return { version: 1, files };
}

async function fetchManifest(origin, doFetch) {
  const res = await doFetch(new URL(`/${MANIFEST}`, origin).href, { redirect: 'manual', cache: 'no-store' });
  if (res.status === 404) return null;
  if (res.status !== 200) throw new Error(`manifest: HTTP ${res.status}`);
  return parseManifest(await res.text());
}

async function download(origin, name, doFetch) {
  const res = await doFetch(new URL(`/assets/${name}`, origin).href, { redirect: 'manual' });
  if (res.status !== 200) throw new Error(`${name}: HTTP ${res.status}`);
  const type = (res.headers.get('content-type') ?? '').toLowerCase();
  if (type.includes('text/html') && !name.endsWith('.html')) throw new Error(`${name}: got an HTML page`);
  return Buffer.from(await res.arrayBuffer());
}

/** Returns an exit code. */
export async function main(argv, { fetch: doFetch = fetch, now = Date.now(), log = console.log, err = console.error } = {}) {
  let from = null;
  let dir = 'build/client';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--from') from = argv[++i];
    else if (argv[i] === '--dir') dir = argv[++i];
    else {
      err(`unknown argument ${argv[i]}`);
      return 2;
    }
  }
  if (!from || !/^https?:\/\//.test(from)) {
    err('usage: cf-carry-assets.mjs --from <https://origin> [--dir build/client]');
    return 2;
  }
  if (!existsSync(path.join(dir, 'assets'))) {
    err(`no build at ${dir}/assets (run the CF_WORKERS=1 build first)`);
    return 2;
  }
  const newNames = listAssets(dir);
  let oldFiles = {};
  let carried = [];
  try {
    const live = await fetchManifest(from, doFetch);
    if (live === null) log(`[cf-carry] no ${MANIFEST} at ${from} (first run): nothing to carry`);
    else oldFiles = live;
    carried = planCarry(oldFiles, newNames, now);
    for (const name of carried) {
      const bytes = await download(from, name, doFetch);
      writeFileSync(path.join(dir, 'assets', name), bytes);
    }
  } catch (e) {
    err(`[cf-carry] FAILED: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
  mkdirSync(dir, { recursive: true });
  const manifest = nextManifest(newNames, carried, oldFiles, new Date(now).toISOString());
  writeFileSync(path.join(dir, MANIFEST), JSON.stringify(manifest, null, 1) + '\n');
  log(`[cf-carry] build files ${newNames.length}, carried ${carried.length}, manifest ${Object.keys(manifest.files).length}`);
  return 0;
}

if (isEntryPoint(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
