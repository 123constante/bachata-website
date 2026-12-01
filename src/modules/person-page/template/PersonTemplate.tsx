// Person page template view (ARC docs/person-page/ARC.md, "The template"). Renders a PersonTemplateModel
// only: no reads, no date formatting, no visibility rules of its own. Colours come from tokens.ts only.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { BreadcrumbItemType } from '@/components/PageBreadcrumb';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { usePhotoFallback } from '../frame/usePhotoFallback';
import { backGoesToHistory, currentHistoryIdx } from '../frame/backRule';
import { tokens as t } from './tokens';
import type { PersonTemplateModel } from './model';

/** Focus ring in the accent, via a CSS variable so no hex leaves tokens.ts. */
export const PT_FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pt-accent)]';
export const cardStyle: CSSProperties = { background: t.card.bg, border: `1px solid ${t.card.border}`, borderRadius: t.card.radius };
export const labelStyle: CSSProperties = {
  fontSize: t.label.size, letterSpacing: t.label.tracking, fontWeight: t.label.weight, textTransform: t.label.transform, color: t.muted,
};
/** Always-on link underline (owner 2026-12-01). Pairs: tokens accentText on card.bg = 9.43:1; ink on card.bg = 14.7:1. */
export const LINK_UNDERLINE: CSSProperties = { textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'currentColor' };
const ABOUT_LINES = 6;
const LINE_PX = 13 * 1.45;

/** Page shell: site layout, ground colour, one centred column (max 480 px). */
export function PersonTemplateShell({ breadcrumbs, backHref, children }: { breadcrumbs: BreadcrumbItemType[]; backHref: string; children: ReactNode }) {
  return (
    <GlobalLayout breadcrumbs={breadcrumbs} backHref={backHref} showSubheader={false} fitContent gradientPalette="person">
      <div
        data-testid="person-template"
        style={{ background: t.ground, color: t.ink, fontFamily: t.fonts.body, fontSize: 13, lineHeight: 1.45, ['--pt-accent' as string]: t.accent } as CSSProperties}
      >
        <div className="mx-auto flex w-full flex-col gap-3 px-3 pb-6" style={{ maxWidth: t.maxWidth }}>
          <BackRow backHref={backHref} />
          {children}
        </div>
      </div>
    </GlobalLayout>
  );
}

function BackRow({ backHref }: { backHref: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div style={{ height: t.tap }} className="flex items-center">
      <Link
        to={backHref}
        onClick={(e) => {
          if (backGoesToHistory(location.key, currentHistoryIdx())) {
            e.preventDefault();
            navigate(-1);
          }
        }}
        className={`inline-flex items-center gap-1 rounded-md font-semibold ${PT_FOCUS}`}
        style={{ minHeight: t.tap, minWidth: t.tap, fontSize: 13, color: t.accentText }}
      >
        <ArrowLeft style={{ width: 16, height: 16 }} aria-hidden /> Back
      </Link>
    </div>
  );
}

function Photo({ photo, name, initials }: { photo: string | null; name: string | null; initials: string }) {
  const { showPhoto, imgProps } = usePhotoFallback(photo);
  const box: CSSProperties = { width: t.photo, height: t.photo, borderRadius: '50%', border: `${t.photoRing}px solid ${t.card.bg}` };
  return showPhoto && photo ? (
    <img src={photo} alt={name ?? ''} {...imgProps} className="object-cover" style={box} />
  ) : (
    <div role="img" aria-label={name ?? 'No photo'} className="flex items-center justify-center font-bold" style={{ ...box, background: t.accent, color: t.onAccent, fontSize: 34, fontFamily: t.fonts.heading }}>
      {initials}
    </div>
  );
}

function Top({ top, photo }: { top: PersonTemplateModel['top']; photo: string | null }) {
  return (
    <header data-testid="pt-top" className="flex flex-col items-center gap-1 text-center">
      <Photo photo={photo} name={top.name} initials={top.initials} />
      <h1 className="m-0" style={{ fontFamily: t.fonts.heading, fontWeight: 700, fontSize: 22, lineHeight: '28px', color: t.ink }}>{top.name ?? 'Teacher'}</h1>
      {top.flag || top.city ? (
        <p className="m-0 flex items-center gap-2" style={{ fontSize: 12, color: t.sub }}>
          {top.flag ? (
            <span data-testid="pt-flag" style={{ border: `1px solid ${t.flagChip.border}`, borderRadius: t.flagChip.radius, fontSize: t.flagChip.size, fontWeight: t.flagChip.weight, padding: '0 4px', color: t.ink }}>{top.flag}</span>
          ) : null}
          {top.city ? <span data-testid="pt-city">{top.city}</span> : null}
        </p>
      ) : null}
    </header>
  );
}

