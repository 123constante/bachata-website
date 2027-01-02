// Mockup only: the real week picker asks './partyChatApi' for its reads; the drawing's build points that here.
import { CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { CITY } from '../party-meetup/data';

export * from '@/modules/dancer-app/screens/nights/partyChatApi';

export const fetchPartyUnread = async () => ({ muted: false, unread: 0 });
export const fetchPartyUnreadBatched = fetchPartyUnread;
export const fetchActiveCities = async () => [{ id: CITY_LONDON.id, name: CITY }];
