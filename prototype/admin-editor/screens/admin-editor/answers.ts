// MOCKUP ONLY. The database answers the REAL screens read, with made-up data (shared/rpc.ts registers them).
// Anything not answered here returns null (the harness default); a screen that needs more says so in the report.
import { onRpc } from '../../shared/rpc';
import { sceneBySeries, workspaceRaw } from './data';

// The admin check the website asks (useIsAdmin): yes, for this drawing's admin session.
onRpc('admin_is_admin', () => true);

// The editor's one read: the event with its dates. Keyed by the series id in the route.
onRpc('admin_event_workspace_p5', (args) => {
  const seriesId = (args as { p_series_id?: string } | undefined)?.p_series_id;
  return workspaceRaw(sceneBySeries(seriesId));
});

// The organiser home: empty for an admin (today's behaviour, the gap in the spec: admin has no pages of their own).
onRpc('organiser_home_v1', () => ({ today: '', organisers: [] }));
