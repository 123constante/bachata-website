// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * S1-W3: the create flow's stop before 'live' ("A few details first") follows the server switch
 * organiser_new_rules. ON + one profile gap + a ready event: the 'live' command is sent. OFF: it stops
 * as before. The real profileQuestionsLeft runs (no mock): only the RPCs are faked.
 */

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async () => 'https://img.example/cover.jpg' }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { pickVenue } from '../../__tests__/pickVenue';

const PAGES = [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }];
const VENUES = [{ id: 'v1', name: 'Studio One', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null }];
/** The server's go-live answer with the switch: ready = event gaps empty AND (ON OR profile empty). */
const CHECK = (on: boolean) => ({
  ready: on, event_missing: [], recommended: [], profile_rule_applies: true,
  profile_missing: [{ area: 'organiser', organiser_id: 'org1', fields: ['logo'] }],
});
let rules: { data: unknown; error: { message: string } | null } = { data: true, error: null };
let landed = 0;
let sent: Array<{ command: { kind: string } }> = [];

beforeEach(() => {
  sent = [];
  landed = 0;
  rules = { data: true, error: null };
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number]; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: PAGES }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: VENUES, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn === 'series_go_live_check_v1') return { data: CHECK(rules.data === true), error: null };
    if (fn === 'organiser_new_rules_on_v1') return rules;
    if (fn === 'series_command_p5') {
      sent.push(args.p_envelope!);
      landed += 1;
      return { data: { ok: true, new_version: landed }, error: null };
    }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
afterEach(cleanup);

function Where() {
  const { pathname } = useLocation();
  return <output data-testid="where">{pathname}</output>;
}

async function fillWeeklyAndGoLive() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <div className="p3-theme p3-frame" data-testid="p3-shell">
        <MemoryRouter initialEntries={[P3_PATHS.createStep('form', 'weekly', null)]}>
          <Routes>
            <Route path={`${P3_BASE}/create`} element={<CreateFlow />} />
            <Route path="*" element={<span data-testid="elsewhere" />} />
          </Routes>
          <Where />
        </MemoryRouter>
      </div>
    </QueryClientProvider>,
  );
  fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: 'Friday Bachata' } });
  fireEvent.click(screen.getByTestId('p3-new-row-venue'));
  await pickVenue('studio', /studio/i);
  fireEvent.change(screen.getByTestId('p3-new-first'), { target: { value: '2026-11-06' } });
  fireEvent.click(screen.getByTestId('p3-new-row-sessions'));
  fireEvent.change(screen.getByTestId('p3-new-sess-start'), { target: { value: '19:00' } });
  fireEvent.change(screen.getByTestId('p3-new-sess-end'), { target: { value: '20:00' } });
  fireEvent.click(screen.getByTestId('p3-new-sess-done'));
  fireEvent.click(screen.getByTestId('p3-new-row-price'));
  fireEvent.click(screen.getByTestId('p3-new-pay-door'));
  fireEvent.click(screen.getByTestId('p3-new-price-done'));
  fireEvent.change(screen.getByTestId('p3-new-cover-input'), { target: { files: [new File(['x'], 'flyer.jpg', { type: 'image/jpeg' })] } });
  fireEvent.click(screen.getByTestId('p3-new-go-live'));
}

const kinds = () => sent.map((e) => e.command.kind);
const BEFORE_LIVE = ['series.upsert', 'series.upsert', 'series.set_recurrence', 'series.set_program'];

describe('create flow: Go live with one profile gap', () => {
  it('switch ON, event ready: the live command is sent, no "A few details first"', async () => {
    await fillWeeklyAndGoLive();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/account\/p3\/events\//));
    expect(kinds()).toEqual([...BEFORE_LIVE, 'series.set_lifecycle']);
    expect(screen.queryByTestId('p3-new-details')).toBeNull();
  });

  it('switch OFF: stops before live with "A few details first" (as before)', async () => {
    rules = { data: false, error: null };
    await fillWeeklyAndGoLive();
    await screen.findByTestId('p3-new-details');
    expect(kinds()).toEqual(BEFORE_LIVE);
  });

  it('switch unreadable: today’s rule (stops), never guessed ON', async () => {
    rules = { data: null, error: { message: 'boom' } };
    await fillWeeklyAndGoLive();
    await screen.findByTestId('p3-new-details');
    expect(kinds()).toEqual(BEFORE_LIVE);
  });
});
