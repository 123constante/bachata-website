import { flags } from '@/lib/featureFlags';

/**
 * The way in, named at the moment a sign-in code is asked for (the daily email counts new accounts by it).
 * A label only: never used for access. The server keeps it for a NEW account and ignores it for an existing one.
 */
export const SIGNUP_DOORS = [
  'auth_page', 'popup_going', 'popup_fest', 'popup_level', 'popup_meet', 'popup_partner', 'popup_who', 'my_tickets',
  'ticket_buy', 'ticket_link', 'door_invite', 'ambassador_link', 'class_invite', 'teacher_claim', 'claim_anyone',
  'teacher_link_claim', 'teach', 'organiser_invite', 'organiser_claim', 'organiser_setup', 'organiser_public_claim',
] as const;

export type SignupDoor = (typeof SIGNUP_DOORS)[number];

/** Spread into the send's `options.data`, after what is there. Empty with the switch off. */
export const signupDoorData = (door: SignupDoor): { signup_door?: SignupDoor } => (flags.signupDoor ? { signup_door: door } : {});
