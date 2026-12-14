import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));

import { parseTypeRow, TYPE_COLS } from '../ticketsApi';

const row = (kind?: unknown) => ({ id: 't1', event_series_id: 's1', occurrence_id: null, name: 'Pass', price_pence: 1000, capacity: 20, status: 'on_sale', manual_sold_out: false, kind });

// The add form offers a night price only when kind is undefined or 'night' (AddDateForm).
const offered = (t: { kind?: string }) => t.kind === undefined || t.kind === 'night';

describe('ticket type kind', () => {
  it('is selected', () => expect(TYPE_COLS).toMatch(/\bkind\b/));
  it('a course pass on sale is not offered in the add form', () => {
    expect(offered(parseTypeRow(row('course_pass')))).toBe(false);
  });
  it('a night type is offered', () => {
    expect(offered(parseTypeRow(row('night')))).toBe(true);
  });
  it('a row without kind stays offered (flag-off behaviour unchanged)', () => {
    expect(parseTypeRow(row(null)).kind).toBeUndefined();
  });
});
