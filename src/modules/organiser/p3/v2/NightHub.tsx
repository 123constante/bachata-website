import { useState, type ReactNode } from 'react';
import { GoingPeopleSheet, organiserNightView, useMyEventGoing, type MyEventGoingNight } from '@/modules/going';
import { Sheet } from '../screens/Sheet';
import { p3GoingOn, p3GoingSlot, p3NightOf } from '../screens/P3Going';
import { RaffleSheet } from '../events/raffle/RaffleSheet';
import { useRaffleNights, rowFor } from '../events/raffle/RaffleParts';
import type { Night } from '../events/eventsModel';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { flags } from '@/lib/featureFlags';
import { GuestRow, GuestSheet, guestHidden, useGuestRead } from './GuestSheet';
import './nightHub.css';

/** Money as the prototype gbp(): whole pounds with no pence, else 2 decimals. */
export const gbp = (pence: number): string => {
  const p = Number.isFinite(pence) ? Math.max(0, Math.round(pence)) : 0;
  return p % 100 === 0 ? `£${p / 100}` : `£${(p / 100).toFixed(2)}`;
};

const initialOf = (name: string): string => Array.from(name.trim())[0]?.toUpperCase() ?? '';

/** Going card (N-31): up to 3 first-name initials, "+N", "<n> going", chevron. Opens the people list in a sheet. */
function GoingCard({ seriesId, seriesName, occurrenceId, shell = false }: { seriesId: string; seriesName: string; occurrenceId: string; shell?: boolean }) {
  const g = useMyEventGoing(seriesId, { bySeries: true });
  const [open, setOpen] = useState<MyEventGoingNight | null>(null);
  if (p3GoingSlot(g.view) !== 'night') return null;
  const night = p3NightOf(g.nights, { occurrenceId });
  if (!night) return null;
  const v = organiserNightView(night);
  if (!v.openable || night.is_cancelled) return null;
  const count = Math.max(night.going_count, night.people.length);
  const faces = night.people.map((p) => initialOf(p.first_name ?? '')).filter(Boolean).slice(0, 3);
  const more = count - faces.length;
  return (
    <>
      <button type="button" className={shell ? 'nh-going' : 'card going'} data-testid="hub-going" aria-haspopup="dialog" onClick={() => setOpen(night)}>
        {faces.length > 0 && (
          <span className={shell ? 'nh-av' : 'av'} aria-hidden="true">
            {faces.map((f, i) => <i key={i}>{f}</i>)}
            {more > 0 && <i>+{more}</i>}
          </span>
        )}
        <b>{V2.goingN(count)}</b>
        <span className={shell ? 'nh-chev' : 'fgo'} style={shell ? undefined : { marginLeft: 'auto' }} aria-hidden="true">&rsaquo;</span>
      </button>
      {open && (
        <Sheet title={seriesName} onClose={() => setOpen(null)}>
          <GoingPeopleSheet night={open} eventId={seriesId} />
        </Sheet>
      )}
    </>
  );
}

const entriesPill = (n: number): string => V2.raffleOn(n);

