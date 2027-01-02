// S1: "People waiting" with the pages that go in each link. Shows things only; the data comes in as props.
import { useState } from 'react';
import { Input } from '@/components/ui/input';

// Same sizes as AdminPeopleWaitingPage (px on purpose: the public site shrinks rem on phones).
const BTN = 'inline-flex h-[44px] shrink-0 items-center justify-center rounded-[12px] bg-primary px-[12px] text-[14px] font-semibold text-primary-foreground disabled:opacity-50';
const QUIET = 'inline-flex h-[44px] shrink-0 items-center justify-center rounded-[12px] border border-border px-[12px] text-[14px] font-semibold';
const SM = 'text-[13px] leading-[18.2px] text-muted-foreground';
const MSG = 'my-[14px] text-[14px] leading-[19.6px]';
const ERR = 'mt-[8px] text-[13px] leading-[18.2px] text-destructive';

export type LinkPage = { id: string; name: string; why: string; ticked: boolean };
export type Person = {
  id: string;
  name: string;
  facts: string;
  status: string | null;
  /** Their own teacher page; null = the link carries organiser pages only. */
  own: string | null;
  pages: LinkPage[];
};
export type Open = { id: string; state: 'loading' | 'ready' | 'error' | 'shareFailed' | 'sharing' } | null;

type Props = {
  state: 'ready' | 'loading' | 'error';
  people: Person[];
  loose: Person[];
  total: number;
  search: string;
  open: Open;
  toast: string | null;
  onSearch: (v: string) => void;
  onOpen: (id: string | null) => void;
  onShare: (p: Person, ids: string[]) => void;
  onRetry: () => void;
};

function Card({ p, open, onOpen, onShare, onRetry }: { p: Person; open: Open } & Pick<Props, 'onOpen' | 'onShare' | 'onRetry'>) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(p.pages.map((g) => [g.id, g.ticked])));
  const mine = open?.id === p.id ? open : null;
  const picked = p.pages.filter((g) => on[g.id]).map((g) => g.id);
  const nothing = !p.own && picked.length === 0;
  return (
    <li className="mb-[8px] rounded-[12px] border border-border p-[12px]" data-testid="people-row">
      <div className="flex items-center gap-[10px]">
        <div aria-hidden className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-muted text-[14px] font-semibold">{p.name.charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-[21px]">{p.name}</p>
          <p className={SM}>{p.facts}</p>
          {p.status && <p className={SM}>{p.status}</p>}
        </div>
        <button type="button" data-row={p.id} className={mine ? QUIET : BTN} aria-expanded={!!mine} onClick={() => onOpen(mine ? null : p.id)}>{mine ? 'Close' : 'Make link'}</button>
      </div>
      {mine && (
        <div className="mt-[10px] border-t border-border pt-[10px]">
          {mine.state === 'loading' && <p className={SM} role="status">Looking for their pages&hellip;</p>}
          {mine.state === 'error' && (
            <>
              <p role="alert" className="mb-[8px] text-[13px] leading-[18.2px] text-destructive">We could not look for their pages. Nothing was sent.</p>
              <button type="button" className={QUIET} onClick={onRetry}>Try again</button>
            </>
          )}
          {mine.state !== 'loading' && mine.state !== 'error' && (
            <>
              <p className="mb-[4px] text-[14px] font-semibold">This link hands over</p>
              {p.own && <p className="flex min-h-[44px] items-center gap-[10px] text-[14px]"><span aria-hidden className="w-[22px] text-center">&#10003;</span>{p.own}</p>}
              {p.pages.map((g) => (
                <label key={g.id} className="flex min-h-[44px] cursor-pointer items-center gap-[10px] py-[4px]">
                  <input type="checkbox" data-page={g.id} className="h-[22px] w-[22px] shrink-0 accent-[hsl(var(--primary))]" checked={!!on[g.id]} onChange={() => setOn((s) => ({ ...s, [g.id]: !s[g.id] }))} />
                  <span className="min-w-0"><span className="block text-[14px]">{g.name}</span><span className={`block ${SM}`}>{g.why}</span></span>
                </label>
              ))}
              {p.pages.length === 0 && <p className={`my-[6px] ${SM}`}>No organiser page found for them.</p>}
              <button type="button" data-share className={`mt-[8px] w-full ${BTN}`} disabled={nothing || mine.state === 'sharing'} onClick={() => onShare(p, picked)}>
                {mine.state === 'sharing' ? 'Making the link\u2026' : 'Share link'}
              </button>
              {nothing && <p className={`mt-[6px] ${SM}`}>Tick a page to make a link.</p>}
              {mine.state === 'shareFailed' && <p role="alert" className={ERR}>We could not make the link. Your ticks are kept. Try again.</p>}
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function PeopleList({ state, people, loose, total, search, open, toast, onSearch, onOpen, onShare, onRetry }: Props) {
  const row = (p: Person) => <Card key={p.id} p={p} open={open} onOpen={onOpen} onShare={onShare} onRetry={onRetry} />;
  return (
    <div className="mx-auto w-full max-w-md px-[16px] pb-[80px] pt-[12px] text-[14px] leading-[19.6px]" data-testid="people-waiting-page">
      <h1 className="mb-[6px] text-[22px] font-bold leading-[30.8px]">People waiting</h1>
      {state === 'ready' && <p className={`${MSG} text-muted-foreground`}>{total} people waiting to claim their profile</p>}
      <Input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search by name" aria-label="Search people and pages" className="mb-[10px] mt-[6px] h-[44px] rounded-[12px] px-[12px] text-[16px]" />
      {state === 'loading' && <p className={`${MSG} text-muted-foreground`} role="status">Loading&hellip;</p>}
      {state === 'error' && (
        <>
          <p role="alert" className={`${MSG} text-destructive`}>We could not load the list. Try again.</p>
          <button type="button" className={QUIET} onClick={onRetry}>Try again</button>
        </>
      )}
      {state === 'ready' && (
        <>
          {people.length === 0 && loose.length === 0 && <p className={`${MSG} text-muted-foreground`}>No one matches. Clear the search to see everyone.</p>}
          <ul>{people.map(row)}</ul>
          {loose.length > 0 && (
            <>
              <h2 className="mb-[4px] mt-[18px] text-[17px] font-bold leading-[24px]">Pages with no owner</h2>
              <p className={`mb-[8px] ${SM}`}>These have nobody in the list above. Send one to the person who runs it.</p>
              <ul>{loose.map(row)}</ul>
            </>
          )}
          <p className={`my-[13px] ${SM}`}>A link works once, for 7 days. A new link stops the old one.</p>
        </>
      )}
      {toast && <div role="status" className="fixed bottom-[16px] left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 rounded-[12px] bg-foreground px-[16px] py-[8px] text-[14px] text-background">{toast}</div>}
    </div>
  );
}
