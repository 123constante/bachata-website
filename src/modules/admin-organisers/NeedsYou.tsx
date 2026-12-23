import { Suspense, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { flags } from '@/lib/featureFlags';
import { buildSignInHref } from '@/lib/authRouting';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { FAIL, ownerLine } from '@/modules/organiser/doors/accessWords';
import {
  NEEDS_REASONS, NEEDS_YOU_ALL_KEY, NEEDS_YOU_KEY, answerAccessRequest, fetchNeedsYou, fetchNeedsYouAll, resolveClaim, type AccessRequest, type Decision, type NeedsItem,
} from './frontDoorApi';
import {
  NEEDS_EMPTY, NEEDS_LOAD_ERROR, REASON_HELP, REASON_LABEL, canResolve, groupItems, itemNote, resolveMessage,
} from './needsYouModel';
import { NETWORK_ERROR_TEXT } from './frontDoorListModel';
import { BTN, BTN_PRIMARY, organiserHref } from './frontDoorUi';

function Item({ item }: { item: NeedsItem }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const busy = useRef(false);
  const resolve = useMutation({
    mutationFn: (d: Decision) => resolveClaim(item.id, d),
    onSuccess: (r) => { setNote(resolveMessage(r)); void queryClient.invalidateQueries({ queryKey: NEEDS_YOU_KEY }); },
    onError: () => setNote({ ok: false, text: NETWORK_ERROR_TEXT }),
    onSettled: () => { busy.current = false; },
  });
  const go = (d: Decision) => { if (busy.current) return; busy.current = true; setNote(null); resolve.mutate(d); };
  return (
    <li className="space-y-2 p-3" data-testid="needs-item" data-reason={item.reason}>
      <p className="break-words text-sm font-medium">{item.label}</p>
      {item.detail && <p className="break-words text-sm text-muted-foreground" data-testid="needs-detail">{item.detail}</p>}
      <div className="flex flex-wrap gap-2">
        {canResolve(item) && (
          <>
            <button type="button" className={BTN_PRIMARY} disabled={resolve.isPending} onClick={() => go('approve_full')} data-testid="needs-approve">Approve</button>
            <button type="button" className={BTN} disabled={resolve.isPending} onClick={() => go('decline')} data-testid="needs-decline">Decline</button>
          </>
        )}
        {item.organiserId && <a className={BTN} href={organiserHref(item.organiserId)} data-testid="needs-open">Open the page</a>}
      </div>
      {itemNote(item) && <p className="text-xs text-muted-foreground" data-testid="needs-no-page">{itemNote(item)}</p>}
      {note && <p role={note.ok ? 'status' : 'alert'} className={`text-sm ${note.ok ? '' : 'text-destructive'}`} data-testid="needs-note">{note.text}</p>}
    </li>
  );
}

const DoorLook = flags.organiserDoor ? lazyWithRetry(() => import('@/modules/organiser/doors/DoorLook')) : null;

/** Switch off: the list as it always was. On: the front door's look, with the open take-over requests in it (cases 43, 44). */
export function NeedsYou({ onAdd }: { onAdd: () => void }) {
  if (!DoorLook) return <NeedsToday onAdd={onAdd} />;
  return <Suspense fallback={<NeedsLoading />}><DoorLook className="d-list"><h2>Needs your yes or no</h2><NeedsWithRequests onAdd={onAdd} /></DoorLook></Suspense>;
}

interface Note { ok: boolean; text: string; signIn?: boolean }
const NoteLine = ({ note, who }: { note: Note; who?: string }) => (
  <p role={note.ok ? 'status' : 'alert'} className="text-sm" data-testid="needs-note">
    {who ? `${who}: ` : ''}{note.text}{note.signIn && <> <a className="underline" href={buildSignInHref('/admin/organisers/front-door')}>Sign in</a></>}
  </p>
);

/** Case 43: one open request. A tap locks both buttons until the answer; then the list is read again. */
function RequestItem({ request: r, note, onNote }: { request: AccessRequest; note: Note | null; onNote: (note: Note | null) => void }) {
  const queryClient = useQueryClient();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const answer = async (decision: 'grant' | 'decline') => {
    if (running.current) return;
    running.current = true; setBusy(true); onNote(null);
    const out = await answerAccessRequest(r.id, decision);
    if (out.kind === 'ok') onNote({ ok: true, text: decision === 'decline' ? 'Declined.' : out.role === 'manager' ? 'Approved. They can now edit this page.' : 'Approved. They are now the owner of this page.' });
    else {
      const text = ownerLine(out.reason);
      if (text === FAIL) reportClientErrorLazy(new Error(`organiser_request_answer:${out.reason}`), 'save_failed');
      onNote({ ok: false, text, signIn: out.reason === 'signed_out' });
    }
    await queryClient.invalidateQueries({ queryKey: NEEDS_YOU_KEY });
    running.current = false; setBusy(false);
  };
  const detail = [r.message && `\u201c${r.message}\u201d`, r.name, r.email].filter(Boolean).join(' \u00b7 ');
  const locked = busy || !!note?.ok;
  return (
    <li className="space-y-2 p-3" data-testid="needs-item" data-reason="organiser_access_request">
      <p className="break-words text-sm font-medium">{r.organiserName}</p>
      {detail && <p className="break-words text-sm text-muted-foreground" data-testid="needs-detail">{detail}</p>}
      {r.grantBlocked && <p className="d-blocked text-sm" data-testid="needs-blocked">{ownerLine(r.grantBlocked)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN_PRIMARY} disabled={locked || !!r.grantBlocked} onClick={() => void answer('grant')} data-testid="needs-approve">Approve</button>
        <button type="button" className={BTN} disabled={locked} onClick={() => void answer('decline')} data-testid="needs-decline">Decline</button>
        {r.organiserId && <a className={BTN} href={organiserHref(r.organiserId)} data-testid="needs-open">Open the page</a>}
      </div>
      {note && <NoteLine note={note} />}
    </li>
  );
}

function NeedsWithRequests({ onAdd }: { onAdd: () => void }) {
  const q = useQuery({ queryKey: NEEDS_YOU_ALL_KEY, queryFn: fetchNeedsYouAll, staleTime: 30_000 });
  /** By request id: an answer stays readable after the list, read again, no longer holds its card. */
  const [notes, setNotes] = useState<Record<string, { who: string; note: Note }>>({});
  if (q.isPending) return <NeedsLoading />;
  if (q.isError && !q.data) return <NeedsFailed again={() => void q.refetch()} />;
  const { items, requests } = q.data;
  const gone = Object.entries(notes).filter(([id]) => !requests.some((r) => r.id === id));
  // Who asks to own a page sits with today's "different email" claims, who asks to help with "Wants to join".
  const groups = NEEDS_REASONS.map((reason) => ({
    reason, items: items.filter((i) => i.reason === reason),
    requests: requests.filter((r) => reason === (r.asksFor === 'manager' ? 'join_request' : 'email_mismatch_claim')),
  })).filter((g) => g.items.length + g.requests.length > 0);
  return (
    <>
      {gone.map(([id, n]) => <NoteLine key={id} note={n.note} who={n.who} />)}
      {groups.length === 0 ? <NeedsNone onAdd={onAdd} /> : (
        <div className="space-y-3" data-testid="needs-list">
          {groups.map((g) => (
            <section key={g.reason} className="space-y-1" data-testid={`needs-group-${g.reason}`}>
              <h2 className="text-sm font-semibold">{REASON_LABEL[g.reason]} ({g.items.length + g.requests.length})</h2>
              <p className="text-xs text-muted-foreground">{REASON_HELP[g.reason]}</p>
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {g.items.map((i) => <Item key={i.id} item={i} />)}
                {g.requests.map((r) => (
                  <RequestItem
                    key={r.id} request={r} note={notes[r.id]?.note ?? null}
                    onNote={(note) => setNotes((all) => { const next = { ...all }; if (note) next[r.id] = { who: r.organiserName, note }; else delete next[r.id]; return next; })}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

const NeedsLoading = () => <div className="space-y-2" data-testid="needs-loading">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-16 w-full rounded-lg" />)}</div>;
const NeedsFailed = ({ again }: { again: () => void }) => (
  <div role="alert" className="space-y-2 rounded-lg border border-border p-3" data-testid="needs-load-error">
    <p className="text-sm">{NEEDS_LOAD_ERROR}</p>
    <button type="button" className={BTN} onClick={again}>Try again</button>
  </div>
);
const NeedsNone = ({ onAdd }: { onAdd: () => void }) => (
  <div className="space-y-2 rounded-lg border border-border p-3" data-testid="needs-empty">
    <p className="text-sm font-semibold">{NEEDS_EMPTY.title}</p>
    <p className="text-sm text-muted-foreground">{NEEDS_EMPTY.body}</p>
    <button type="button" className={BTN_PRIMARY} onClick={onAdd}>Add an organiser</button>
  </div>
);

function NeedsToday({ onAdd }: { onAdd: () => void }) {
  const q = useQuery({ queryKey: NEEDS_YOU_KEY, queryFn: fetchNeedsYou, staleTime: 30_000 });
  if (q.isPending) return <NeedsLoading />;
  if (q.isError) return <NeedsFailed again={() => void q.refetch()} />;
  const items = q.data ?? [];
  if (items.length === 0) return <NeedsNone onAdd={onAdd} />;
  return (
    <div className="space-y-3" data-testid="needs-list">
      {groupItems(items).map((g) => (
        <section key={g.reason} className="space-y-1" data-testid={`needs-group-${g.reason}`}>
          <h2 className="text-sm font-semibold">{REASON_LABEL[g.reason]} ({g.items.length})</h2>
          <p className="text-xs text-muted-foreground">{REASON_HELP[g.reason]}</p>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">{g.items.map((i) => <Item key={i.id} item={i} />)}</ul>
        </section>
      ))}
    </div>
  );
}
