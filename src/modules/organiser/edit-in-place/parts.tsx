// Edit in place: the small owner-only pieces the page renders through the
// bridge (pencils, tags, the "Complete your page" card, the link rows, the
// Create event links).
import { useLayoutEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { Pencil, Check } from 'lucide-react';
import { FIELD_LABEL, displayValue, type FieldKey } from './fieldRules';

export const GOLD = '#E7BE6E';
export const INK = '#0C0A0D';
export const CREAM = '#F6F1EA';
// The pieces the owner's page renders read these `--eip-*` variables, whose fallbacks are the
// R1 values above, so the public page and R1 /page paint exactly as before; P3's /you/page maps
// them to P3 tokens (p3.css .p3-eip). The sheets (in document.body) keep GOLD/INK/CREAM.
export const ACCENT = `var(--eip-accent, ${GOLD})`;
/** ACCENT as a fill (pencil dots): P3 fills with --btn and writes with --gold-fg. */
export const ACCENT_BG = `var(--eip-accent-bg, ${GOLD})`;
/** Text or a glyph on ACCENT_BG. */
export const ON_ACCENT = `var(--eip-ink, ${INK})`;
export const FG = `var(--eip-fg, ${CREAM})`;
export const MUTED = 'var(--eip-mut, rgba(246,241,234,0.7))';
/** The hairline between the page's sections. */
export const RULE = '1px solid var(--eip-line, rgba(246,241,234,0.08))';

/** Global styles for the layer (dashed outline on drafted values, the tag). */
export const LAYER_CSS = `
.eip-drafted{outline:2px dashed ${ACCENT};outline-offset:3px;border-radius:8px}
.eip-unsaved{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;border:1px dashed ${ACCENT};color:${ACCENT};font-size:11px;font-weight:700;letter-spacing:.02em;text-transform:lowercase;white-space:nowrap}
.eip-pencil:focus-visible,.eip-btn:focus-visible,.eip-file:focus-within{outline:2px solid ${ACCENT};outline-offset:2px}
.eip-pencil--compact{width:32px;min-width:32px}
.org-theme .eip-pencil--compact{width:44px;min-width:44px}
`;

export type OpenSheet = (field: FieldKey, opener: HTMLElement | null) => void;

const pencilStyle: CSSProperties = {
  width: 44, height: 44, minWidth: 44, borderRadius: '50%', border: 'none', background: 'transparent',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0,
};
const pencilDot: CSSProperties = {
  width: 28, height: 28, borderRadius: '50%', background: ACCENT_BG, color: ON_ACCENT,
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--eip-dot-shadow, 0 2px 8px rgba(0,0,0,0.35))',
};

// Compact: the hero's name and chips. A 24px dot (14px glyph) in a 32x44 tap area on the
// public page, so the hero is not dominated by pencils but a thumb still has 44px of height.
// On /page (inside the organiser shell's .org-theme) the tap area is 44x44 (owner decision,
// F-INT). The width lives in LAYER_CSS (.eip-pencil--compact) so the scope can set it.
const pencilCompact: CSSProperties = { width: undefined, minWidth: undefined, height: 44 };
const pencilDotCompact: CSSProperties = { width: 24, height: 24, boxShadow: 'var(--eip-dot-shadow, 0 1px 4px rgba(0,0,0,0.35))' };

/** A 44px tap target holding a small gold pencil (`compact`: 32 wide on the public page, 44 on /page; always 44 high). */
export function PencilButton({ field, onOpen, style, compact }: { field: FieldKey; onOpen: OpenSheet; style?: CSSProperties; compact?: boolean }) {
  return (
    <button
      type="button"
      className={compact ? 'eip-pencil eip-pencil--compact' : 'eip-pencil'}
      aria-label={`Edit ${FIELD_LABEL[field].toLowerCase()}`}
      data-eip-pencil={field}
      onClick={(e: MouseEvent<HTMLButtonElement>) => onOpen(field, e.currentTarget)}
      style={{ ...pencilStyle, ...(compact ? pencilCompact : null), ...style }}
    >
      <span style={compact ? { ...pencilDot, ...pencilDotCompact } : pencilDot} aria-hidden="true"><Pencil width={14} height={14} strokeWidth={2.4} /></span>
    </button>
  );
}

