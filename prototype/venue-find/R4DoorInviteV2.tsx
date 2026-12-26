import { Link } from 'react-router-dom';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { R4_DOOR_INVITE_COPY as C, type R4DoorInviteModel } from '@/modules/organiser/p3/r4/r4DoorInviteModel';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * Door invite link page, Weekly layout (owner 2026-12-23). Same model, words and handlers as R4DoorInvite:
 * centred title with the night as the small line, the notes centred, the made link as a block,
 * "See what door staff see" + "Copy door invite link" in the bottom bar. With 2+ events the night is changed
 * from a round chip (the same native select as before, laid over the chip).
 * No './week.css' import here: R4DoorInvite imports this file statically (css order, see week.css).
 */
export interface R4DoorInviteV2Props {
  m: R4DoorInviteModel;
  alertWhy: boolean;
  copied: boolean | null;
  nights: ReadonlyArray<{ id: string; name: string }>;
  eventId: string | null;
  onChoose: (id: string) => void;
  onRetryLoad: () => void;
  onCopy: () => void;
  onShare: () => void;
  onNightRetry: () => void;
}

export function R4DoorInviteV2(p: R4DoorInviteV2Props) {
  const { m } = p;
  const loaded = m.load !== 'loading' && m.load !== 'error';
  return (
    <div className="ev2 ev2-look ev2-page evs-page wk wk-di" data-testid="r4-door-invite" data-v2="1">
      <div className="evs-top">
        <Link className="evs-back" to={P3_PATHS.youTeam} data-testid="r4-door-invite-back">{'\u2039'} Team</Link>
        <span />
      </div>
      <div className="evs-date">
        <div className="evs-mid">
          <h1 className="evs-l1">Door invite link</h1>
          {m.pick && <div className="evs-l2" data-testid="r4-door-invite-pick">{m.pick}</div>}
        </div>
      </div>
      <div className="nb-root">
        {m.load === 'loading' ? (
          <div aria-busy="true" className="wk-di-wait" data-testid="r4-door-invite-loading" />
        ) : m.load === 'error' ? (
          <div role="alert" data-testid="r4-door-invite-error">
            <p className="nb-why wk-say wk-problem">We couldn&rsquo;t load your nights. Nothing was changed.</p>
            <div className="nb-chips">
              <button type="button" className="nb-chip wk-go" onClick={p.onRetryLoad}>Try again</button>
            </div>
          </div>
        ) : (
          <>
            {m.pick && m.pickable && (
              <div className="nb-chips">
                <label className="nb-chip wk-go wk-di-pick">
                  Change night
                  <select aria-label={`Change night, now showing ${m.pick}`} value={p.eventId ?? ''} onChange={(e) => p.onChoose(e.target.value)}>
                    {p.nights.map((r) => <option key={r.id} value={r.id}>{r.name.trim() || 'No name yet'}</option>)}
                  </select>
                </label>
              </div>
            )}
            <p className="nb-why wk-say" data-testid="r4-door-invite-intro">{C.intro}</p>
            {m.copyWhy && <p id="r4-door-invite-why" className="nb-why wk-say" role={p.alertWhy ? 'alert' : undefined} data-testid="r4-door-invite-why">{m.copyWhy}</p>}
            {m.nightRetry && (
              <div className="nb-chips">
                <button type="button" className="nb-chip wk-go" onClick={p.onNightRetry} data-testid="r4-door-invite-night-retry">{C.retry}</button>
              </div>
            )}
            {m.link && (
              <section className="wk-di-made" data-testid="r4-door-invite-link">
                {/* The copy answer sits ABOVE the link block: its words say "The link is below". */}
                {p.copied !== null && <p className={`nb-why wk-say${p.copied ? ' wk-di-ok' : ''}`} role="status" data-testid="r4-door-invite-copied">{p.copied ? C.copied : C.copyFailed}</p>}
                <div className="nnt-block wk-block wk-di-link">
                  <small>{C.linkLabel}</small>
                  <b data-testid="r4-door-invite-url">{m.link.url}</b>
                  {m.link.ends && <small data-testid="r4-door-invite-ends">Access ends {m.link.ends}.</small>}
                  <small>{C.oneUse}</small>
                </div>
                <div className="nb-chips">
                  <button type="button" className="nb-chip wk-go" onClick={p.onShare} data-testid="r4-door-invite-share">{C.share}</button>
                </div>
              </section>
            )}
            {m.facts.length > 0 && <p className="nb-why wk-say" data-testid="r4-door-invite-facts">{m.facts.join(' ')}</p>}
          </>
        )}
      </div>
      {loaded && (
        <div className="evs-foot">
          <div className={`evs-btns${m.previewFor ? '' : ' wk-one'}`}>
            {m.previewFor && <Link to={P3_PATHS.eventDoor(m.previewFor)} className="evs-btn evs-see" data-testid="r4-door-invite-preview">{C.preview}</Link>}
            <button type="button" className="evs-btn evs-share" disabled={!m.canCopy} aria-describedby={m.copyWhy ? 'r4-door-invite-why' : undefined} onClick={p.onCopy} data-testid="r4-door-invite-copy">{m.busy ? C.copying : C.copy}</button>
          </div>
        </div>
      )}
    </div>
  );
}
