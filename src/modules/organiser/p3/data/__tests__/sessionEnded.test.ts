import { describe, expect, it } from 'vitest';
import { isSessionEndedError } from '../sessionEnded';
import { deleteDraftErrorOf } from '../deleteDraft';
import { CLOSED_COPY, FAIL_COPY, NO_REPLY_COPY, resendFailure } from '../../v2/ClassInvites';
import { thrownCopy, SIGNED_OUT, NETWORK } from '../../tickets/promo/promoModel';

const ENDED = 'Your sign-in ended. Sign in again.';
// [error, signed out?] -- the shapes a signed-out phone and a signed-in refusal really get (prod read 2026-12-22).
const CASES: Array<[string, unknown, boolean]> = [
  ['anon EXECUTE refused', { code: '42501', message: 'permission denied for function organiser_delete_draft_v1' }, true],
  ['PostgREST JWT', { code: 'PGRST301', message: 'JWSError' }, true],
  ['JWT expired', { code: 'PGRST303', message: 'JWT expired' }, true],
  ['authentication_required', { code: 'P0001', message: 'authentication_required' }, true],
  ['permission_denied: authentication_required', { code: '42501', message: 'permission_denied: authentication_required' }, true],
  ['not signed in words', { message: 'You are not signed in' }, true],
  ['RPC not_signed_in', { code: 'P0001', message: 'not_signed_in: sign in to delete a draft' }, true],
  ['non-owner (P0001)', { code: 'P0001', message: 'permission_denied: only an owner of this event can delete its draft' }, false],
  ['non-owner (42501)', { code: '42501', message: 'permission_denied: only an owner of this event can delete its draft' }, false],
  ['invite closed', { code: 'P0001', message: 'permission_denied: invite_closed' }, false],
  ['network', new TypeError('Failed to fetch'), false],
  ['null', null, false],
];

describe('isSessionEndedError: one check for Delete, Resend and promo codes', () => {
  it.each(CASES)('%s', (_n, e, out) => { expect(isSessionEndedError(e)).toBe(out); });
});

describe('Delete words', () => {
  it('42501 "permission denied for function": sign-in-ended words, no refresh, no retry', () => {
    expect(deleteDraftErrorOf({ code: '42501', message: 'permission denied for function organiser_delete_draft_v1' })).toEqual({ ok: false, message: ENDED, refresh: false, retry: false });
  });
  it('PGRST301 / JWT expired: sign-in-ended words', () => {
    expect(deleteDraftErrorOf({ code: 'PGRST301', message: 'x' }).message).toBe(ENDED);
    expect(deleteDraftErrorOf({ message: 'JWT expired' }).message).toBe(ENDED);
  });
  it('a signed-in non-owner keeps the owner-only words, even with 42501', () => {
    expect(deleteDraftErrorOf({ code: 'P0001', message: 'permission_denied: only an owner of this event can delete its draft' }).message).toBe('Only the owner can delete a draft.');
    expect(deleteDraftErrorOf({ code: '42501', message: 'permission_denied: only an owner' }).message).toBe('Only the owner can delete a draft.');
  });
});

describe('Resend words', () => {
  it.each([
    ['signed out', { code: '42501', message: 'permission denied for function organiser_class_invite_resend_v1' }, ENDED, false],
    ['closed', { code: 'P0001', message: 'permission_denied: invite_closed' }, CLOSED_COPY, true],
    ['offline', new TypeError('Failed to fetch'), NO_REPLY_COPY, false],
    ['time limit', new Error('timeout'), NO_REPLY_COPY, false],
    ['not a member', { code: 'P0001', message: 'permission_denied: not_found_or_not_member' }, FAIL_COPY, false],
  ])('%s', (_n, e, text, closed) => { expect(resendFailure(e)).toEqual({ text, closed }); });
  it('no-reply words are exact', () => { expect(NO_REPLY_COPY).toBe('No reply. The old link may have stopped working. Tap Resend again.'); });
});

describe('promo codes still use the same check (moved, not copied)', () => {
  it('signed out and network', () => {
    expect(thrownCopy({ code: '42501', message: 'permission denied for function x' })).toBe(SIGNED_OUT);
    expect(thrownCopy({ code: 'PGRST301', message: 'x' })).toBe(SIGNED_OUT);
    expect(thrownCopy(new TypeError('Failed to fetch'))).toBe(NETWORK);
  });
});
