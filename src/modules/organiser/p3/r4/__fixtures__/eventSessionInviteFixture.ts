import type { QueryClient } from '@tanstack/react-query';
import { browseQueryKey, pickerQueryKey, type PickerRow } from '../../../dates/peoplePicker';
import { teacherListQueryKey } from '../../../dates/teacherList';
import { classInvitesKey, type ClassInvite } from '../../v2/ClassInvites';
import { seedSession, type SessionCtx } from './eventSessionFixture';

/**
 * Data for the ev-s-* cases of the people picker, the invite sheet and the "Send this to" message (docs/briefs/ev-sessions-fixtures-b-frames.md).
 * Same page and the same night as the ev-s-* session cases (Bachata Fridays, Fri 11 Dec): the taps in eventSessionTaps.json bring up the frame.
 * Reads the screens make are seeded (the teacher list, the two searches "so" and "Zed"); the writes (make an invite, resend, claim link) are answered by
 * inviteRpc, and the invite list after a make is served with the new invite in it. Failure frames get the error the app already maps to its line. Nothing reaches a network.
 *
 * Not covered:
 * - ev-s-invite-oneoff: the app offers an invite only on a teacher group; a one-off party's DJs have none, so "Invited" under a DJ cannot show.
 * Words the app draws differently from the frames are listed in the commit body.
 */
export const INVITE_CASES = [
  'ev-s-claim-message', 'ev-s-invite', 'ev-s-invite-blank', 'ev-s-invite-copied', 'ev-s-invite-fail', 'ev-s-invite-full', 'ev-s-invite-message',
  'ev-s-invite-oneoff', 'ev-s-invited-row', 'ev-s-person-removed', 'ev-s-picker', 'ev-s-picker-dj', 'ev-s-picker-noresult', 'ev-s-picker-picked',
  'ev-s-picker-results', 'ev-s-resend-fail', 'ev-s-resend-message',
] as const;
export type InviteCase = (typeof INVITE_CASES)[number];
export const isInviteCase = (c: string): c is InviteCase => (INVITE_CASES as readonly string[]).includes(c);
/** The cases with no working way to show their frame (see above): the page and the taps file still list them, the test checks they stay uncovered. */
export const NOT_COVERED: readonly InviteCase[] = ['ev-s-invite-oneoff'];

/** The cases on the Improvers class (the second session): Sofia not claimed, James with an expired invite and not a stored person. */
const onImprovers = (c: InviteCase) => c === 'ev-s-claim-message' || c === 'ev-s-resend-message' || c === 'ev-s-resend-fail';

const row = (id: string, name: string): PickerRow => ({ id, name, sublabel: '', avatarUrl: null });
const SOFIA = row('fx-p-sofia', 'Sofia');
const JAMES = row('fx-p-james', 'James');

/** Seeds one case's reads on top of the session cases' base (the night, its invites and Sofia's "Not claimed" are the existing ones). */
export function seedInvite(qc: QueryClient, c: InviteCase, ctx: SessionCtx) {
  seedSession(qc, onImprovers(c) ? 'ev-s-edit-class-invites' : 'ev-s-edit-class', ctx);
  // The picker with nothing typed: every teacher, A to Z (organiserPickerList). Ana and Marco are on the Beginners class, so they are not offered.
  qc.setQueryData(teacherListQueryKey, [JAMES, SOFIA]);
  qc.setQueryData(pickerQueryKey('teaching', 'so'), [SOFIA]);
  qc.setQueryData(pickerQueryKey('teaching', 'Zed'), []);
  // The DJ picker with nothing typed lists DJs (browse), A to Z.
  qc.setQueryData(browseQueryKey('djing'), [row('fx-p-dj-leo', 'DJ Leo'), row('fx-p-mia', 'DJ Mia'), row('fx-p-sam', 'DJ Sam')]);
}

export interface InviteRpcState { invited: string | null }
export const newInviteState = (): InviteRpcState => ({ invited: null });

const ok = (data: unknown) => ({ data, error: null });
const fail = (message: string) => ({ data: null, error: { message, code: 'P0001' } });
const LINK = (token: string) => ({ invite_id: `fx-inv-${token}`, token, expires_at: '2027-01-01T00:00:00Z' });

/** Local answer to the invite writes and to the invite list after one. Null for anything else (the stub's default applies). */
export function inviteRpc(c: InviteCase, fn: string, args: unknown, state: InviteRpcState, qc: QueryClient): { data: unknown; error: unknown } | null {
  if (fn === 'organiser_class_invite_create_v1') {
    // The app maps a message with "20" / "too many" to the cap line and any other to "Couldn't make the link".
    if (c === 'ev-s-invite-full') return fail('too many open invites (20)');
    if (c === 'ev-s-invite-fail') return fail('link_failed');
    state.invited = String((args as { p_name?: string })?.p_name ?? '');
    return ok(LINK('zed'));
  }
  if (fn === 'organiser_class_invite_resend_v1') return c === 'ev-s-resend-fail' ? fail('link_failed') : ok(LINK('james'));
  if (fn === 'organiser_teacher_claim_link_v1') return ok({ link_id: 'fx-claim-1', token: 'sofia', expires_at: null, display_name: 'Sofia' });
  if (fn === 'organiser_class_invite_list_v1' && state.invited) {
    const occ = String((args as { p_occurrence_id?: string })?.p_occurrence_id ?? '');
    const base = (qc.getQueryData<ClassInvite[]>(classInvitesKey(occ)) ?? []).filter((i) => i.invite_id !== 'fx-inv-zed');
    return ok([...base, { invite_id: 'fx-inv-zed', display_name: state.invited, program_item_id: 'fx-it-beg', added_session_id: null, forward: false, made_on_date: '2026-12-11', last_sent_at: '2026-12-11T12:00:00Z', expires_at: '2027-01-01T00:00:00Z', status: 'open' }]);
  }
  return null;
}
