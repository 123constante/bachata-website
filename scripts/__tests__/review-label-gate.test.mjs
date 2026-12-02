// Run with: node --test scripts/__tests__/review-label-gate.test.mjs
// (vitest's include globs do not cover scripts/, so this uses node:test.)
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decide, paged } from '../review-label-gate.mjs';

const SHA = 'abc';
const R = 'o/r';
const pr = (over = {}) => ({
  head: { ref: 'claude/x', sha: SHA, repo: { full_name: R } },
  base: { repo: { full_name: R } },
  user: { login: 'someone' },
  labels: [{ name: 'review-passed' }],
  ...over,
});
const ev = (actor, at, event = 'labeled') => ({ event, label: { name: 'review-passed' }, actor: { login: actor }, created_at: at });
const st = (over = {}) => ({ id: 1, context: 'review-passed', state: 'success', creator: { login: 'kiki-claude-bot' }, created_at: '2026-12-01T11:00:00Z', ...over });
const okEvents = [ev('kiki-claude-bot', '2026-12-01T11:00:00Z')];
const reviewPr = (over = {}) => pr({ head: { ref: 'claude/review-1', sha: SHA, repo: { full_name: R } }, user: { login: 'kiki-claude-bot' }, labels: [], ...over });
const docFiles = [{ filename: 'docs/review/a.md' }, { filename: 'docs/review/b/c.md' }];

describe('review-label-gate decide', () => {
  it('passes: bot label and success status at head', () => {
    assert.equal(decide({ pr: pr(), labelEvents: okEvents, statuses: [st()] }).pass, true);
  });
  it('fails: label by another actor', () => {
    assert.equal(decide({ pr: pr(), labelEvents: [ev('someone', '2026-12-01T11:00:00Z')], statuses: [st()] }).pass, false);
  });
  it('fails: no label', () => {
    assert.equal(decide({ pr: pr({ labels: [] }), labelEvents: [], statuses: [st()] }).pass, false);
  });
  it('fails: label ok but no status at head', () => {
    const r = decide({ pr: pr(), labelEvents: okEvents, statuses: [] });
    assert.equal(r.pass, false);
    assert.match(r.reason, /no bot review status at this head/);
  });
  it('fails: status only on an OLD sha (none returned for current head)', () => {
    // statuses are fetched for the current head sha, so an old-sha status is an empty list
    assert.equal(decide({ pr: pr({ head: { ref: 'claude/x', sha: 'new', repo: { full_name: R } } }), labelEvents: okEvents, statuses: [] }).pass, false);
  });
  it('fails: status by non-bot creator', () => {
    assert.equal(decide({ pr: pr(), labelEvents: okEvents, statuses: [st({ creator: { login: 'someone' } })] }).pass, false);
  });
  it('fails: status state failure', () => {
    assert.equal(decide({ pr: pr(), labelEvents: okEvents, statuses: [st({ state: 'failure' })] }).pass, false);
  });
  it('newest status of the context decides', () => {
    const newerFail = [st(), st({ id: 2, state: 'failure', created_at: '2026-12-01T12:00:00Z' })];
    assert.equal(decide({ pr: pr(), labelEvents: okEvents, statuses: newerFail }).pass, false);
    const newerOk = [st({ state: 'failure' }), st({ id: 2, created_at: '2026-12-01T12:00:00Z' })];
    assert.equal(decide({ pr: pr(), labelEvents: okEvents, statuses: newerOk }).pass, true);
  });
  it('passes: genuine bot review branch touching docs/review only', () => {
    assert.equal(decide({ pr: reviewPr(), files: docFiles }).pass, true);
  });
  it('fails: spoofed claude/review-x from non-bot author', () => {
    assert.equal(decide({ pr: reviewPr({ user: { login: 'someone' } }), files: docFiles }).pass, false);
  });
  it('fails: review branch from a fork', () => {
    assert.equal(decide({ pr: reviewPr({ head: { ref: 'claude/review-1', sha: SHA, repo: { full_name: 'fork/r' } } }), files: docFiles }).pass, false);
  });
  it('fails: review branch touching a file outside docs/review/', () => {
    assert.equal(decide({ pr: reviewPr(), files: [...docFiles, { filename: 'src/x.ts' }] }).pass, false);
  });
  it('fails: rename from outside docs/review/ into docs/review/', () => {
    const files = [{ filename: 'docs/review/x.md', previous_filename: 'src/x.ts' }];
    assert.equal(decide({ pr: reviewPr(), files }).pass, false);
  });
  it('passes: rename with both paths under docs/review/', () => {
    const files = [{ filename: 'docs/review/y.md', previous_filename: 'docs/review/x.md' }];
    assert.equal(decide({ pr: reviewPr(), files }).pass, true);
  });
  it('fails: non-string previous_filename', () => {
    for (const bad of [123, {}, ['docs/review/x.md'], true]) {
      const files = [{ filename: 'docs/review/x.md', previous_filename: bad }];
      assert.equal(decide({ pr: reviewPr(), files }).pass, false);
    }
  });
  it('fails: review branch with no files', () => {
    assert.equal(decide({ pr: reviewPr(), files: [] }).pass, false);
  });
  it('passes: dependabot same repo; fails from fork', () => {
    assert.equal(decide({ pr: pr({ user: { login: 'dependabot[bot]' }, labels: [] }) }).pass, true);
    const fork = pr({ user: { login: 'dependabot[bot]' }, labels: [], head: { ref: 'x', sha: SHA, repo: { full_name: 'fork/r' } } });
    assert.equal(decide({ pr: fork }).pass, false);
  });
  it('uses the newest labeled event after unlabel/relabel', () => {
    const labelEvents = [
      ev('kiki-claude-bot', '2026-12-01T11:00:00Z'),
      ev('kiki-claude-bot', '2026-12-01T11:30:00Z', 'unlabeled'),
      ev('someone', '2026-12-01T12:00:00Z'),
    ];
    assert.equal(decide({ pr: pr(), labelEvents, statuses: [st()] }).pass, false);
    const ok = [ev('someone', '2026-12-01T10:30:00Z'), ev('kiki-claude-bot', '2026-12-01T12:00:00Z')];
    assert.equal(decide({ pr: pr(), labelEvents: ok, statuses: [st()] }).pass, true);
  });
});

describe('review-label-gate paged', () => {
  const full = Array.from({ length: 100 }, (_, i) => i);
  it('returns all rows across pages', async () => {
    let calls = 0;
    const rows = await paged('/x', async () => (++calls === 1 ? full : [1, 2]));
    assert.equal(rows.length, 102);
  });
  it('fails closed when page 30 is still full', async () => {
    await assert.rejects(() => paged('/x', async () => full), /refusing truncated/);
  });
  it('fails closed on fetch error', async () => {
    await assert.rejects(() => paged('/x', async () => { throw new Error('GET /x -> 500'); }), /500/);
  });
});
