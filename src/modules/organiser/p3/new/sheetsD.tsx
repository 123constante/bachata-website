import { useEffect, useMemo, useState } from 'react';
import { uploadToR2, MAX_VIDEO_BYTES } from '@/lib/uploadToR2';
import { FLYER_ACCEPT, FLYER_PROBLEM_COPY, checkFlyerFile } from '../../shared/flyerModel';
import { PAYMENT_LABEL } from '../../events/paymentModel';
import { priceLabel, pricesProblem, type PriceRow } from '../../events/seriesExtras';
import { COPY, togglePay, type CreateDraft } from './model';
import type { SheetProps } from './sheetsNameDate';
import './sheetsD.css';

/**
 * Flyer hold-in-draft rule (same as CreateStepsV2): the picked cover File is kept, never uploaded here.
 * The save hook uploads it after the create lands. The page reads it with heldCover().
 */
let held: File | null = null;
export const heldCover = (): File | null => held;
export const setHeldCover = (f: File | null): void => { held = f; };

const PRICE = /^\d{1,6}(\.\d{1,2})?$/;
const VIDEO_LINK = /^https:\/\/(www\.|m\.)?(youtube\.com\/\S+|youtu\.be\/\S+|vimeo\.com\/\S+|player\.vimeo\.com\/\S+)$/i;
const WORDS = { link: 'Paste your link first.', price: 'Type your price first.', badPrice: 'Use a price like 12 or 12.50.' };

/** What the person gets per ticket (the mockup's sentence); the fee line is the existing sell copy, no money is computed beyond the words. */
export const getWords = (v: string): string => {
  if (v.trim() === '') return 'Type your price. 0 is free.';
  const p = parseFloat(v);
  return p > 0 ? `You get about £${Math.max(0, p - p * 0.015 - 0.2).toFixed(2)} per ticket. No booking fee.` : 'Free ticket. Nothing to pay.';
};

function Head({ title, close }: { title: string; close: () => void }) {
  return <header className="nns-head"><b>{title}</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>;
}

type TView = 'start' | 'sell' | 'web' | 'door' | 'free';

/** Tickets: edits a local copy of how to pay, the price and the link. Done writes the draft; Close discards. */
export function TicketsSheet({ draft, commit, close }: SheetProps) {
  const [pay, setPay] = useState(draft.pay);
  const [prices, setPrices] = useState<PriceRow[]>(draft.prices);
  const [url, setUrl] = useState(draft.ticketUrl);
  const [view, setView] = useState<TView>('start');
  const [typed, setTyped] = useState(draft.prices[0]?.price ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [linkTyped, setLinkTyped] = useState(draft.ticketUrl);
  const dirty = JSON.stringify([pay, prices, url]) !== JSON.stringify([draft.pay, draft.prices, draft.ticketUrl]);
  const done = () => { if (dirty) commit((d) => ({ ...d, pay, prices, ticketUrl: url })); close(); };
  const back = <button type="button" className="nnd-link" onClick={() => { setErr(null); setView('start'); }} data-testid="nnd-back">&lsaquo; Back</button>;
  const warn = err ? <p className="nnd-bad" role="alert" data-testid="nnd-err">{err}</p> : null;

  if (view === 'sell') {
    const save = () => {
      const t = typed.trim();
      if (!t) { setErr(WORDS.price); return; }
      if (!PRICE.test(t)) { setErr(WORDS.badPrice); return; }
      const row: PriceRow = { ...(prices[0] ?? { id: crypto.randomUUID(), name: 'Ticket', currency: 'GBP' as const }), price: t };
      const next = [row, ...prices.slice(1)];
      if (pricesProblem(next)) { setErr(pricesProblem(next)); return; }
      setPrices(next); setErr(null); setView('start');
    };
    return (
      <>
        <Head title="Tickets" close={close} />
        <p className="nnd-q">What does a ticket cost?</p>
        <label className="nnd-price">&pound;<input inputMode="decimal" placeholder="0" aria-label="Ticket price in pounds" value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="nnd-price" /></label>
        <div className="nnd-get" data-testid="nnd-get">{getWords(typed)}</div>
        {warn}
        <button type="button" className="nnd-go" onClick={save} data-testid="nnd-save-price">Save my price</button>
        {back}
      </>
    );
  }
  if (view === 'web') {
    const save = () => {
      const t = linkTyped.trim();
      if (!t) { setErr(WORDS.link); return; }
      if (!/^https:\/\/\S+$/i.test(t)) { setErr(COPY.ticketUrl); return; }
      setUrl(t); setPay((p) => (p.includes('ticket_link') ? p : togglePay(p, 'ticket_link'))); setErr(null); setView('start');
    };
    return (
      <>
        <Head title="Tickets" close={close} />
        <label>Ticket link<input className="nnd-in" type="url" placeholder="Paste your ticket page" value={linkTyped} onChange={(e) => setLinkTyped(e.target.value)} data-testid="nnd-link" /></label>
        {warn}
        <button type="button" className="nnd-ghost" onClick={save} data-testid="nnd-save-link">Save my link</button>
        {url && <button type="button" className="nnd-quiet" onClick={() => { setUrl(''); setLinkTyped(''); setPay((p) => p.filter((m) => m !== 'ticket_link')); setView('start'); }} data-testid="nnd-off-link">Take it off</button>}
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
          ? <button type="button" className="nnd-quiet" onClick={() => setPay(togglePay(pay, code))} data-testid="nnd-off">Take it off</button>
          : <button type="button" className="nnd-ghost" onClick={() => setPay(togglePay(pay, code))} data-testid="nnd-on">Put it back</button>}
        {back}
      </>
    );
  }
  const row = (v: TView, label: string, on: boolean) => (
    <button type="button" key={v} onClick={() => { if ((v === 'door' || v === 'free') && !pay.includes(v)) setPay(togglePay(pay, v)); setView(v); }} data-testid={`nnd-row-${v}`}>{label}<span aria-hidden="true">{on ? '✓' : '›'}</span></button>
  );
  const priced = prices.length > 0;
  return (
    <>
      <Head title="Tickets" close={close} />
      <div className="nnd-hero" data-testid="nnd-hero">
        {priced ? (
          <>
            <span className="nnd-tag">Price set</span><b>Selling here</b>
            <ul className="nnd-ticks">{prices.map((r) => <li key={r.id}>{r.name || 'Ticket'}, {priceLabel(r)}</li>)}</ul>
            <button type="button" className="nnd-go" onClick={() => setView('sell')} data-testid="nnd-change">Change my price</button>
          </>
        ) : (
          <>
            <span className="nnd-tag">Best for you</span><b>Sell tickets here</b>
            <ul className="nnd-ticks"><li>No booking fee</li><li>Money goes to your own Stripe</li><li>Buyer list and door check-in</li></ul>
            <button type="button" className="nnd-go" onClick={() => setView('sell')} data-testid="nnd-set">Set my price</button>
          </>
        )}
      </div>
      <div className="nnd-rows">
        {row('web', 'I use another website', !!url.trim())}
        {row('door', PAYMENT_LABEL.door, pay.includes('door'))}
        {row('free', 'Free entry', pay.includes('free'))}
      </div>
      <button type="button" className="nnd-main" onClick={done} data-testid="nnd-done">Done</button>
    </>
  );
}

