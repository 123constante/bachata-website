import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { addDateButton, addDateProblem, addDateRequest, sendAddDate, type AddDateProblem } from '../../shared/addDate';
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
const writeStored = (seriesId: string, v: string | null) => {
  try { if (v) sessionStorage.setItem(storeKey(seriesId), v); else sessionStorage.removeItem(storeKey(seriesId)); } catch { /* storage blocked: the date just does not survive the trip */ }
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  onBringBack: (occurrenceId: string) => void | Promise<unknown>;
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
  const lock = useRef(false);
  const key = useRef<{ date: string; key: string } | null>(null);
  const closing = useRef(false);

  useEffect(() => { writeStored(seriesId, date); }, [seriesId, date]);

  // The phone Back button closes the form, not the page.
  useEffect(() => {
    window.history.pushState({ addDateForm: true }, '');
    const onPop = () => { closing.current = true; writeStored(seriesId, null); onClose(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!closing.current && (window.history.state as { addDateForm?: boolean } | null)?.addDateForm) { closing.current = true; window.history.back(); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => { writeStored(seriesId, null); onClose(); };
  const keyFor = (d: string) => {
    if (!key.current || key.current.date !== d) key.current = { date: d, key: newIdempotencyKey() };
    return key.current.key;
  };
  const reload = () => { void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) }); };

  const send = async () => {
    if (lock.current || !DATE_RE.test(date)) return;
    lock.current = true;
    setSending(true);
    setProblem(null);
    try {
      const r = await sendAddDate(addDateRequest({ seriesId, date, version: ws.series.version, key: keyFor(date) }));
      writeStored(seriesId, null);
      invalidatePublicEventCaches(qc);
      reload();
      onAdded(r.occurrence_id);
    } catch (e) {
      const p = addDateProblem(e, date);
      if (/version_conflict/.test(String((e as { message?: unknown })?.message ?? ''))) { reload(); key.current = null; }
      setProblem(p);
    } finally {
      lock.current = false;
      setSending(false);
    }
  };

  const signIn = () => {
    const back = `${window.location.pathname}${window.location.search}`;
    stashPendingReturnTo(back);
    const href = buildSignInHref(back);
    if (goSignIn) goSignIn(href); else window.location.assign(href);
  };

  const sessions = useMemo(() => allItems(seriesTree(ws)).sort((a, b) => a.start.localeCompare(b.start)), [ws]);
  const s = ws.series;
  const price = waysInLabel({ onSaleTypes, paymentMethods: s.payment_methods ?? null, link: s.default_ticket_url ?? null });
  const venue = venueName(venues.data, s.default_venue_id) ?? (s.default_venue_id ? '' : 'No venue yet');
  const day = DATE_RE.test(date) ? fullDate(date).replace(/ \d{4}$/, '') : '';

  const blockedUntilDateChanges = !!problem && (problem.action === 'open' || problem.action === 'bring_back' || /passed/.test(problem.line));
  const mainLabel = sending ? 'Adding\u2026' : problem?.action === 'retry' ? 'Try again' : problem?.action === 'sign_in' ? 'Sign in again' : `Add ${day}`;
  const onMain = () => { if (problem?.action === 'sign_in') signIn(); else void send(); };
  const mainOff = sending || (problem?.action !== 'sign_in' && (blockedUntilDateChanges || !DATE_RE.test(date)));
  const bad = problem && (problem.action === 'open' || problem.action === 'bring_back' || /passed/.test(problem.line));

  return (
    <div className="adf" role="dialog" aria-modal="true" aria-label="Add a date" data-testid="adf-form">
      <div className="adf-scroll">
        <div className="adf-nav">
          <button type="button" className="adf-link" data-testid="adf-close" onClick={close}>&lsaquo; Close</button>
          <b className="adf-title">Add a date</b>
        </div>
        <p className="adf-note">Filled in like your usual event. Change only what is different on this date.</p>
        <label className="adf-label">Date
          <input type="date" className="adf-input" data-testid="adf-date" value={date} min={plusDays(today, 0)} max={max}
            onChange={(e) => { setDate(e.target.value); setProblem(null); }} />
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
          <div className="adf-fact" data-testid="adf-venue"><small>Venue</small><b>{venue}</b></div>
          <div className="adf-fact" data-testid="adf-price"><small>Price</small><b>{price.m}{price.s ? ` \u00B7 ${price.s}` : ''}</b></div>
          <div className="adf-fact" data-testid="adf-flyer"><small>Flyer</small>
            {s.default_cover_image_url ? <span className="adf-thumb" style={{ backgroundImage: `url(${s.default_cover_image_url})` }} /> : <b>No flyer yet</b>}
          </div>
          <div className="adf-fact" data-testid="adf-about"><small>Description</small><b>{s.default_description ? 'Same as usual' : 'No description yet'}</b></div>
        </div>
        {onSaleTypes.length > 0 && <p className="adf-note" data-testid="adf-online">Online tickets go on sale for this date as soon as you add it.</p>}
        {problem && (
          <p className={bad ? 'adf-bad' : 'adf-warn'} role="alert" data-testid="adf-problem">{problem.line}</p>
        )}
        {problem?.action === 'open' && problem.occurrenceId && (
          <button type="button" className="adf-ghost" data-testid="adf-open" onClick={() => onOpenNight(problem.occurrenceId as string)}>Open that date</button>
        )}
        {problem?.action === 'bring_back' && problem.occurrenceId && (
          <button type="button" className="adf-ghost" data-testid="adf-bring" onClick={() => { void onBringBack(problem.occurrenceId as string); }}>Bring it back</button>
        )}
      </div>
      <div className="adf-foot">
        <button type="button" className="adf-main" data-testid="adf-main" disabled={mainOff} onClick={onMain}>{mainLabel}</button>
      </div>
    </div>
  );
}
