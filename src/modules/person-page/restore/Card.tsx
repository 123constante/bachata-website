import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { rt } from './tokens';

// Card / heading / label-value rows of the restored person pages, from SPEC.md (div.card, h2, div.r, a.r).
export const card = {
  background: 'linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))', border: `1px solid ${rt.rule}`, borderRadius: 18,
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07), 0 6px 20px rgba(0,0,0,0.27)', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px',
} as const;

const ROW_RULE = '1px solid rgba(255, 255, 255, 0.07)';

/** A value that shows: not null, not blank text, not an empty list. */
const filled = (v: ReactNode): boolean =>
  v !== null && v !== undefined && v !== false && !(typeof v === 'string' && !v.trim()) && !(Array.isArray(v) && !v.some(filled));

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 style={{ margin: 0, padding: '12px 0 6px', textAlign: 'center', color: rt.accentText, fontFamily: rt.fonts.heading, fontWeight: 700, fontSize: 16 }}>
      {children}
    </h2>
  );
}

type RowProps = {
  label?: string;
  value: ReactNode;
  /** An outside link (Instagram, Website, WhatsApp, Facebook): opens in a new tab, the page stays (J6). */
  href?: string | null;
  icon?: ReactNode; // in place of the label (achievements rows)
  divider?: boolean; // set by Card: every row after the first has a rule above it
};

/** One label / value row. An empty value is not rendered. */
export function Row({ label, value, href, icon, divider = false }: RowProps) {
  if (!filled(value)) return null;
  const lead = label ? 92 : 24;
  const style = {
    display: 'grid', gridTemplateColumns: label || href ? `${lead}px 1fr 30px` : `${lead}px 1fr`, columnGap: 10, alignItems: 'center',
    minHeight: 52, padding: '8px 0', borderTop: divider ? ROW_RULE : 0, color: rt.ink, textDecoration: 'none',
  } as const;
  const inner = (
    <>
      {label ? (
        <span data-testid="row-label" style={{ fontSize: 13, fontWeight: 600, color: rt.mute }}>{label}</span>
      ) : (
        <span aria-hidden style={{ display: 'flex', width: 20, height: 20, color: rt.accentText }}>{icon}</span>
      )}
      <span style={{ fontSize: 15, lineHeight: '21.75px', fontWeight: 600, overflowWrap: 'anywhere', minWidth: 0 }}>{value}</span>
      {href ? (
        <span aria-hidden style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid rgba(255,255,255,0.18)', color: '#C3CCE0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ChevronRight style={{ width: 16, height: 16 }} />
        </span>
      ) : null}
    </>
  );
  if (!href) return <div data-testid="row" style={style}>{inner}</div>;
  return <a data-testid="row" href={href} target="_blank" rel="noopener noreferrer" style={style}>{inner}</a>;
}

const isRow = (c: ReactNode): c is ReactElement<RowProps> => isValidElement(c) && c.type === Row;

/**
 * A titled card. Rows with no value are dropped; a card left with nothing in it is not rendered.
 * Anything that is not a Row (a bio paragraph, a list) counts as content when it is there at all.
 */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  const shown = Children.toArray(children).filter((c) => (isRow(c) ? filled(c.props.value) : filled(c)));
  if (!shown.length) return null;
  return (
    <section data-testid="restore-card" style={{ ...card, padding: '4px 16px 6px' }}>
      <Heading>{title}</Heading>
      {shown.map((c, i) => (isRow(c) ? cloneElement(c, { divider: i > 0 }) : c))}
    </section>
  );
}
