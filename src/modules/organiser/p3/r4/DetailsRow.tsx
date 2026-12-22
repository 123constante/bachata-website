import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { londonTodayKey } from '@/lib/londonDate';
import type { CardModel } from '@/modules/organiser/edit-in-place/draftModel';
import { Meter, DETAILS_CSS } from '@/modules/organiser/edit-in-place/Meter';
import { pageDetails } from '@/modules/organiser/edit-in-place/missingDetails';
import type { ProfileEntity } from '@/modules/organiser/profile/profileForm';
import { fetchOwnOrganiserEntity, ownOrganiserEntityQueryKey } from '@/modules/profile/organiserPublicProfile';
import { GRACE_HIDE_KEY, graceShown, graceStatusFrom } from '../onboarding/graceModel';
import { fetchOnboardingStatus, onboardingStatusKey } from '../onboarding/statusQuery';

/** The anchor EditInPlaceLayer scrolls to once the card renders (job 1). */
const CARD_HASH = '#complete-your-page';

/** The page the dashboard is showing, as organiser_home_v1 gives it. */
export type DetailsPage = { id: string; slug: string | null; role: string | null; lifecycle_status: string } | null;

const readHidden = (): string | null => {
  try {
    return window.localStorage.getItem(GRACE_HIDE_KEY);
  } catch {
    return null;
  }
};

/** The prototype's row (prototype/page-details/DetailsRow.tsx): markup, sizes, colours and words unchanged. */
function DetailsRowView({ model, onOpen }: { model: CardModel; onOpen: () => void }) {
  if (!model.show) return null;
  const n = model.rows.length;
  return (
    <button type="button" className="pd-row" onClick={onOpen} data-testid="details-row">
      <span className="pd-row-top">
        <span className="pd-row-words">
          <b>{n === 1 ? '1 detail missing' : `${n} details missing`}</b>
          <span className="pd-row-names">{model.rows.map((r) => r.label).join(', ')}</span>
        </span>
        <ChevronRight width={22} height={22} aria-hidden="true" />
      </span>
      <Meter done={model.done} total={model.total} />
    </button>
  );
}

/**
 * Home's "N details missing" row: the ONE missing list (pageDetails), read from the shown page's own row under
 * the key the one-tap Save refreshes, so a save lowers the count with no reload. One prompt at a time (rule 12):
 * nothing while "N things left" shows (the grace banner's own rule) or while the home shows "N answers left"
 * (`answersShown`). Nothing while loading, on a failed read, for door or viewer roles, for a page that is not
 * live, when nothing is missing, or when only Website is.
 */
export function DetailsRow({ page, answersShown = false }: { page: DetailsPage; answersShown?: boolean }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const editor = !!page && (page.role === 'owner' || page.role === 'manager');
  const live = page?.lifecycle_status === 'live';
  const id = editor && live ? page!.id : undefined;
  const entity = useQuery({
    queryKey: ownOrganiserEntityQueryKey(id),
    queryFn: () => fetchOwnOrganiserEntity(id!),
    enabled: !!id,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  // The grace banner's query (same key and options), so the two never disagree.
  const status = useQuery({ queryKey: onboardingStatusKey(user?.id), queryFn: fetchOnboardingStatus, enabled: !!id && !!user?.id, staleTime: 60_000, retry: false });
  const [hiddenOn] = useState(readHidden);
  if (!id || answersShown || !entity.isSuccess || !entity.data) return null;
  // A pending status read may still turn into the banner: wait. A failed one draws no banner (GraceBanner).
  if (status.isPending && status.fetchStatus !== 'idle') return null;
  const grace = status.data ? graceStatusFrom(status.data, page!.id) : null;
  if (graceShown(grace, hiddenOn, londonTodayKey())) return null;
  const model = pageDetails(entity.data as ProfileEntity);
  if (!model.show) return null;
  const open = () => navigate(`/organisers/${encodeURIComponent(page!.slug || page!.id)}${CARD_HASH}`);
  return (
    <>
      {/* In a home with a spaced column, the column's gap is the space above; 16px below, as the mockup has. */}
      <style>{`${DETAILS_CSS}[data-v2]:not([data-mh]) > .pd-row, .r4-stack > .pd-row { margin: 0 0 -12px; }`}</style>
      <DetailsRowView model={model} onOpen={open} />
    </>
  );
}
