import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { CardModel } from '@/modules/organiser/edit-in-place/draftModel';
import { Meter, DETAILS_CSS } from '@/modules/organiser/edit-in-place/Meter';
import { pageDetails } from '@/modules/organiser/edit-in-place/missingDetails';
import type { ProfileEntity } from '@/modules/organiser/profile/profileForm';
import { fetchOwnOrganiserEntity, ownOrganiserEntityQueryKey } from '@/modules/profile/organiserPublicProfile';

/** The anchor EditInPlaceLayer scrolls to once the card renders (job 1). */
const CARD_HASH = '#complete-your-page';

/** The page the dashboard is showing, as organiser_home_v1 gives it. */
export type DetailsPage = { id: string; slug: string | null; role: string | null; lifecycle_status: string } | null;

const titleOf = (m: CardModel) => (m.rows.length === 1 ? '1 detail missing' : `${m.rows.length} details missing`);
const namesOf = (m: CardModel) => m.rows.map((r) => r.label).join(', ');

/** The prototype's row (prototype/page-details/DetailsRow.tsx): markup, sizes, colours and words unchanged. */
function DetailsRowView({ model, onOpen }: { model: CardModel; onOpen: () => void }) {
  if (!model.show) return null;
  return (
    <button type="button" className="pd-row" onClick={onOpen} data-testid="details-row">
      <span className="pd-row-top">
        <span className="pd-row-words">
          <b>{titleOf(model)}</b>
          <span className="pd-row-names">{namesOf(model)}</span>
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
 * nothing while an "N answers left" line is on screen (`answersShown`). The onboarding "things left" banner is
 * not drawn on Home, so it does not count. Nothing while loading, on a failed read, for door or viewer roles,
 * for a page that is not live, when nothing is missing, or when only Website is.
 */
export function DetailsRow({ page, answersShown = false }: { page: DetailsPage; answersShown?: boolean }) {
  const navigate = useNavigate();
  const missing = useMissingDetails(page);
  if (answersShown || !missing) return null;
  return (
    <>
      {/* In a home with a spaced column, the column's gap is the space above; 16px below, as the mockup has. */}
      <style>{`${DETAILS_CSS}[data-v2]:not([data-mh]) > .pd-row, .r4-stack > .pd-row { margin: 0 0 -12px; }`}</style>
      <DetailsRowView model={missing.model} onOpen={() => navigate(missing.to)} />
    </>
  );
}

/** What the shown page's public page still lacks, its words and where to add it; null = nothing to show (rules above). */
export function useMissingDetails(page: DetailsPage): { model: CardModel; title: string; names: string; to: string } | null {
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
  if (!id || !entity.isSuccess || !entity.data) return null;
  const model = pageDetails(entity.data as ProfileEntity);
  if (!model.show) return null;
  return { model, title: titleOf(model), names: namesOf(model), to: `/organisers/${encodeURIComponent(page!.slug || page!.id)}${CARD_HASH}` };
}
