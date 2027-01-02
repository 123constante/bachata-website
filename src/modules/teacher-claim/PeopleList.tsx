// S1: "People waiting" with the pages that go in each link. Shows things only; the data comes in as props.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  /** Two people on one profile: no link from here. */
  pair?: boolean;
  pages: LinkPage[];
};
export type Open = { id: string; state: 'loading' | 'ready' | 'error' | 'shareFailed' | 'notCopied' | 'sharing' } | null;

type Props = {
  state: 'ready' | 'loading' | 'error';
  people: Person[];
  loose: Person[];
  total: number;
  search: string;
  open: Open;
  toast: string | null;
  /** Organiser pages with no owner, for "Add a page". */
  addable: LinkPage[];
  onSearch: (v: string) => void;
  onOpen: (id: string | null) => void;
  onShare: (p: Person, ids: string[], own: boolean) => void;
  onCopy: (p: Person) => void;
  /** A tick or an added page changed on this row. */
  onChanged?: (id: string) => void;
  onRetry: () => void;
};

type Ticks = Record<string, boolean>;
/** The server's limit: the teacher page counts as one. */
export const MAX_PAGES = 4;

/** Ticks and added pages survive a reload in this tab. Ids and public page names only. */
function useKept<T extends object>(key: string, empty: T) {
  const [v, set] = useState<T>(() => {
    try { return { ...empty, ...(JSON.parse(sessionStorage.getItem(key) ?? '{}') as T) }; } catch { return empty; }
  });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* this page load only */ } }, [key, v]);
  return [v, set] as const;
}

// Pages the site did not suggest: search the ones with no owner and add one to this link.
function AddPage({ choices, onAdd }: { choices: LinkPage[]; onAdd: (g: LinkPage) => void }) {
  const [on, setOn] = useState(false);
  const [q, setQ] = useState('');
  const found = choices.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (!on) return <button type="button" data-add className={`mt-[6px] w-full ${QUIET}`} onClick={() => setOn(true)}>Add a page</button>;
  return (
    <div className="mt-[6px] rounded-[12px] border border-border p-[10px]">
      <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Page name" aria-label="Search pages with no owner" className="h-[44px] rounded-[12px] px-[12px] text-[16px]" />
      <p className={`mt-[6px] ${SM}`}>Only pages with no owner.</p>
      <ul>
        {found.slice(0, 8).map((g) => (
          <li key={g.id} className="flex min-h-[44px] items-center gap-[10px] py-[4px]">
            <span className="min-w-0 flex-1 text-[14px]">{g.name}</span>
            <button type="button" data-pick={g.id} className={BTN} onClick={() => { onAdd(g); setOn(false); setQ(''); }}>Add</button>
          </li>
        ))}
      </ul>
      {found.length > 8 && <p className={`my-[6px] ${SM}`}>Type a name to see the rest.</p>}
      {found.length === 0 && <p className={`my-[6px] ${SM}`}>No other page with that name.</p>}
      <button type="button" className={`mt-[6px] w-full ${QUIET}`} onClick={() => { setOn(false); setQ(''); }}>Cancel</button>
    </div>
  );
}

