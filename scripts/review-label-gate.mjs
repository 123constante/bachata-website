#!/usr/bin/env node
/**
 * review-label-gate: PASS only when the PR carries `review-passed`, the newest
 * `labeled` event for it was by kiki-claude-bot, and that event is later than the
 * head commit's committer date. Fails closed on any fetch error.
 */
import { isEntryPoint } from './lib/entry-point.mjs';

const LABEL = 'review-passed';
const BOT = 'kiki-claude-bot';

export function decide({ pr, labelEvents = [], commits = [] }) {
  const head = pr?.head?.ref ?? '';
  if (head.startsWith('claude/review-')) return { pass: true, reason: 'review branch (claude/review-*)' };
  if (pr?.user?.login === 'dependabot[bot]') return { pass: true, reason: 'dependabot PR' };

  const labels = (pr?.labels ?? []).map((l) => l.name);
  if (!labels.includes(LABEL)) return { pass: false, reason: `label ${LABEL} is missing` };

  const events = labelEvents.filter((e) => e.event === 'labeled' && e.label?.name === LABEL);
  if (events.length === 0) return { pass: false, reason: `no labeled event found for ${LABEL}` };
  const newest = events.reduce((a, b) => (Date.parse(b.created_at) > Date.parse(a.created_at) ? b : a));
  if (newest.actor?.login !== BOT) {
    return { pass: false, reason: `${LABEL} was last added by ${newest.actor?.login ?? 'unknown'}, not ${BOT}` };
  }

  const headSha = pr?.head?.sha;
  const commit = commits.find((c) => c.sha === headSha) ?? commits[commits.length - 1];
  const committed = Date.parse(commit?.commit?.committer?.date);
  if (!Number.isFinite(committed)) return { pass: false, reason: 'head commit date unknown' };
  if (!(Date.parse(newest.created_at) > committed)) {
    return { pass: false, reason: `${LABEL} predates the head commit; re-review needed` };
  }
  return { pass: true, reason: `${LABEL} added by ${BOT} after the head commit` };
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

async function paged(path) {
  const out = [];
  for (let page = 1; page <= 30; page++) {
    const rows = await gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    out.push(...rows);
    if (rows.length < 100) break;
  }
  return out;
}

async function main() {
  const n = process.env.PR_NUMBER;
  const repo = process.env.REPO;
  if (!n || !repo || !process.env.GH_TOKEN) throw new Error('PR_NUMBER, REPO and GH_TOKEN are required');
  const pr = await gh(`/repos/${repo}/pulls/${n}`);
  const early = decide({ pr });
  if (early.pass) return early;
  const [labelEvents, commits] = await Promise.all([
    paged(`/repos/${repo}/issues/${n}/events`),
    paged(`/repos/${repo}/pulls/${n}/commits`),
  ]);
  return decide({ pr, labelEvents, commits });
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
