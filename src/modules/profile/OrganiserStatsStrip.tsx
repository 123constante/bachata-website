import type { ShownOrganiserStat } from './organiserStatsByFeed';

/**
 * The organiser page's three facts: Next night, Events hosted, Since. It renders
 * exactly what posterStats() returned and nothing at all when that is empty: no 0,
 * no placeholder tile. A stat whose feed FAILED is a dash marked `data-stat-failed`,
 * with an aria label that says so, and is never the tappable "Next night".
 * Look: organiserPhoneLook.css.
 */
const DAYS: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const countFmt = new Intl.NumberFormat('en-GB');

/**
 * The shared stats in the drawing's words (FEATURE.md D4). "Events hosted" is the
 * length of the past list on the same page, from 1 up, so the two can never
 * disagree; the shared mapping's own count (distinct nights, from 5 up) is not used.
 */
export function posterStats(stats: ShownOrganiserStat[], past: { count: number; failed: boolean }): ShownOrganiserStat[] {
  const out = stats
    .filter((s) => s.key !== 'nights_hosted')
    .map((s) => (s.key === 'next_night' ? { ...s, value: s.value.replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/, (d) => DAYS[d]) } : s));
  if (past.failed || past.count > 0) {
    const hosted: ShownOrganiserStat = { key: 'nights_hosted', label: 'Events hosted', value: past.failed ? '\u2013' : countFmt.format(past.count), ...(past.failed ? { failed: true } : {}) };
    out.splice(out[0]?.key === 'next_night' ? 1 : 0, 0, hosted);
  }
  return out;
}

export function OrganiserStatsStrip({ stats, onNextNight }: { stats: ShownOrganiserStat[]; onNextNight?: () => void }) {
  if (stats.length === 0) return null;
  return (
    <div data-testid="org-stats" className="org-stats" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((s) => {
        const body = (
          <>
            <span data-stat-value>{s.value}</span>
            <span data-stat-label>{s.label}</span>
          </>
        );
        if (s.failed) {
          return <div key={s.key} data-stat={s.key} data-stat-failed="" role="img" aria-label={`${s.label}: couldn\u2019t load`}>{body}</div>;
        }
        return s.key === 'next_night' && onNextNight ? (
          <button key={s.key} type="button" data-stat={s.key} onClick={onNextNight}>{body}</button>
        ) : (
          <div key={s.key} data-stat={s.key} title={s.title}>{body}</div>
        );
      })}
    </div>
  );
}
