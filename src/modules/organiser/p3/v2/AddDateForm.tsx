import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { addDateButton, addDateProblem, addDateRequest, sendAddDate, type AddDateProblem } from '../../shared/addDate';
import type { OverridePatch } from '../../shared/seriesCommands';
import { venueOverridePatch } from '../../dates/venueOverride';
import { dateGalleryOf } from '../data/dateFields';
import { isVersionConflict } from '../../shared/selfServeErrors';
import { fullDate } from '../../shared/dateWords';
import { newIdempotencyKey } from '../../shared/seriesCommands';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { useVenueOptions, venueName } from '../../shared/publicVenues';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { allItems } from '../../events/programmeSeriesModel';
import { seriesTree } from '../data/sessions';
import { waysInLabel } from './Facts';
import { BringBackSheet, type CancelResult } from './CancelNight';
import { savedLabel, venueListFor, WhereSheet, type PickedCity } from './WhereSheet';
import { AboutSheet } from './AboutSheet';
import { FlyerSheet } from './FlyerSheet';
import './addDate.css';

/** YYYY-MM-DD plus whole days / months, on the calendar (no timezone maths). */
export function plusDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function plusMonths(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
}
/** First day from tomorrow that has no date (a cancelled or removed date also counts as taken). */
export function defaultAddDate(ws: Pick<EventWorkspace, 'dates' | 'series'>, today: string): string {
  const taken = new Set([...ws.dates.map((d) => d.occurrence_date), ...(ws.series.removed_dates ?? [])]);
  let d = plusDays(today, 1);
  for (let i = 0; i < 400 && taken.has(d); i += 1) d = plusDays(d, 1);
  return d;
}
const storeKey = (seriesId: string) => `addDate:${seriesId}`;
const readStored = (seriesId: string): string | null => { try { return sessionStorage.getItem(storeKey(seriesId)); } catch { return null; } };
/** The changes made on the form for this one date (venue, flyer, photos, description): kept beside the stored date. */
const ovKey = (seriesId: string) => `addDateOv:${seriesId}`;
const OV_KEYS = ['venue_id', 'city_id', 'cover_image_url', 'gallery', 'description'] as const;
const readStoredOverride = (seriesId: string): OverridePatch => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ovKey(seriesId)) ?? 'null') as Record<string, unknown> | null;
    const out: OverridePatch = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const k of OV_KEYS) {
      const v = raw[k];
      if (k === 'gallery' ? Array.isArray(v) : typeof v === 'string' || (v === null && k === 'city_id')) (out as Record<string, unknown>)[k] = v;
    }
    return out;
  } catch { return {}; }
};
const writeStoredOverride = (seriesId: string, o: OverridePatch) => {
  try { if (Object.keys(o).length) sessionStorage.setItem(ovKey(seriesId), JSON.stringify(o)); else sessionStorage.removeItem(ovKey(seriesId)); } catch { /* storage blocked */ }
};
const writeStored = (seriesId: string, v: string | null) => {
  if (!v) writeStoredOverride(seriesId, {});
  try { if (v) sessionStorage.setItem(storeKey(seriesId), v); else sessionStorage.removeItem(storeKey(seriesId)); } catch { /* storage blocked: the date just does not survive the trip */ }
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Set only by the sign-in tap: the one thing that lets the editor reopen the form by itself. */
const reopenKey = (seriesId: string) => `addDateReopen:${seriesId}`;
export const wantsAddDateReopen = (seriesId: string): boolean => { try { return sessionStorage.getItem(reopenKey(seriesId)) !== null; } catch { return false; } };
export const clearAddDateReopen = (seriesId: string) => { try { sessionStorage.removeItem(reopenKey(seriesId)); } catch { /* storage blocked */ } };
export const clearStoredAddDate = (seriesId: string) => writeStored(seriesId, null);
/** Longest the button waits for the fresh version after a version conflict. */
const CONFLICT_WAIT_MS = 10_000;
type SheetKind = 'venue' | 'flyer' | 'about';
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The "+ Add a date" floating button (spec 48/49). Draws nothing when the rules say no. */
export function AddDateButton({ ws, today, onOpen, aboveBar }: { ws: EventWorkspace; today: string; onOpen: () => void; aboveBar?: boolean }) {
  const b = addDateButton(ws, today);
  if (!b.show) return null;
  return (
    <>
      {b.blocked && <p className="adf-why" data-testid="adf-blocked">{b.blocked}</p>}
      <button type="button" className={aboveBar ? 'adf-fab adf-fab-bar' : 'adf-fab'} data-testid="adf-fab" disabled={!!b.blocked} onClick={onOpen}>+ Add a date</button>
    </>
  );
}

export interface AddDateFormProps {
  ws: EventWorkspace;
  /** Types on sale for the event (price and online line read them). */
  onSaleTypes: { pricePence: number }[];
  onClose: () => void;
  /** The new date's id, after the workspace reload was started. */
  onAdded: (occurrenceId: string | null) => void;
  onOpenNight: (occurrenceId: string) => void;
  onBringBack: (occurrenceId: string) => Promise<CancelResult>;
  /** Sign-in path; tests replace it. */
  goSignIn?: (href: string) => void;
}

export function AddDateForm({ ws, onSaleTypes, onClose, onAdded, onOpenNight, onBringBack, goSignIn }: AddDateFormProps) {
  const qc = useQueryClient();
  const seriesId = ws.series.id;
  const today = londonTodayKey();
  const max = plusMonths(today, 12);
  const venues = useVenueOptions();
  const [date, setDate] = useState<string>(() => {
    const s = readStored(seriesId);
    return s && DATE_RE.test(s) ? s : defaultAddDate(ws, today);
  });
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<AddDateProblem | null>(null);
  const [reloading, setReloading] = useState(false);
  const [bringOpen, setBringOpen] = useState(false);
  const [bringBackError, setBringBackError] = useState<string | null>(null);
  const [bringing, setBringing] = useState(false);
  const lock = useRef(false);
  const key = useRef<{ sig: string; key: string } | null>(null);
  const [ov, setOv] = useState<OverridePatch>(() => readStoredOverride(seriesId));
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const sheetOpen = useRef(false);
  const skipPop = useRef(false);
  const closing = useRef(false);

  useEffect(() => { writeStored(seriesId, date); }, [seriesId, date]);
  useEffect(() => { writeStoredOverride(seriesId, ov); }, [seriesId, ov]);

  // The phone Back button closes the form, not the page.
  useEffect(() => {
    window.history.pushState({ addDateForm: true }, '');
    const onPop = () => {
      if (skipPop.current) { skipPop.current = false; return; }
      // Back with a sheet open closes the sheet; the form stays.
      if (sheetOpen.current) { sheetOpen.current = false; setSheet(null); return; }
      closing.current = true; writeStored(seriesId, null); onClose();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!closing.current && (window.history.state as { addDateForm?: boolean } | null)?.addDateForm) { closing.current = true; window.history.back(); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSheet = (k: SheetKind) => {
    if (sheetOpen.current) return;
    window.history.pushState({ addDateSheet: true }, '');
    sheetOpen.current = true;
    setSheet(k);
  };
  const closeSheet = () => {
    if (!sheetOpen.current) return;
    sheetOpen.current = false; skipPop.current = true;
    setSheet(null);
    window.history.back();
  };
  /** Set (value) or remove (null) override keys; an empty result means nothing is sent for them. */
  const patchOv = (patch: Record<string, unknown>) => setOv((o) => {
    const n: Record<string, unknown> = { ...o };
    for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete n[k]; else n[k] = v; }
    return n as OverridePatch;
  });
  const close = () => { writeStored(seriesId, null); onClose(); };
  const keyFor = (d: string) => {
    const sig = JSON.stringify([d, ov]);
    if (!key.current || key.current.sig !== sig) key.current = { sig, key: newIdempotencyKey() };
    return key.current.key;
  };
  const reload = () => qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });

  const send = async () => {
    if (lock.current || !DATE_RE.test(date)) return;
    lock.current = true;
    setSending(true);
    setProblem(null);
    try {
      const r = await sendAddDate(addDateRequest({ seriesId, date, version: ws.series.version, key: keyFor(date), override: Object.keys(ov).length ? ov : null }));
      writeStored(seriesId, null);
      invalidatePublicEventCaches(qc);
      void reload();
      onAdded(r.occurrence_id);
    } catch (e) {
      const p = addDateProblem(e, date);
      setProblem(p);
      if (isVersionConflict(e)) {
        // The button stays off until the fresh version has landed.
        key.current = null;
        setReloading(true);
        try {
          await Promise.race([reload(), new Promise<void>((r) => { setTimeout(r, CONFLICT_WAIT_MS); })]);
        } catch { /* the next tap shows its own problem */ } finally { setReloading(false); }
      }
    } finally {
      lock.current = false;
      setSending(false);
    }
  };

  const signIn = () => {
    const back = `${window.location.pathname}${window.location.search}`;
    stashPendingReturnTo(back);
    try { sessionStorage.setItem(reopenKey(seriesId), '1'); } catch { /* storage blocked: no reopen */ }
    const href = buildSignInHref(back);
    if (goSignIn) goSignIn(href); else window.location.assign(href);
  };

  const sessions = useMemo(() => allItems(seriesTree(ws)).sort((a, b) => a.start.localeCompare(b.start)), [ws]);
  const s = ws.series;
  const price = waysInLabel({ onSaleTypes, paymentMethods: s.payment_methods ?? null, link: s.default_ticket_url ?? null });
  const venueId = typeof ov.venue_id === 'string' ? ov.venue_id : s.default_venue_id;
  const usualGallery = dateGalleryOf(ws, null) ?? [];
  const gallery = Array.isArray(ov.gallery) ? (ov.gallery as string[]) : usualGallery;
  const flyer = typeof ov.cover_image_url === 'string' ? ov.cover_image_url : (s.default_cover_image_url ?? null);
  const about = typeof ov.description === 'string' ? ov.description : (s.default_description ?? '');
  const changedVenue = 'venue_id' in ov;
  const changedFlyer = 'cover_image_url' in ov || 'gallery' in ov;
  const changedAbout = 'description' in ov;
  const venue = venueName(venues.data, venueId) ?? (venueId && venues.isLoading ? '\u2026' : changedVenue ? 'Venue changed' : 'Venue not set');
  const dateWords = DATE_RE.test(date) ? fullDate(date) : '';
  const saveVenue = async (id: string, picked?: PickedCity) => {
    if (id === s.default_venue_id) { patchOv({ venue_id: undefined, city_id: undefined }); closeSheet(); return { ok: true }; }
    const p = await venueOverridePatch(id, venueListFor(id, picked, venues.data));
    patchOv({ venue_id: p.venue_id, city_id: p.city_id });
    closeSheet();
    return { ok: true };
  };
  const saveAbout = (value: string | null) => { patchOv({ description: value === null || value === (s.default_description ?? '') ? undefined : value }); closeSheet(); };
  const saveFlyerBoth = (url: string | null | undefined, next: string[] | null) => {
    const patch: Record<string, unknown> = {};
    if (url !== undefined) patch.cover_image_url = url && url !== (s.default_cover_image_url ?? null) ? url : undefined;
    if (next) patch.gallery = sameList(next, usualGallery) ? undefined : next;
    patchOv(patch);
  };
  const clearFlyer = () => patchOv({ cover_image_url: undefined, gallery: undefined });
  const day = DATE_RE.test(date) ? fullDate(date).replace(/ \d{4}$/, '') : '';

  // Problems the form can see before any tap (also for a date restored from sessionStorage).
  const pre = useMemo<AddDateProblem | null>(() => {
    if (!DATE_RE.test(date)) return null;
    const long = fullDate(date);
    if (date < today) return { line: 'That day has passed. Pick today or later.', action: 'add' };
    if (date > max) return { line: 'That is more than a year away.', action: 'add' };
    const hit = ws.dates.find((d) => d.occurrence_date === date);
    if (hit?.lifecycle_status === 'cancelled') return { line: `${long} is cancelled.`, action: 'bring_back', occurrenceId: hit.id };
    if (hit) return { line: `${long} already has a date.`, action: 'open', occurrenceId: hit.id };
    return null;
  }, [date, today, max, ws.dates]);
  const shown = pre ?? problem;
  const mainLabel = sending ? 'Adding\u2026' : pre ? `Add ${day}` : problem?.action === 'retry' ? 'Try again' : problem?.action === 'sign_in' ? 'Sign in again' : `Add ${day}`;
  const onMain = () => { if (problem?.action === 'sign_in') signIn(); else void send(); };
  const mainOff = sending || reloading || (shown?.action !== 'sign_in' && (!!pre || problem?.action === 'open' || problem?.action === 'bring_back' || /passed/.test(problem?.line ?? '') || !DATE_RE.test(date)));
  const bad = !!pre || (!!problem && (problem.action === 'open' || problem.action === 'bring_back' || /passed/.test(problem.line)));
  const bringBack = async (): Promise<CancelResult> => {
    const id = shown?.occurrenceId;
    if (!id || bringing) return { ok: false, error: null };
    setBringing(true); setBringBackError(null);
    try {
      const r = await onBringBack(id);
      if (r.ok) writeStored(seriesId, null);
      if (!r.ok) { setBringBackError(r.error ?? 'Not brought back. Try again.'); setBringOpen(false); }
      return r;
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : 'Not brought back. Try again.';
      setBringBackError(msg); setBringOpen(false);
      return { ok: false, error: msg };
    } finally { setBringing(false); }
  };

  return (
    <div className="adf" role="dialog" aria-modal="true" aria-label="Add a date" data-testid="adf-form">
      <div className="adf-scroll">
        <div className="adf-nav">
          <button type="button" className="adf-link" data-testid="adf-close" onClick={close}>&lsaquo; Close</button>
          <b className="adf-title">Add a date</b>
        </div>
        <p className="adf-note">Filled in like your usual event. Change only what is different. Dancers see nothing until you tap Add.</p>
        <label className="adf-label">Date
          <input type="date" className="adf-input" data-testid="adf-date" value={date} min={plusDays(today, 0)} max={max}
            onChange={(e) => { setDate(e.target.value); setProblem(null); setBringBackError(null); }} />
        </label>
        <div className="adf-blocks" data-testid="adf-blocks">
          {sessions.map((it) => (
            <div key={it.key} className={it.type === 'party' ? 'adf-block adf-party' : 'adf-block'} data-testid="adf-block">
              <b>{it.title || (it.type === 'party' ? 'Bachata Party' : 'Bachata Class')}</b>
              <small>{it.start && it.end ? `${it.start.slice(0, 5)} to ${it.end.slice(0, 5)}` : 'No time yet'}</small>
            </div>
          ))}
        </div>
        <div className="adf-facts">
          <button type="button" className={changedVenue ? 'adf-fact adf-tap adf-changed' : 'adf-fact adf-tap'} data-testid="adf-venue" onClick={() => openSheet('venue')}>
            <small>{changedVenue ? 'Venue \u00B7 changed' : 'Venue'}</small><b>{venue}</b></button>
          <div className="adf-fact" data-testid="adf-price"><small>Price</small><b>{price.m}{price.s ? ` \u00B7 ${price.s}` : ''}</b></div>
          <button type="button" className={changedFlyer ? 'adf-fact adf-tap adf-changed' : 'adf-fact adf-tap'} data-testid="adf-flyer" onClick={() => openSheet('flyer')}>
            <small>{changedFlyer ? 'Flyer \u00B7 changed' : 'Flyer'}</small>
            {flyer ? <span className="adf-thumb" style={{ backgroundImage: `url(${flyer})` }} /> : <b>No flyer yet</b>}
          </button>
          <button type="button" className={changedAbout ? 'adf-fact adf-tap adf-changed' : 'adf-fact adf-tap'} data-testid="adf-about" onClick={() => openSheet('about')}>
            <small>{changedAbout ? 'Description \u00B7 changed' : 'Description'}</small>
            <b>{changedAbout ? (about ? 'Changed for this date' : 'No description') : s.default_description ? 'Same as usual' : 'No description yet'}</b></button>
        </div>
        {onSaleTypes.length > 0 && <p className="adf-note adf-online" data-testid="adf-online">Online tickets go on sale for this date as soon as you add it.</p>}
        {shown && (
          <p className={bad ? 'adf-bad' : 'adf-warn'} role="alert" data-testid="adf-problem">{shown.line}</p>
        )}
        {shown?.action === 'open' && shown.occurrenceId && (
          <button type="button" className="adf-ghost" data-testid="adf-open" onClick={() => { writeStored(seriesId, null); onOpenNight(shown.occurrenceId as string); }}>Open that date</button>
        )}
        {shown?.action === 'bring_back' && shown.occurrenceId && (
          <button type="button" className="adf-ghost" data-testid="adf-bring" disabled={bringing} onClick={() => { setBringBackError(null); setBringOpen(true); }}>Bring it back</button>
        )}
        {bringBackError && <p className="adf-bad" role="alert" data-testid="adf-bring-error">{bringBackError}</p>}
      </div>
      <BringBackSheet open={bringOpen} dateLong={fullDate(date)} busy={bringing} onKeep={() => setBringOpen(false)}
        onBack={async () => { const r = await bringBack(); if (r.ok) setBringOpen(false); return r; }} />
      {sheet === 'venue' && (
        <WhereSheet current={venueId ?? null} mode="night" dateWords={dateWords} changed={changedVenue} onSave={saveVenue}
          onBack={() => patchOv({ venue_id: undefined, city_id: undefined })} onClose={closeSheet} />
      )}
      {sheet === 'about' && (
        <AboutSheet current={about} usual={s.default_description} mode="night" dateWords={dateWords} changed={changedAbout} onSave={saveAbout}
          onBack={() => patchOv({ description: undefined })} onClose={closeSheet}
          facts={{ name: s.name ?? '', day: dateWords, venue: venues.data?.find((v) => v.id === venueId)?.name, music: ws.musicStyles ?? [] }} />
      )}
      {sheet === 'flyer' && (
        <FlyerSheet seriesId={seriesId} flyer={flyer} gallery={gallery} mode="night" dateWords={dateWords} dayName={dateWords.split(' ')[0]} changed={changedFlyer}
          onFlyer={(u) => saveFlyerBoth(u, null)} onGallery={(g) => saveFlyerBoth(undefined, g)} onBoth={(f, g) => saveFlyerBoth(f, g)} onBackToUsual={clearFlyer} onClose={closeSheet} />
      )}
      <div className="adf-foot">
        <button type="button" className="adf-main" data-testid="adf-main" disabled={mainOff} onClick={onMain}>{mainLabel}</button>
      </div>
    </div>
  );
}
