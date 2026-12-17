#!/usr/bin/env node
// Screen check: open each case of a cases file at 390x844 in Playwright chromium and compare the
// built screen with its mockup spec JSON. Usage and how to add a case: docs/screen-check.md.
//   node scripts/screen-check.mjs <cases-file> --spec <dir> [--case key] [--out dir] [--base-url url] [--app-dir dir]
//   node scripts/screen-check.mjs --self-test
// Exit 0 = no difference, 1 = differs, 2 = cannot run (a case that never reaches its screen is 2).
// Every Supabase call is answered in the browser by fake data; nothing reaches a real project.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isEntryPoint } from './lib/entry-point.mjs';
import { applyExceptions, diffCase, formatDiff, matchElements } from './lib/screenCheckCompare.mjs';

export const VIEWPORT = { width: 390, height: 844 };
export const FAKE_ORIGIN = 'https://screencheckfakenotaproject.supabase.co';
const FAKE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.screen-check-fake-key';
const USER_ID = '11111111-1111-4111-8111-111111111111';

class CannotRun extends Error {}

/** In the page: every visible element with its box (document coords), computed style and the ids of
 * its collected ancestors. Self-contained (it runs through page.evaluate). */
export function collect() {
  const out = [];
  const ids = new Map();
  let id = 0;
  // opacity is not inherited: an element under an opacity:0 ancestor is invisible too.
  const faded = (el) => {
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) if (Number(getComputedStyle(p).opacity) === 0) return true;
    return false;
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'path', 'BR'].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width <= 1 || r.height <= 1 || cs.visibility === 'hidden' || cs.display === 'none' || faded(el)) continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' && ['file', 'hidden'].includes(el.type)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const isButton = tag === 'button' || tag === 'a' || el.getAttribute('role') === 'button';
    const ancestors = [];
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (ids.has(p)) ancestors.push(ids.get(p));
    ids.set(el, id);
    out.push({
      id: id++, tag, cls: typeof el.className === 'string' ? el.className : '', ancestors,
      text: tag === 'input' || tag === 'textarea' ? '' : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ').slice(0, 120), kind: isButton ? 'button' : own ? 'line' : 'box',
      anchor: el.getAttribute('data-screen-check') || null,
      x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height,
      fontSize: cs.fontSize, fontWeight: cs.fontWeight, lineHeight: cs.lineHeight, color: cs.color,
      backgroundColor: cs.backgroundColor, margin: cs.margin,
    });
  }
  return out;
}

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const reply = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Signed-in session + fake Supabase: rpc answers come from the case (name -> body, or fn(body) -> {status, body}). */
async function installFake(page, c) {
  const user = { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'dancer@screen-check.example', user_metadata: {} };
  const token = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER_ID, role: 'authenticated' })}.sig`;
  const session = { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user };
  const ref = new URL(FAKE_ORIGIN).host.split('.')[0];
  await page.addInitScript(({ k, v, store }) => {
    if (v) localStorage.setItem(k, JSON.stringify(v));
    for (const [sk, sv] of Object.entries(store)) sessionStorage.setItem(sk, sv);
  }, { k: `sb-${ref}-auth-token`, v: c.signedOut ? null : session, store: c.sessionStorage ?? {} });
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== FAKE_ORIGIN) return route.abort();
    let body = {};
    try { body = route.request().postDataJSON() ?? {}; } catch { body = {}; /* multipart upload: no JSON body */ }
    // A signed-out case answers the auth endpoints itself: rpc['auth-otp'], rpc['auth-verify'] (same shapes as an rpc answer).
    const authName = url.pathname.match(/^\/auth\/v1\/(\w+)$/)?.[1];
    const authAnswer = authName ? c.rpc?.[`auth-${authName}`] : undefined;
    if (authAnswer !== undefined) {
      const r = typeof authAnswer === 'function' ? await authAnswer(body) : { body: authAnswer };
      if (r.abort) return route.abort('connectionfailed');
      return reply(route, r.body, r.status ?? 200);
    }
    if (url.pathname.startsWith('/auth/v1/user')) return c.signedOut ? reply(route, { msg: 'no session' }, 401) : reply(route, user);
    if (url.pathname.startsWith('/auth/v1/')) return reply(route, {});
    const name = url.pathname.match(/\/(?:rpc|functions\/v1)\/([\w-]+)$/)?.[1];
    const a = name ? c.rpc?.[name] : undefined;
    if (typeof a === 'function') {
      const r = await a(body);
      if (r.abort) return route.abort('connectionfailed');
      return reply(route, r.body, r.status ?? 200);
    }
    return reply(route, a ?? (name ? null : []));
  });
}

/** A real JPEG drawn in the page (portrait with a light face oval), for file inputs. */
async function makeJpeg(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 600; c.height = 800;
    const g = c.getContext('2d');
    g.fillStyle = '#c87a5a'; g.fillRect(0, 0, 600, 800);
    g.fillStyle = '#f3d2b5'; g.beginPath(); g.ellipse(300, 300, 110, 150, 0, 0, 7); g.fill();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(b64, 'base64');
}

async function runStep(page, ctx, s) {
  if (s.goto) await page.goto(new URL(s.goto, ctx.baseUrl).href);
  else if (s.html !== undefined) await page.setContent(s.html);
  else if (s.click) await page.getByText(s.click, { exact: true }).first().click();
  else if (s.clickRole) await page.getByRole(s.clickRole[0], { name: s.clickRole[1], exact: true }).first().click();
  else if (s.fill) await page.getByLabel(s.fill[0]).fill(s.fill[1]);
  else if (s.file) await page.locator(s.file).first().setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
  else if (s.eval) await page.evaluate(s.eval); // run a snippet in the page (e.g. move its clock on)
  else if (s.offline !== undefined) await ctx.context.setOffline(Boolean(s.offline));
  else if (s.waitText) await page.getByText(s.waitText, { exact: true }).first().waitFor({ timeout: s.timeout ?? 15000 });
  else if (s.wait) await page.waitForTimeout(s.wait);
  else throw new Error(`unknown step ${JSON.stringify(s)}`);
}

/** One case -> { status: 0|1|2, diffs, excepted, reason }. */
export async function runCase(browser, c, spec, opts) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await context.newPage();
  try {
    if (!c.noFake) await installFake(page, c);
    for (const s of c.steps ?? []) {
      try { await runStep(page, { baseUrl: opts.baseUrl, context }, s); } catch (e) {
        return { status: 2, reason: `step ${JSON.stringify(s)} failed: ${String(e.message).split('\n')[0]}`, diffs: [], excepted: [] };
      }
    }
    try {
      await page.getByText(c.reach, { exact: true }).first().waitFor({ timeout: opts.reachTimeout ?? 15000 });
    } catch {
      if (opts.out) await page.screenshot({ path: join(opts.out, `${c.key}.png`) });
      return { status: 2, reason: `never reached its screen: "${c.reach}" not visible`, diffs: [], excepted: [] };
    }
    for (const [anchor, sel] of Object.entries(c.anchors ?? {})) {
      await page.locator(sel).first().evaluate((el, a) => el.setAttribute('data-screen-check', a), anchor).catch(() => undefined);
    }
    await page.evaluate(() => document.fonts.ready.then(() => window.scrollTo(0, 0)));
    await page.waitForTimeout(c.settle ?? 400);
    if (opts.out) await page.screenshot({ path: join(opts.out, `${c.key}.png`) });
    const built = await page.evaluate(collect);
    const { kept, excepted } = applyExceptions(diffCase(c.key, spec.elements, built, c.anchors ?? {}), opts.exceptions);
    const { layout } = matchElements(spec.elements, built, c.anchors ?? {});
    return { status: kept.length ? 1 : 0, diffs: kept, excepted, layout: layout.length };
  } finally {
    await context.close();
  }
}

async function waitForServer(url, ms, gone = () => null) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (gone()) throw new CannotRun(gone());
    const ok = await fetch(url).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new CannotRun(`dev server never answered ${url}`);
}

async function startServer(appDir, env, port) {
  // A server already on the port was started with other flags: never reuse it silently.
  if (await fetch(`http://127.0.0.1:${port}/auth`).then(() => true, () => false)) throw new CannotRun(`port ${port} is already in use; stop that server or pass --base-url`);
  // Windows: npm is npm.cmd (needs the shell) and there are no process groups (taskkill /T).
  const win = process.platform === 'win32';
  const child = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: appDir, env: { ...process.env, ...env, VITE_SUPABASE_URL: FAKE_ORIGIN, VITE_SUPABASE_PUBLISHABLE_KEY: FAKE_KEY }, stdio: 'ignore', detached: !win, shell: win,
  });
  let exited = null;
  child.on('error', (e) => { exited = `dev server did not start (${e.message})`; });
  child.on('exit', (code) => { exited = `dev server exited early (code ${code})`; });
  const stop = () => {
    try {
      if (win) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).on('error', () => undefined);
      else process.kill(-child.pid);
    } catch { /* already gone */ }
  };
  await waitForServer(`http://127.0.0.1:${port}/auth`, 180000, () => exited).catch((e) => { stop(); throw e; });
  return stop;
}

