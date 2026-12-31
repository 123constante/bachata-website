// /account/flyer-inbox: admin only, not linked from anywhere yet.
import GlobalLayout from '@/components/layout/GlobalLayout';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import '../p3/theme';
import { RetryButton, StateCard } from '../p3/screens/parts';
import Inbox, { NoAccess } from './Inbox';

/** The inbox is only put on the page for a confirmed admin, so nobody else makes an inbox call. */
function Gate() {
  const admin = useIsAdmin();
  const { user } = useAuth();
  if (admin.isAdmin && user) return <Inbox key={user.id} userId={user.id} />;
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
