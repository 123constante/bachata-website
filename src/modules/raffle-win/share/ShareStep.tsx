import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { OpenNight } from '../model';
import { flags } from '@/lib/featureFlags';
import {
  canvasToPng, downloadPng, posterFileName, posterText, renderPoster, sharePosterFile,
} from '../sharePoster';

// Raffle winner journey, Share step (prototype v6). Controlled, unrouted (W4b wires it).
// Share is unconditional: no raffleSharePoster flag check here. Reuses sharePoster.ts untouched.

export type ShareStepProps = {
  night: OpenNight;
  dancersInDraw: number | null;
  /** Poster/share link, shown on the poster and in the share text. */
  link: string;
  /** Winner first name for the poster; falls back to "A dancer". */
  firstName?: string | null;
  /** Share completed, or "Skip, show my QR". */
  onDone: () => void;
};

const btn = 'flex min-h-[56px] w-full items-center justify-center rounded-[18px] px-[16px] text-[17px] font-bold';

export function ShareStep({ night, dancersInDraw, link, firstName = null, onDone }: ShareStepProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const text = useMemo(() => {
    const t = posterText({ firstName, night, poolCount: dancersInDraw, origin: '' });
    return { ...t, link };
  }, [firstName, night, dancersInDraw, link]);
  const [readyFor, setReadyFor] = useState<typeof text | null>(null);
  const ready = readyFor === text;
  const v2 = flags.raffleWinCopyV2;
  const fixes = flags.raffleWinFixes || v2;
  const waText = `I won a free night at ${night.title}! https://${link.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')}`;
  const [shareFailed, setShareFailed] = useState(false);

  useEffect(() => {
    let live = true;
    if (ref.current) void renderPoster(ref.current, text).then(() => { if (live) setReadyFor(text); });
    return () => { live = false; };
  }, [text]);

  const png = async () => (ref.current ? canvasToPng(ref.current) : null);
  const save = async () => {
    setShareFailed(false);
    const b = await png();
    if (b) downloadPng(b, posterFileName(text.title));
  };
  const share = async () => {
    setShareFailed(false);
    const b = await png();
    if (!b) return;
    const r = await sharePosterFile(b, text);
    if (fixes && r === 'failed') setShareFailed(true);
    if (r === 'shared') onDone(); // cancelled / failed / downloaded: stay on this step
  };

  return (
    <div className="flex min-h-full flex-col bg-[#150a1c] text-[#f7ecd9]">
      <main className="flex flex-1 flex-col gap-[14px] px-[20px] pb-[12px] pt-[16px]">
        <span className="flex items-center gap-[6px] text-[11.5px] font-semibold uppercase tracking-[.14em] text-[#3ddbb4]">
          <Check aria-hidden="true" className="h-[14px] w-[14px]" /> Night confirmed
        </span>
        <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-tight">{v2 ? 'You won! Show your friends' : 'Share your win'}</h1>
        {v2 && <p data-testid="share-friends-note" className="text-[16px] text-[rgba(247,236,217,.68)]">Your friends can enter the next draw too.</p>}
        {!v2 && <p className="text-[16px] text-[rgba(247,236,217,.68)]">Tell your friends you are going. Your QR code is one tap back.</p>}
        <canvas
          ref={ref}
          role="img"
          aria-label={`Share poster: won a free night at ${text.title}`}
          className={`mx-auto aspect-[4/5] ${v2 ? 'w-[272px]' : 'w-[232px]'} rounded-[16px] shadow-lg transition-opacity ${ready ? '' : 'opacity-35'}`}
        />
        {ready ? null : <p role="status" className="text-center text-[13.5px] text-[rgba(247,236,217,.68)]">Drawing your poster&hellip;</p>}
        {fixes && <p className="text-center text-[13.5px] text-[rgba(247,236,217,.68)]">Your QR is saved in your dashboard and emailed to you.</p>}
        {fixes && shareFailed && (
          <p role="alert" data-testid="share-failed" className="text-center text-[13.5px] font-semibold text-[#ff5470]">Couldn&rsquo;t share. Try Save image.</p>
        )}
      </main>
      {v2 ? (
        <footer className="flex flex-col gap-[10px] px-[20px] pb-[22px] pt-[12px]">
          <a data-testid="share-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
            target="_blank" rel="noopener noreferrer"
            className={`${btn} bg-[#25D366] text-[#0b2e13]`}>Send on WhatsApp</a>
          <button type="button" disabled={!ready} onClick={() => void share()}
            className={`${btn} border-[1.5px] border-[rgba(247,236,217,.16)] disabled:opacity-40`}>Share</button>
          <button type="button" disabled={!ready} onClick={() => void save()}
            className="min-h-[44px] text-[15px] font-semibold text-[rgba(247,236,217,.68)] disabled:opacity-40">Save image</button>
          <button type="button" data-testid="share-show-qr" onClick={onDone}
            className="min-h-[44px] text-[15px] font-semibold text-[rgba(247,236,217,.68)] underline underline-offset-4">Show my QR</button>
        </footer>
      ) : fixes ? (
        <footer className="flex flex-col gap-[10px] px-[20px] pb-[22px] pt-[12px]">
          <button type="button" data-testid="share-show-qr" onClick={onDone}
            className={`${btn} bg-[#ec3458] text-white`}>Show my QR</button>
          <button type="button" disabled={!ready} onClick={() => void share()}
            className={`${btn} border-[1.5px] border-[rgba(247,236,217,.16)] disabled:opacity-40`}>Share</button>
          <button type="button" disabled={!ready} onClick={() => void save()}
            className="min-h-[44px] text-[15px] font-semibold text-[rgba(247,236,217,.68)] underline underline-offset-4 disabled:opacity-40">Save image</button>
        </footer>
      ) : (
        <footer className="flex flex-col gap-[10px] px-[20px] pb-[22px] pt-[12px]">
          <button type="button" disabled={!ready} onClick={() => void share()}
            className={`${btn} bg-[#ec3458] text-white disabled:opacity-40`}>Share</button>
          <button type="button" disabled={!ready} onClick={() => void save()}
            className={`${btn} border-[1.5px] border-[rgba(247,236,217,.16)] disabled:opacity-40`}>Save image</button>
          <button type="button" onClick={onDone}
            className="min-h-[44px] text-[15px] font-semibold text-[rgba(247,236,217,.68)] underline underline-offset-4">Skip, show my QR</button>
        </footer>
      )}
    </div>
  );
}