const arg = (argv, name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };

/** Runs the cases; returns the exit code. `log` gets every output line. */
export async function main(argv, log = console.log) {
  const { chromium } = await import('@playwright/test');
  if (argv.includes('--self-test')) return selfTest(chromium, log);
  const casesFile = argv[0];
  const specDir = arg(argv, '--spec');
  if (!casesFile || !specDir) { log('usage: screen-check.mjs <cases-file> --spec <dir> [--case key] [--out dir] [--base-url url] [--app-dir dir]'); return 2; }
  const { default: set } = await import(pathToFileURL(resolve(casesFile)).href);
  const only = arg(argv, '--case');
  const cases = set.cases.filter((c) => !only || c.key === only);
  // noFake is for --self-test only: a real case without the fake could reach a real project.
  if (cases.some((c) => c.noFake)) { log('cannot run: noFake is for --self-test only'); return 2; }
  if (cases.length === 0) { log(`cannot run: no case named ${only}`); return 2; }
  const out = resolve(arg(argv, '--out') ?? 'screen-check-out');
  mkdirSync(out, { recursive: true });
  const exceptions = set.exceptions ?? [];
  for (const x of exceptions) log(`exception: ${x.case}, ${x.element}, ${x.property} -- ${x.reason}`);
  let baseUrl = arg(argv, '--base-url');
  let stop = () => undefined;
  let browser;
  try {
    if (!baseUrl) {
      baseUrl = 'http://127.0.0.1:4178';
      stop = await startServer(resolve(arg(argv, '--app-dir') ?? '.'), set.env ?? {}, 4178);
    }
    browser = await chromium.launch();
    let worst = 0;
    for (const c of cases) {
      let spec;
      try { spec = JSON.parse(readFileSync(join(specDir, `${c.spec ?? c.key}.json`), 'utf8')); } catch (e) {
        log(`${c.key}: cannot run: spec unreadable (${e.message})`); worst = 2; continue;
      }
      const r = await runCase(browser, c, spec, { baseUrl, out, exceptions });
      if (r.status === 2) log(`${c.key}: cannot run: ${r.reason}`);
      for (const d of r.diffs) log(formatDiff(d));
      log(`${c.key}: ${r.status === 0 ? 'match' : r.status === 1 ? `${r.diffs.length} differences` : 'NOT CHECKED'}${r.excepted.length ? ` (${r.excepted.length} excepted)` : ''}${r.layout ? ` (${r.layout} textless layout boxes not compared)` : ''}`);
      worst = Math.max(worst, r.status);
    }
    log(`screenshots: ${out}`);
    return worst;
  } catch (e) {
    log(`cannot run: ${e.message}`);
    return 2;
  } finally {
    await browser?.close();
    stop();
  }
}

