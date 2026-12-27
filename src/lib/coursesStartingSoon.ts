import { supabase } from '@/integrations/supabase/client';

export type SoonCourse = { id: string; name: string; start: string; classes: number; where: string | null };

export const coursesStartingSoonKey = (citySlug: string) => ['courses-starting-soon', citySlug] as const;

/** `public_courses_starting_soon_v1`, at most 3. Any failure (the function may not exist yet) is an empty list: the block hides. */
export async function fetchCoursesStartingSoon(citySlug: string): Promise<SoonCourse[]> {
  try {
    const { data, error } = await supabase.rpc('public_courses_starting_soon_v1' as never, { p_city_slug: citySlug, p_limit: 3 } as never);
    if (error || !Array.isArray(data)) return [];
    return (data as unknown as SoonCourse[])
      .filter((c) => !!c && typeof c.id === 'string' && typeof c.name === 'string' && /^\d{4}-\d{2}-\d{2}/.test(c.start))
      .slice(0, 3);
  } catch {
    return [];
  }
}
