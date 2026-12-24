// Prototype only. Made-up data; nothing is sent anywhere.
import type { ReadResult } from '@/modules/organiser/p3/events/raffle/raffleModel';

export const state: { startLocal: string; title: string; venue: string } = { startLocal: '2027-01-05T20:00', title: 'Tuesday Bachata Social', venue: 'The Salsa Room, Soho' };

const flyer = (word: string, bg: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="${bg}"/><text x="300" y="380" font-family="Arial" font-size="64" font-weight="800" fill="#fff" text-anchor="middle">${word}</text><text x="300" y="440" font-family="Arial" font-size="28" fill="#fff" text-anchor="middle">made-up flyer</text></svg>`)}`;
export const FLYER = flyer('BACHATA', '#8a2a4a');

export const useAuth = () => ({ user: { id: 'made-up-user' } });
export const useMyDancerEdit = () => ({ data: { first_name: 'Ana', avatar_url: null } });
export const rpcLoose = async () => ({ data: { wins: [{ state: 'locked', qr_token: 'made-up-token-made-up-token-made-up-1', night: { title: state.title, start_local: state.startLocal, venue_name: state.venue, poster_url: state.startLocal.startsWith('2027-01-10') ? flyer('SUNDAYS', '#1f5f7a') : FLYER } }] }, error: null });

export const OPEN_NIGHTS = [
  { occurrenceId: 'n1', title: 'Tuesday Bachata Social', startLocal: '2027-01-12T20:00', venueName: 'The Salsa Room, Soho', posterUrl: FLYER, publicEventId: null },
  { occurrenceId: 'n2', title: 'Sensual Sundays', startLocal: '2027-01-10T18:00', venueName: 'Club Aquarium, Old Street', posterUrl: flyer('SUNDAYS', '#1f5f7a'), publicEventId: null },
  { occurrenceId: 'n3', title: 'Friday Fiesta', startLocal: '2027-01-15T21:00', venueName: 'La Pista, Camden', posterUrl: flyer('FIESTA', '#8a5a12'), publicEventId: null },
];

export const raffleNightsQueryKey = (id: string) => ['made-up-raffle-nights', id] as const;
export const fetchRaffleNights = async (id: string): Promise<ReadResult> => ({
  kind: 'ok',
  read: { nights: [{ occurrenceId: 'past', chip: id === 'cancelled' ? 'cancelled' : 'drawn', winner: { firstName: 'Ana' } }] },
} as unknown as ReadResult);
export const fetchNightCount = async () => ({ cameIn: 41, ticketsSold: 58 });

const nothing = async () => ({ data: null, error: null });
export const supabase = {
  rpc: nothing,
  auth: { getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: nothing }) }) }),
};
export const getSupabase = async () => supabase;
