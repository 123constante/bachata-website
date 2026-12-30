import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import {
  MAX_HEADLINERS, addHeadliner, loadFestivalArtists, removeHeadliner, reorderHeadliners, saveFestivalArtists,
  toFestivalArtistsPayload, type FestivalArtistRole, type FestivalArtistRow,
} from '../../events/festivalHeadliners';
import type { PeopleRole } from '../../shared/programmeModel';
import { loadAvatarUrls, type PickerRow } from '../../dates/peoplePicker';
import { P3_PATHS } from '../shell/paths';
import { Avatar, PeoplePickerScreen, type PeoplePickerScreenProps } from '../v2/PeoplePickerScreen';
import { useAddPerson } from '../v2/addPerson';
import { WorkspaceGate } from './EventPage';
import { GuardedBack, useLeave, type Ask } from './EditTray';
import { Sheet } from './Sheet';
import { L } from '../model/labels';
import { useGatedCopy } from '../onboarding/gate';

/** Festival headliners picker (flag festivalHeadliners; docs/briefs/headliners-web-organiser.md). Light only, one job, one big button. */

const HEADLINER_ROLES: ReadonlyArray<{ role: FestivalArtistRole; picker: PeopleRole | null; word: string; label: string }> = [
  { role: 'teacher', picker: 'teaching', word: 'teacher', label: 'Teacher' },
  { role: 'dj', picker: 'djing', word: 'DJ', label: 'DJ' },
  // organiser_search_people_v1 (prod, 2026-12-06) refuses p_role 'performing' (teaching, djing or null only),
  // so the performer button stays disabled with its reason until the admin repo widens the search.
  { role: 'performer', picker: null, word: 'performer', label: 'Performer' },
];
const PERFORMER_SEARCH_WHY = 'Adding performers is not open yet: the people search finds teachers and DJs only.';
const roleLabelOf = (r: FestivalArtistRole) => HEADLINER_ROLES.find((x) => x.role === r)?.label ?? r;

const festivalArtistsQueryKey = (seriesId: string) => ['organiser', 'festival-artists', seriesId] as const;

/** The two refusals the set RPC words; anything else is a plain retry line. */
export function headlinerSaveError(e: unknown): string {
  const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e ?? '');
  if (/permission_denied/i.test(msg) && /ended/i.test(msg)) return 'This event has ended, so its headliners can no longer change.';
  if (/invalid_payload/i.test(msg) && /at most 6/i.test(msg)) return `A festival can have at most ${MAX_HEADLINERS} headliners. Remove one, then save.`;
  return 'We could not save your headliners. Your picks are still here. Check your connection, then try again.';
}

const sameRows = (a: FestivalArtistRow[], b: FestivalArtistRow[]) =>
  JSON.stringify(toFestivalArtistsPayload(a)) === JSON.stringify(toFestivalArtistsPayload(b));

const BODY: CSSProperties = { fontSize: 16 };
const SMALL: CSSProperties = { fontSize: 14, color: '#464646', margin: 0 };
const MOVE: CSSProperties = { minWidth: 44, minHeight: 44, border: '1px solid #E9E9E9', borderRadius: 8, background: '#FFFFFF', color: '#030303', fontSize: 16, cursor: 'pointer' };
const REMOVE: CSSProperties = { minHeight: 44, padding: '0 8px', border: 0, background: 'none', color: '#B42318', fontSize: 14, textDecoration: 'underline', cursor: 'pointer' };
const ADD: CSSProperties = { minHeight: 44, height: 'auto', fontSize: 16, flex: '1 1 0', padding: '0 8px', color: '#C2410C' };
const ADD_OFF: CSSProperties = { ...ADD, color: '#9CA3AF' };

/** Admin: a missing teacher or DJ can be added by name. Everyone else keeps today's picker. */
function HeadlinerPicker(p: PeoplePickerScreenProps) {
  const add = useAddPerson(p.role, p.onPick);
  return <PeoplePickerScreen {...p} {...add} look={add.onAdd ? 'match' : undefined} />;
}

