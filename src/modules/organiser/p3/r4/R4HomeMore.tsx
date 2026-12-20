import { useState } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import { D2_COPY, type V2Draft } from './r4HomeV2Model';

/** One "Coming up" row: name and date tap to the event page; Share is off (with a reason) when the event has no public link. */
export interface R4MoreEvent { key: string; seriesId: string; name: string; day: string; sold: string | null; canShare: boolean; onShare: () => void }

/**
 * Design 2 Home "More" row (specs 23 closed, 24 open, 25 open on a draft): Drafts + Delete, Coming up + Share,
 * Your profile + Finish, "+ New event" (only when the hero is not "Add an event"). Closed by default.
 * `drafts` / `profileLeft` / `onNew` null = that part is not shown (a viewer gets Coming up only).
 */
export function R4HomeMore({ drafts, events, profileLeft, onProfile, onDelete, onNew, onAllDrafts }: {
  drafts: { shown: ReadonlyArray<V2Draft & { day: string | null }>; total: number } | null;
  events: readonly R4MoreEvent[];
  profileLeft: number;
  onProfile: (() => void) | null;
  onDelete: (d: V2Draft) => void;
  onNew: (() => void) | null;
  onAllDrafts: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasDrafts = !!drafts && drafts.total > 0;
  const hasProfile = profileLeft > 0 && !!onProfile;
  return (
    <>
      <button type="button" className="r4d2-dmore" aria-expanded={open} aria-controls="r4d2-dmp" onClick={() => setOpen((o) => !o)} data-testid="r4-home-more">
        {D2_COPY.more} <span aria-hidden="true">{open ? '\u25B4' : '\u203A'}</span>
      </button>
      {open && (
        <div className="r4d2-dmp" id="r4d2-dmp" data-testid="r4-home-more-panel">
          {hasDrafts && drafts && (
            <section aria-label={D2_COPY.drafts} data-testid="r4-drafts">
              <b className="r4d2-dml">{D2_COPY.drafts}</b>
              <div data-testid="r4-drafts-box">
                {drafts.shown.map((x) => (
                  <div key={x.seriesId} className="r4d2-dmr" data-testid="r4-draft-row">
                    <Link to={P3_PATHS.event(x.seriesId)} className="r4d2-grow">
                      <b className="r4d2-name">{x.name || D2_COPY.untitled}</b>
                      <span className="r4d2-meta">{D2_COPY.draftMeta}{x.day ? <> &middot; {x.day}</> : null}</span>
                    </Link>
                    {x.owner === true && <button type="button" className="r4d2-btn r4d2-del" aria-label={`Delete draft ${x.name || D2_COPY.untitled}`} onClick={() => onDelete(x)} data-testid="r4-delete-draft">{D2_COPY.delete}</button>}
                  </div>
                ))}
              </div>
              {drafts.shown.some((x) => x.owner === false) && <p className="r4d2-note" data-testid="r4-drafts-note">{D2_COPY.ownerOnly}</p>}
              {drafts.total > drafts.shown.length && <button type="button" className="r4d2-quiet" onClick={onAllDrafts} data-testid="r4-drafts-all">See all drafts ({drafts.total})</button>}
            </section>
          )}
          <b className="r4d2-dml" id="r4d2-coming">{D2_COPY.comingUp}</b>
          {events.length === 0 ? <p className="r4d2-note" data-testid="r4v2-empty">{D2_COPY.noneComingUp}</p> : (
            <div data-testid="r4v2-list" aria-labelledby="r4d2-coming">
              {events.map((r) => (
                <div key={r.key} className="r4d2-dmr" data-testid="r4v2-row">
                  <Link to={P3_PATHS.event(r.seriesId)} className="r4d2-grow">
                    <b className="r4d2-name">{r.name}</b>
                    <span className="r4d2-meta">{r.day}{r.sold ? <> &middot; {r.sold}</> : null} &rsaquo;</span>
                  </Link>
                  <button type="button" className="r4d2-btn" disabled={!r.canShare} title={r.canShare ? undefined : 'This event has no public link yet.'} onClick={r.onShare} data-testid="r4mh-share" aria-label={`Share ${r.name}`}>Share</button>
                </div>
              ))}
            </div>
          )}
          {hasProfile && onProfile && (<>
            <b className="r4d2-dml">{D2_COPY.profile}</b>
            <div className="r4d2-dmr" data-testid="r4mh-profile-tile">
              <div className="r4d2-grow">
                <b className="r4d2-name">{profileLeft} {profileLeft === 1 ? 'answer left' : 'answers left'}</b>
                <span className="r4d2-meta">{D2_COPY.profileMeta}</span>
              </div>
              <button type="button" className="r4d2-btn" onClick={onProfile} data-testid="r4mh-profile-finish">{D2_COPY.finish}</button>
            </div>
          </>)}
          {onNew && <button type="button" className="r4d2-quiet2" onClick={onNew} data-testid="r4mh-new">{D2_COPY.newEvent}</button>}
        </div>
      )}
    </>
  );
}
