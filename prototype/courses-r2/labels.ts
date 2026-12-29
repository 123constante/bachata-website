// DRAWING ONLY. Made-up course facts per made-up event; the live calendar lists do not read these yet.
import type { CalendarEventItem, Category } from '@/components/calendar/calendarUtils';
import { COURSES } from './data';

export type Label = { kind: 'class' | 'party'; first: string; second: string };

/** "19:00" to "7pm", "19:30" to "7:30pm". */
const clock = (t?: string) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
};

export function labelsFor(event: CalendarEventItem, category: Category): Label[] {
  const out: Label[] = [];
  if (event.hasClass && category !== 'parties') {
    const course = COURSES[event.id];
    if (course?.starts) out.push({ kind: 'class', first: `Course \u00b7 starts ${course.starts}`, second: `${course.of} classes, one a week` });
    else if (course) out.push({ kind: 'class', first: `Course \u00b7 class ${course.n} of ${course.of}`, second: 'You can still join' });
    else out.push({ kind: 'class', first: `Weekly class \u00b7 ${clock(event.classStart)}`, second: 'Come any week' });
  }
  if (event.hasParty && category !== 'classes') out.push({ kind: 'party', first: `Party \u00b7 ${clock(event.partyStart)}`, second: 'Social dancing' });
  return out;
}
