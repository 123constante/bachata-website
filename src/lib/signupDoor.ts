import { flags } from '@/lib/featureFlags';

/**
 * The way in, named at the moment a sign-in code is asked for (the daily email counts new accounts by it).
 * A label only: never used for access. The server keeps it for a NEW account and ignores it for an existing one.
 */
export const SIGNUP_DOORS = [
  'auth_page', 'popup_going', 'popup_fest', 'popup_level', 'popup_meet', 'popup_partner', 'popup_who', 'my_tickets',
  'ticket_buy', 'ticket_link', 'door_invite', 'ambassador_link', 'class_invite', 'teacher_claim', 'claim_anyone', 'person_link',
  'teacher_link_claim', 'teach', 'organiser_invite', 'organiser_claim', 'organiser_setup', 'organiser_public_claim', 'add_course',
] as const;

export type SignupDoor = (typeof SIGNUP_DOORS)[number];

/** The send's `options.data` with the door added to what is there. Switch off: `data` as given, so the send is as before. */
export const signupDoorData = (door: SignupDoor, data?: Record<string, unknown>): Record<string, unknown> | undefined =>
  (flags.signupDoor ? { ...data, signup_door: door } : data);