function Headliners({ ws }: { ws: EventWorkspace }) {
  const id = ws.series.id;
  const ended = ws.series.lifecycle_status === 'ended';
  const qc = useQueryClient();
  // Every opening reads the list again (PR #2916 r1 #2): the save is a full replace, so it must never go out from a
  // cached list that admin or a co-organiser may have changed since. Rows count only when read after this mount.
  const load = useQuery({ queryKey: festivalArtistsQueryKey(id), queryFn: () => loadFestivalArtists(id), staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: false, refetchOnReconnect: false });
  const [openedAt] = useState(() => Date.now());
  const fresh = load.isSuccess && load.dataUpdatedAt >= openedAt;
  // base = the rows read (or saved) since this screen opened; draft = unsaved picks over it (null = untouched)
  const [draft, setDraft] = useState<FestivalArtistRow[] | null>(null);
  const base = fresh ? load.data : null;
  const rows = draft ?? base;
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  // Saved headliners come back without a photo: read them once the list loads. A failed read keeps the initials.
  const savedKey = base ? base.map((r) => r.person_id).join(',') : '';
  useEffect(() => {
    if (!savedKey) return;
    let live = true;
    loadAvatarUrls(savedKey.split(','))
      .then((got) => { if (live) setPhotos((p) => ({ ...got, ...p })); })
      .catch(() => { /* keep the initials */ });
    return () => { live = false; };
  }, [savedKey]);
  const [picking, setPicking] = useState<(typeof HEADLINER_ROLES)[number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const sending = useRef(false);
  const gated = useGatedCopy();
  const [ask, setAsk] = useState<Ask>(null);

  const dirty = !!rows && !!base && !sameRows(rows, base);
  // the same leave guard as Details and Prices: router blocker (browser Back, tab bar), the Back link's ask, tab close
  const blocker = useLeave(dirty, setAsk);
  const closeAsk = () => {
    if (blocker.state === 'blocked') blocker.reset?.();
    setAsk(null);
  };

  const heads = useMemo(() => (rows ?? []).filter((r) => r.is_headliner), [rows]);
  const full = heads.length >= MAX_HEADLINERS;
  const onIds = useMemo(() => new Set(heads.map((r) => r.person_id)), [heads]);

  // Opened offline the read is paused, not failed: say so with the same card and Try again, never Loading for ever.
  const paused = !fresh && load.fetchStatus === 'paused';
  if (!load.isError && !paused && !fresh) {
    return <p className="r4-note" style={BODY} data-testid="p3-headliners-loading">Loading the headliners&hellip;</p>;
  }
  if (load.isError || paused || !rows || !base) {
    return (
      <div className="r4-card" style={{ padding: 16 }} data-testid="p3-headliners-load-error">
        <p style={{ ...BODY, margin: 0 }}>We couldn&rsquo;t load the headliners. Check your connection, then try again.</p>
        <button type="button" className="r4-btn" style={{ marginTop: 12 }} onClick={() => void load.refetch()}>Try again</button>
      </div>
    );
  }

  const edit = (next: FestivalArtistRow[]) => { setDraft(next); setError(null); setSaved(false); };
  const move = (i: number, by: -1 | 1) => {
    const order = heads.map((r) => r.person_id);
    const j = i + by;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    edit(reorderHeadliners(rows, order));
  };
  const pick = (r: PickerRow) => {
    if (!picking?.picker) return;
    setPhotos((p) => ({ ...p, [r.id]: r.avatarUrl }));
    edit(addHeadliner(rows, { person_id: r.id, role: picking.role, name: r.name }));
    setPicking(null);
  };
  const save = async () => {
    if (!dirty || !fresh || sending.current || ended) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await saveFestivalArtists(id, rows);
      qc.setQueryData(festivalArtistsQueryKey(id), rows);
      setDraft(null);
      setSaved(true);
    } catch (e) {
      // an onboarding refusal opens the finish-your-details gate (no error line), as every other P3 save does
      setError(gated(e, headlinerSaveError));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="r4-stack" data-testid="p3-headliners" style={BODY}>
      <div className="r4-title-block">
        <p className="r4-sub" style={{ fontSize: 14 }}>{ws.series.name}</p>
        <h1 className="r4-h1">Headliners</h1>
        <p style={SMALL}>Up to {MAX_HEADLINERS} names dancers see first on the festival page, in this order.</p>
      </div>

      {ended && <p className="r4-note" style={{ fontSize: 14 }} data-testid="p3-headliners-ended">This event has ended, so its headliners can no longer change.</p>}

      {heads.length === 0 ? (
        <div className="r4-card" style={{ padding: 16 }} data-testid="p3-headliners-empty">
          <p style={{ ...BODY, margin: 0, fontWeight: 600 }}>No headliners yet</p>
          <p style={{ ...SMALL, marginTop: 4 }}>Until you pick some, dancers see the festival&rsquo;s teachers from the programme.</p>
        </div>
      ) : (
        <ol className="r4-card r4-list" style={{ margin: 0, padding: 0, listStyle: 'none' }} data-testid="p3-headliners-list">
          {heads.map((r, i) => {
            const name = r.name ?? 'Unnamed';
            return (
              <li key={`${r.person_id}-${r.role}`} className="r4-row" style={{ padding: '8px 12px', gap: 8 }} data-testid="p3-headliner-row" data-person={r.person_id}>
                <Avatar id={r.person_id} name={name} url={photos[r.person_id] ?? null} size={40} />
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <b style={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}>{name}</b>
                  <span style={{ fontSize: 14, color: '#464646' }}>{roleLabelOf(r.role)}</span>
                </span>
                {!ended && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
                    <button type="button" style={{ ...MOVE, opacity: i === 0 ? 0.4 : 1 }} disabled={i === 0 || busy} onClick={() => move(i, -1)} aria-label={`Move ${name} up`} data-testid="p3-headliner-up">&uarr;</button>
                    <button type="button" style={{ ...MOVE, opacity: i === heads.length - 1 ? 0.4 : 1 }} disabled={i === heads.length - 1 || busy} onClick={() => move(i, 1)} aria-label={`Move ${name} down`} data-testid="p3-headliner-down">&darr;</button>
                    <button type="button" style={REMOVE} disabled={busy} onClick={() => edit(removeHeadliner(rows, r.person_id))} aria-label={`Remove ${name}`} data-testid="p3-headliner-remove">Remove</button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!ended && (
        <div className="r4-section" data-testid="p3-headliners-add">
          <div style={{ display: 'flex', gap: 8 }}>
            {HEADLINER_ROLES.map((x) => (
              <button key={x.role} type="button" className="r4-btn r4-btn-line" style={full || busy || !x.picker ? ADD_OFF : ADD} disabled={full || busy || !x.picker} onClick={() => setPicking(x)} data-testid={`p3-headliners-add-${x.role}`}>
                + {x.word}
              </button>
            ))}
          </div>
          {!full && <p style={SMALL} data-testid="p3-headliners-performer-why">{PERFORMER_SEARCH_WHY}</p>}
          {full && <p style={SMALL} data-testid="p3-headliners-full">You have {MAX_HEADLINERS} headliners, the most a festival can have. Remove one to add someone else.</p>}
        </div>
      )}

      {error && (
        <div role="alert" data-testid="p3-headliners-error">
          <p className="r4-err" style={{ fontSize: 14 }}>{error}</p>
          <button type="button" className="r4-linkbtn" style={{ fontSize: 14 }} onClick={() => void save()} disabled={busy}>Try again</button>
        </div>
      )}
      {saved && !dirty && <p role="status" style={SMALL} data-testid="p3-headliners-saved">Headliners saved.</p>}

      {!ended && (
        <div>
          <button type="button" className="r4-btn" style={{ minHeight: 52, fontSize: 16 }} disabled={!dirty || busy} onClick={() => void save()} data-testid="p3-headliners-save">
            {busy ? <>Saving&hellip;</> : 'Save'}
          </button>
          {!dirty && !busy && <p className="r4-note r4-center" style={{ fontSize: 14 }}>Nothing to save yet.</p>}
        </div>
      )}

      {ask?.kind === 'leave' && (
        <Sheet title={L.leaveTitle} onClose={closeAsk}>
          <p className="p3-mut" style={{ fontSize: 16 }}>Your headliner changes are not saved yet. If you leave, they are lost.</p>
          <div className="p3-stack-s p3-gap-t">
            <button type="button" className="p3-btn" onClick={closeAsk} data-testid="p3-keep-editing">{L.keepEditing}</button>
            <button type="button" className="p3-btn p3-btn-line" onClick={() => { const go = ask.go; setDraft(null); setAsk(null); go(); }} data-testid="p3-leave-go">{L.leaveGo}</button>
          </div>
        </Sheet>
      )}

      {picking?.picker && !ask && <HeadlinerPicker role={picking.picker} onIds={onIds} onPick={pick} onBack={() => setPicking(null)} />}
    </div>
  );
}

function NotFestival({ ws }: { ws: EventWorkspace }) {
  return (
    <div className="r4-card" style={{ padding: 16 }} data-testid="p3-headliners-not-festival">
      <p style={{ ...BODY, margin: 0 }}>Headliners are for festivals only. {ws.series.name} is not a festival.</p>
      <Link className="r4-back" style={{ fontSize: 14 }} to={P3_PATHS.event(ws.series.id)}>&larr; Back to the event</Link>
    </div>
  );
}

export function HeadlinersScreen() {
  return (
    <WorkspaceGate>
      {(ws) => (
        <div className="r4-stack" style={{ gap: 16 }}>
          <GuardedBack to={P3_PATHS.event(ws.series.id)}>Back</GuardedBack>
          {ws.series.format === 'festival' ? <Headliners key={ws.series.id} ws={ws} /> : <NotFestival ws={ws} />}
        </div>
      )}
    </WorkspaceGate>
  );
}