export const UnsavedTag = ({ field }: { field: FieldKey }) => (
  <span className="eip-unsaved" data-eip-unsaved={field}>unsaved</span>
);

// ---- the card: PageCard.tsx (the approved light card, page-details brief) ---------------------

// ---- photo, name line, about ---------------------------------------------------------------

export function PhotoSlot({ drafted, onOpen }: { drafted: boolean; onOpen: OpenSheet }) {
  return (
    <>
      {drafted && <span aria-hidden="true" className="eip-drafted" style={{ position: 'absolute', inset: -2, borderRadius: '50%', pointerEvents: 'none' }} />}
      <PencilButton field="avatar_url" onOpen={onOpen} style={{ position: 'absolute', right: -10, bottom: -10 }} />
      {drafted && <span style={{ position: 'absolute', left: '50%', bottom: -24, transform: 'translateX(-50%)' }}><UnsavedTag field="avatar_url" /></span>}
    </>
  );
}

const chip: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 'var(--eip-chip-h, 32px)', padding: 'var(--eip-chip-pad, 0 0 0 10px)', borderRadius: 999,
  background: 'var(--eip-chip-bg, rgba(12,10,13,0.45))', border: 'var(--eip-chip-bw, 1px) solid var(--eip-chip-line, rgba(231,190,110,0.35))', color: FG, fontSize: 'var(--eip-chip-size, 12.5px)', fontWeight: 600,
};

// The chip is 32px high; its pencil keeps a 44px hit area by overhanging 6px above and below.
const chipPencil: CSSProperties = { margin: '-6px 0' };

/** Beside the organiser's name in the hero. */
export function NameSlot({ drafted, onOpen }: { drafted: boolean; onOpen: OpenSheet }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }} data-testid="eip-name">
      {drafted && <UnsavedTag field="name" />}
      <PencilButton field="name" onOpen={onOpen} compact style={{ width: 44, minWidth: 44 }} />
    </span>
  );
}

export function MetaSlot({ year, category, city, drafted, onOpen }: {
  year: number | null | undefined; category: string | null | undefined; city: string | null | undefined;
  drafted: { year: boolean; category: boolean; city: boolean }; onOpen: OpenSheet;
}) {
  return (
    <span style={{ display: 'var(--eip-meta-display, inline-flex)', gap: '12px 6px', flexWrap: 'wrap', justifyContent: 'center' }} data-testid="eip-meta">
      <span style={chip} className={drafted.city ? 'eip-drafted' : undefined} data-testid="eip-city">
        {/* A drafted city whose name is still being looked up is a pick, not a missing city. */}
        {city ? city : drafted.city ? 'City picked' : 'Add city'}
        {drafted.city && <UnsavedTag field="city" />}
        <PencilButton field="city" onOpen={onOpen} compact style={chipPencil} />
      </span>
      <span style={chip} className={drafted.year ? 'eip-drafted' : undefined}>
        {year ? `Since ${year}` : 'Add year started'}
        {drafted.year && <UnsavedTag field="founded_year" />}
        <PencilButton field="founded_year" onOpen={onOpen} compact style={chipPencil} />
      </span>
      <span style={chip} className={drafted.category ? 'eip-drafted' : undefined}>
        {category ? category : 'Add category'}
        {drafted.category && <UnsavedTag field="organisation_category" />}
        <PencilButton field="organisation_category" onOpen={onOpen} compact style={chipPencil} />
      </span>
    </span>
  );
}

