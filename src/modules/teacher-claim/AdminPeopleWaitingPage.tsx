import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useDebounced } from '@/modules/organiser/ui/useDebounced';
import { MAX_PAGES, PeopleList, type LinkPage, type Open, type Person } from './PeopleList';
import { fetchWaitingList, issuePersonLink, personLinkMessage, personLinkPath, type LinkStatus, type LoosePage, type WaitingList, type WaitingPerson } from './personLinkApi';
import type { ClaimRole } from './claimAnyoneApi';

const ROLE_LABEL: Record<ClaimRole, string> = { teaching: 'Teacher', djing: 'DJ', dancing: 'Dancer' };
const STATUS: Record<LinkStatus, string | null> = { none: null, open: 'Link sent', expired: 'Link expired' };
const SENT = 'In the link you sent';
const named = (name: string | null): string => name ?? 'This person';

/** Roles \u00b7 city \u00b7 photo \u00b7 upcoming classes (teachers only). */
export function personFacts(p: Pick<WaitingPerson, 'roles' | 'city' | 'hasPhoto' | 'upcomingClasses'>): string {
  const n = p.upcomingClasses;
  return [
    p.roles.map((r) => ROLE_LABEL[r]).join(', '),
    p.city,
    p.hasPhoto ? 'photo' : 'no photo',
    p.roles.includes('teaching') && n > 0 ? `${n} upcoming ${n === 1 ? 'class' : 'classes'}` : null,
  ].filter(Boolean).join(' \u00b7 ');
}

/**
 * The ticks a link starts with. A live link: exactly its own pages, so "New link" starts from what was sent.
 * No live link: the suggestions, and never more than the server takes (a person can have 5; `room` = 4 less their own page).
 */
export function startPages(suggested: LinkPage[], row: { linkStatus: LinkStatus; linkPageIds: string[] }, names: { id: string; name: string }[], room: number): LinkPage[] {
  if (row.linkStatus === 'open') {
    const more = row.linkPageIds.filter((id) => !suggested.some((p) => p.id === id))
      .flatMap((id) => names.filter((n) => n.id === id)).map((n) => ({ id: n.id, name: `Organiser page: ${n.name}`, why: SENT, ticked: true }));
    return [...suggested.map((p) => (row.linkPageIds.includes(p.id) ? { ...p, ticked: true, why: p.ticked ? p.why : SENT } : { ...p, ticked: false })), ...more];
  }
  let left = room;
  return suggested.map((p) => ({ ...p, ticked: p.ticked && left-- > 0 }));
}

function personRow(p: WaitingPerson, names: WaitingList['addable']): Person {
  const name = named(p.name);
  const why = { phone: `Uses ${name.split(' ')[0]}\u2019s phone number`, email: `Uses ${name.split(' ')[0]}\u2019s email`, team: 'On the team list only, so not ticked' };
  const kind = p.roles.includes('teaching') ? 'Teacher' : p.roles.includes('djing') ? 'DJ' : 'Dancer';
  return {
    id: p.profileId, name, facts: personFacts(p), status: p.isPair ? null : STATUS[p.linkStatus],
    own: p.own ? `${kind} page: ${name}` : null, pair: p.isPair,
    pages: startPages(p.pages.map((g) => ({ ...g, name: `Organiser page: ${g.name}`, why: why[g.why] })), p, names, p.own ? MAX_PAGES - 1 : MAX_PAGES),
  };
}

function looseRow(p: LoosePage, names: WaitingList['addable']): Person {
  return {
    id: p.id, name: p.name, facts: ['Organiser page', p.city].filter(Boolean).join(' \u00b7 '), status: STATUS[p.linkStatus], own: null,
    pages: startPages([{ id: p.id, name: `Organiser page: ${p.name}`, why: 'No owner yet', ticked: true }], p, names, MAX_PAGES),
  };
}

