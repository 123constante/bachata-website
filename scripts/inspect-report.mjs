// Inspector report builder: turns findings.ndjson run(s) into one ranked report.
// PROOF RULE: a finding is "confirmed" only when it shows in BOTH runs.
import { readFileSync, writeFileSync } from 'node:fs';
import { isEntryPoint } from './lib/entry-point.mjs';

export function parseRows(text) {
  const rows = [];
  const lines = String(text ?? '').split(/\r?\n/);
  let last = lines.length - 1;
  while (last >= 0 && !lines[last].trim()) last -= 1;
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    try { rows.push(JSON.parse(line)); } catch (e) {
      if (i === last) return; // cut-off final write
      throw new Error(`findings line ${i + 1}: bad JSON (${e.message})`);
    }
  });
  return rows;
}

const pathOf = (url) => { try { return new URL(url, 'http://x').pathname; } catch { return String(url ?? ''); } };
export const keyOf = (r) => (r.finding?.rule === 'note'
  ? `note|${r.finding?.detail ?? ''}|${pathOf(r.url)}`
  : `${r.finding?.rule}|${r.finding?.sig}|${pathOf(r.url)}`);

export function dedupe(rows) {
  const map = new Map();
  for (const r of rows) {
    const k = keyOf(r);
    let f = map.get(k);
    if (!f) {
      f = { key: k, rule: r.finding?.rule, sig: r.finding?.sig, path: pathOf(r.url), steps: [], screenshot: r.screenshot ?? null, detail: r.finding?.detail ?? '', count: 0 };
      map.set(k, f);
    }
    if (typeof r.step === 'number') {
      if (!f.steps.includes(r.step)) { f.steps.push(r.step); f.count += 1; }
    } else f.count += 1;
    if (!f.screenshot && r.screenshot) f.screenshot = r.screenshot;
  }
  for (const f of map.values()) f.steps.sort((a, b) => a - b);
  return [...map.values()];
}

export function classify(f) {
  const rule = f.rule;
  if (rule === 'overflow') return { impact: 'blocks-sale', why: 'The page scrolls sideways on a phone, so buttons can be pushed off screen and a buyer cannot finish.' };
  if (rule === 'note') {
    const m = /(\d+)\s*\/\s*(\d+)/.exec(f.detail ?? '');
    if (m && Number(m[1]) < Number(m[2])) return { impact: 'blocks-sale', why: 'Typed input is lost, so the organiser has to retype it and may give up before publishing.' };
    return { impact: 'cosmetic', why: 'Informational note; no buyer is blocked.' };
  }
  if (rule === 'dangling-control-ref') return { impact: 'confusing', why: 'The copy points at a button that is not on screen, so people stall looking for it.' };
  if (rule === 'disabled-no-reason') return { impact: 'confusing', why: 'A button is greyed out with no explanation, so people do not know what to fix to continue.' };
  if (rule === 'axe') return { impact: 'confusing', why: 'An accessibility fault makes the control hard to read or use for some people.' };
  if (rule === 'tap-target') return { impact: 'confusing', why: 'The control is too small to hit reliably with a thumb, so taps miss and people give up.' };
  return { impact: 'cosmetic', why: 'Looks off but does not stop a sale.' };
}

const RANK = { 'blocks-sale': 0, confusing: 1, cosmetic: 2 };
const sortF = (a, b) => RANK[a.impact] - RANK[b.impact] || b.count - a.count;

export function build(run1Rows, run2Rows) {
  const d1 = dedupe(run1Rows ?? []);
  const d2 = run2Rows ? dedupe(run2Rows) : null;
  const keys2 = d2 ? new Set(d2.map((f) => f.key)) : new Set();
  const confirmed = [], maybe = [], notes = [];
  for (const f of d1) {
    const g = { ...f, ...classify(f) };
    if (f.rule === 'note') { notes.push(g); continue; }
    (d2 && keys2.has(f.key) ? confirmed : maybe).push(g);
  }
  if (d2) {
    const keys1 = new Set(d1.map((f) => f.key));
    for (const f of d2) {
      if (keys1.has(f.key)) continue;
      (f.rule === 'note' ? notes : maybe).push({ ...f, ...classify(f) });
    }
  }
  confirmed.sort(sortF); maybe.sort(sortF); notes.sort(sortF);
  return { top: confirmed[0] ?? null, confirmed, maybe, notes };
}

const mask = (t) => String(t ?? '').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]');
const line = (f) => `- [${f.impact}] ${f.rule} at ${f.path} (steps ${f.steps.join(', ') || 'n/a'}; seen ${f.count}x; screenshot ${f.screenshot ?? 'none'}): ${mask(f.detail)} -- ${f.why}`;

export function renderMarkdown(report) {
  const out = [];
  out.push(report.top ? `Top fix: ${report.top.rule} at ${report.top.path} -- ${report.top.why}` : 'No confirmed finding');
  const lost = report.notes.find((n) => n.impact === 'blocks-sale');
  if (lost) out.push(`Typed input lost: ${lost.path}`);
  out.push('', '## Confirmed', ...(report.confirmed.length ? report.confirmed.map(line) : ['- none']));
  out.push('', '## Maybe (seen in one run only)', ...(report.maybe.length ? report.maybe.map(line) : ['- none']));
  if (report.notes.length) out.push('', '## Notes', ...report.notes.map(line));
  return out.join('\n') + '\n';
}

if (isEntryPoint(import.meta.url)) {
  const args = process.argv.slice(2);
  const oi = args.indexOf('--out');
  const outPath = oi >= 0 ? args.splice(oi, 2)[1] : null;
  if (!args.length) { console.error('usage: inspect-report.mjs <run1.ndjson> [run2.ndjson] [--out report.json]'); process.exit(2); }
  try {
    const report = build(parseRows(readFileSync(args[0], 'utf8')), args[1] ? parseRows(readFileSync(args[1], 'utf8')) : undefined);
    if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 2));
    process.stdout.write(renderMarkdown(report));
  } catch (e) { console.error(e.message); process.exit(1); }
}