/** Flyer: the main picture. Edits a local pick; Done holds it (uploaded after the create lands); Close discards. */
export function FlyerSheet({ close }: SheetProps) {
  const [file, setFile] = useState<File | null>(held);
  const [problem, setProblem] = useState<string | null>(null);
  const preview = useMemo(() => (file && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(preview); }, [preview]);
  const pick = (f: File | undefined) => {
    if (!f) return;
    const p = checkFlyerFile(f);
    if (p) { setProblem(FLYER_PROBLEM_COPY[p]); return; }
    setProblem(null); setFile(f);
  };
  const done = () => { if (file !== held) setHeldCover(file); close(); };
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
      {file && <button type="button" className="nnd-quiet" onClick={() => { setFile(null); setProblem(null); }} data-testid="nnd-cover-remove">Remove</button>}
      <button type="button" className="nnd-main" onClick={done} data-testid="nnd-done">Done</button>
    </>
  );
}

/** Video: upload (50 MB cap) or a YouTube / Vimeo link. Edits a local list; Done writes default_video_urls. */
export function VideoSheet({ draft, commit, close }: SheetProps) {
  const [list, setList] = useState<string[]>(draft.videoUrls ?? []);
  const [link, setLink] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(list) !== JSON.stringify(draft.videoUrls ?? []);
  const done = () => { if (dirty) commit((d: CreateDraft) => ({ ...d, videoUrls: list })); close(); };
  const add = () => {
    const t = link.trim();
    if (!VIDEO_LINK.test(t)) { setErr('Paste a YouTube or Vimeo link that starts with https://'); return; }
    setErr(null); setLink(''); setList((l) => (l.includes(t) ? l : [...l, t]));
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('video/')) { setErr('Choose a video file.'); return; }
    if (f.size > MAX_VIDEO_BYTES) { setErr(`That video is ${(f.size / 1048576).toFixed(1)} MB. The limit is 50 MB. Please choose a shorter or smaller video.`); return; }
    setErr(null); setBusy(true);
    try { const u = await uploadToR2(f, 'events'); setList((l) => [...l, u]); }
    catch (e) { setErr(e instanceof Error ? e.message : 'The video did not upload. Try again.'); }
    finally { setBusy(false); }
  };
  return (
    <>
      <Head title="Video" close={close} />
      {list.map((u, i) => (
        <div className="nnd-vrow" key={u} data-testid="nnd-vrow"><span>{u}</span><button type="button" className="nnd-quiet" onClick={() => setList(list.filter((_, j) => j !== i))} data-testid="nnd-vremove">Remove</button></div>
      ))}
      <label className="nnd-up" aria-disabled={busy}>{busy ? 'Uploading…' : '⬆ Upload from my phone'}
        <input type="file" accept="video/*" className="nnd-file" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} data-testid="nnd-video-input" />
      </label>
      <div className="nnd-linkrow">
        <input className="nnd-in" type="url" aria-label="Video link" placeholder="Paste a video link" value={link} onChange={(e) => setLink(e.target.value)} data-testid="nnd-video-link" />
        <button type="button" className="nnd-addbtn" onClick={add} data-testid="nnd-video-add">Add</button>
      </div>
      <p className="nnd-why">YouTube or Vimeo link, or a short video up to 50 MB.</p>
      {err && <p className="nnd-bad" role="alert" data-testid="nnd-video-err">{err}</p>}
      <button type="button" className="nnd-main" onClick={done} disabled={busy} data-testid="nnd-done">Done</button>
    </>
  );
}
