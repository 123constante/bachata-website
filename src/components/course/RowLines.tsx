import { courseRowLabel } from '@/lib/courseRowLabel';

/** Two plain lines on a course's list row; renders nothing on every other row. */
export default function RowLines({ course, today, inkInherit, compact }: { course: unknown; today: string; inkInherit?: boolean; compact?: boolean }) {
  const label = courseRowLabel(course, today);
  if (!label) return null;
  return (
    <span data-rowlines="" style={{ display: 'block', overflowWrap: 'anywhere', margin: '2px 0' }}>
      <span style={{ display: 'block', fontSize: compact ? 11 : 12.5, lineHeight: 1.3, fontWeight: 800, color: inkInherit ? 'inherit' : '#FFA600' }}>{label.one}</span>
      {label.two && !compact ? <span style={{ display: 'block', fontSize: 12, lineHeight: 1.3, fontWeight: 500, opacity: 0.85 }}>{label.two}</span> : null}
    </span>
  );
}
