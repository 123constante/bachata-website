import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Share2 } from 'lucide-react';
import { backGoesToHistory, currentHistoryIdx } from '../frame/backRule';
import { shareLink } from '../frame/share';
import { rt } from './tokens';

type Shown = 'none' | 'copied' | 'box';

const act = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: rt.actGap, minHeight: rt.rowHeight, minWidth: rt.rowHeight,
  fontSize: rt.size.act, fontWeight: 600, color: rt.accentText, background: 'none', border: 0, padding: 0, fontFamily: rt.fonts.body, cursor: 'pointer',
} as const;

/** Back + Share row of the restored dancer page. Share uses the name address; Back follows the frame's history rule. */
export function TopRow({ backHref, shareUrl, shareTitle, showShare = true }: { backHref: string; shareUrl: string; shareTitle: string; showShare?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  // The result is tied to the address it was made for: a different page address (role or person switch) clears it.
  const [result, setResult] = useState<{ url: string; shown: Shown }>({ url: shareUrl, shown: 'none' });
  const shown = result.url === shareUrl ? result.shown : 'none';

  const onShare = async () => {
    const outcome = await shareLink(shareTitle, shareUrl);
    setResult({ url: shareUrl, shown: outcome === 'copied' ? 'copied' : outcome === 'failed' ? 'box' : 'none' });
  };

  return (
    <>
      <div className="flex items-center justify-between" style={{ height: rt.rowHeight, color: rt.ink, fontFamily: rt.fonts.body }}>
        <Link
          to={backHref}
          onClick={(e) => {
            if (backGoesToHistory(location.key, currentHistoryIdx())) {
              e.preventDefault();
              navigate(-1);
            }
          }}
          style={act}
        >
          <ArrowLeft style={{ width: 16, height: 16 }} aria-hidden /> Back
        </Link>
        {showShare ? (
          <button type="button" onClick={onShare} style={act}>
            <Share2 style={{ width: 16, height: 16 }} aria-hidden /> Share
          </button>
        ) : null}
      </div>
      {shown === 'copied' ? (
        <p role="status" style={{ margin: '-10px 0 0', textAlign: 'right', fontSize: rt.size.status, lineHeight: '17.4px', color: rt.status, fontFamily: rt.fonts.body }}>
          Link copied. Paste it anywhere to share this page.
        </p>
      ) : null}
      {shown === 'box' ? (
        <div
          data-testid="copy-box"
          role="status"
          style={{
            display: 'flex', flexDirection: 'column', gap: rt.copyBox.gap, background: rt.copyBox.bg, border: `1px solid ${rt.copyBox.border}`,
            borderRadius: rt.copyBox.radius, padding: `${rt.copyBox.padY}px ${rt.copyBox.padX}px`, margin: `0 ${rt.copyBox.marginX}px ${rt.copyBox.marginBottom}px`,
            color: rt.ink, fontFamily: rt.fonts.body, lineHeight: 1.45,
          }}
        >
          <b style={{ fontSize: rt.size.copyLabel, fontWeight: 700 }}>Copy this link</b>
          <span style={{ fontSize: rt.size.copyUrl, fontWeight: 600, overflowWrap: 'anywhere', userSelect: 'all' }}>{shareUrl.replace(/^https?:\/\//, '')}</span>
          <small style={{ fontSize: rt.size.copyHint, color: rt.mute }}>Press and hold the link to copy it.</small>
        </div>
      ) : null}
    </>
  );
}
