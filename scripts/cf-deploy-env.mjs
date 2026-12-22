#!/usr/bin/env node
// Cloudflare Workers deploy only (.github/workflows/deploy-cloudflare.yml).
//
// Splits the production env pulled from Vercel (`vercel pull --environment=
// production` writes .vercel/.env.production.local) into:
//   (a) --build-out   a shell file of `export NAME='value'` lines, sourced by
//                     the CF_WORKERS=1 build step only (VITE_* and every other
//                     pulled value the build may read; VERCEL_* system values
//                     are dropped, the workflow sets the ones it wants);
//   (b) --secrets-out a JSON object for `wrangler deploy --secrets-file`,
//                     holding ONLY the names in RUNTIME_NAMES (what server code
//                     reads from process.env at run time on the Worker).
//
//   node scripts/cf-deploy-env.mjs --in .vercel/.env.production.local \
//     --build-out "$RUNNER_TEMP/cf-build.env" --secrets-out "$RUNNER_TEMP/cf-secrets.json"
//
// The repo is public, so this NEVER prints a value: names and counts only.
// An empty value is left out of both files. `wrangler deploy --secrets-file`
// is additive (omitted secrets are kept), so an empty pull never wipes a
// secret already on the Worker. Sensitive Vercel values do NOT come back
// empty: vercel@64.7.0 writes them as the literal placeholder `[SENSITIVE]`
// (SENSITIVE_PLACEHOLDER). That exact value is treated as empty here, before
// the GitHub fallback and the required checks, and its names are printed.
// The names in GITHUB_FALLBACK (IO_HEALTH_SECRET, SUPABASE_SERVICE_ROLE_KEY,
// REVALIDATE_SECRET, OG_BAKE_SECRET) then fall back to the GitHub secret of
// the same name in environment `trusted` (passed in this process's env;
// registered in .github/automation/secrets-register.json). A fallback that is
// itself empty or the placeholder is never uploaded either; the secrets file
// is additive, so a value already on the Worker is kept.
//
// Exit codes: 0 written (a MISSING: line may still list optional names),
// 1 a required runtime value is empty or a placeholder (SUPABASE_URL,
// SUPABASE_ANON_KEY, and REVALIDATE_SECRET when CF_VERCEL_ORIGIN=1), or a
// VITE_* value is the placeholder and the workflow does not set it itself (a
// build flag would be baked differently from Vercel), 2 bad arguments /
// unreadable input.
import { readFileSync, writeFileSync } from 'node:fs';
import { isEntryPoint } from './lib/entry-point.mjs';

/**
 * Names server code reads from process.env at RUN time on the Worker
 * (app/, workers/, middleware.ts, src/lib server paths; api/ reads none).
 * tests/cfDeploy.test.ts greps the source and fails when a new runtime read is
 * in neither this list nor NOT_RUNTIME, so the list cannot drift silently.
 */
export const RUNTIME_NAMES = [
  // middleware.ts
  'SITE_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'VITE_ENABLE_TEACHER_DETAIL',
  // api.og.bake / api.io-health / lib/hiddenEventLookup (either key name)
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'OG_BAKE_SECRET',
  'IO_HEALTH_SECRET',
  // api.revalidate (Workers Cache purge + forward to the origin)
  'REVALIDATE_SECRET',
  // flags read per request
  'HOME_ON_ROOT',
  'LONDON_301',
  'ORGANISER_SUBDOMAIN_LINKS',
  'ORGANISER_SUBDOMAIN_TEST_LABELS',
  'EVENT_SUBDOMAIN_TEST_LABELS',
  'OG_BRANDED_CARD_ENABLED',
  'OG_WHOLE_FLYER_MODE',
  'OG_WHOLE_FLYER_EVENT_IDS',
  'EVENT_SEO_TITLES',
  // entry.server.tsx head scripts and release id
  'BOOT_WATCHDOG',
  'HEAD_SKEW_COOKIE',
  'VITE_RELEASE',
];

/**
 * process.env reads in server code that are deliberately NOT uploaded, with why.
 * Kept here (not in a doc) so the drift test reads one source.
 */