function Card({ p, open, ticks, onTick, added, onAdd, addable, onOpen, onShare, onCopy, onRetry }: { p: Person; open: Open; ticks: Ticks; onTick: (key: string, v: boolean) => void; added: LinkPage[]; onAdd: (g: LinkPage) => void } & Pick<Props, 'addable' | 'onOpen' | 'onShare' | 'onCopy' | 'onRetry'>) {
  // An added page that got an owner, or is suggested by now, is not listed again.
  const pages = [...p.pages, ...added.filter((g) => addable.some((c) => c.id === g.id) && !p.pages.some((o) => o.id === g.id))];
  // A tick the owner has not touched follows the suggestion, even when the pages arrive later.
  const isOn = (id: string, suggested: boolean) => ticks[`${p.id}:${id}`] ?? suggested;
  const ownOn = !!p.own && isOn('own', true);
  const mine = open?.id === p.id ? open : null;
  const picked = pages.filter((g) => isOn(g.id, g.ticked)).map((g) => g.id);
  const nothing = !ownOn && picked.length === 0;
  const count = picked.length + (ownOn ? 1 : 0);
  const full = count >= MAX_PAGES;
  const sent = !!p.status?.startsWith('Link sent');
  return (
    <li className="mb-[8px] rounded-[12px] border border-border p-[12px]" data-testid="people-row">
      <div className="flex items-center gap-[10px]">
        <div aria-hidden className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-muted text-[14px] font-semibold">{p.name.charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-[21px]">{p.name}</p>
          <p className={SM}>{p.facts}</p>
          {p.status && <p className={SM}>{p.status}</p>}
        </div>
        {p.pair ? <button type="button" className={BTN} disabled>Make by hand</button>
          : <button type="button" data-row={p.id} className={mine ? QUIET : BTN} aria-expanded={!!mine} onClick={() => onOpen(mine ? null : p.id)}>{mine ? 'Close' : sent ? 'New link' : 'Choose pages'}</button>}
      </div>
      {p.pair && <p className={`mt-[8px] ${SM}`}>Two people on one profile. Make this one by hand.</p>}
      {mine && !p.pair && (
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
              <p className="mb-[4px] text-[14px] font-semibold">{p.own ? `${p.name.split(' ')[0]} will get` : 'This link hands over'}</p>
              {p.own && (
                <label className="flex min-h-[44px] cursor-pointer items-center gap-[10px] text-[14px]">
                  <input type="checkbox" data-page="own" className="h-[22px] w-[22px] shrink-0 accent-[hsl(var(--primary))]" checked={ownOn} disabled={!ownOn && full} onChange={() => onTick(`${p.id}:own`, !ownOn)} />
                  <span className="min-w-0">{p.own}</span>
                </label>
              )}
              {pages.map((g) => (
                <label key={g.id} className="flex min-h-[44px] cursor-pointer items-center gap-[10px] py-[4px]">
                  <input type="checkbox" data-page={g.id} className="h-[22px] w-[22px] shrink-0 accent-[hsl(var(--primary))]" checked={isOn(g.id, g.ticked)} disabled={!isOn(g.id, g.ticked) && full} onChange={() => onTick(`${p.id}:${g.id}`, !isOn(g.id, g.ticked))} />
                  <span className="min-w-0"><span className="block text-[14px]">{g.name}</span><span className={`block ${SM}`}>{g.why}</span></span>
                </label>
              ))}
              {pages.length === 0 && <p className={`my-[6px] ${SM}`}>No organiser page found for them.</p>}
              {!full
                ? <AddPage choices={addable.filter((c) => !pages.some((g) => g.id === c.id))} onAdd={onAdd} />
                : <p className={`my-[6px] ${SM}`}>Four pages is the most for one link.</p>}
              <button type="button" data-share className={`mt-[8px] w-full ${BTN}`} disabled={nothing || count > MAX_PAGES || mine.state === 'sharing'} onClick={() => onShare(p, picked, ownOn)}>
                {mine.state === 'sharing' ? 'Making the link\u2026' : 'Share link'}
              </button>
              {nothing && <p className={`mt-[6px] ${SM}`}>Tick a page to make a link.</p>}
              {mine.state === 'shareFailed' && <p role="alert" className={ERR}>We could not make the link. Your ticks are kept. Try again.</p>}
              {mine.state === 'notCopied' && (
                <>
                  <p role="alert" className={ERR}>Link made but not copied. Tap Copy link to copy it.</p>
                  <button type="button" className={`mt-[8px] w-full ${QUIET}`} onClick={() => onCopy(p)}>Copy link</button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function PeopleList({ state, people, loose, total, search, open, toast, addable, onSearch, onOpen, onShare, onCopy, onRetry, onChanged }: Props) {
  const [added, setAdded] = useKept<Record<string, LinkPage[]>>('people-waiting.added', {});
  const [ticks, setTicks] = useKept<Ticks>('people-waiting.ticks', {});
  // The key starts with the row's id. A changed tick makes a link that was not copied out of date.
  const onTick = (key: string, v: boolean) => { setTicks((t) => ({ ...t, [key]: v })); onChanged?.(key.split(':')[0]); };
  const onAdd = (id: string) => (g: LinkPage) => {
    setAdded((a) => ({ ...a, [id]: [...(a[id] ?? []).filter((x) => x.id !== g.id), { ...g, why: 'You added this', ticked: true }] }));
    onTick(`${id}:${g.id}`, true);
  };
  const row = (p: Person) => <Card key={p.id} p={p} open={open} ticks={ticks} onTick={onTick} added={added[p.id] ?? []} onAdd={onAdd(p.id)} addable={addable} onOpen={onOpen} onShare={onShare} onCopy={onCopy} onRetry={onRetry} />;
  return (
    <div className="mx-auto w-full max-w-md px-[16px] pb-[80px] pt-[12px] text-[14px] leading-[19.6px]" data-testid="people-waiting-page">
      <h1 className="mb-[6px] text-[22px] font-bold leading-[30.8px]">People waiting</h1>
      {state === 'ready' && <p className={`${MSG} text-muted-foreground`} data-testid="people-header">{total} {total === 1 ? 'person' : 'people'} waiting to claim their pages</p>}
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
          {/* The server lists 200 people at most. */}
          {!search.trim() && total > people.length && people.length > 0 && <p className={`my-[6px] ${SM}`}>Type a name to see the rest.</p>}
          {loose.length > 0 && (
            <>
              <h2 className="mb-[4px] mt-[18px] text-[17px] font-bold leading-[24px]">Pages with no owner</h2>
              <p className={`mb-[8px] ${SM}`}>Nobody is linked to these. Send one to whoever runs it.</p>
              <ul>{loose.map(row)}</ul>
            </>
          )}
          <p className={`my-[13px] ${SM}`}>A link works once, for 7 days. A new link stops the old one.</p>
        </>
      )}
      {/* Portalled like the live page: inside GlobalLayout `fixed` would pin to the page, not the screen. */}
      {toast && createPortal(<div role="status" className="fixed bottom-[16px] left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 rounded-[12px] bg-foreground px-[16px] py-[8px] text-[14px] text-background">{toast}</div>, document.body)}
    </div>
  );
}
