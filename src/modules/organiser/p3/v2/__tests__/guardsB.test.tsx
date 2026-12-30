// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { commandErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { r4StripeCardOf } from '../../r4/r4StripeCardModel';

const mut = flags as { organiserGuardsB: boolean; organiserMatchEventPage: boolean };
const flagWas = mut.organiserGuardsB;
const matchWas = mut.organiserMatchEventPage;

const role = vi.hoisted(() => ({
  myPages: [] as { id: string; name: string; avatar_url: null; lifecycle_status: string; role: string; series: { id: string; name: string }[] }[],
}));
const OWN_P1 = { id: 'p1', name: 'Mine', avatar_url: null, lifecycle_status: 'live', role: 'owner', series: [{ id: 's1', name: 'Friday Social' }] };
const RUN_P2 = { id: 'p2', name: 'Other', avatar_url: null, lifecycle_status: 'live', role: 'manager', series: [] };
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ useSeriesRole: () => ({ role: 'owner', loading: false, myPages: role.myPages }) }));
vi.mock('../V2Sheet', () => ({ V2Sheet: ({ children, closeWord, onClose }: { children: React.ReactNode; closeWord?: string; onClose: () => void }) => <div>{closeWord && <button onClick={onClose}>{closeWord}</button>}{children}</div> }));
vi.mock('../PeopleGroup', () => ({
  PeopleGroup: ({ people, onRemove }: { people: { id: string; name: string; canRemove: boolean; caption?: string; onTap?: () => void }[]; onRemove: (id: string) => void }) => (
    <div>{people.map((p) => <span key={p.id}>{p.onTap ? <button data-testid="org-own-tile" onClick={p.onTap}>{p.name}{p.caption}</button> : p.name}{p.canRemove && <button aria-label={`rm-${p.id}`} onClick={() => onRemove(p.id)} />}</span>)}</div>
  ),
}));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchDeactivatedPageIds: async () => [] }));
import { OrgSheet } from '../OrgSheet';
const renderQ = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(ui, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
};

const mount = () => renderQ(<OrgSheet stored={['p1', 'p2']} names={{}} seriesId="s1" lifecycle="live" onSave={vi.fn()} onClose={vi.fn()} />);

describe('organiserGuardsB: own organiser page (P383)', () => {
  beforeEach(() => { mut.organiserGuardsB = true; role.myPages = [OWN_P1]; });
  afterEach(() => { mut.organiserGuardsB = flagWas; cleanup(); vi.restoreAllMocks(); });
  it('own page has no remove, shows the box, ask shares the exact text; other page removable', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    mount();
    expect(screen.queryByLabelText('rm-p1')).toBeNull();
    expect(screen.getByLabelText('rm-p2')).toBeTruthy();
    expect(screen.getAllByTestId('org-own-tile')).toHaveLength(1);
    expect(screen.queryByText(/Mine \u00B7/)).toBeNull();
    expect(screen.getByTestId('org-own-tile').textContent).toContain('Your organiser page');
    fireEvent.click(screen.getByTestId('org-own-tile'));
    expect(screen.getByText('Your organiser page stays on')).toBeTruthy();
    fireEvent.click(screen.getByTestId('org-own-ask'));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: 'Can you take over Friday Social?' }));
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });
  it('manager-only: the page you run is protected (database counts owned OR managed)', () => {
    role.myPages = [RUN_P2];
    mount();
    expect(screen.queryByLabelText('rm-p2')).toBeNull();
    expect(screen.getByLabelText('rm-p1')).toBeTruthy();
    expect(screen.getAllByTestId('org-own-tile')).toHaveLength(1);
  });
  it('owner of p1 + manager of p2: one of yours stays, the other can go', () => {
    role.myPages = [OWN_P1, RUN_P2];
    mount();
    expect(screen.getByLabelText('rm-p1')).toBeTruthy();
    expect(screen.queryByLabelText('rm-p2')).toBeNull();
    expect(screen.getAllByTestId('org-own-tile')).toHaveLength(1);
  });
  it('no share and no clipboard: the text shows so it can be copied by hand', async () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    mount();
    fireEvent.click(screen.getByTestId('org-own-tile'));
    fireEvent.click(screen.getByTestId('org-own-ask'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Can you take over Friday Social?'));
  });
  it('flag off: today exactly (own page removable, no tile)', () => {
    mut.organiserGuardsB = false;
    mount();
    expect(screen.getByLabelText('rm-p1')).toBeTruthy();
    expect(screen.queryByTestId('org-own-tile')).toBeNull();
  });
});

