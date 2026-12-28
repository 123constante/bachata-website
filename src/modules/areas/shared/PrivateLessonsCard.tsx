import { ChevronRight } from 'lucide-react';
import { Card } from '@/modules/organiser/ui';
import { GuardedLink } from './GuardedLink';
import { LESSONS_PATH } from './paths';

const words = (v: unknown): string => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').join(', ') : '');

/** What is saved about private lessons, in one or two lines. */
export function lessonsSummary(d: Record<string, unknown>): string[] {
  if (d.offers_private === false) return ['You said you do not give private lessons.'];
  if (d.offers_private !== true) return ['Not added yet. Students can ask you from your page.'];
  const lines = [words(d.private_lesson_types), words(d.private_lesson_locations)].filter(Boolean);
  return [...(lines.length ? lines : ['You give private lessons.']), typeof d.from_price_gbp === 'number' ? `From \u00A3${d.from_price_gbp}` : 'Ask for price'];
}

/** The way from the teacher details to the one private lessons picker. */
export function PrivateLessonsCard({ details }: { details: Record<string, unknown> }) {
  return (
    <Card label="Private lessons" testId="private-lessons-card">
      <GuardedLink to={LESSONS_PATH} state={{ depth: 1 }} data-testid="private-lessons-link" className="flex min-h-[56px] items-center gap-[12px] px-[16px] py-[12px]">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-[var(--fg)]">{details.offers_private === true ? 'Change your private lessons' : 'Add private lessons'}</span>
          {lessonsSummary(details).map((l) => <span key={l} className="block break-words text-[14px] text-[var(--mut)]">{l}</span>)}
        </span>
        <ChevronRight aria-hidden="true" className="h-[20px] w-[20px] flex-none text-[var(--mut)]" />
      </GuardedLink>
    </Card>
  );
}
