import { describe, expect, it } from 'vitest';
import { accessLine, accessTurn, raisedReason } from '../accessWords';

const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
const CLOSED = 'This page is not open right now.';
/** Every refusal on the contract page (site job 2) for a request and a claim. */
const REQUEST: Record<string, string> = {
  organiser_id_required: FAIL, organiser_not_found: CLOSED, not_live: CLOSED, already_member: 'You already help run this page.', message_too_long: FAIL, message_invalid: FAIL,
  request_already_open: 'You already asked. We will email you when there is an answer.', declined_recently: 'We said no to this not long ago. Message us on WhatsApp.',
  request_limit_reached: 'You have too many requests open. Message us on WhatsApp.', signin_doorway_read_only: 'You signed in with a second email. Sign in with your main email, then try again.',
  brand_new: FAIL, unknown: FAIL, __proto__x: FAIL,
};
const CLAIM: Record<string, string> = {
  authentication_required: 'email', organiser_id_required: FAIL, organiser_not_found: 'photo', not_live: 'photo', organiser_already_claimed: 'managed', no_contact_email: 'who',
  mailbox_unproven: 'code', email_mismatch: 'who', signin_doorway_read_only: 'You signed in with a second email. Sign in with your main email, then try again.', brand_new: FAIL,
};
const shown = (t: ReturnType<typeof accessTurn>) => ('to' in t ? t.to : t.line);

describe('every refusal has a screen or a line', () => {
  it.each(Object.entries(REQUEST))('request %s', (reason, line) => {
    expect(accessLine(reason)).toBe(line);
    expect(shown(accessTurn('managed', reason))).toBe(line);
    expect(shown(accessTurn('who', reason))).toBe(reason === 'request_already_open' ? 'waiting' : line);
  });
  it.each(Object.entries(CLAIM))('claim %s', (message, to) => expect(shown(accessTurn('mine', raisedReason({ message })))).toBe(to));
  it('no reason reaches the prototype', () => { for (const r of ['__proto__', 'constructor', 'toString']) expect(accessLine(r)).toBe(FAIL); });
});

describe('raisedReason', () => {
  it.each([
    [{ message: 'permission denied for function x', code: '42501', status: 401 }, 'signed_out'], [{ message: 'permission denied for table y', code: '42501', status: 403 }, 'unknown'],
    [{ message: 'signin_doorway_read_only', code: '42501', status: 403 }, 'signin_doorway_read_only'], [{ message: 'TypeError: Failed to fetch' }, 'unknown'], [null, 'unknown'], [new Error('not_live'), 'not_live'],
  ])('%j is %s', (e, reason) => expect(raisedReason(e)).toBe(reason));
});
