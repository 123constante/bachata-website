// MOCKUP ONLY. Made-up answers for the database calls these screens make.
import { onRpc, onTable } from '../../shared/rpc';
import { PAGES } from './data';

const id = (n: number) => `00000000-0000-4000-9100-${String(n).padStart(12, '0')}`;
const today = new Date().toISOString().slice(0, 10);
const ids = (a: unknown): string[] => (a as { p_organiser_ids?: string[] } | undefined)?.p_organiser_ids ?? [];
const LIST = PAGES.slice(0, 12);

onRpc('admin_is_admin', () => true);
// The admin's own dancer profile is complete, so no 'dancer profile missing' banner.
onRpc('_my_dancer_profile_id_v1', () => id(1));
onTable('dancer_profiles', () => [{ first_name: 'Example', based_city_id: id(2), dance_role: 'Follower', avatar_url: 'https://example.invalid/me.jpg' }]);
onRpc('organiser_home_v1', () => ({ today, organisers: [] }));
onTable('organiser_profiles', () => LIST.map((p) => ({ id: p.id, name: p.name, lifecycle_status: p.live ? 'live' : 'draft' })));
onRpc('admin_organiser_ownership_batch_v1', (a) => ids(a).map((i) => ({ ok: true, data: { is_managed: i === PAGES[1].id } })));
onRpc('admin_organiser_invites_batch_v1', (a) => ids(a).map(() => ({ ok: true, data: [] })));
onRpc('check_invitee_duplicates_v1', () => ({ healthy: true, count: 0, pairs: [], not_linked_count: 0, not_linked: [], dismissed_count: 0, measured_as: 'authenticated', checked_at: new Date().toISOString() }));
