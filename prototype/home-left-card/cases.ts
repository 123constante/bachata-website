// Made-up data only.
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { CardTicket, CardView } from '@/modules/dancer-app/screens/tickets/model';
import type { Night } from '@/modules/dancer-app/screens/nights/nightsModel';
import type { ThingsLeft } from '@/modules/dancer-app/screens/tickets/useThingsLeft';

const ticket: CardTicket = { ticketId: 't1', typeName: 'Classes + Party', qrToken: 'made-up', shortCode: 'EXA123', checkedIn: false, eventTitle: 'Bachata Lounge', eventDate: '2099-12-05' } as CardTicket;
const past = (i: number): Night => ({ occurrenceId: `p${i}`, seriesId: `s${i}`, name: 'Bachata Lounge', date: `2026-11-${String(28 - i * 3).padStart(2, '0')}`, venue: 'Example Bar, London', when: null, status: 'ended', href: null, past: true, listed: true });

export type Case = { label: string; view: CardView; left: ThingsLeft | null; past: Night[]; noPhoto?: boolean };
const TICKET: CardView = { kind: 'tickets', tickets: [ticket] };
const NONE: CardView = { kind: 'none' };
export const CASES: Case[] = [
  { label: 'Has a ticket, 2 things left', view: TICKET, left: { kind: 'box', left: 2, next: 'What is your WhatsApp?' }, past: [past(0), past(1)] },
  { label: 'No ticket, been before, 1 thing left', view: NONE, left: { kind: 'box', left: 1, next: 'What is your WhatsApp?' }, past: [0, 1, 2, 3, 4].map(past) },
  { label: 'Brand new, 5 things left', view: NONE, left: { kind: 'box', left: 5, next: 'Do you lead or follow?' }, past: [], noPhoto: true },
  { label: 'Has a ticket, only photo left', view: TICKET, left: { kind: 'photo' }, past: [past(0)], noPhoto: true },
  { label: 'Has a ticket, nothing left (same as today)', view: TICKET, left: null, past: [past(0)] },
];
export const PROFILE = makeProfile({ first_name: 'Ana', dance_role: 'Follower', based_city_id: CITY_LONDON.id });
export const current = { c: CASES[0] };
