// NEW: two plain lines on a list row. Only shows things; the words come in by id.
import { rowLabel } from '../shared/labels';

export default function RowLines({ id, tone = 'dark', one, small }: { id: string; tone?: 'dark' | 'paper'; one?: boolean; small?: boolean }) {
  const l = rowLabel(id);
  if (!l) return null;
  const amber = tone === 'dark';
  return (
    <span data-rowlines="" style={{ display: 'block', overflowWrap: 'anywhere', margin: '2px 0' }}>
      <span style={{ display: 'block', fontSize: small ? 11 : 12.5, lineHeight: 1.3, fontWeight: 800, color: amber ? '#FFA600' : 'inherit' }}>{l.one}</span>
      {!one && l.two ? <span style={{ display: 'block', fontSize: 12, lineHeight: 1.3, fontWeight: 500, opacity: 0.85 }}>{l.two}</span> : null}
    </span>
  );
}