/** A matching page passes, a planted difference fails, an unreachable case exits 2. */
async function selfTest(chromium, log) {
  const page = (colour) => `<body style="margin:0;font:16px sans-serif"><h1 style="margin:0;color:${colour}">Hello</h1><button>Go</button></body>`;
  const browser = await chromium.launch();
  try {
    const shot = await browser.newPage({ viewport: VIEWPORT });
    await shot.setContent(page('rgb(0, 0, 0)'));
    const spec = { elements: (await shot.evaluate(collect)).filter((e) => e.text) };
    const run = (html, reach) => runCase(browser, { key: 'self', noFake: true, steps: [{ html }], reach, settle: 0 }, spec, { reachTimeout: 1500 });
    const results = [
      ['matching page passes', (await run(page('rgb(0, 0, 0)'), 'Hello')).status, 0],
      ['planted colour difference fails', (await run(page('rgb(200, 0, 0)'), 'Hello')).status, 1],
      ['unreachable case exits 2', (await run(page('rgb(0, 0, 0)'), 'Nowhere')).status, 2],
    ];
    for (const [name, got, want] of results) log(`self-test: ${name}: ${got === want ? 'ok' : `FAILED (exit ${got}, want ${want})`}`);
    return results.every(([, got, want]) => got === want) ? 0 : 1;
  } finally {
    await browser.close();
  }
}

if (isEntryPoint(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(`cannot run: ${e.stack ?? e}`); process.exit(2); });
}
