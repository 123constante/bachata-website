// Prototype only. The real event editor with made-up data; nothing is sent anywhere.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/r4/r4.css';
import './look.css';
import { parseEventWorkspace } from '@/modules/organiser/events/eventModel';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { dateDetailQueryKey, occurrenceProgrammeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { goLiveCheckQueryKey, parseGoLiveCheck } from '@/modules/organiser/shared/goLiveCheck';
import { parseProgramme } from '@/modules/organiser/shared/programmeModel';
import { EditorV2 } from './EditorV2';

type Case = 'weekly' | 'oneoff' | 'ready';
const CASES: [Case, string][] = [['weekly', 'Weekly draft'], ['oneoff', 'One night draft'], ['ready', 'Ready']];

const ORG = 'fx-org';
const ID = '00000000-0000-4000-8000-0000000000bf';
const PEOPLE = (id: string, name: string, type: string) => ({ series_item_id: id, people: [{ profile_id: `p-${name}`, display_name: name, role: type === 'party' ? 'djing' : 'teaching' }] });

function seed(c: Case): QueryClient {
  const one = c === 'oneoff';
  const ready = c === 'ready';
  const dates = one ? ['2026-12-12'] : ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08'];
  const times: [string, string, string, string | null, string | null][] = [
    ['i1', 'class', 'Beginners class', '19:30', '20:15'],
    ['i2', 'class', 'Improvers class', ready ? '20:15' : null, ready ? '21:00' : null],
    ['i3', 'party', 'Social', '21:00', '00:00'],
  ];
  const items = times.map(([id, type, title, start, end]) => ({ item: { id, type, title, start_time: start && `${start}:00`, end_time: end && `${end}:00`, level_keys: [] }, people: id === 'i2' ? [] : PEOPLE(id, id === 'i1' ? 'Ana' : 'DJ Leo', type).people.map((p) => ({ ...p, id: p.profile_id })) }));
  const ws = parseEventWorkspace({
    series: {
      program: [{ day: { id: 'd' }, sections: [{ section: { id: 'sc', kind: 'classes' }, items: items.slice(0, 2) }, { section: { id: 'sp', kind: 'party' }, items: items.slice(2) }] }],
      series: {
        id: ID, version: 7, format: one ? 'one_off' : 'recurring', name: one ? 'Winter social' : 'Bachata Fridays', slug: 'x',
        lifecycle_status: 'draft', recurrence_rule: one ? null : { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } },
        default_local_start_time: '19:30', default_start_date: dates[0], created_at: '2026-12-01T10:00:00Z', organiser_ids: [ORG], removed_dates: [],
        default_venue_id: one && !ready ? null : 'v1', default_description: 'Classes then a social.', default_cover_image_url: ready ? COVER : null, default_music_styles: ['Bachata'],
      },
    },
    occurrences: dates.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T19:30:00Z` })),
  });
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, refetchOnMount: false } } });
  qc.setQueryData(eventWorkspaceQueryKey(ID), ws);
  dates.forEach((d, i) => {
    qc.setQueryData(dateDetailQueryKey(`o${i}`), {
      occurrenceId: `o${i}`, date: d, version: 1, cancelled: false, cancellationReason: null, start: '19:30', end: '00:00', venueOverride: null, descriptionOverride: null,
      coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: one && !ready ? null : 'v1', ticketUrl: null, coverImageUrl: ready ? COVER : null, sessionCount: 3, noDoor: false,
    });
    qc.setQueryData(occurrenceProgrammeQueryKey(`o${i}`), parseProgramme({
      occurrence_id: `o${i}`, series_id: ID, occurrence_date: d, version: 1, editable: true,
      sessions: times.map(([id, type, title, start, end]) => ({ series_item_id: id, type, title, start_time: start && `${start}:00`, end_time: end && `${end}:00`, level_keys: [] })),
      session_people: [PEOPLE('i1', 'Ana', 'class'), PEOPLE('i3', 'DJ Leo', 'party')],
    }));
  });
  const missing: [string, string][] = ready ? [] : one
    ? [['venue', 'venue'], ['cover', 'cover'], ['first_date_past', 'dates']]
    : [['cover', 'cover'], ['bad_session_times', 'programme'], ['first_date_past', 'dates'], ['no_payment', 'payment']];
  qc.setQueryData(goLiveCheckQueryKey(ID), parseGoLiveCheck({ ready, event_missing: missing.map(([code, section]) => ({ code, section })), recommended: [], profile_rule_applies: false, profile_missing: [] }));
  qc.setQueryData(['org-organiser-pages', ORG], [{ id: ORG, name: 'Latin Nights London', avatarUrl: null }]);
  // Prototype: a save must not wait for a refetch that never answers.
  qc.invalidateQueries = async () => {};
  return qc;
}

/** A made-up flyer, so nothing is fetched. */
const COVER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#8a1c4a"/><text x="200" y="260" fill="#fff" font-size="40" text-anchor="middle" font-family="sans-serif">Bachata Fridays</text></svg>')}`;

/** The pictures' day, so the dates read the same whenever the page is opened. */
const Real = Date;
const NOW = new Real('2026-12-24T12:00:00Z').getTime();
globalThis.Date = class extends Real {
  constructor(...a: unknown[]) { super(...((a.length ? a : [NOW]) as [number])); }
  static now() { return NOW; }
} as DateConstructor;

/** The editor on the cached workspace; the tap on "Put it live" turns it live here, as a refetch would. */
function Screen() {
  const { data } = useQuery<any>({ queryKey: eventWorkspaceQueryKey(ID), queryFn: () => new Promise(() => undefined), enabled: false });
  const qc = useQueryClient();
  useEffect(() => {
    const on = () => qc.setQueryData(eventWorkspaceQueryKey(ID), (w: any) => ({ ...w, series: { ...w.series, lifecycle_status: 'live' } }));
    window.addEventListener('proto-live', on);
    return () => window.removeEventListener('proto-live', on);
  }, [qc]);
  return data ? <EditorV2 ws={data} /> : null;
}

function Proto() {
  const [c, setCase] = useState<Case>('weekly');
  const [qc, setQc] = useState(() => seed('weekly'));
  const pick = (next: Case) => { setQc(seed(next)); setCase(next); window.scrollTo(0, 0); };
  return (
    <>
      <nav className="proto-bar">
        {CASES.map(([k, word]) => <button key={k} type="button" aria-pressed={k === c} onClick={() => pick(k)}>{word}</button>)}
      </nav>
      <QueryClientProvider client={qc} key={c}>
        <MemoryRouter initialEntries={[`/account/p3/events/${ID}`]}>
          <div className="p3-root proto-screen"><Screen /></div>
        </MemoryRouter>
      </QueryClientProvider>
    </>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<Proto />);
