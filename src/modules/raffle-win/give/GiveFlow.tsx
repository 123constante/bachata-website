// The give-away screens with their calls: sending the link, and the "waiting for your friend" band.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { GiveSend, GiveWaiting } from '../screens/GiveScreens';
import { cancelGiveLink, copyWhenReady, giveLink, giveMessage, giveSendPath, leaveCopiedNote, makeGiveLink, type Give } from './giveApi';

const HOME = '/app/home';

/** "Give it to a friend". Nothing is made until a button is tapped; a repeat gives the same link. `onRefused`: read the win again (a friend may have it). */
export function GiveFlow({ winId, night, onBack, onRefused }: { winId: string; night: string; onBack: () => void; onRefused: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [byHand, setByHand] = useState<string | null>(null);
  const inFlight = useRef(false);
  const back = useRef<(() => void) | null>(null);
  // Left this page (Keep my night, phone Back): a slow answer must not open WhatsApp or move them.
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; if (back.current) document.removeEventListener('visibilitychange', back.current); };
  }, []);

  const openWhatsApp = (link: string) => {
    const url = `https://wa.me/?text=${encodeURIComponent(giveMessage(link))}`;
    const tab = window.open(url, '_blank');
    if (tab) { tab.opener = null; navigate(HOME); return; }
    // The new tab was blocked: leave from this one, and show the dashboard when the winner comes back.
    if (!back.current) {
      back.current = () => { if (document.visibilityState === 'visible') navigate(HOME); };
      document.addEventListener('visibilitychange', back.current);
    }
    window.location.assign(url);
  };

  const send = async (how: 'whatsapp' | 'copy') => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setFailed(false); setByHand(null);
    let refused = false;
    const link = makeGiveLink(winId).then((r) => { refused = r.refused; if (!r.token) throw new Error('no link'); return giveLink(r.token); });
    const copied = how === 'copy' ? copyWhenReady(link) : null; // started inside the tap
    let made: string | null = null;
    try { made = await link; } catch { /* band below */ }
    const didCopy = copied ? await copied : false;
    inFlight.current = false;
    if (left.current) return;
    setBusy(false);
    if (!made) { setFailed(true); if (refused) onRefused(); }
    else if (how === 'whatsapp') openWhatsApp(made);
    else if (didCopy) { leaveCopiedNote(); navigate(HOME); }
    else setByHand(made);
  };

  return <GiveSend night={night || undefined} failed={failed} byHand={byHand} busy={busy} onWhatsApp={() => void send('whatsapp')} onCopy={() => void send('copy')} onBack={onBack} />;
}

/** Above the ticket while the link is out. `onChanged`: the server has a new answer for this win, read it again. */
export function GiveWaitingBox({ give, onChanged }: { give: Give; onChanged: (how: 'cancelled' | 'taken' | 'refused' | 'seen') => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => { loadGigPosterFonts(); }, []);
  // The friend can accept while this tab sleeps, and then the ticket is dead: ask again when the winner looks.
  const changed = useRef(onChanged);
  useEffect(() => { changed.current = onChanged; });
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') changed.current('seen'); };
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  const cancel = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setFailed(false);
    const how = await cancelGiveLink(give.winId);
    inFlight.current = false; setBusy(false);
    if (how === 'failed' || how === 'refused') setFailed(true);
    if (how !== 'failed') onChanged(how);
  };
  return <GiveWaiting busy={busy} failed={failed} onAgain={() => navigate(giveSendPath(give))} onCancel={() => void cancel()} />;
}
