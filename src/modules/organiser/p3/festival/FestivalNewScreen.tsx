// New festival, admin only (route create/festival): the drawn form, what it keeps, and the save.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useLondonToday } from '@/hooks/useLondonToday';
import { uploadEventPicture } from '../../events/media';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer } from '../../shared/flyerModel';
import { useVenueOptions } from '../../shared/publicVenues';
import { ORGANISER_HOME_KEY } from '../../shared/selfServeApi';
import { cityForVenue } from '../data/details';
import { adminPickerKey, fetchPickerRows, whoPages } from '../new/adminPicker';
import { venueMatches } from '../new/model';
import { RetryButton, StateCard } from '../screens/parts';
import { P3_PATHS } from '../shell/paths';
import { FestivalNew } from './FestivalNew';
import { blankKept, clearKept, createFestival, notSaved, readKept, writeKept } from './festivalApi';
import type { NewState } from './festivalModel';

const asDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});
const uploadKept = async (seriesId: string, flyer: string) => {
  const blob = await (await fetch(flyer)).blob();
  return uploadEventPicture(seriesId, new File([blob], 'flyer', { type: blob.type }));
};

function NewFestival() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = useLondonToday();
  const [stored] = useState(readKept);
  const kept = useRef(stored);
  const [form, setForm] = useState<NewState>(stored.form);
  /** A create went out and may have landed: the form is shut on what was sent. */
  const [locked, setLocked] = useState(stored.sent !== null);
  const rows = useQuery({ queryKey: adminPickerKey, queryFn: fetchPickerRows, staleTime: 5 * 60 * 1000 });
  const venues = useVenueOptions();
  const picker = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const picking = useRef(false);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const organisers = useMemo(() => whoPages(rows.data ?? [], []).filter((p) => p.live).map((p) => ({ id: p.id, label: p.town ? `${p.name} (${p.town})` : p.name })), [rows.data]);
  const term = form.place.trim();
  const places = term.length > 1 && !form.placeId
    ? venueMatches(venues.data ?? [], term, 5).map((v) => ({ id: v.id, name: v.name, where: v.neighbourhood ?? v.city_name ?? null })) : [];
  // The draft is on the server: it is edited on its own page from here. `unfinished` = its days or flyer may be missing.
  const toDraft = (seriesId: string, unfinished: boolean) => {
    clearKept(seriesId);
    navigate(P3_PATHS.event(seriesId), { replace: true, state: unfinished ? { festivalUnfinished: true } : undefined });
  };
  // A reload in the middle of a save that had made the draft.
  useEffect(() => { if (stored.made) toDraft(stored.seriesId, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (next: NewState) => { kept.current = { ...kept.current, form: next }; writeKept(kept.current); setLocked(kept.current.sent !== null); setForm(next); };

  const pick = async (file: File | undefined) => {
    if (!file || picking.current || sending.current || kept.current.sent) return;
    picking.current = true;
    setFlyerBusy(true);
    try {
      const bad = checkFlyerFile(file) ?? (await checkFlyerBytes(file));
      if (bad) throw new FlyerError(bad);
      kept.current = { ...kept.current, flyer: await asDataUrl((await reencodeFlyer(file)).blob) };
      change({ ...kept.current.form, flyer: true, failed: undefined });
    } catch (e) {
      change({ ...kept.current.form, failed: FLYER_PROBLEM_COPY[e instanceof FlyerError ? e.problem : 'upload'] });
    } finally { picking.current = false; setFlyerBusy(false); }
  };

  const create = async () => {
    if (sending.current || picking.current) return;
    sending.current = true;
    change({ ...form, failed: undefined });
    setForm({ ...form, busy: true, failed: undefined });
    const run = kept.current;
    try {
      const city = form.placeId ? await cityForVenue(form.placeId, venues.data) : null;
      await createFestival(run, city, uploadKept);
      if (alive.current) toDraft(run.seriesId, false); else clearKept(run.seriesId);
    } catch (e) {
      if (!alive.current) return; // what was kept says how far it got
      if (run.made) toDraft(run.seriesId, true); else change({ ...run.form, busy: undefined, failed: notSaved(e) });
    } finally {
      sending.current = false;
      if (run.made) void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    }
  };
  const startOver = () => {
    if (sending.current) return;
    kept.current = blankKept();
    change(kept.current.form);
  };

  if (stored.made) return null;

  return (
    <div className="fe-new">
      <FestivalNew form={form} locked={locked} flyerBusy={flyerBusy} onStartOver={startOver} organisers={organisers} today={today} places={places} onChange={change} onFlyer={() => picker.current?.click()} onCreate={() => void create()}
        organisersNote={rows.isError ? <div className="p3-note" role="alert">The organisers did not load. <RetryButton onClick={() => void rows.refetch()} /></div> : rows.isPending ? <p className="p3-note">Loading the organisers&hellip;</p> : null} />
      <input ref={picker} type="file" accept={FLYER_ACCEPT} hidden aria-label="Choose a flyer" data-testid="fe-flyer-file"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
    </div>
  );
}

export function FestivalNewScreen() {
  const admin = useIsAdmin();
  if (admin.isAdmin) return <NewFestival />;
  if (admin.isPending) return <div className="p3-screen"><StateCard title="Checking your access" testId="fe-admin-check">This takes a second.</StateCard></div>;
  if (admin.isError) return <div className="p3-screen"><StateCard title="We could not check your access." testId="fe-admin-error"><RetryButton onClick={() => void admin.refetch()} /></StateCard></div>;
  return <Navigate to={P3_PATHS.create} replace />;
}
