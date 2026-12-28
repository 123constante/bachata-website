import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { MONTH_NAMES, WEEKDAY_NAMES } from '@/modules/organiser/shared/dateWords';
import { londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { dateWords } from '@/modules/organiser/p3/v2/whenModel';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { publicPageOf } from '@/modules/organiser/p3/data/eventPage';
import { V2 } from '@/modules/organiser/p3/v2/copy';
import { whatsappHref } from '@/modules/organiser/p3/dash/shareLinks';
import { allNightsCancelled } from '@/modules/organiser/p3/v2/eventStatusModel';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { festivalShortWords } from '@/modules/organiser/p3/r4/festivalDays';
import { useFestivalDays } from '@/modules/organiser/p3/r4/useFestivalDays';
import { useLeft } from '@/modules/organiser/p3/v2/leftMarks';
import '@/modules/organiser/p3/v2/sessionSheet.css';
import { flags } from '@/lib/featureFlags';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/datesSheet.css';

export type Pill = { word: string; color: string; bg: string; nowrap?: boolean };
const GREY = { color: '#1d0a03', bg: '#e8e2dc', nowrap: true } as const;
const PAUSED = { color: '#fff', bg: '#b3261e' } as const;

/** The status pill: the word and its colours, or null (no pill) for a status we do not know. */
export function pillOf(lifecycle: string, cancelledNight: boolean): Pill | null {
  if (cancelledNight) return { word: 'Cancelled', ...PAUSED };
  switch (lifecycle) {
    case 'live': return { word: 'Live', color: '#17713a', bg: '#e6f4ea' };
    case 'paused': return { word: 'Paused', ...PAUSED };
    case 'draft': return { word: 'Draft', color: '#8a3510', bg: '#fde8dc', nowrap: true };
    case 'ended': return { word: 'Finished', ...GREY };
    case 'archived': return { word: V2.statusArchived, ...GREY };
    case 'rejected': return { word: 'Not approved', ...GREY };
    case 'pending_review': return { word: 'Being checked', ...GREY };
    default: return null;
  }
}

/** "Fri 11 Dec" from a YYYY-MM-DD key. */
export function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${WEEKDAY_NAMES[weekdayOfKey(key)].slice(0, 3)} ${d} ${MONTH_NAMES[m - 1].slice(0, 3)}`;
}

/** The link for the whole event: never a single night, even when `sheetLink` carries one. */
export function everyLinkOf(sheetLink: string | null, href: string | null, origin: string): string {
  const base = sheetLink ?? (href ? `${origin}${href}` : '');
  if (!base) return '';
  try {
    const u = new URL(base, origin || 'http://localhost');
    u.searchParams.delete('occurrenceId');
    return /^https?:/i.test(base) ? u.toString() : `${u.pathname}${u.search}${u.hash}`;
  } catch { return base; }
}

export function ShareBox({ open, link, seeHref, onClose }: { open: boolean; link: string; seeHref: string | null; onClose: () => void }) {
  const [state, setState] = useState<'idle' | 'copied' | 'blocked'>('idle');
  useEffect(() => { if (!open) setState('idle'); }, [open]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setState('copied'); } catch { setState('blocked'); }
  };
  const selectAll = (e: { currentTarget: HTMLElement }) => {
    const sel = window.getSelection?.();
    if (!sel) return;
    const r = document.createRange();
    r.selectNodeContents(e.currentTarget);
    sel.removeAllRanges();
    sel.addRange(r);
  };
  return (
    <V2Sheet open={open} title="Share" onClose={onClose} closeWord="Close" className="ses-sheet evs-sharesheet">
      <a className="ses-main" data-testid="evs-share-whatsapp" href={whatsappHref(link)} target="_blank" rel="noopener noreferrer">{V2.sendWhatsapp}</a>
      <button type="button" className="ses-ghost" data-testid="evs-share-copy" onClick={() => { void copy(); }}>{state === 'copied' ? V2.linkCopied : V2.copyLink}</button>
      {state === 'blocked' && (
        <>
          <p className="txt" role="status" data-testid="evs-share-msg">{V2.linkBlocked}</p>
          <div className="box" data-testid="evs-share-link" onClick={selectAll}>{link}</div>
        </>
      )}
      {seeHref && <a className="ses-ghost" data-testid="evs-share-see" href={seeHref} target="_blank" rel="noopener noreferrer">See it as dancers see it</a>}
    </V2Sheet>
  );
}

export interface EventShellProps {
  ws: EventWorkspace;
  weekly: boolean;
  every: boolean;
  picked: WorkspaceDate | null;
  coming: WorkspaceDate[];
  day: string;
  onPick: (id: string) => void;
  /** Link the Share sheet shows when there is one (may carry ?ref=). */
  sheetLink: string | null;
  /** Opens the Dates page; only for a repeating event. */
  onAllDates?: () => void;
}

/** New event page frame (flag organiserMatchEventPage): top row, date row, fixed bottom buttons. */
export function EventShell({ ws, weekly, every, picked, coming, day, onPick, sheetLink, onAllDates }: EventShellProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const night = !every;
  // Every tab: all coming nights cancelled reads Cancelled, the same fact the night page shows.
  const pill = pillOf(ws.series.lifecycle_status, night ? picked?.lifecycle_status === 'cancelled' : allNightsCancelled(coming));
  const name = ws.series.name ?? '';
  const idx = picked ? coming.findIndex((d) => d.id === picked.id) : -1;
  // A one-off shows its red date in its Date row; a repeating draft has no such row, so the date line says it.
  const { places, fix } = useLeft();
  const leftDate = weekly ? places.find((p) => p.key === 'dates')?.words ?? null : null;
  const showArrows = weekly && night && !!picked;
  const prev = idx > 0 ? coming[idx - 1] : null;
  const next = idx >= 0 && idx < coming.length - 1 ? coming[idx + 1] : null;
  // A festival's last day comes from the public event read; until it lands, the first day only.
  const fest = ws.series.format === 'festival';
  const festDays = useFestivalDays(ws, fest ? picked?.occurrence_date : null);
  const line1 = festDays ? festivalShortWords(festDays) : every ? dateWords(ws, londonTodayKey())?.heading ?? `Every ${day}` : picked ? shortDate(picked.occurrence_date) : name;
  const line2 = every || picked ? name : '';

  const pub = publicPageOf(ws);
  const occ = weekly && night && picked ? `occurrenceId=${encodeURIComponent(picked.id)}` : '';
  const pageHref = pub.href ? (occ ? `${pub.href}${pub.href.includes('?') ? '&' : '?'}${occ}` : pub.href) : null;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const everyLink = everyLinkOf(sheetLink, pub.href, origin);
  const link = every ? everyLink : sheetLink ?? (pageHref ? `${origin}${pageHref}` : '');
  const shareText = fest ? 'Share the festival' : night && picked ? `Share ${shortDate(picked.occurrence_date)}` : 'Share the event';

  return (
    <div className="evs">
      <div className="evs-top">
        <Link to={P3_PATHS.events} className="evs-back" data-testid="evs-back">&lsaquo; My events</Link>
        {pill && (
          <span className="evs-pill" data-testid="evs-pill" style={{ color: pill.color, background: pill.bg, whiteSpace: pill.nowrap ? 'nowrap' : undefined }}>{pill.word}</span>
        )}
      </div>
      <div className="evs-date">
        {showArrows && (
          <button type="button" className="evs-arrow" aria-label="Earlier date" data-testid="evs-prev" disabled={!prev} onClick={() => prev && onPick(prev.id)}>&lsaquo;</button>
        )}
        <div className="evs-mid">
          <h1 className="evs-l1" data-testid="evs-l1">{line1}</h1>
          {line2 && <div className="evs-l2" data-testid="evs-l2">{line2}{flags.organiserExtraDate && weekly && night && picked?.added_by_hand === true && <>{' '}<span className="x-pill" data-testid="extra-pill">Extra</span></>}</div>}
        </div>
        {showArrows && (
          <button type="button" className="evs-arrow" aria-label="Later date" data-testid="evs-next" disabled={!next} onClick={() => next && onPick(next.id)}>&rsaquo;</button>
        )}
      </div>
      {onAllDates && <button type="button" className="evs-all" data-testid="evs-all-dates" onClick={onAllDates}>All dates</button>}
      {leftDate && <button type="button" className="left-box" data-testid="evs-left-date" data-left="dates" onClick={() => fix?.('dates')}>{leftDate}</button>}
      <div className="evs-foot" data-testid="evs-foot">
        <div className="evs-btns">
          {pageHref
            ? <a className="evs-btn evs-see" data-testid="evs-see" href={pageHref} target="_blank" rel="noopener noreferrer">See it as dancers see it</a>
            : <button type="button" className="evs-btn evs-see" data-testid="evs-see" disabled>See it as dancers see it</button>}
          <button type="button" className="evs-btn evs-share" data-testid="evs-share" disabled={!pageHref || !link} onClick={() => setShareOpen(true)}>{shareText}</button>
        </div>
        {!pageHref && <p className="evs-why" data-testid="evs-why">{pub.why}</p>}
      </div>
      <ShareBox open={shareOpen && !!link} link={link} seeHref={pageHref} onClose={() => setShareOpen(false)} />
    </div>
  );
}
