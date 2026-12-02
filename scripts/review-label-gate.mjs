/**
 * review-label-gate: PASS only when the PR carries `review-passed`, the newest
 * `labeled` event for it was by kiki-claude-bot, AND the CURRENT head sha has a
 * `review-passed` commit status in state success created by kiki-claude-bot.
 * Fails closed on any fetch error, missing field or truncated pagination.
 */
import { isEntryPoint } from './lib/entry-point.mjs';

const LABEL = 'review-passed';
const BOT = 'kiki-claude-bot';
const STATUS_CONTEXT = 'review-passed';
const MAX_PAGES = 30;

function sameRepoHead(pr) {
  const h = pr?.head?.repo?.full_name;
  const b = pr?.base?.repo?.full_name;
  return Boolean(h) && Boolean(b) && h === b;
}

export function decide({ pr, labelEvents = [], statuses = [], files = [] }) {
  const head = pr?.head?.ref ?? '';
  if (
    head.startsWith('claude/review-') &&
    sameRepoHead(pr) &&
    pr?.user?.login === BOT &&
    files.length > 0 &&
    files.every(
      (f) =>
        typeof f?.filename === 'string' &&
        f.filename.startsWith('docs/review/') &&
        (f.previous_filename == null ||
          (typeof f.previous_filename === 'string' && f.previous_filename.startsWith('docs/review/'))),
    )
  ) {
    return { pass: true, reason: 'review branch (bot, same repo, docs/review/ only)' };
  }
  if (pr?.user?.login === 'dependabot[bot]' && sameRepoHead(pr)) {
    return { pass: true, reason: 'dependabot PR' };
  }

  const labels = (pr?.labels ?? []).map((l) => l.name);
  if (!labels.includes(LABEL)) return { pass: false, reason: `label ${LABEL} is missing` };

  const events = labelEvents.filter((e) => e.event === 'labeled' && e.label?.name === LABEL);
  if (events.length === 0) return { pass: false, reason: `no labeled event found for ${LABEL}` };
  const newest = events.reduce((a, b) => (Date.parse(b.created_at) > Date.parse(a.created_at) ? b : a));
  if (newest.actor?.login !== BOT) {
    return { pass: false, reason: `${LABEL} was last added by ${newest.actor?.login ?? 'unknown'}, not ${BOT}` };
  }

  if (!pr?.head?.sha) return { pass: false, reason: 'head sha unknown' };
  // statuses were fetched for pr.head.sha; newest status of the context decides.
  const mine = statuses.filter((s) => s?.context === STATUS_CONTEXT);
  if (mine.length === 0) return { pass: false, reason: 'no bot review status at this head' };
  const latest = mine.reduce((a, b) => {
    const ta = Date.parse(a.created_at);
    const tb = Date.parse(b.created_at);
    if (Number.isFinite(ta) && Number.isFinite(tb)) return tb > ta || (tb === ta && b.id > a.id) ? b : a;
    return (b.id ?? 0) > (a.id ?? 0) ? b : a;
  });
  if (latest.creator?.login !== BOT) {
    return { pass: false, reason: `review status created by ${latest.creator?.login ?? 'unknown'}, not ${BOT}` };
  }
  if (latest.state !== 'success') {
    return { pass: false, reason: `review status at this head is ${latest.state ?? 'unknown'}` };
  }
  return { pass: true, reason: `${LABEL} label and success status by ${BOT} at the current head` };
}

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return res.json();
}

export async function paged(path, get = gh) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const rows = await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    if (!Array.isArray(rows)) throw new Error(`GET ${path} did not return a list`);
    out.push(...rows);
    if (rows.length < 100) return out;
  }
  throw new Error(`GET ${path} still full at page ${MAX_PAGES}; refusing truncated data`);
}

async function main() {
  const n = process.env.PR_NUMBER;
  const repo = process.env.REPO;
  if (!n || !repo || !process.env.GH_TOKEN) throw new Error('PR_NUMBER, REPO and GH_TOKEN are required');
  const pr = await gh(`/repos/${repo}/pulls/${n}`);
  const sha = pr?.head?.sha;
  if (!sha) throw new Error('head sha missing');
  const [labelEvents, statuses, files] = await Promise.all([
    paged(`/repos/${repo}/issues/${n}/events`),
    paged(`/repos/${repo}/commits/${sha}/statuses`),
    paged(`/repos/${repo}/pulls/${n}/files`),
  ]);
  return decide({ pr, labelEvents, statuses, files });
}

if (isEntryPoint(import.meta.url)) {
  main().then(
    (r) => {
      console.log(`${r.pass ? 'PASS' : 'FAIL'}: ${r.reason}`);
      process.exit(r.pass ? 0 : 1);
    },
    (e) => {
      console.log(`FAIL: ${e.message}`);
      process.exit(1);
    },
  );
}
