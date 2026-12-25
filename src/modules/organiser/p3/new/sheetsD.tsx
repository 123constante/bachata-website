import { useEffect, useMemo, useRef, useState } from 'react';
import { uploadToR2, MAX_VIDEO_BYTES } from '@/lib/uploadToR2';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, checkFlyerFile } from '../../shared/flyerModel';
import { PAYMENT_LABEL, type PaymentMethod } from '../../events/paymentModel';
import { COPY, togglePay, type CreateDraft } from './model';
import type { SheetProps } from './sheetsNameDate';
import './sheetsD.css';

/**
 * Flyer hold-in-draft rule (same as CreateStepsV2): the picked cover File is kept, never uploaded here.
 * The save hook uploads it after the create lands. The page reads it with heldCover(), and flyerStore keeps it across a reload.
 */
let held: { seriesId: string; file: File } | null = null;
/** The held flyer is keyed to the draft it was picked for; any other series id gets nothing. */
export const heldCover = (seriesId: string): File | null => (held && held.seriesId === seriesId ? held.file : null);
export const setHeldCover = (f: File | null, seriesId: string): void => { held = f ? { seriesId, file: f } : null; };

const VIDEO_LINK = /^https:\/\/(www\.|m\.)?(youtube\.com\/\S+|youtu\.be\/\S+|vimeo\.com\/\S+|player\.vimeo\.com\/\S+)$/i;
const WORDS = { link: 'Paste your link first.', notReady: 'Selling tickets here is not ready yet.' };

function Head({ title, close, disabled }: { title: string; close: () => void; disabled?: boolean }) {
  return <header className="nns-head"><b>{title}</b><button type="button" className="nns-link" onClick={close} disabled={disabled} data-testid="nns-close">Close</button></header>;
}

type TView = 'start' | 'web' | 'door' | 'free';

/** Tickets: each save writes the draft at once (so Close never drops something shown as Saved). Selling here is not wired. */
export function TicketsSheet({ draft, commit, close }: SheetProps) {
  const [pay, setPay] = useState(draft.pay);
  const [url, setUrl] = useState(draft.ticketUrl);
  const [view, setView] = useState<TView>('start');
  const [err, setErr] = useState<string | null>(null);
  const [linkTyped, setLinkTyped] = useState(draft.ticketUrl);
  const [notReady, setNotReady] = useState(false);
  const save = (nextPay: PaymentMethod[], nextUrl: string) => {
    setPay(nextPay); setUrl(nextUrl);
    commit((d) => ({ ...d, pay: nextPay, ticketUrl: nextUrl }));
  };
  const back = <button type="button" className="nnd-link" onClick={() => { setErr(null); setView('start'); }} data-testid="nnd-back">&lsaquo; Back</button>;
  const warn = err ? <p className="nnd-bad" role="alert" data-testid="nnd-err">{err}</p> : null;

  if (view === 'web') {
    const saveLink = () => {
      const t = linkTyped.trim();
      if (!t) { setErr(WORDS.link); return; }
      if (!/^https:\/\/\S+$/i.test(t)) { setErr(COPY.ticketUrl); return; }
      save(pay.includes('ticket_link') ? pay : togglePay(pay, 'ticket_link'), t); setErr(null); setView('start');
    };
    return (
      <>
        <Head title="Tickets" close={close} />
        <label>Ticket link<input className="nnd-in" type="url" placeholder="Paste your ticket page" value={linkTyped} onChange={(e) => setLinkTyped(e.target.value)} data-testid="nnd-link" /></label>
        {warn}
        <button type="button" className="nnd-ghost" onClick={saveLink} data-testid="nnd-save-link">Save my link</button>
        {url && <button type="button" className="nnd-quiet" onClick={() => { setLinkTyped(''); save(pay.filter((m) => m !== 'ticket_link'), ''); setView('start'); }} data-testid="nnd-off-link">Take it off</button>}
        {back}
      </>
    );
  }
  if (view === 'door' || view === 'free') {
    const code = view === 'door' ? 'door' : 'free';
    const on = pay.includes(code);
    return (
      <>
        <Head title="Tickets" close={close} />
        <div className="nnd-get" data-testid="nnd-state">{on ? `Saved. Dancers see: ${view === 'door' ? 'Pay at the door.' : 'Free entry.'}` : 'Taken off.'}</div>
        {on
          ? <button type="button" className="nnd-quiet" onClick={() => save(togglePay(pay, code), url)} data-testid="nnd-off">Take it off</button>
          : <button type="button" className="nnd-ghost" onClick={() => save(togglePay(pay, code), url)} data-testid="nnd-on">Put it back</button>}
        {back}
      </>
    );
  }
  const row = (v: TView, label: string, on: boolean) => (
    <button type="button" key={v} onClick={() => { if ((v === 'door' || v === 'free') && !pay.includes(v)) save(togglePay(pay, v), url); setView(v); }} data-testid={`nnd-row-${v}`}>{label}<span aria-hidden="true">{on ? '✓' : '›'}</span></button>
  );
  return (
    <>
      <Head title="Tickets" close={close} />
      <div className="nnd-hero" data-testid="nnd-hero">
        <span className="nnd-tag">Best for you</span><b>Sell tickets here</b>
        <ul className="nnd-ticks"><li>No booking fee</li><li>Money goes to your own Stripe</li><li>Buyer list and door check-in</li></ul>
        <button type="button" className="nnd-go" onClick={() => setNotReady(true)} data-testid="nnd-set">Set my price</button>
        {notReady && <p className="nnd-why" role="status" data-testid="nnd-not-ready">{WORDS.notReady}</p>}
      </div>
      <div className="nnd-rows">
        {row('web', 'I use another website', !!url.trim())}
        {row('door', PAYMENT_LABEL.door, pay.includes('door'))}
        {row('free', 'Free entry', pay.includes('free'))}
      </div>
    </>
  );
}

