/**
 * Where "Stop emails for tonight" in a party chat email lands.
 * Route: /party-chat/stop-emails?t=<token>  (no sign-in; the token is the secret).
 *
 * Opening it changes nothing and asks the server nothing: mail scanners open every link in an email. Only the
 * button calls party_meetup_stop_v1, which answers the same on a repeat.
 */
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSeo } from '@/lib/seo';

/** ask = not stopped yet; ok = emails stopped; already = they were before; old = the night is over; bad = the link is broken. */
type Kind = 'ask' | 'ok' | 'already' | 'old' | 'bad';

const STILL_IN = 'You will get no more emails about tonight\u2019s party chat. You are still in the chat.';
const WORDS: Record<Kind, { h: string; p: string; b: string }> = {
  ask: { h: 'Stop emails for tonight?', p: 'You will get no more emails about tonight\u2019s party chat. You stay in the chat.', b: 'Stop emails for tonight' },
  ok: { h: 'Emails stopped for tonight', p: STILL_IN, b: 'Open the chat' },
  already: { h: 'Already stopped', p: STILL_IN, b: 'Open the chat' },
  old: { h: 'That night is over', p: 'This link was for a night that has ended. No more emails are coming for it.', b: 'See tonight' },
  bad: { h: 'This link does not work', p: 'Open the newest email from us and tap \u201cStop emails for tonight\u201d again.', b: 'See tonight' },
};

const CAP_MS = 15_000;
/** null: nothing clear came back (error, no signal, too slow, an unknown reply). */
const stop = async (token: string): Promise<Kind | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cap = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), CAP_MS); });
  const got = await Promise.race([rpcLoose('party_meetup_stop_v1', { p_token: token }), cap]);
  clearTimeout(timer);
  const d = (got && !got.error ? got.data : null) as { ok?: unknown; already?: unknown; error?: unknown } | null;
  if (d?.ok === true) return d.already === true ? 'already' : 'ok';
  return d?.error === 'link_old' ? 'old' : d?.error === 'link_bad' ? 'bad' : null;
};

const StopEmailsPage = () => {
  const token = (useSearchParams()[0].get('t') ?? '').trim();
  const nav = useNavigate();
  const [kind, setKind] = useState<Kind>(token ? 'ask' : 'bad');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sending = useRef(false); // a double tap calls once
  useSeo({ title: 'Stop party chat emails', description: 'Stop the emails about tonight\u2019s Bachata Calendar party chat.', noindex: true });
  const go = async () => {
    if (kind !== 'ask') { nav(kind === 'ok' || kind === 'already' ? '/app/nights' : '/tonight'); return; }
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailed(false);
    const got = await stop(token);
    sending.current = false;
    setBusy(false);
    if (got) setKind(got);
    else setFailed(true);
  };
  const w = WORDS[kind];
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('tonight')}>
      <section data-testid={`stop-emails-${kind}`} aria-live="polite" className="mx-auto grid max-w-[440px] gap-[12px] px-[16px] py-[36px] text-center text-foreground">
        <h1 className="m-0 text-[24px] font-extrabold leading-tight">{w.h}</h1>
        <p className="m-0 text-[15px] leading-snug text-muted-foreground">{w.p}</p>
        {failed && <p role="alert" className="m-0 text-[15px] font-bold leading-snug">That did not work. Check your connection and try again.</p>}
        <button type="button" data-testid="stop-emails-go" disabled={busy} onClick={() => void go()} className="mt-[8px] min-h-[48px] w-full rounded-[12px] bg-primary px-[14px] text-[16px] font-bold text-primary-foreground disabled:opacity-60">{busy ? <>Stopping&hellip;</> : w.b}</button>
        {kind !== 'old' && kind !== 'bad' && <p className="m-0 text-[13px] leading-snug text-muted-foreground">Emails for other nights are not changed.</p>}
      </section>
    </GlobalLayout>
  );
};

export default StopEmailsPage;
