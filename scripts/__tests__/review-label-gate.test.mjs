// Run with: node --test scripts/__tests__/review-label-gate.test.mjs
// (vitest's include globs do not cover scripts/, so this uses node:test.)
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../review-label-gate.mjs';

const SHA = 'abc';
const pr = (over = {}) => ({
  head: { ref: 'claude/x', sha: SHA },
  user: { login: 'someone' },
  labels: [{ name: 'review-passed' }],
  ...over,
});
const commits = [{ sha: SHA, commit: { committer: { date: '2026-12-01T10:00:00Z' } } }];
const ev = (actor, at, event = 'labeled') => ({ event, label: { name: 'review-passed' }, actor: { login: actor }, created_at: at });

describe('review-label-gate decide', () => {
  it('passes: bot label after commit', () => {
    assert.equal(decide({ pr: pr(), labelEvents: [ev('kiki-claude-bot', '2026-12-01T11:00:00Z')], commits }).pass, true);
  });
  it('fails: label before commit', () => {
    const r = decide({ pr: pr(), labelEvents: [ev('kiki-claude-bot', '2026-12-01T09:00:00Z')], commits });
    assert.equal(r.pass, false);
    assert.match(r.reason, /predates/);
  });
  it('fails: label by another actor', () => {
    assert.equal(decide({ pr: pr(), labelEvents: [ev('someone', '2026-12-01T11:00:00Z')], commits }).pass, false);
  });
  it('fails: no label', () => {
    assert.equal(decide({ pr: pr({ labels: [] }), labelEvents: [], commits }).pass, false);
  });
  it('passes: review branch', () => {
    assert.equal(decide({ pr: pr({ head: { ref: 'claude/review-1', sha: SHA }, labels: [] }) }).pass, true);
  });
  it('passes: dependabot', () => {
    assert.equal(decide({ pr: pr({ user: { login: 'dependabot[bot]' }, labels: [] }) }).pass, true);
  });
  it('uses the newest labeled event after unlabel/relabel', () => {
    const labelEvents = [
      ev('kiki-claude-bot', '2026-12-01T11:00:00Z'),
      ev('kiki-claude-bot', '2026-12-01T11:30:00Z', 'unlabeled'),
      ev('someone', '2026-12-01T12:00:00Z'),
    ];
    assert.equal(decide({ pr: pr(), labelEvents, commits }).pass, false);
    const ok = [ev('someone', '2026-12-01T10:30:00Z'), ev('kiki-claude-bot', '2026-12-01T12:00:00Z')];
    assert.equal(decide({ pr: pr(), labelEvents: ok, commits }).pass, true);
  });
});
