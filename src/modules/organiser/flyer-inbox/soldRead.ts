/** What cancelling or moving one date does to the people on it. The server counts; nothing here guesses. */
import { supabase } from '@/integrations/supabase/client';

export interface DatePeople {
  /** Tickets that stop the save. */
  sold: number;
  /** People who really get an email. */
  cancelEmails: number;
  moveEmails: number;
}

const count = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new Error('flyer inbox date people failed');
  return v;
};

/** Throws on any answer that is not three counts, so a failed read is never taken for "nobody". */
export async function fetchDatePeople(occurrenceId: string): Promise<DatePeople> {
  const { data, error } = await supabase.rpc('flyer_inbox_date_people_v1', { p_occurrence_id: occurrenceId });
  if (error) throw error;
  const r = (data ?? {}) as Record<string, unknown>;
  return { sold: count(r.sold), cancelEmails: count(r.cancel_emails), moveEmails: count(r.move_emails) };
}

export const samePeople = (a: DatePeople, b: DatePeople) => a.sold === b.sold && a.cancelEmails === b.cancelEmails && a.moveEmails === b.moveEmails;