export function AboutSlot({ drafted, onOpen, register }: { drafted: boolean; onOpen: OpenSheet; register?: () => () => void }) {
  // The 'about' slot registers while mounted, so an empty About line on the SAME screen knows a
  // bio pencil is already there and shows its sentence without a second one (docs/design/1473.md).
  useLayoutEffect(() => register?.(), [register]);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4, verticalAlign: 'middle' }}>
      {drafted && <UnsavedTag field="bio" />}
      <PencilButton field="bio" onOpen={onOpen} />
    </span>
  );
}

/**
 * The owner's empty About line. When no 'about' slot pencil is mounted on the same screen (the
 * public hero with no bio, past the blank-page state), it carries the SAME bio pencil the 'about'
 * slot renders, inline at the end of the sentence so it flows after the last word and never sits
 * over one. When an 'about' pencil is mounted (/page's About row, the blank-page "Add a bio" pill)
 * it shows the sentence alone, so every screen has exactly ONE About pencil (docs/design/1473.md).
 */
export const AboutEmpty = ({ drafted, onOpen, withPencil }: { drafted: boolean; onOpen: OpenSheet; withPencil: boolean }) => (
  <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--eip-mut, rgba(246,241,234,0.6))' }} data-testid="eip-about-empty">
    Not added yet. Optional: tell dancers who you are and what your nights are like.
    {withPencil && <span data-testid="aboutEmptyPencil"><AboutSlot drafted={drafted} onOpen={onOpen} /></span>}
  </p>
);

// ---- link rows -----------------------------------------------------------------------------

const LINK_FIELDS: FieldKey[] = ['instagram', 'facebook', 'website'];

export function LinkRows({ values, drafted, onOpen }: {
  values: Record<'instagram' | 'facebook' | 'website', string | null | undefined>;
  drafted: Partial<Record<FieldKey, boolean>>;
  onOpen: OpenSheet;
}) {
  return (
    <section aria-labelledby="eip-links-title" className="px-5 md:px-12 py-3" style={{ borderBottom: `var(--eip-card-rule, ${RULE})` }} data-testid="eip-links">
      <h2 id="eip-links-title" style={{ margin: 'var(--eip-h-margin, 0 0 4px)', fontSize: 'var(--eip-h-size, 13px)', fontWeight: 700, color: `var(--eip-h-color, ${ACCENT})` }}>Your links</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxWidth: 480 }}>
        {LINK_FIELDS.map((f) => {
          const v = values[f as 'instagram'];
          return (
            <li key={f} data-eip-link={f} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
              <span style={{ width: 76, flexShrink: 0, fontSize: 12, fontWeight: 600, color: 'var(--eip-mut, rgba(246,241,234,0.6))' }}>{FIELD_LABEL[f]}</span>
              {/* minWidth 0 + ellipsis: a long value never runs under the pencil, which keeps its own 44px. */}
              <span className={drafted[f] ? 'eip-drafted' : undefined} title={v ?? undefined} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14, color: v ? FG : 'var(--eip-mut, rgba(246,241,234,0.45))' }}>
                {displayValue(f, v)}
              </span>
              {drafted[f] && <UnsavedTag field={f} />}
              <PencilButton field={f} onOpen={onOpen} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---- create event ------------------------------------------------------------------------

/**
 * The organiser area's create flow. The legacy path redirects to the
 * one-question flow (new/what), which creates a DRAFT first; this organiser is
 * preselected through `?o=`, the id useOrganiserChoice reads. Nothing is
 * published from here.
 */
const newEventHref = (organiserId: string) => `${ORG_PATHS.newWhat}?o=${encodeURIComponent(organiserId)}`;

export function CreateEventLink({ organiserId, label }: { organiserId: string; label: string }) {
  return (
    <Link
      to={newEventHref(organiserId)}
      className="eip-btn"
      data-testid="eip-create-event"
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 16px', borderRadius: 100, background: GOLD, color: INK, fontSize: 13, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}
    >
      {label}
    </Link>
  );
}