describe('organiserMatchEventPage: organisers box and ask the team (ev-b3 O1)', () => {
  const OTHER = { id: 'p3', name: 'Sunday Social Crew', avatar_url: null, lifecycle_status: 'live', role: 'owner', series: [] };
  const mountOne = (onSave = vi.fn(), stored = ['p1']) => renderQ(<OrgSheet stored={stored} names={{}} seriesId="s1" lifecycle="live" onSave={onSave} onClose={vi.fn()} />);
  beforeEach(() => { mut.organiserGuardsB = true; mut.organiserMatchEventPage = true; role.myPages = [OWN_P1, OTHER]; });
  afterEach(() => { mut.organiserGuardsB = flagWas; mut.organiserMatchEventPage = matchWas; cleanup(); vi.restoreAllMocks(); });
  it('own page tile is locked with its caption; tap opens the box; Ask the team opens the WhatsApp sub-sheet and Back returns', () => {
    mountOne();
    expect(screen.getByTestId('org-own-tile').textContent).toContain('Your organiser page');
    fireEvent.click(screen.getByTestId('org-own-tile'));
    expect(screen.getByText('Your organiser page stays on')).toBeTruthy();
    fireEvent.click(screen.getByTestId('org-own-ask'));
    const a = screen.getByTestId('org-ask-wa') as HTMLAnchorElement;
    expect(a.textContent).toBe('WhatsApp the team');
    expect(decodeURIComponent(a.href)).toContain('Hi! Please help with the organisers on my event: Friday Social');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.queryByTestId('org-ask-wa')).toBeNull();
  });
  it('adding by tile then Done sends one command; untouched Done sends none', () => {
    const onSave = vi.fn();
    mountOne(onSave);
    fireEvent.click(screen.getByTestId('org-done'));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Sunday Social Crew'));
    expect(screen.getByTestId('org-add-empty').textContent).toContain('All your organiser pages are on');
    fireEvent.click(screen.getByTestId('org-done'));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
  it('removing a page you do not run shows the comes-off line', () => {
    mountOne(vi.fn(), ['p1', 'zz']);
    fireEvent.click(screen.getAllByTestId('org-tile')[0]);
    expect(screen.getByTestId('org-comes-off').textContent).toContain('comes off when you tap Done');
  });
  it('own-page lock: the "needs at least one organiser" line is hidden; with no lock it shows', () => {
    mountOne(vi.fn(), ['p1']);
    expect(screen.getByTestId('org-own-tile')).toBeTruthy();
    expect(screen.queryByText('An event needs at least one organiser.')).toBeNull();
    cleanup();
    role.myPages = [];
    mountOne(vi.fn(), ['p1']);
    expect(screen.queryByTestId('org-own-tile')).toBeNull();
    expect(screen.getByText('An event needs at least one organiser.')).toBeTruthy();
  });
  it('words: allOn and comes-off end as briefed', () => {
    mountOne(vi.fn(), ['p1', 'p3']);
    expect(screen.getByTestId('org-add-empty').textContent).toContain('Every live organiser page you run is already linked. To add another organiser page, ask the Bachata Calendar team.');
    cleanup();
    mountOne(vi.fn(), ['p1', 'zz']);
    fireEvent.click(screen.getAllByTestId('org-tile')[0]);
    expect(screen.getByTestId('org-comes-off').textContent).toContain('Only the team can add them back.');
  });
  it('flag off: today exactly (no new tiles)', () => {
    mut.organiserMatchEventPage = false;
    mountOne();
    expect(screen.queryByTestId('org-sq')).toBeNull();
  });
});

describe('error map', () => {
  it('maps the database refusal', () => {
    expect(commandErrorMessage({ message: 'permission_denied: series.set_organisers must keep an organiser you own' })).toBe('You need to keep one organiser page you own or run. Ask the team to take over.');
  });
});

describe('r4StripeCardOf P371', () => {
  const base = { flagOn: true, role: 'owner', loaded: true } as const;
  beforeEach(() => { mut.organiserGuardsB = true; });
  afterEach(() => { mut.organiserGuardsB = flagWas; });
  it('connected + payouts false = more', () => {
    expect(r4StripeCardOf({ ...base, row: { charges_enabled: true, payouts_enabled: false } })).toEqual({ kind: 'more', title: 'Stripe needs a few more details', body: 'You can still sell tickets. Finish this so you get paid.', pct: null, button: 'Finish setting up' });
  });
  it('payouts true / undefined / null = null', () => {
    expect(r4StripeCardOf({ ...base, row: { charges_enabled: true, payouts_enabled: true } })).toBeNull();
    expect(r4StripeCardOf({ ...base, row: { charges_enabled: true } })).toBeNull();
    expect(r4StripeCardOf({ ...base, row: { charges_enabled: true, payouts_enabled: null } })).toBeNull();
  });
  it('flag off = null; non-owner = null', () => {
    mut.organiserGuardsB = false;
    expect(r4StripeCardOf({ ...base, row: { charges_enabled: true, payouts_enabled: false } })).toBeNull();
    mut.organiserGuardsB = true;
    expect(r4StripeCardOf({ ...base, role: 'viewer', row: { charges_enabled: true, payouts_enabled: false } })).toBeNull();
  });
});
