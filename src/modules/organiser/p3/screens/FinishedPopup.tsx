import type { CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import { useEventWorkspace } from '../../shared/runCommands';
import { R4EventsMatch } from '../r4/R4EventsMatch';
import { useEventChoice } from '../r4/EventChoice';
import { useNoPageRedirect } from '../r4/r4Notices';
import { Sheet } from './Sheet';

/**
 * Flag organiserMatchFinishedPopup: an archived event opens My events dimmed behind a bottom pop-up.
 * Values from docs/design/match/finished-popup/offcal.md (390x844); px only (the phone html font-size trap).
 */
const SHEET_CSS = `
/* The mockup frame has no grey exit bar and no page-switch header (R4Shell draws them on event paths). */
.r4-look:has([data-testid="p3-finished-behind"]) .r4-exit, .r4-look:has([data-testid="p3-finished-behind"]) .r4-header { display: none; }
.p3-theme .p3-scrim:has(> .p3-sheet > [data-testid="p3-finished-popup"]) { background: rgba(20, 8, 0, 0.45); }
.p3-theme .p3-sheet:has(> [data-testid="p3-finished-popup"]) { max-width: none; background: #fff; border-radius: 22px 22px 0 0; padding: 16px; gap: 10px; font-family: "Inter Variable", system-ui, sans-serif; }
.p3-theme .p3-sheet:has(> [data-testid="p3-finished-popup"]) .p3-sheet-head { min-height: 40px; }
.p3-theme .p3-sheet:has(> [data-testid="p3-finished-popup"]) h3 { font-size: 19px; line-height: 25.65px; font-weight: 700; color: #1d0a03; }
.p3-theme .p3-sheet:has(> [data-testid="p3-finished-popup"]) .p3-sheet-head .p3-link { text-decoration: none; outline: none; font-size: 19px; font-weight: 600; color: #b9481a; min-height: 40px; min-width: 44px; padding: 0; }
`;
const BODY: CSSProperties = { fontSize: 15, lineHeight: '20.25px', color: '#1d0a03', margin: '15px 0' };
const MAIN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', minHeight: 52, background: '#1d0a03', color: '#fff', border: 0, borderRadius: 14, marginTop: 10, fontFamily: 'inherit', fontSize: 15, cursor: 'pointer', textDecoration: 'none', fontWeight: 700 };
const GHOST: CSSProperties = { display: 'block', boxSizing: 'border-box', width: '100%', minHeight: 48, background: '#fff', color: '#1d0a03', border: '1px solid #e8e2dc', borderRadius: 14, marginTop: 10, fontFamily: 'inherit', fontSize: 15, cursor: 'pointer', fontWeight: 600 };

export const FINISHED_POPUP_TEXT = 'This event has finished and is no longer on the calendar. Ask the Bachata Calendar team if it should come back.';

/** My events (the real one) under a sheet. Close, OK and See your events all leave for My events. */
export function FinishedPopup() {
  const nav = useNavigate();
  const { seriesId } = useParams();
  const c = useEventChoice();
  const redirect = useNoPageRedirect();
  // The series the event page already loaded (same cache entry, no new request): Home leaves archived series out.
  const ws = useEventWorkspace(seriesId).data;
  const endedSeriesSource = seriesId ? { id: seriesId, name: ws?.series.name ?? '', lastDate: ws?.dates.map((d) => d.occurrence_date).sort().pop() ?? null } : undefined;
  const leave = () => nav(P3_PATHS.events, { replace: true });
  return (
    <>
      <div aria-hidden="true" {...{ inert: '' }} data-testid="p3-finished-behind"><R4EventsMatch c={c} redirect={redirect} confirmation={null} endedSeriesSource={endedSeriesSource && endedSeriesSource.name ? endedSeriesSource : undefined} /></div>
      <style>{SHEET_CSS}</style>
      <Sheet title="This event has finished" onClose={leave}>
        <div data-testid="p3-finished-popup" style={{ display: 'contents' }}>
          <p style={BODY}>{FINISHED_POPUP_TEXT}</p>
          <Link to={P3_PATHS.events} replace style={MAIN} data-testid="p3-finished-see">See your events</Link>
          <button type="button" style={GHOST} onClick={leave} data-testid="p3-finished-ok">OK</button>
        </div>
      </Sheet>
    </>
  );
}
