// Mockup only: the real week picker asks './partyWeekApi' for its reads; the drawing's build points that here.
import { CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { addDaysToKey } from '@/lib/londonDate';
import type { PartyWeek } from '@/modules/dancer-app/screens/nights/partyWeekApi';
import { CHAT_ID, CITY, NEED, TODAY } from '../party-meetup/data';
import { getScene, join } from './store';

export * from '@/modules/dancer-app/screens/nights/partyWeekApi';

export const fetchPartyWeek = async (): Promise<PartyWeek> => {
  const s = getScene();
  const state = s.mine === 'joined' ? 'in' : s.mine;
  return {
    hidden: false, today: TODAY,
    days: Array.from({ length: 7 }, (_, i) => (i === 0
      ? { date: TODAY, state, cityId: CITY_LONDON.id, cityName: CITY, chatId: s.mine === 'none' ? null : CHAT_ID, closesAt: null, joined: s.joined, chatExists: s.joined >= NEED }
      : { date: addDaysToKey(TODAY, i), state: 'none' as const, cityId: null, cityName: null, chatId: null, closesAt: null, joined: null, chatExists: false })),
  } as PartyWeek;
};
export const joinPartyDate = async () => { join(); return { ok: true, error: null }; };