function Tabs({ tabs }: { tabs: PersonTemplateModel['tabs'] }) {
  if (!tabs.length) return null;
  return (
    <nav aria-label="Roles" data-testid="pt-tabs" className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, gap: t.tabGap }}>
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          to={tab.href}
          aria-current={tab.current ? 'page' : undefined}
          className={`flex items-center justify-center rounded-lg font-semibold ${PT_FOCUS}`}
          style={{
            height: t.tap, fontSize: 13, border: `1px solid ${t.accent}`,
            background: tab.current ? t.accent : t.card.bg, color: tab.current ? t.onAccent : t.accentText,
          }}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

function AboutText({ bio }: { bio: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [bio, open]);
  return (
    <div className="flex flex-col">
      <p
        ref={ref}
        data-testid="pt-bio"
        className="m-0 whitespace-pre-line"
        style={open ? undefined : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: ABOUT_LINES, overflow: 'hidden', maxHeight: LINE_PX * ABOUT_LINES }}
      >
        {bio}
      </p>
      {long || open ? (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`self-start font-semibold ${PT_FOCUS}`} style={{ minHeight: t.tap, minWidth: t.tap, fontSize: 13, color: t.accentText }}>
          {open ? 'Less' : 'More'}
        </button>
      ) : null}
    </div>
  );
}

function Row({ label, children, href, rel }: { label: string; children: ReactNode; href?: string; rel?: string }) {
  if (href) {
    // Link row: the whole row is the link (44 px tall), so the value sits right under the label like plain rows.
    return (
      <a href={href} target="_blank" rel={rel} data-testid="pt-link-row" className={`flex flex-col justify-center gap-0.5 py-2 ${PT_FOCUS}`} style={{ borderTop: `1px solid ${t.rowLine}`, minHeight: t.tap, color: t.ink }}>
        <span style={labelStyle}>{label}</span>
        <span data-testid="pt-link-value" className="break-all font-semibold" style={{ color: t.accentText, ...LINK_UNDERLINE }}>{children}</span>
      </a>
    );
  }
  return (
    <div className="flex flex-col gap-0.5 py-2" style={{ borderTop: `1px solid ${t.rowLine}` }}>
      <span style={labelStyle}>{label}</span>
      <span style={{ color: t.ink }}>{children}</span>
    </div>
  );
}

function About({ about }: { about: PersonTemplateModel['about'] }) {
  const any = about.bio || about.from || about.languages || about.instagram || about.website;
  if (!any) return null;
  return (
    <section aria-labelledby="pt-about-h" data-testid="pt-about" className="flex flex-col p-3" style={cardStyle}>
      <h2 id="pt-about-h" className="m-0 pb-2" style={{ fontFamily: t.fonts.heading, fontWeight: 600, fontSize: 15, color: t.ink }}>About</h2>
      {about.bio ? <div className="pb-2"><AboutText bio={about.bio} /></div> : null}
      {about.from ? <Row label="From">{about.from}</Row> : null}
      {about.languages ? <Row label="Languages">{about.languages}</Row> : null}
      {about.instagram ? <Row label="Instagram" href={about.instagram.href} rel={about.instagram.rel}>{about.instagram.label}</Row> : null}
      {about.website ? <Row label="Website" href={about.website.href} rel={about.website.rel}>{about.website.label}</Row> : null}
    </section>
  );
}

/** TOP, tabs, the role card slot, then ABOUT (owner decision 1: role card before About). */
export function PersonTemplate({ model, photo, roleCard, tabsPending = false }: {
  model: PersonTemplateModel;
  photo: string | null;
  roleCard: ReactNode;
  /** Roles still loading: hold the tab row's room (most people hold 2+ roles) so the card does not jump. */
  tabsPending?: boolean;
}) {
  return (
    <>
      <Top top={model.top} photo={photo} />
      {tabsPending && !model.tabs.length ? <div data-testid="pt-tabs-pending" aria-hidden style={{ height: t.tap }} /> : <Tabs tabs={model.tabs} />}
      {roleCard}
      <About about={model.about} />
    </>
  );
}

/** Loading: the same boxes as the page (photo, name, city, tabs, card, About), so nothing jumps. */
export function PersonTemplateSkeleton() {
  const box = (id: string, style: CSSProperties) => <div data-testid={`pt-skeleton-${id}`} className="animate-pulse" style={{ background: t.rowLine, ...style }} />;
  return (
    <div aria-busy="true" data-testid="pt-loading" className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-1">
        {box('photo', { width: t.photo + 2 * t.photoRing, height: t.photo + 2 * t.photoRing, borderRadius: '50%' })}
        {box('name', { width: 180, height: 28, borderRadius: 6 })}
        {box('city', { width: 100, height: 17, borderRadius: 4 })}
      </div>
      {box('tabs', { height: t.tap, borderRadius: 8 })}
      {box('card', { height: 200, borderRadius: t.card.radius })}
      {box('about', { height: 160, borderRadius: t.card.radius })}
    </div>
  );
}