export const NOT_RUNTIME = {
  // Vercel system values. The deployment id is baked at build time
  // (VITE_VERCEL_DEPLOYMENT_ID, /api/version falls back to it); skew pinning
  // is Vercel-only, so VERCEL_SKEW_PROTECTION_ENABLED stays unset on Workers.
  VERCEL_DEPLOYMENT_ID: 'build-time only on Workers',
  VERCEL_SKEW_PROTECTION_ENABLED: 'Vercel skew protection, off on Workers',
  VERCEL_GIT_COMMIT_SHA: 'Vercel system value; release id falls back to VITE_RELEASE',
  VITE_VERCEL_GIT_COMMIT_SHA: 'sent by the workflow as --var (the commit), not a secret',
  VERCEL_ENV: 'read only by the Vercel zone purge, which the Workers path never reaches',
  // app/cloudflarePurge.ts: api.revalidate returns before it on Workers, and with
  // CF_VERCEL_ORIGIN=1 the forwarded request makes Vercel do the zone purge.
  CLOUDFLARE_API_TOKEN: 'zone purge runs on the Vercel leg only',
  CLOUDFLARE_ZONE_ID: 'zone purge runs on the Vercel leg only',
  // app/routes.ts: route config, evaluated when the build runs.
  VITE_ENABLE_PEOPLE_SSR: 'build time (app/routes.ts)',
  VITE_ENABLE_SITE_HEADS_SSR: 'build time (app/routes.ts)',
};

/** Runtime names that must be non-empty for the Worker to serve at all. */
export const ALWAYS_REQUIRED = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
/** Required only once the Worker fronts Vercel (purge both copies). */
export const ORIGIN_REQUIRED = ['REVALIDATE_SECRET'];
/** Listed under MISSING: when empty, but not fatal. */
export const WANTED = ['SUPABASE_SERVICE_ROLE_KEY', 'IO_HEALTH_SECRET', 'OG_BAKE_SECRET', 'REVALIDATE_SECRET'];
/** May come from a GitHub secret of the same name when the pull leaves it empty. */
export const GITHUB_FALLBACK = ['IO_HEALTH_SECRET', 'SUPABASE_SERVICE_ROLE_KEY', 'REVALIDATE_SECRET', 'OG_BAKE_SECRET'];
/** What vercel@64.7.0 `vercel pull` writes for a sensitive value (never a real value). */
export const SENSITIVE_PLACEHOLDER = '[SENSITIVE]';
/** VITE_* names the workflow's build step exports itself, after sourcing the build file. */
export const WORKFLOW_BUILD_NAMES = ['VITE_VERCEL_ENV', 'VITE_VERCEL_GIT_COMMIT_SHA'];

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Parses a dotenv file as vercel@64.7.0 `vercel pull` writes it:
 * `${key}="${escapeValue(value)}"`, where escapeValue replaces ONLY newline
 * (as \n) and CR (as \r). Quotes and backslashes are written raw, so a
 * double-quoted value is everything up to the LAST `"` on its line, and only
 * \n and \r are expanded (a JSON value or `a\tb` stays as typed). Also reads
 * NAME='literal' (may span lines), bare NAME=value, `export ` and comments.
 * Returns a Map in file order; later duplicates win.
 */
export function parseDotenv(text) {
  const out = new Map();
  const src = text.replace(/\r\n?/g, '\n');
  let i = 0;
  while (i < src.length) {
    let end = src.indexOf('\n', i);
    if (end === -1) end = src.length;
    const line = src.slice(i, end);
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) { i = end + 1; continue; }
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*/.exec(line);
    if (!m) throw new Error(`line ${lineNo(src, i)}: not NAME=value`);
    const name = m[1];
    let p = i + m[0].length;
    const q = src[p];
    if (q === '"') {
      const close = line.lastIndexOf('"');
      const at = p - i;
      if (close <= at) throw new Error(`${name}: unterminated quoted value`);
      const tail = line.slice(close + 1).trim();
      if (tail !== '' && !tail.startsWith('#')) throw new Error(`${name}: text after the closing quote`);
      out.set(name, line.slice(at + 1, close).replace(/\\([nr])/g, (_, c) => (c === 'n' ? '\n' : '\r')));
      i = end + 1;
    } else if (q === "'") {
      p += 1;
      let value = '';
      for (;;) {
        if (p >= src.length) throw new Error(`${name}: unterminated quoted value`);
        const c = src[p];
        if (c === q) { p += 1; break; }
        value += c;
        p += 1;
      }
      const rest = src.indexOf('\n', p);
      const tail = src.slice(p, rest === -1 ? src.length : rest).trim();
      if (tail !== '' && !tail.startsWith('#')) throw new Error(`${name}: text after the closing quote`);
      out.set(name, value);
      i = rest === -1 ? src.length : rest + 1;
    } else {
      let value = src.slice(p, end);
      const hash = value.search(/\s#/);
      if (hash !== -1) value = value.slice(0, hash);
      out.set(name, value.trim());
      i = end + 1;
    }
  }
  return out;
}

function lineNo(src, idx) {
  return src.slice(0, idx).split('\n').length;
}

/** Single-quotes a value for POSIX sh: ' becomes '\'' (newlines survive as-is). */
export function shQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

/**
 * The split. `pulled` is the parsed file, `env` this process's env (GitHub
 * fallbacks and CF_VERCEL_ORIGIN). Pure: returns what to write and the exit code.
 */
