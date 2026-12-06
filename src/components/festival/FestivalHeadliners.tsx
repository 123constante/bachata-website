import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { NationalityFlag } from "@/components/people/NationalityFlag";
import { emitProfileView } from "@/lib/profileViewEmit";
import { cssUrl } from "@/lib/imageCdn";
import type { FestivalHeadliner } from "@/modules/event-page/types";

// Headliners block (mockup F). Grid CSS is scoped under .cinematic-festival; the sheet
// portals to <body>, outside that wrapper, so its CSS hangs off .fh-sheet instead.
// Fonts are the page's own tokens (Bebas Neue / JetBrains Mono), no new font request.
export const FESTIVAL_HEADLINERS_CSS = `
.cinematic-festival .fh-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px;max-width:420px;margin-left:auto;margin-right:auto}
.cinematic-festival .fh-grid.is-one{display:flex;justify-content:center}
.cinematic-festival .fh-grid.is-one .fh-cell{width:25%}
.cinematic-festival .fh-cell{align-self:start;text-align:center;min-width:0;background:none;border:0;padding:0;color:#f5f5f5;cursor:pointer;font:inherit}
.cinematic-festival .fh-av,.fh-sheet .fh-av{position:relative;width:100%;aspect-ratio:1;border-radius:50%;border:1.5px solid #ff9a3c;box-shadow:0 0 10px rgba(255,154,60,.3);margin-bottom:5px}
.cinematic-festival .fh-av-clip,.fh-sheet .fh-av-clip{position:absolute;inset:0;border-radius:50%;overflow:hidden;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center}
.cinematic-festival .fh-av-clip.no-photo,.fh-sheet .fh-av-clip.no-photo{background:#1c130c;font-family:'Bebas Neue',sans-serif;font-weight:800;font-size:34px;color:#ff9a3c}
.cinematic-festival .fh-av > span[role=img],.fh-sheet .fh-av > span[role=img]{top:auto!important;right:-1px!important;bottom:-1px!important}
.cinematic-festival .fh-name{font-family:'Bebas Neue',sans-serif;font-weight:700;font-size:14px;text-transform:uppercase;line-height:1.05;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.cinematic-festival .fh-style,.fh-sheet .fh-style{font-family:'JetBrains Mono',monospace;font-size:7.5px;letter-spacing:.1em;color:#ff9a3c;text-transform:uppercase;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fh-sheet{z-index:60}
.fh-sheet .fh-top{display:flex;gap:12px;align-items:center;padding-right:44px}
.fh-sheet .fh-top .fh-av{width:72px;flex:none;margin-bottom:0}
.fh-sheet .fh-top .fh-av-clip.no-photo{font-size:30px}
.fh-sheet .fh-sname{font-family:'Bebas Neue',sans-serif;font-weight:700;font-size:26px;line-height:1.05;text-transform:uppercase;margin:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
.fh-sheet .fh-style{font-size:9px}
.fh-sheet .fh-view{display:block;margin-top:12px;padding:12px;border-radius:999px;background:#ff9a3c;color:#000;text-align:center;text-decoration:none;font-family:'JetBrains Mono',monospace;font-weight:700;font-size:12px;letter-spacing:.1em;text-transform:uppercase}
.fh-sheet > button:not(.fh-close){display:none}
.fh-sheet .fh-close{position:absolute;right:12px;top:8px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;background:none;border:0;color:#a99a8a;font-size:22px;cursor:pointer}
`;

/** The one switch: new block only when the flag is on AND at least one headliner is picked. */
export const showHeadlinersBlock = (flagOn: boolean, headliners: readonly unknown[] | undefined | null): boolean =>
  flagOn && (headliners?.length ?? 0) > 0;

type Props = {
  headliners: FestivalHeadliner[];
  /** Resolves the style line; same source as the old LINEUP section. */
  styleFor: (h: FestivalHeadliner) => string;
  eventId?: string | null;
};

const initialOf = (h: FestivalHeadliner) => (h.displayName || "?").charAt(0).toUpperCase();

function Avatar({ h, flagSize }: { h: FestivalHeadliner; flagSize: number }) {
  return (
    <div className="fh-av">
      {h.avatarUrl ? (
        <div className="fh-av-clip" style={{ backgroundImage: cssUrl(h.avatarUrl, 160) }} />
      ) : (
        <div className="fh-av-clip no-photo">{initialOf(h)}</div>
      )}
      <NationalityFlag code={h.nationalityCode} size={flagSize} />
    </div>
  );
}

export function FestivalHeadliners({ headliners, styleFor, eventId = null }: Props) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const triggers = useRef<Array<HTMLButtonElement | null>>([]);
  const open = openIdx === null ? null : headliners[openIdx] ?? null;
  const close = () => {
    const i = openIdx;
    setOpenIdx(null);
    if (i !== null) setTimeout(() => triggers.current[i]?.focus(), 0);
  };

  return (
    <section className="lineup" data-testid="festival-headliners">
      <style dangerouslySetInnerHTML={{ __html: FESTIVAL_HEADLINERS_CSS }} />
      <div className="nl-head">
        <h2 className="nl-title">Headliners</h2>
        <hr className="neon-rule" />
        <span className="nl-count">{headliners.length} {headliners.length === 1 ? "Act" : "Acts"}</span>
      </div>
      <div className={headliners.length === 1 ? "fh-grid is-one" : "fh-grid"}>
        {headliners.map((h, i) => (
          <button
            key={`${h.role}-${h.id}-${i}`}
            type="button"
            className="fh-cell"
            data-testid="headliner-cell"
            ref={(el) => { triggers.current[i] = el; }}
            onClick={() => setOpenIdx(i)}
          >
            <Avatar h={h} flagSize={48} />
            <div className="fh-name">{h.displayName ?? "Artist"}</div>
            <div className="fh-style">{styleFor(h)}</div>
          </button>
        ))}
      </div>
      <Sheet open={open !== null} onOpenChange={(o) => { if (!o) close(); }}>
        {open && (
          <SheetContent
            side="bottom"
            className="fh-sheet"
            overlayClassName="z-[59]"
            style={{ background: "#17110c", borderTop: "1px solid #b3641c", borderRadius: "16px 16px 0 0", padding: "14px 14px 16px", boxShadow: "0 -10px 30px rgba(0,0,0,.7)", color: "#f5f5f5" }}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <div>
              <div className="fh-top">
                <div style={{ width: 72, flex: "none" }}><Avatar h={open} flagSize={72} /></div>
                <div style={{ minWidth: 0 }}>
                  <SheetTitle className="fh-sname">{open.displayName ?? "Artist"}</SheetTitle>
                  <SheetDescription className="fh-style">{styleFor(open)}</SheetDescription>
                </div>
              </div>
              {open.href && (
                <Link
                  to={open.href}
                  className="fh-view"
                  onClick={() =>
                    emitProfileView({
                      personId: open.id,
                      profileType: open.role === "performer" ? "dancer" : open.role,
                      context: "festival-lineup",
                      eventId,
                    })
                  }
                >
                  View profile
                </Link>
              )}
            </div>
            <SheetClose className="fh-close" aria-label="Close">&times;</SheetClose>
          </SheetContent>
        )}
      </Sheet>
    </section>
  );
}

export default FestivalHeadliners;
