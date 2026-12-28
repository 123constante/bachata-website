// MOCKUP ONLY. Made-up answers for the database calls these screens make.
import { onRpc, onTable } from '../../shared/rpc';
import { PAGES } from './data';

const today = new Date().toISOString().slice(0, 10);
const ids = (a: unknown): string[] => (a as { p_organiser_ids?: string[] } | undefined)?.p_organiser_ids ?? [];
const LIST = PAGES.slice(0, 12);

onRpc('admin_is_admin', () => true);
onRpc('organiser_home_v1', () => ({ today, organisers: [] }));
onTable('organiser_profiles', () => LIST.map((p) => ({ id: p.id, name: p.name, lifecycle_status: p.live ? 'live' : 'draft' })));
onRpc('admin_organiser_ownership_batch_v1', (a) => ids(a).map((i) => ({ ok: true, data: { is_managed: i === PAGES[1].id } })));
onRpc('admin_organiser_invites_batch_v1', (a) => ids(a).map(() => ({ ok: true, data: [] })));
onRpc('check_invitee_duplicates_v1', () => ({ healthy: true, count: 0, pairs: [], not_linked_count: 0, not_linked: [], dismissed_count: 0, measured_as: 'authenticated', checked_at: new Date().toISOString() }));