/** Flyer: the main picture. Edits a local pick; Done holds it (uploaded after the create lands); Close discards. */
export function FlyerSheet({ draft, close }: SheetProps) {
  const sid = draft.seriesId;
  const [file, setFile] = useState<File | null>(heldCover(sid));
  // only a change made here is held: Done on an untouched sheet never drops a flyer that came back from storage meanwhile
  const changed = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const preview = useMemo(() => (file && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(preview); }, [preview]);
  const pick = (f: File | undefined) => {
    if (!f) return;
    const p = checkFlyerFile(f);
    if (p) { setProblem(FLYER_PROBLEM_COPY[p]); return; }
    changed.current = true; setProblem(null); setFile(f);
  };
  const done = () => { if (changed.current && file !== heldCover(sid)) setHeldCover(file, sid); close(); };
  return (
    <>
      <Head title="Flyer and photos" close={close} />
      <p className="nnd-why">{file ? 'Dancers see this one first. It uploads when the event is saved.' : 'Start with your flyer.'}</p>
      <div className="nnd-pics">
        {file && (
          <div className="nnd-pic" data-testid="nnd-cover">
            {preview ? <img src={preview} alt="Your flyer" /> : <span>{file.name}</span>}
            <span className="nnd-badge">&#9733; Main</span>
          </div>
        )}
        <label className="nnd-add">{file ? 'Change' : '+ Add'}
          <input type="file" accept={FLYER_ACCEPT} className="nnd-file" onChange={(e) => pick(e.target.files?.[0])} data-testid="nnd-cover-input" />
        </label>
      </div>
      {problem && <p className="nnd-bad" role="alert" data-testid="nnd-flyer-err">{problem}</p>}
      {file && <button type="button" className="nnd-quiet" onClick={() => { changed.current = true; setFile(null); setProblem(null); }} data-testid="nnd-cover-remove">Remove</button>}
      <button type="button" className="nnd-main" onClick={done} data-testid="nnd-done">Done</button>
    </>
  );
}

