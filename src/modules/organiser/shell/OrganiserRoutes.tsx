import { Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useAccountGate } from '@/lib/accountGate';
import { finishProfileHref } from '@/lib/profileCompletion';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { SkeletonRows } from '../ui/Skeleton';
import { OrganiserShell } from './OrganiserShell';
import { r1ToP3Path } from '@/lib/organiserAreaHome';

const P3_HOME = '/account/p3';

// The profile wizard is the one screen still served under /account/o/*.
const ProfileWizard = lazyWithRetry(() => import('../wizard/ProfileWizard')); // A-WEB1b PROFILE_WIZARD_PATH

// The loading frame keeps the header's shape but draws NO Switch-profile button: this
// frame is thrown away when the gate settles and again when the page chunk arrives, and a
// sheet opened from it vanished mid-tap with it. The real button comes with the page.
function ShellFallback() {
  return (
    <OrganiserShell title="" topBarEnd={<span aria-hidden="true" className="inline-block h-[44px] w-[44px] shrink-0" />}>
      <SkeletonRows count={4} label="Loading" testId="org-route-loading" />
    </OrganiserShell>
  );
}

/**
 * The account gate (lib/accountGate, pinned 4.3 #1) is the ONE answer to "may
 * this login see the organiser area": complete -> the area; incomplete -> the
 * Finish screen, back here after; loading -> skeleton; deleted -> nothing (the
 * sign-in landing routes it); signed out -> nothing here, AuthGuard sends it to sign-in.
 */
function AccountGated({ children }: { children: ReactNode }) {
  const { status } = useAccountGate();
  const { pathname, search, hash } = useLocation();
  if (status === 'complete') return <>{children}</>;
  if (status === 'incomplete') return <Navigate to={finishProfileHref(`${pathname}${search}${hash}`)} replace />;
  if (status === 'loading') return <ShellFallback />;
  return null;
}

/**
 * /account/o/* -- every old organiser URL opens the P3 screen that does the same job
 * (lib/organiserAreaHome r1ToP3Path); only /account/o/complete (the profile wizard) renders
 * here. The redirect runs BEFORE AuthGuard; the wizard sits behind it, as Account.tsx does.
 */
export default function OrganiserRoutes() {
  useNoindexMeta(true);
  const { pathname, search, hash } = useLocation();
  const toP3 = r1ToP3Path(pathname, search, hash);
  if (toP3) return <Navigate to={toP3} replace />;
  return (
    <AuthGuard>
      <AccountGated>
        <Suspense fallback={<ShellFallback />}>
          <Routes>
            <Route path="complete" element={<ProfileWizard />} />
            <Route path="*" element={<Navigate to={P3_HOME} replace />} />
          </Routes>
        </Suspense>
      </AccountGated>
    </AuthGuard>
  );
}
