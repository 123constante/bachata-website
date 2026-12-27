// MOCKUP ONLY: made-up data, one state per ?case=.
import { DOOR_JOIN_COPY as C } from '@/modules/organiser/p3/door/join/doorJoinModel';
import type { CheckIn, DoorResult } from '@/modules/organiser/p3/door/model';
import type { TicketLinkState } from '@/modules/ticket-link/TicketLinkView';

const ticket = { eventName: 'Tuesday Bachata Social', night: 'Tue 29 December', ticketType: 'Door and class', buyer: 'Alex' };
const checkIn = { quantity: 1, first_name: 'Alex', ticket_type_name: 'Door and class', checked_in_at: '2026-12-29T21:14:00Z', checked_in_by_first_name: 'Sam' } as unknown as CheckIn;
const words = { title: 'Sign in to check tickets.', why: 'After you sign in you come straight back to this ticket.' };
const door = (id: string, eventName: string) => ({ id, eventName, night: 'Tue 29 December' });
const result = (r: DoorResult, c: CheckIn | null = checkIn): TicketLinkState => ({ kind: 'result', result: r, checkIn: c, doorPath: '/door/made-up' });

export const CASES: Record<string, [string, TicketLinkState]> = {
  ready: ['1 Staff: ready', { kind: 'staff', doorPath: '/door/made-up', ticket }],
  'ready-noname': ['2 Staff: no name', { kind: 'staff', doorPath: '/door/made-up', ticket: { ...ticket, buyer: null } }],
  already: ['3 Staff: already in', { kind: 'staff', doorPath: '/door/made-up', ticket, already: { at: '21:14' } }],
  'not-yet': ['4 Staff: not open yet', { kind: 'staff', doorPath: '/door/made-up', ticket: { ...ticket, night: 'Fri 1 January' }, notYet: true }],
  'other-night': ['5 Staff: another night', { kind: 'staff', doorPath: '/door/made-up', ticket: { ...ticket, night: 'Tue 5 January' }, otherNight: true }],
  checking: ['6 Staff: checking', { kind: 'staff', doorPath: '/door/made-up', ticket, checking: true }],
  'helper-one': ['7 Helper: one door', { kind: 'helper', doors: [door('a', ticket.eventName)] }],
  'helper-two': ['8 Helper: two doors', { kind: 'helper', doors: [door('a', ticket.eventName), door('b', 'Sensual Sundays')] }],
  'helper-none': ['9 Helper: no open door', { kind: 'helper', doors: [] }],
  'public-out': ['10 Signed out', { kind: 'public', signedIn: false, signInWords: words }],
  'public-out-doorsoff': ['11 Signed out, sign-in switch off', { kind: 'public', signedIn: false, signInWords: { title: C.signedOut, why: 'After you sign in you come straight back to this ticket.' } }],
  'public-in': ['12 Signed in, not your event', { kind: 'public', signedIn: true, signInWords: words }],
  'let-in': ['13 Result: let in (organiser)', { kind: 'result', result: 'ok', checkIn, doorPath: '/door/made-up', canUndo: true }],
  used: ['14 Result: already in', result('already_in')],
  'not-valid': ['15 Result: not valid', result('not_valid')],
  'wrong-night': ['16 Result: wrong night', result('wrong_night')],
  'no-signal': ['17 Result: no signal', result('no_signal', null)],
  'cannot-check': ['18 Result: cannot check', result('not_allowed', null)],
  loading: ['19 Loading', { kind: 'loading' }],
  'load-error': ['20 Could not load', { kind: 'load_error' }],
};
