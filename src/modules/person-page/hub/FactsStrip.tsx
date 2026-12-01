import { HUB, WALL } from '../wall/tokens';

/** Only facts that exist; no strip at all when there are none (thin pages stay short). */
export function FactsStrip({
  facts,
  styles,
  achievements,
}: {
  facts: readonly string[];
  /** flags.hubDancerFields: one line of favourite styles, shown as green chips. */
  styles?: string | null;
  /** flags.hubDancerFields: top achievements, plain text, one per line. */
  achievements?: readonly string[];
}) {
  const chips = styles ? styles.split(', ') : [];
  const awards = achievements ?? [];
  if (facts.length === 0 && chips.length === 0 && awards.length === 0) return null;
  const label = { color: WALL.muted, fontSize: HUB.sub, fontWeight: 700 } as const;
  return (
    <>
      {facts.length > 0 ? (
        <ul
          data-testid="hub-facts"
          className="mt-3 flex flex-wrap gap-x-4 gap-y-1"
          style={{ color: WALL.text, fontSize: HUB.body, borderTop: `1px solid ${WALL.line}`, paddingTop: 10 }}
        >
          {facts.map((f) => (
            <li key={f} className="break-words">
              <span aria-hidden="true" style={{ color: WALL.muted }}>&bull;</span> {f}
            </li>
          ))}
        </ul>
      ) : null}
      {chips.length > 0 ? (
        <div data-testid="hub-styles" className="mt-3 flex flex-wrap items-center gap-1" style={{ minHeight: HUB.tap }}>
          <span style={{ ...label, marginRight: 4 }}>Styles</span>
          {chips.map((c) => (
            <span key={c} className="break-words rounded-full px-2 py-1" style={{ background: '#E1F3EE', color: '#0A4F41', fontSize: HUB.sub, fontWeight: 700 }}>
              {c}
            </span>
          ))}
        </div>
      ) : null}
      {awards.length > 0 ? (
        <div data-testid="hub-achievements" className="mt-3" style={{ color: WALL.text, fontSize: HUB.body }}>
          <div style={label}>Achievements</div>
          {awards.map((a, i) => (
            <div key={i} className="break-words" style={{ overflowWrap: 'anywhere' }}>{a}</div>
          ))}
        </div>
      ) : null}
    </>
  );
}
