// /account/flyer-inbox: admin only, not linked from anywhere yet.
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import '../p3/theme';
import { RetryButton, StateCard } from '../p3/screens/parts';
import CardPage from './CardPage';
import Inbox, { NoAccess } from './Inbox';
import ShareLanding, { type Landing } from './ShareLanding';
import { registerShareWorker, type Share } from './shareStore';
import { onlyInstagram, useShareUpload, type Sending } from './useShareUpload';

/** A share that is still on this phone: why, and the one thing to do about it. */
function Held({ share, state, onRetry, onRemove }: { share: Share; state: Sending | undefined; onRetry: () => void; onRemove: () => void }) {
  const what = share.pictures.length ? (share.pictures.length === 1 ? '1 picture' : `${share.pictures.length} pictures`) : 'A message';
  if (state?.s === 'stuck') {
    return (
      <StateCard title={`Not added: ${what.toLowerCase()} you shared`} testId="share-stuck">
        <p>{state.why}</p>
        <button type="button" className="p3-btn p3-btn-line" onClick={onRemove}>Remove</button>
      </StateCard>
    );
  }
  if (state?.s === 'retry') {
    return <StateCard title={`Not sent yet: ${what.toLowerCase()}`} testId="share-retry"><p>{state.why}</p><RetryButton onClick={onRetry} /></StateCard>;
  }
  return state?.s === 'offline'
    ? <StateCard title={`${what} waiting to send`} testId="share-offline"><p>No signal. It is kept on this phone and sends when you have signal.</p></StateCard>
    : <StateCard title={`Sending: ${what.toLowerCase()}`} testId="share-sending"><p>Keep this open for a moment.</p></StateCard>;
}

/** ?share= is put there by public/share-sw.js: the key of the share that opened this page, or "failed". */
function AdminInbox({ userId }: { userId: string }) {
  const [params, setParams] = useSearchParams();
  const key = params.get('share');
  const cardId = params.get('card');
  const navigate = useNavigate();
  const { shares, states, broken, retry, remove } = useShareUpload(userId, key);
  useEffect(registerShareWorker, []);

  // A link to Instagram stays until its screen was seen, also when signing in lost the address.
  const links = (shares ?? []).filter(onlyInstagram);
  const landed = shares?.find((x) => x.key === key) ?? (key ? undefined : links.at(-1));

  const toInbox = () => {
    // Its screen speaks for every link waiting. Behind another screen they stay, and theirs comes next.
    if (landed && onlyInstagram(landed)) for (const link of links) void remove(link.key);
    setParams({}, { replace: true });
  };
  const open = <button type="button" className="p3-btn p3-btn-line" onClick={toInbox}>Open the inbox</button>;

  if (key === 'failed') {
    return (
      <div className="p3-stack">
        <StateCard title="Could not keep that share" testId="share-failed-error">
          <p>This phone could not keep it: its storage may be full or switched off. Nothing was added. Free some space, then share it again.</p>
        </StateCard>
        {open}
      </div>
    );
  }
  if (key && broken) {
    return (
      <div className="p3-stack">
        <StateCard title="Could not open that share" testId="share-broken-error"><p>This phone did not let us read it. Nothing was added.</p><RetryButton onClick={retry} /></StateCard>
        {open}
      </div>
    );
  }
  if (key && !shares) return <StateCard title="Loading" testId="share-loading"><p>One moment.</p></StateCard>;

  // Keyed: another card starts with its own ticks.
  if (cardId) return <CardPage key={cardId} userId={userId} cardId={cardId} />;
  if (landed) {
    const state = states[landed.key];
    if (state?.s === 'stuck' || state?.s === 'retry') {
      return <div className="p3-stack"><Held share={landed} state={state} onRetry={retry} onRemove={() => void remove(landed.key)} />{open}</div>;
    }
    const stage = state?.s === 'sent' ? (state.already ? 'already' : 'reading') : state?.s ?? 'sending';
    const landing: Landing = onlyInstagram(landed) ? { kind: 'instagram' } : { kind: 'got', stage, picture: landed.pictures[0] };
    return <ShareLanding landing={landing} toInbox={toInbox} />;
  }
  const held = (shares ?? []).filter((x) => states[x.key]?.s !== 'sent' && !onlyInstagram(x));
  return (
    <div className="p3-stack">
      {held.map((x) => <Held key={x.key} share={x} state={states[x.key]} onRetry={retry} onRemove={() => void remove(x.key)} />)}
      <Inbox userId={userId} onOpen={(id) => navigate(`?card=${encodeURIComponent(id)}`, { state: { fromList: true } })} />
    </div>
  );
}

/** The inbox, and the shares waiting to go into it, are only put on the page for a confirmed admin, so nobody else makes an inbox call. */
function Gate() {
  const admin = useIsAdmin();
  const { user } = useAuth();
  if (admin.isAdmin && user) return <AdminInbox key={user.id} userId={user.id} />;
  if (admin.isPending) return <StateCard title="Loading" testId="inbox-checking"><p>One moment.</p></StateCard>;
  if (admin.isError) {
    return (
      <StateCard title="Could not check your access" testId="inbox-check-error">
        <p>Check your connection, then try again.</p>
        <RetryButton onClick={() => void admin.refetch()} />
      </StateCard>
    );
  }
  return <NoAccess />;
}

export default function InboxPage() {
  useNoindexMeta(true);
  return (
    <AuthGuard>
      <GlobalLayout breadcrumbs={buildBreadcrumbs('dancerHome')} showSubheader={false} showGradientBg={false} showProgressBar={false}>
        <div className="p3-theme" data-theme="light" style={{ background: 'var(--bg)', color: 'var(--fg)', fontSize: 16, lineHeight: 1.4, minHeight: '70vh' }}>
          <div style={{ maxWidth: 560, margin: '0 auto', padding: '8px 16px 24px' }}><Gate /></div>
        </div>
      </GlobalLayout>
    </AuthGuard>
  );
}
