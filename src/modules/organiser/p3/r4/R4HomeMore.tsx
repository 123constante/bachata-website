import { Link } from 'react-router-dom';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { D2_COPY, type V2Draft } from '@/modules/organiser/p3/r4/r4HomeV2Model';
import '@/modules/organiser/p3/theme';

/** One "Coming up" row: name and date tap to the event page; Share is off (with a reason) when the event has no public link. */
export interface R4MoreEvent { key: string; seriesId: string; name: string; day: string; sold: string | null; canShare: boolean; onShare: () => void }

/**
 * Design 2 Home "More" row (specs 23 closed, 24 open, 25 open on a draft): Drafts + Delete, Coming up + Share,
 * Your profile + Finish, "+ New event" (only when the hero is not "Add an event"). Closed by default.
 * `drafts` / `profileLeft` / `onNew` null = that part is not shown (a viewer gets Coming up only).
 * Weekly layout: an orange word opens it; each line is a block with its one button on the right.
 */
export function R4HomeMore({ drafts, events, profileLeft, onProfile, onDelete, onNew, onAllDrafts, open, onMoreToggle }: {
  drafts: { shown: ReadonlyArray<V2Draft & { day: string | null }>; total: number } | null;
  events: readonly R4MoreEvent[];
  profileLeft: number;
  onProfile: (() => void) | null;
  onDelete: (d: V2Draft) => void;
  onNew: (() => void) | null;
  onAllDrafts: () => void;
  open: boolean;
  onMoreToggle: () => void;
}) {
  const hasDrafts = !!drafts && drafts.total > 0;
  const hasProfile = profileLeft > 0 && !!onProfile;
  return (
    <>
      <button type="button" className="wk-door-word wk-more" aria-expanded={open} aria-controls="r4d2-dmp" onClick={onMoreToggle} data-testid="r4-home-more">
        {D2_COPY.more} <span aria-hidden="true">{open ? '\u25B4' : '\u203A'}</span>
      </button>
      {open && (
        <div className="wk-more-panel" id="r4d2-dmp" data-testid="r4-home-more-panel">
          {hasDrafts && drafts && (
            <section aria-label={D2_COPY.drafts} data-testid="r4-drafts">
              <h3 className="wk-head">{D2_COPY.drafts}</h3>
              <ul className="wk-door-list" data-testid="r4-drafts-box">
                {drafts.shown.map((x) => (
                  <li key={x.seriesId} data-testid="r4-draft-row">
                    <Link to={P3_PATHS.event(x.seriesId)} className="wk-door-name">
                      <b>{x.name || D2_COPY.untitled}</b>
                      <small>{D2_COPY.draftMeta}{x.day ? <> &middot; {x.day}</> : null}</small>
                    </Link>
                    {x.owner === true && <button type="button" className="wk-red" aria-label={`Delete draft ${x.name || D2_COPY.untitled}`} onClick={() => onDelete(x)} data-testid="r4-delete-draft">{D2_COPY.delete}</button>}
                  </li>
                ))}
              </ul>
              {drafts.shown.some((x) => x.owner === false) && <p className="nb-why" data-testid="r4-drafts-note">{D2_COPY.ownerOnly}</p>}
              {drafts.total > drafts.shown.length && <button type="button" className="wk-wide" onClick={onAllDrafts} data-testid="r4-drafts-all">See all drafts ({drafts.total})</button>}
            </section>
          )}
          <h3 className="wk-head" id="r4d2-coming">{D2_COPY.comingUp}</h3>
          {events.length === 0 ? <p className="nb-why" data-testid="r4v2-empty">{D2_COPY.noneComingUp}</p> : (
            <ul className="wk-door-list" data-testid="r4v2-list" aria-labelledby="r4d2-coming">
              {events.map((r) => (
                <li key={r.key} data-testid="r4v2-row">
                  <Link to={P3_PATHS.event(r.seriesId)} className="wk-door-name">
                    <b>{r.name}</b>
                    <small>{r.day}{r.sold ? <> &middot; {r.sold}</> : null}</small>
                  </Link>
                  <button type="button" disabled={!r.canShare} title={r.canShare ? undefined : 'This event has no public link yet.'} onClick={r.onShare} data-testid="r4mh-share" aria-label={`Share ${r.name}`}>Share</button>
                </li>
              ))}
            </ul>
          )}
          {hasProfile && onProfile && (<>
            <h3 className="wk-head">{D2_COPY.profile}</h3>
            <ul className="wk-door-list">
              <li data-testid="r4mh-profile-tile">
                <div className="wk-door-name">
                  <b>{profileLeft} {profileLeft === 1 ? 'answer left' : 'answers left'}</b>
                  <small>{D2_COPY.profileMeta}</small>
                </div>
                <button type="button" onClick={onProfile} data-testid="r4mh-profile-finish">{D2_COPY.finish}</button>
              </li>
            </ul>
          </>)}
          {onNew && <button type="button" className="nb-add" onClick={onNew} data-testid="r4mh-new">{D2_COPY.newEvent}</button>}
        </div>
      )}
    </>
  );
}
