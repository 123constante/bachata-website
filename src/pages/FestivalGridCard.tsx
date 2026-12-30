import { useState } from "react";
import { Link } from "react-router-dom";
import { festivalBadgeParts, festivalCountdownText } from "@/lib/festivalCountdown";

type Props = {
  name: string | null;
  city: string | null;
  posterUrl: string | null;
  dateRaw: string | null;
  now: Date | null;
  href: string;
  cancelled?: boolean;
  children?: React.ReactNode;
};

// Small poster card for the /festivals grid (flag festivalCardGrid). Explicit px sizes:
// the site shrinks rem on phones. Name is never clamped. Whole card is the tap target:
// a real link (so search engines follow it) stretched over the card, the going controls above it.
export const FestivalGridCard = ({ name, city, posterUrl, dateRaw, now, href, cancelled, children }: Props) => {
  const [broken, setBroken] = useState(false);
  const { day, month } = festivalBadgeParts(dateRaw);
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  return (
    <div
      data-testid="festival-grid-card"
      className="relative bg-card border border-border rounded-xl overflow-hidden flex flex-col min-w-0 h-full"
    >
      <div className="relative aspect-[3/4]">
        {posterUrl && !broken ? (
          <img
            src={posterUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            data-testid="festival-grid-poster"
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            data-testid="festival-grid-tile"
            className="w-full h-full flex items-center justify-center text-white font-bold text-[30px] bg-gradient-to-br from-[#7c3aed] to-[#d6336c]"
          >
            {initial}
          </div>
        )}
        <div className="absolute left-1.5 top-1.5 md:left-2 md:top-2 bg-white text-[#1d1428] rounded-md px-[5px] py-[3px] md:px-[7px] md:py-1 text-center font-semibold leading-none tracking-[0.06em] text-[8px] md:text-[10px]">
          <b className="block font-bold leading-[1.1] text-[13px] md:text-[16px]">{day}</b>
          {month}
        </div>
        {cancelled ? (
          <div data-testid="festival-grid-cancelled" className="absolute left-1.5 right-1.5 bottom-1.5 md:left-2 md:right-2 md:bottom-2 text-center bg-destructive text-destructive-foreground font-bold leading-[1.2] rounded-lg px-1 py-[3px] md:px-1.5 md:py-1 text-[11px] md:text-[13px]">
            Cancelled
          </div>
        ) : now && (
          <div className="absolute left-1.5 right-1.5 bottom-1.5 md:left-2 md:right-2 md:bottom-2 text-center bg-primary text-primary-foreground font-bold leading-[1.2] rounded-lg px-1 py-[3px] md:px-1.5 md:py-1 text-[9px] md:text-[11px]">
            {festivalCountdownText(dateRaw, now)}
          </div>
        )}
      </div>
      <div className="flex flex-col flex-1 gap-[3px] md:gap-[5px] px-0.5 pt-2 pb-2.5 md:px-3 md:pt-[11px] md:pb-[13px]">
        <h4 className="font-semibold text-foreground leading-[1.25] break-words text-[11px] md:text-[13px]">
          <Link
            to={href}
            aria-label={name ? undefined : "Festival"}
            className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            {name}
          </Link>
        </h4>
        <p className="text-muted-foreground mt-auto pt-0.5 text-[10px] md:text-[12px]">{city || "Location TBA"}</p>
        {children && <div className="relative z-10">{children}</div>}
      </div>
    </div>
  );
};