function Body() {
  // The search is in the address: a reload or Back keeps it.
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const asked = useDebounced(search.trim());
  useEffect(() => { setParams(asked ? { q: asked } : {}, { replace: true }); }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = useQuery({ queryKey: ['admin-person-links', asked], queryFn: () => fetchWaitingList(asked), placeholderData: keepPreviousData, networkMode: 'always' });
  const [open, setOpen] = useState<Open>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  // The synchronous guard, per row: a fast double tap cannot make two links (the second would stop the first).
  const making = useRef<Set<string>>(new Set());
  // The message of a link that was made but not copied, per row: Copy link sends this one, never a second link.
  const made = useRef<Map<string, string>>(new Map());
  // Rows whose ticks changed while their link was being made: that link has the old pages and is never sent.
  const stale = useRef<Set<string>>(new Set());

  const say = (text: string) => { setToast(text); setTimeout(() => setToast((t) => (t === text ? null : t)), 2000); };
  const settle = (id: string, state: NonNullable<Open>['state']) => setOpen((o) => (o?.id === id ? { id, state } : o));

  /** Opening a row reads the list again: a page may have been claimed since, and a live link's pages are the start. */
  const look = async (id: string) => {
    setOpen({ id, state: 'loading' });
    const r = await q.refetch();
    settle(id, making.current.has(id) ? 'sharing' : r.isError ? 'error' : made.current.has(id) ? 'notCopied' : 'ready');
  };

  const copy = async (p: Person) => {
    const text = made.current.get(p.id);
    // The ticks changed while the share sheet was open, so the link is dropped: the row goes back to Share link.
    if (!text) return settle(p.id, 'ready');
    try {
      await navigator.clipboard.writeText(text);
    } catch { return settle(p.id, made.current.has(p.id) ? 'notCopied' : 'ready'); }
    made.current.delete(p.id);
    setOpen((o) => (o?.id === p.id ? null : o));
    say('Copied');
  };

  /** The ticks changed: the link not yet copied has the old pages, so Copy link goes and Share link makes a new one. */
  const changed = (id: string) => {
    if (making.current.has(id)) stale.current.add(id);
    if (!made.current.delete(id)) return;
    setOpen((o) => (o?.id === id && o.state === 'notCopied' ? { id, state: 'ready' } : o));
  };

  const share = async (p: Person, ids: string[], own: boolean) => {
    if (making.current.has(p.id)) return;
    making.current.add(p.id);
    stale.current.delete(p.id);
    setOpen({ id: p.id, state: 'sharing' });
    try {
      const { token } = await issuePersonLink(own ? p.id : null, ids);
      if (stale.current.has(p.id)) { void q.refetch(); say('Pages changed. Tap Share link again.'); return settle(p.id, 'ready'); }
      const isPerson = !!q.data?.people.some((x) => x.profileId === p.id && x.name);
      const text = personLinkMessage(isPerson ? p.name : null, own, ids.length, `${window.location.origin}${personLinkPath(token)}`);
      made.current.set(p.id, text);
      setSent((s) => new Set(s).add(p.id));
      void q.refetch();
      let shared = false;
      if (typeof navigator.share === 'function') {
        try { await navigator.share({ text }); shared = true; } catch { /* cancelled or refused: copy instead */ }
      }
      if (!shared) return await copy(p);
      made.current.delete(p.id);
      setOpen((o) => (o?.id === p.id ? null : o));
      const n = ids.length + (own ? 1 : 0);
      say(`Link ready for ${p.name}: ${n} ${n === 1 ? 'page' : 'pages'}`);
    } catch {
      settle(p.id, 'shareFailed');
      // Claimed or merged since the list loaded: the fresh list drops what can no longer be sent.
      void q.refetch();
    } finally { making.current.delete(p.id); }
  };

  const data = q.data;
  const mark = (p: Person): Person => (sent.has(p.id) ? { ...p, status: STATUS.open } : p);
  const names = data?.addable ?? [];
  const hit = (name: string) => name.toLowerCase().includes(search.trim().toLowerCase());
  return (
    <PeopleList
      state={data ? 'ready' : q.isError ? 'error' : 'loading'}
      people={(data?.people ?? []).map((p) => mark(personRow(p, names)))}
      // The server searches people; the pages with no owner always come whole.
      loose={(data?.loose ?? []).filter((p) => hit(p.name)).map((p) => mark(looseRow(p, names)))}
      addable={names.map((p) => ({ id: p.id, name: `Organiser page: ${p.name}`, why: 'No owner yet', ticked: true }))}
      total={data?.total ?? 0} search={search} open={open} toast={toast}
      onSearch={setSearch}
      onOpen={(id) => { if (id) void look(id); else setOpen(null); }}
      onShare={(p, ids, own) => void share(p, ids, own)}
      onCopy={(p) => void copy(p)}
      onChanged={changed}
      onRetry={() => { if (open) void look(open.id); else void q.refetch(); }}
    />
  );
}

/** People waiting (switch CLAIM_ANYONE_ENABLED): one link per person. Same admin gate as Teachers waiting. */
export default function AdminPeopleWaitingPage() {
  const admin = useIsAdmin();
  if (admin.isAdmin) return <GlobalLayout breadcrumbs={buildBreadcrumbs('admin.peopleWaiting')}><Body /></GlobalLayout>;
  return (
    <GlobalLayout>
      <div className="mx-auto w-full max-w-md px-[16px] pb-[80px] pt-[12px] text-[14px] leading-[19.6px]">
        <p className="my-[14px] pt-[60px] text-center" role={admin.isError ? 'alert' : 'status'}>
          {admin.isPending ? 'One moment\u2026' : admin.isError ? 'We could not check your access. Try again.' : 'Page not found.'}
        </p>
      </div>
    </GlobalLayout>
  );
}
