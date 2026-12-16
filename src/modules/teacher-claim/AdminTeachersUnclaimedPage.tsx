import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Input } from '@/components/ui/input';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { CLAIM_ANYONE_ENABLED } from './claimAnyoneFlag';
import AdminPeopleWaitingPage from './AdminPeopleWaitingPage';
import {
  claimMessage, fetchUnclaimedTeachers, isPairName, issueTeacherClaimLink, linkUrl, type UnclaimedTeacher,
} from './teacherAdminClaimApi';

const BTN = 'inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-primary px-3 text-[14px] font-semibold text-primary-foreground disabled:opacity-50';
const COPY_FAILED = 'We could not make the link. Try again.';
const PAIR_FAILED = 'Two people share this profile. Make this link by hand.';

function Body() {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [madeIds, setMadeIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-unclaimed-teachers', search], queryFn: () => fetchUnclaimedTeachers(search.trim()) });
  const rows = q.data ?? [];

  const copy = async (t: UnclaimedTeacher) => {
    setBusyId(t.profileId);
    setErrors((e) => { const n = { ...e }; delete n[t.profileId]; return n; });
    try {
      const made = await issueTeacherClaimLink(t.profileId);
      const url = linkUrl(window.location.origin, made.token);
      const text = claimMessage(t.displayName, url);
      let shared = false;
      if (typeof navigator.share === 'function') {
        try { await navigator.share({ text, url }); shared = true; } catch { /* cancelled or refused: fall back to copy */ }
      }
      if (!shared) {
        await navigator.clipboard.writeText(text);
        setToast('Copied');
        setTimeout(() => setToast(null), 2000);
      }
      setMadeIds((s) => new Set(s).add(t.profileId));
    } catch (err) {
      const pair = err instanceof Error && err.message.includes('pair_profile');
      setErrors((e) => ({ ...e, [t.profileId]: pair ? PAIR_FAILED : COPY_FAILED }));
    } finally { setBusyId(null); }
  };

  const waiting = rows.length;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-3 pb-6 pt-3" data-testid="unclaimed-page">
      <h1 className="text-[22px] font-bold leading-tight">Teachers waiting</h1>
      {q.data && <p className="text-[14px] text-muted-foreground" data-testid="unclaimed-header">{waiting} teachers waiting to claim their profile</p>}
      <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search teachers" className="min-h-[44px] text-[16px]" />
      {q.isPending && <p className="text-[14px] text-muted-foreground" role="status">Loading&hellip;</p>}
      {q.isError && <p role="alert" className="text-[14px] text-destructive">We could not load the list. Try again.</p>}
      {q.data && waiting === 0 && <p className="text-[14px] text-muted-foreground">No one matches. Clear the search to see everyone.</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((t) => {
          const pair = isPairName(t.displayName, t.firstName, t.lastName);
          const sent = t.linkStatus === 'open' || madeIds.has(t.profileId);
          return (
            <li key={t.profileId} className="rounded-xl border border-border p-3" data-testid="unclaimed-row">
              <div className="flex items-center gap-3">
                <div aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-[14px] font-semibold">{t.displayName.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{t.displayName}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {[t.cityName, t.hasPhoto ? 'photo' : 'no photo', `${t.upcomingClasses} upcoming ${t.upcomingClasses === 1 ? 'class' : 'classes'}`].filter(Boolean).join(' \u00b7 ')}
                  </p>
                  {sent && !pair && <p className="text-[13px] text-muted-foreground">Link sent &middot; re-make</p>}
                </div>
                {pair ? (
                  <button type="button" className={BTN} disabled aria-describedby={`pair-${t.profileId}`}>Make by hand</button>
                ) : (
                  <button type="button" className={BTN} disabled={busyId === t.profileId} onClick={() => void copy(t)}>Copy link</button>
                )}
              </div>
              {pair && <p id={`pair-${t.profileId}`} className="mt-2 text-[13px] text-muted-foreground">Two people on one profile. Make this one by hand.</p>}
              {errors[t.profileId] && <p role="alert" className="mt-2 text-[13px] text-destructive">{errors[t.profileId]}</p>}
            </li>
          );
        })}
      </ul>
      <p className="text-[13px] text-muted-foreground">Copy link makes a one-use link, valid 7 days. Making a new link cancels the old one.</p>
      {toast && <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded-xl bg-foreground px-4 py-2 text-[14px] text-background">{toast}</div>}
    </div>
  );
}

function Gate() {
  const admin = useIsAdmin();
  if (admin.isAdmin) return <GlobalLayout breadcrumbs={buildBreadcrumbs('admin.teachersUnclaimed')}><Body /></GlobalLayout>;
  return (
    <GlobalLayout>
      <p className="mx-auto max-w-md px-4 pt-16 text-center text-[14px]" role={admin.isError ? 'alert' : 'status'}>
        {admin.isPending ? 'One moment\u2026' : admin.isError ? 'We could not check your access. Try again.' : 'Page not found.'}
      </p>
    </GlobalLayout>
  );
}

/** /admin/teachers-unclaimed (flag teacherAdminClaim). Admin only. Switch CLAIM_ANYONE_ENABLED shows People waiting. */
export default function AdminTeachersUnclaimedPage() {
  useNoindexMeta(true);
  return <AuthGuard>{CLAIM_ANYONE_ENABLED ? <AdminPeopleWaitingPage /> : <Gate />}</AuthGuard>;
}