export function splitEnv(input, env = {}) {
  // The placeholder is never a value: drop it to empty first, so the GitHub
  // fallback, the required checks and both outputs all see it as missing.
  const placeholders = [];
  const empty = [];
  const pulled = new Map();
  for (const [name, raw] of input) {
    let value = raw;
    if (value === SENSITIVE_PLACEHOLDER) { placeholders.push(name); value = ''; }
    else if (value === '') empty.push(name);
    pulled.set(name, value);
  }
  const build = new Map();
  for (const [name, value] of pulled) {
    if (!NAME.test(name) || value === '') continue;
    if (name.startsWith('VERCEL_') || name === 'VERCEL') continue;
    build.set(name, value);
  }
  const fatalBuild = placeholders.filter((n) => n.startsWith('VITE_') && !WORKFLOW_BUILD_NAMES.includes(n));
  const secrets = {};
  for (const name of RUNTIME_NAMES) {
    let value = pulled.get(name) ?? '';
    if (value === '' && GITHUB_FALLBACK.includes(name)) value = env[name] ?? '';
    if (value === SENSITIVE_PLACEHOLDER) value = '';
    if (value !== '') secrets[name] = value;
  }
  const has = (n) => n in secrets
    || (n === 'SUPABASE_SERVICE_ROLE_KEY' && 'SUPABASE_SERVICE_KEY' in secrets);
  const originOn = env.CF_VERCEL_ORIGIN === '1';
  const required = [...ALWAYS_REQUIRED, ...(originOn ? ORIGIN_REQUIRED : [])];
  const missing = [...new Set([...required, ...WANTED])].filter((n) => !has(n));
  const fatal = required.filter((n) => !has(n));
  return {
    build, secrets, missing, fatal, fatalBuild,
    placeholders: placeholders.sort(), empty: empty.sort(),
    code: fatal.length || fatalBuild.length ? 1 : 0,
  };
}

export function buildFileText(build) {
  const lines = ['# Written by scripts/cf-deploy-env.mjs. Holds secret values: never print or upload.'];
  for (const [name, value] of build) lines.push(`export ${name}=${shQuote(value)}`);
  return lines.join('\n') + '\n';
}

function parseArgs(argv) {
  const opts = {};
  for (let k = 0; k < argv.length; k += 1) {
    const a = argv[k];
    if (a === '--in' || a === '--build-out' || a === '--secrets-out') {
      const v = argv[k + 1];
      if (!v || v.startsWith('--')) return { error: `${a} needs a path` };
      opts[a.slice(2)] = v;
      k += 1;
    } else {
      return { error: `unknown argument ${a}` };
    }
  }
  for (const need of ['in', 'build-out', 'secrets-out']) {
    if (!opts[need]) return { error: `--${need} is required` };
  }
  return opts;
}

export function main(argv, { env = process.env, log = console.log, err = console.error } = {}) {
  const opts = parseArgs(argv);
  if (opts.error) {
    err(`[cf-env] ${opts.error}`);
    err('usage: node scripts/cf-deploy-env.mjs --in <.env file> --build-out <file> --secrets-out <file>');
    return 2;
  }
  let pulled;
  try {
    pulled = parseDotenv(readFileSync(opts.in, 'utf8'));
  } catch (e) {
    // The message names a line or a NAME, never a value.
    err(`[cf-env] cannot read ${opts.in}: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
  const r = splitEnv(pulled, env);
  writeFileSync(opts['build-out'], buildFileText(r.build), { mode: 0o600 });
  writeFileSync(opts['secrets-out'], JSON.stringify(r.secrets) + '\n', { mode: 0o600 });
  log(`[cf-env] build names (${r.build.size}): ${[...r.build.keys()].sort().join(', ')}`);
  log(`[cf-env] runtime secrets (${Object.keys(r.secrets).length}): ${Object.keys(r.secrets).join(', ')}`);
  log(`[cf-env] ${SENSITIVE_PLACEHOLDER} placeholders, treated as empty (${r.placeholders.length}): ${r.placeholders.join(', ')}`);
  log(`[cf-env] empty in the pull (${r.empty.length}): ${r.empty.join(', ')}`);
  if (r.missing.length) log(`MISSING: ${r.missing.join(', ')}`);
  if (r.fatal.length) {
    err(`[cf-env] FAILED: required runtime value(s) empty or ${SENSITIVE_PLACEHOLDER}: ${r.fatal.join(', ')}`);
  }
  if (r.fatalBuild.length) {
    err(`[cf-env] FAILED: build value(s) only the ${SENSITIVE_PLACEHOLDER} placeholder (make them non-sensitive in Vercel): ${r.fatalBuild.join(', ')}`);
  }
  return r.code;
}

if (isEntryPoint(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
