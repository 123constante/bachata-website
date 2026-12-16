import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { Input } from '@/components/ui/input';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { issueTeacherClaimLink, linkUrl } from './teacherAdminClaimApi';
import { claimAnyoneMessage, fetchUnclaimedPeople, type ClaimRole, type UnclaimedPerson } from './claimAnyoneApi';

// Sizes are px on purpose: the public site shrinks rem on phones.
const BTN = 'inline-flex h-[44px] shrink-0 items-center justify-center rounded-[12px] bg-primary px-[12px] text-[14px] font-semibold text-primary-foreground disabled:opacity-50';
const SM = 'text-[13px] leading-[18.2px] text-muted-foreground';
const MSG = 'my-[14px] text-[14px] leading-[19.6px]';
const COPY_FAILED = 'We could not make the link. Try again.';
const PAIR_FAILED = 'Two people share this profile. Make this link by hand.';
const ROLE_LABEL: Record<ClaimRole, string> = { teaching: 'Teacher', djing: 'DJ', dancing: 'Dancer' };

/** "DJ name (display name)", either alone, or "This person". */
export function personName(p: Pick<UnclaimedPerson, 'displayName' | 'djName'>): string {
  if (p.djName && p.displayName && p.djName !== p.displayName) return `${p.djName} (${p.displayName})`;
  return p.djName ?? p.displayName ?? 'This person';
}

/** Roles \u00b7 city \u00b7 photo \u00b7 upcoming classes (teachers only). */
export function personFacts(p: UnclaimedPerson): string {
  const n = p.upcomingClasses;
  return [
    p.roles.map((r) => ROLE_LABEL[r]).join(', '),
    p.cityName,
    p.hasPhoto ? 'photo' : 'no photo',
    p.roles.includes('teaching') ? `${n} upcoming ${n === 1 ? 'class' : 'classes'}` : null,
  ].filter(Boolean).join(' \u00b7 ');
}

function Body() {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [madeIds, setMadeIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-unclaimed-people', search.trim()], queryFn: () => fetchUnclaimedPeople(search.trim()) });
  const rows = q.data?.people ?? [];
  const total = q.data?.total ?? 0;

  const copy = async (p: UnclaimedPerson) => {
    setBusyId(p.profileId);
    setErrors((e) => { const n = { ...e }; delete n[p.profileId]; return n; });
    try {
      const made = await issueTeacherClaimLink(p.profileId);
      const url = linkUrl(window.location.origin, made.token);
      const text = claimAnyoneMessage(p.displayName, url);
      let shared = false;
      if (typeof navigator.share === 'function') {
        try { await navigator.share({ text }); shared = true; } catch { /* cancelled or refused: copy instead */ }
      }
      if (!shared) {
        await navigator.clipboard.writeText(text);
        setToast('Copied');
        setTimeout(() => setToast(null), 2000);
      }
      setMadeIds((s) => new Set(s).add(p.profileId));
    } catch (err) {
      const pair = err instanceof Error && err.message.includes('pair_profile');
      setErrors((e) => ({ ...e, [p.profileId]: pair ? PAIR_FAILED : COPY_FAILED }));
    } finally { setBusyId(null); }
  };

  return (
    <div className="mx-auto w-full max-w-md px-[16px] pb-[80px] pt-[12px] text-[14px] leading-[19.6px]" data-testid="people-waiting-page">
      <h1 className="mb-[6px] text-[22px] font-bold leading-[30.8px]">People waiting</h1>
      {q.data && (
        <p className={`${MSG} text-muted-foreground`} data-testid="people-header">
          {total} {total === 1 ? 'person' : 'people'} waiting to claim their profile
        </p>
      )}
      <Input
        type="search" value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or DJ name" aria-label="Search people"
        className="mb-[10px] mt-[6px] h-[44px] rounded-[12px] px-[12px] text-[16px]"
      />
      {q.isPending && <p className={`${MSG} text-muted-foreground`} role="status">Loading&hellip;</p>}
      {q.isError && <p role="alert" className={`${MSG} text-destructive`}>We could not load the list. Try again.</p>}
      {q.data && rows.length === 0 && <p className={`${MSG} text-muted-foreground`}>No one matches. Clear the search to see everyone.</p>}
      <ul>
        {rows.map((p) => {
          const name = personName(p);
          const sent = p.linkStatus === 'open' || madeIds.has(p.profileId);
          const status = p.isPair ? null : sent ? 'Link sent \u00b7 re-make' : p.linkStatus === 'expired' ? 'Link expired' : null;
          return (
            <li key={p.profileId} className="mb-[8px] rounded-[12px] border border-border p-[12px]" data-testid="people-row">
              <div className="flex items-center gap-[10px]">
                <div aria-hidden className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-muted text-[14px] font-semibold">{name.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-[21px]">{name}</p>
                  <p className={SM}>{personFacts(p)}</p>
                  {status && <p className={SM}>{status}</p>}
                </div>
                {p.isPair ? (
                  <button type="button" className={BTN} disabled aria-describedby={`pair-${p.profileId}`}>Make by hand</button>
                ) : (
                  <button type="button" className={BTN} disabled={busyId === p.profileId} onClick={() => void copy(p)}>Copy link</button>
                )}
              </div>
              {p.isPair && <p id={`pair-${p.profileId}`} className={`mt-[8px] ${SM}`}>Two people on one profile. Make this one by hand.</p>}
              {errors[p.profileId] && <p role="alert" className="mt-[8px] text-[13px] leading-[18.2px] text-destructive">{errors[p.profileId]}</p>}
            </li>
          );
        })}
      </ul>
      <p className={`my-[13px] ${SM}`}>Copy link makes a one-use link, valid 7 days. Making a new link cancels the old one.</p>
      {toast && <div role="status" className="fixed bottom-[16px] left-1/2 -translate-x-1/2 rounded-[12px] bg-foreground px-[16px] py-[8px] text-[14px] text-background">{toast}</div>}
    </div>
  );
}

/** People waiting (switch CLAIM_ANYONE_ENABLED): every unclaimed person. Same admin gate as Teachers waiting. */
export default function AdminPeopleWaitingPage() {
  const admin = useIsAdmin();
  if (admin.isAdmin) return <GlobalLayout breadcrumbs={buildBreadcrumbs('admin.peopleWaiting')}><Body /></GlobalLayout>;
  return (
    <GlobalLayout>
      <p className="mx-auto max-w-md px-[16px] pt-[60px] text-center text-[14px]" role={admin.isError ? 'alert' : 'status'}>
        {admin.isPending ? 'One moment\u2026' : admin.isError ? 'We could not check your access. Try again.' : 'Page not found.'}
      </p>
    </GlobalLayout>
  );
}