/** Video: upload (50 MB cap) or a YouTube / Vimeo link. Every Add, Remove and upload is written at once. */
export function VideoSheet({ draft, commit, close, onBusy, closeRef }: SheetProps & { onBusy?: (busy: boolean) => void; closeRef?: { current: (() => void) | null } }) {
  const [list, setList] = useState<string[]>(draft.videoUrls ?? []);
  const [link, setLink] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Tell the host while an upload runs, so a background tap or Escape cannot close the sheet and lose it.
  useEffect(() => { onBusy?.(busy); }, [busy, onBusy]);
  useEffect(() => () => onBusy?.(false), [onBusy]);
  // The text a Close tap already tried to add: a second Close with the same text closes.
  const tried = useRef('');
  const add = (): boolean => {
    const t = link.trim();
    if (!VIDEO_LINK.test(t)) { setErr('Paste a YouTube or Vimeo link that starts with https://'); return false; }
    setErr(null); setLink(''); setList((l) => (l.includes(t) ? l : [...l, t]));
    commit((c: CreateDraft) => ((c.videoUrls ?? []).includes(t) ? c : { ...c, videoUrls: [...(c.videoUrls ?? []), t] }));
    return true;
  };
  const remove = (u: string) => {
    tried.current = '';
    setList((l) => l.filter((x) => x !== u));
    commit((c: CreateDraft) => ({ ...c, videoUrls: (c.videoUrls ?? []).filter((x) => x !== u) }));
  };
  const closeSheet = () => {
    const t = link.trim();
    if (t && tried.current !== t) { tried.current = t; add(); return; }
    close();
  };
  if (closeRef) closeRef.current = closeSheet;
  useEffect(() => () => { if (closeRef) closeRef.current = null; }, [closeRef]);
  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('video/')) { setErr('Choose a video file.'); return; }
    if (f.size > MAX_VIDEO_BYTES) { setErr(`That video is ${(f.size / 1048576).toFixed(1)} MB. The limit is 50 MB. Please choose a shorter or smaller video.`); return; }
    setErr(null); setBusy(true);
    try {
      const u = await uploadToR2(f, 'venue-videos');
      setList((l) => [...l, u]);
      // P424: an uploaded video is kept at once, so closing the sheet any way never throws it away
      commit((c: CreateDraft) => ({ ...c, videoUrls: [...(c.videoUrls ?? []), u] }));
    }
    catch (e) {
      const m = e instanceof Error ? e.message : '';
      setErr(!m || /photo|jpg|png|webp/i.test(m) ? 'The video did not upload. Try again, or paste a link.' : m);
    }
    finally { setBusy(false); }
  };
  return (
    <>
      <Head title="Video" close={closeSheet} disabled={busy} />
      {list.map((u) => (
        <div className="nnd-vrow" key={u} data-testid="nnd-vrow"><span>{u}</span><button type="button" className="nnd-quiet" onClick={() => remove(u)} data-testid="nnd-vremove">Remove</button></div>
      ))}
      <label className="nnd-up" aria-disabled={busy}>{busy ? 'Uploading\u2026' : '⬆ Upload from my phone'}
        <input type="file" accept="video/*" className="nnd-file" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} data-testid="nnd-video-input" />
      </label>
      <div className="nnd-linkrow">
        <input className="nnd-in" type="url" aria-label="Video link" placeholder="Or paste a YouTube link" value={link} onChange={(e) => setLink(e.target.value)} data-testid="nnd-video-link" />
        <button type="button" className="nnd-addbtn" onClick={add} data-testid="nnd-video-add">Add</button>
      </div>
      <p className="nnd-why">YouTube or Vimeo link, or a short clip up to 50 MB.</p>
      {err && <p className="nnd-bad" role="alert" data-testid="nnd-video-err">{err}</p>}
    </>
  );
}