/** Raffle row (N-36): one line, pill On / Off, opens today's RaffleSheet. Nothing while loading; no pill on error. */
function RaffleRow({ night }: { night: Night }) {
  const q = useRaffleNights(night.seriesId);
  const [open, setOpen] = useState(false);
  if (q.isPending) return null;
  const n = q.isError || q.data.kind === 'refused' ? null : rowFor(q.data.read, night);
  const pill = n ? (n.raffleOn ? { text: entriesPill(n.entries), off: false } : { text: V2.raffleOff, off: true }) : null;
  return (
    <div className="fwrap">
      <button type="button" className="fbtn ln" data-testid="hub-raffle" onClick={() => setOpen(true)}>
        <span className="lt">{V2.raffle}</span>
        <span className="lv">{pill && <span className={pill.off ? 'pill off' : 'pill'} data-testid="hub-raffle-pill">{pill.text}</span>}</span>
        <span className="fgo" aria-hidden="true">&rsaquo;</span>
      </button>
      {open && <RaffleSheet night={night} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** SH-SHARE: the link box selects all on tap; Copy link uses the clipboard and says what happened. */
function ShareSheet({ open, link, onClose, toast }: { open: boolean; link: string; onClose: () => void; toast: (text: string) => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast(V2.linkCopied);
    } catch {
      toast(V2.linkBlocked);
    }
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
    <V2Sheet open={open} title={V2.shareNight} onClose={onClose}>
      <p className="txt">{V2.shareLine}</p>
      <div className="box" id="f-link" data-testid="share-link" onClick={selectAll}>{link}</div>
      <button type="button" className="btn pri" data-testid="share-copy" onClick={() => { void copy(); }}>{V2.copyLink}</button>
    </V2Sheet>
  );
}

/** Flag-on tiles: Sold / Guests / In the raffle. Numbers only when the read is trustworthy, else a dash. */
function ShellTiles({ occurrenceId, raffleNight, ticketsSold, online, onOpenSold, shareLink, toast, oneOff }: { occurrenceId: string; oneOff: boolean; raffleNight: Night; ticketsSold: number; online: boolean; onOpenSold?: () => void; shareLink: string | null; toast: (text: string) => void }) {
  const gq = useGuestRead(occurrenceId);
  const rq = useRaffleNights(raffleNight.seriesId);
  const [guestOpen, setGuestOpen] = useState(false);
  const [raffleOpen, setRaffleOpen] = useState(false);
  const showGuests = !guestHidden(gq.data);
  const guestN = gq.data && gq.data.ok ? gq.data.counts.names : null;
  const r = rq.isPending || rq.isError || rq.data.kind === 'refused' ? null : rowFor(rq.data.read, raffleNight);
  const raffleTop = r ? (r.raffleOn ? String(r.entries) : V2.raffleOff) : '\u2014';
  const raffleLab = r && !r.raffleOn ? V2.raffle : V2.inTheRaffle;
  const tile = (testid: string, num: string, lab: string, onClick?: () => void) => (
    <button type="button" className="nh-tile" data-testid={testid} disabled={!onClick} onClick={onClick}>
      <span className="nh-num">{num}</span><span className="nh-lab">{lab}</span>
    </button>
  );
  const cols = (online ? 1 : 0) + (showGuests ? 1 : 0) + 1;
  return (
    <>
      <div className="nh-tiles" data-cols={cols} data-testid="hub-tiles">
        {online && tile('hub-sold', String(ticketsSold), V2.sold, onOpenSold)}
        {showGuests && tile('hub-guest', guestN === null ? '\u2014' : String(guestN), V2.guests, () => setGuestOpen(true))}
        {tile('hub-raffle', raffleTop, raffleLab, () => setRaffleOpen(true))}
      </div>
      {showGuests && <GuestSheet occurrenceId={occurrenceId} longDate={raffleNight.dayLabel} link={shareLink} toast={toast} seriesId={raffleNight.seriesId} weekly={!oneOff} open={guestOpen} onClose={() => setGuestOpen(false)} />}
      {raffleOpen && <RaffleSheet night={raffleNight} onClose={() => setRaffleOpen(false)} />}
    </>
  );
}

export interface NightHubProps {
  seriesId: string;
  seriesName: string;
  occurrenceId: string;
  /** The picked night as the Events list sees it (RaffleSheet reads it). */
  raffleNight: Night;
  oneOff: boolean;
  ticketsSold?: number;
  moneyPence?: number;
  /** Flag on: show the Sold tile (default: ticketsSold > 0). */
  online?: boolean;
  /** Flag on: tap on the Sold tile; the tile is disabled without it. */
  onOpenSold?: () => void;
  shareLink: string | null;
  /** Link the Share sheet copies/sends (may carry ?ref=); guest invites keep the plain shareLink. */
  sheetLink?: string | null;
  toast: (text: string) => void;
  /** Rows of later slices (refund, Guest list, Note) render after the Raffle row. */
  children?: ReactNode;
}

/** Slice 5: going card, two tiles, the "This night" group (Raffle row), Share this night. */
export function NightHub({ seriesId, seriesName, occurrenceId, raffleNight, oneOff, ticketsSold = 0, moneyPence = 0, online, onOpenSold, shareLink, sheetLink, toast, children }: NightHubProps) {
  const [shareOpen, setShareOpen] = useState(false);
  if (flags.organiserMatchEventPage) {
    return (
      <div className="nh" data-testid="night-hub">
        {p3GoingOn() && <GoingCard shell seriesId={seriesId} seriesName={seriesName} occurrenceId={occurrenceId} />}
        <ShellTiles occurrenceId={occurrenceId} raffleNight={raffleNight} ticketsSold={ticketsSold} online={online ?? ticketsSold > 0} onOpenSold={onOpenSold} shareLink={shareLink} toast={toast} oneOff={oneOff} />
        {children}
      </div>
    );
  }
  return (
    <div className="hub" data-testid="night-hub">
      {p3GoingOn() && <GoingCard seriesId={seriesId} seriesName={seriesName} occurrenceId={occurrenceId} />}
      <div className="tiles">
        <div className="card tile"><div className="lab">{V2.ticketsSold}</div><div className="num" data-testid="hub-sold">{ticketsSold}</div></div>
        <div className="card tile"><div className="lab">{V2.money}</div><div className="num" data-testid="hub-money">{gbp(moneyPence)}</div><div className="quiet">{V2.afterFees}</div></div>
      </div>
      <div className="grp" data-testid="hub-group">
        <div className="lab hd">{oneOff ? V2.onTheNight : V2.thisNight}</div>
        <div className="card">
          <div className="fb-list">
            <GuestRow occurrenceId={occurrenceId} longDate={raffleNight.dayLabel} link={shareLink} toast={toast} seriesId={seriesId} weekly={!oneOff} />
            <RaffleRow night={raffleNight} />
            {children}
          </div>
        </div>
      </div>
      <div>
        <button type="button" className="btn pri" data-testid="hub-share" disabled={!shareLink} onClick={() => setShareOpen(true)}>{V2.shareNight}</button>
        <div className="why">{V2.shareLine}</div>
      </div>
      <ShareSheet open={shareOpen && !!shareLink} link={(sheetLink ?? shareLink) ?? ''} onClose={() => setShareOpen(false)} toast={toast} />
    </div>
  );
}
