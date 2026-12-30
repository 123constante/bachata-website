// Words and row shape of the four areas, moved from the frozen drawing (prototype/teacher-home/data.ts).
import { CalendarDays, GraduationCap, Headphones, User } from 'lucide-react';

export type Area = 'dancer' | 'organiser' | 'teacher' | 'dj';

export const AREAS: Record<Area, { word: string; area: string; forWho: string; what: string; add: string; benefit: string }> = {
  dancer: { word: 'Dancer', area: 'Dancer area', forWho: 'For when you go out dancing', what: 'Your tickets, nights out and dancer profile', add: 'Finish your dancer profile', benefit: 'Tickets and nights out' },
  teacher: { word: 'Teacher', area: 'Teacher area', forWho: 'For when you teach', what: 'Your classes, line-ups and teacher page', add: 'I teach', benefit: 'Get booked for classes' },
  dj: { word: 'DJ', area: 'DJ area', forWho: 'For when you play music', what: 'Your gigs, line-ups and DJ page', add: 'I DJ', benefit: 'Get booked for nights' },
  organiser: { word: 'Organiser', area: 'Organiser area', forWho: 'For when you run events', what: 'Your events, tickets and sales', add: 'I run events', benefit: 'Sell tickets online' },
};

export const AREA_ICON = { dancer: User, organiser: CalendarDays, teacher: GraduationCap, dj: Headphones } as const;

export interface AreaRow {
  /** Unique: a person with several organiser pages has one row per page. */
  key: string;
  role: Area;
  /** The name shown in that area (an organiser shows its own name). */
  name: string;
  photo?: string | null;
  /** added = the person has this area; none = not added; no = they said no before. */
  have: 'added' | 'none' | 'no';
  /** The status tag; null = still loading (no tag yet). */
  status: { tone: 'ok' | 'warn' | null; words: string } | null;
  /** "N things left" when the area's profile has answers left. */
  left?: string | null;
  /** The area on screen. */
  current?: boolean;
  /** Where the row goes. Rows with no address (Add on teacher or DJ) ask first. */
  to?: string;
}
