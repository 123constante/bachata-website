type Props = {
  /** ok = emails stopped; old = the night is over; bad = the link is broken. */
  kind: 'ok' | 'old' | 'bad';
  /** "tonight" */
  onChat: () => void;
  onTonight: () => void;
};

const WORDS = {
  ok: { h: 'Emails stopped for tonight', p: 'You will get no more emails about tonight\u2019s party chat. You are still in the chat.', b: 'Open the chat' },
  old: { h: 'That night is over', p: 'This link was for a night that has ended. No more emails are coming for it.', b: 'See tonight' },
  bad: { h: 'This link does not work', p: 'Open the newest email from us and tap \u201cStop emails for tonight\u201d again.', b: 'See tonight' },
} as const;

/** Where "Stop emails for tonight" in an email lands. The link itself stops them: nothing more to tap. */
const StopEmailsPage = ({ kind, onChat, onTonight }: Props) => {
  const w = WORDS[kind];
  return (
    <main data-testid={`stop-emails-${kind}`} className="mx-auto grid max-w-[440px] gap-[12px] px-[16px] py-[36px] text-center text-foreground">
      <h1 className="m-0 text-[24px] font-extrabold leading-tight">{w.h}</h1>
      <p className="m-0 text-[15px] leading-snug text-muted-foreground">{w.p}</p>
      <button type="button" data-testid="stop-emails-go" onClick={kind === 'ok' ? onChat : onTonight} className="mt-[8px] min-h-[48px] w-full rounded-[12px] bg-primary px-[14px] text-[16px] font-bold text-primary-foreground">{w.b}</button>
      {kind === 'ok' && <p className="m-0 text-[13px] leading-snug text-muted-foreground">Emails for other nights are not changed.</p>}
    </main>
  );
};

export default StopEmailsPage;
