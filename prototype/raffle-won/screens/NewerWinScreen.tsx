// An old winner link when the same person has a newer win (drawing 2027-01-02). Shows things only.
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';

export type NewerWinKind = 'new' | 'kept' | 'out';

const COPY: Record<NewerWinKind, { icon: string; h: string; p: string; button?: string }> = {
  new: { icon: '\u2605', h: 'You have a new free night', p: 'That link was for an earlier win. You have won again since.', button: 'Pick your night' },
  kept: { icon: '\u2605', h: 'You have a new free night', p: 'No nights are open right now. Check back soon. Your new prize is kept.' },
  out: { icon: '\u263E', h: 'Sign in to check your link', p: 'This may be an old link. Sign in and we will show you what is waiting for you.', button: 'Sign in' },
};

export default function NewerWinScreen({ kind, onAction }: { kind: NewerWinKind; onAction: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  const c = COPY[kind];
  return (
    <main className="flex min-h-[calc(100svh-106px-env(safe-area-inset-bottom))] md:min-h-[calc(100svh-var(--app-header-h,60px)-env(safe-area-inset-bottom))] flex-col bg-[#150a1c] px-5 py-6 text-center text-[#f7ecd9]" data-testid={`win-newer-${kind}`} style={{ fontFamily: '"Bricolage Grotesque", system-ui, sans-serif' }}>
      <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5">
          <div aria-hidden="true" className="flex h-[104px] w-[104px] items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-[48px] text-[#f5b942]">{c.icon}</div>
          <h1 style={{ fontSize: 34, fontWeight: 800, letterSpacing: 'normal', lineHeight: 1.05 }}>{c.h}</h1>
          <p className="max-w-[300px] text-[#f7ecd9]/70" style={{ fontSize: 16, fontWeight: 400, lineHeight: 1.4 }}>{c.p}</p>
        </div>
        {c.button
          ? <button type="button" className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white" onClick={onAction}>{c.button}</button>
          : <Link to="/" className="flex h-[44px] w-full items-center justify-center" style={{ fontSize: 16, fontWeight: 600, color: '#f7ecd9', textDecoration: 'underline' }}>See what is on</Link>}
      </div>
    </main>
  );
}
