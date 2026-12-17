// Several emails C4b: Tickets tab / Me entry to the full-screen add-email flow.
// Only loaded (lazy) when flags.severalEmails is ON; OFF the screens keep AccountLinkPanel.
import { Component, Suspense, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useAuth } from '@/hooks/useAuth';
import { fetchSigninEmails, signinEmailsKey } from '@/lib/signinEmails';
import '@/modules/organiser/theme.css';
import { AccountLinkPanel } from './AccountLinkPanel';

export const ENTRY_OPEN = 'Have tickets under another email? Add it';
export const ENTRY_ERROR = 'Couldn\u2019t check your emails.';
const ENTRY_LOAD_FAILED = 'We couldn\u2019t open that. Check your connection and try again.';

const loadAddEmail = () => lazyWithRetry(() => import('@/components/account/AddEmail'));

/** A lazy chunk that fails to load must not take the screen down. */
class AddBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function TicketsEmailEntry({ onLinked, orderInView = false }: { onLinked(): void; orderInView?: boolean }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: signinEmailsKey(userId), queryFn: fetchSigninEmails, enabled: !!userId, retry: false });
  const [adding, setAdding] = useState(false);
  const [Add, setAdd] = useState(loadAddEmail);
  const [addFailed, setAddFailed] = useState(false);

  const changed = () => {
    void queryClient.invalidateQueries({ queryKey: signinEmailsKey(userId) });
    onLinked();
  };

  if (q.data?.kind === 'disabled') return <AccountLinkPanel onLinked={onLinked} orderInView={orderInView} />;
  if (q.isError && !q.data) {
    return (
      <div className="dt-link-panel" data-testid="tickets-email-error">
        <p className="dt-sheet-sub">{ENTRY_ERROR}</p>
        <button type="button" className="dt-quiet-link" onClick={() => void q.refetch()} data-testid="tickets-email-retry">Try again</button>
      </div>
    );
  }
  if (!q.data) return null;
  const total = 1 + q.data.emails.length;
  const room = total < q.data.maxEmails;
  return (
    <>
      {room && (
        <div className="dt-link-panel" data-testid="tickets-email-entry">
          <button type="button" className="dt-quiet-link inline-flex min-h-[44px] w-full items-center justify-center text-center text-[13px] text-[var(--mut)] underline" onClick={() => { setAddFailed(false); setAdding(true); }} data-testid="tickets-email-open">{ENTRY_OPEN}</button>
          {addFailed && <p className="dt-sheet-sub" data-testid="tickets-email-load-failed">{ENTRY_LOAD_FAILED}</p>}
        </div>
      )}
      {adding && (
        <AddBoundary onError={() => { setAdding(false); setAddFailed(true); setAdd(loadAddEmail); }}>
          <Suspense fallback={null}>
            <Add
              onListChanged={changed}
              onClose={(refetch) => {
                setAdding(false);
                if (refetch) changed();
              }}
            />
          </Suspense>
        </AddBoundary>
      )}
    </>
  );
}
