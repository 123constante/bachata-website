// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));

import VenueWhatsOnList from '@/components/venue/VenueWhatsOnList';

// Rows from index 1 are one weekly night: same event_id, different dates.
const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    event_id: i === 0 ? 'one-off' : 'weekly',
    occurrence_id: `o${i}`,
    instance_start: '2026-11-01T20:00:00Z',
    name: `Night ${i}`,
    poster_url: null,
    type: null,
  }));

const show = (n: number) =>
  render(<MemoryRouter><VenueWhatsOnList events={rows(n)} venueName="V" /></MemoryRouter>);
const button = () => screen.queryByRole('button', { name: 'See all events at V' });

describe('VenueWhatsOnList: See all', () => {
  afterEach(cleanup);

  it.each([0, 3])('%i events: all shown, no button', (n) => {
    show(n);
    expect(screen.queryAllByRole('link')).toHaveLength(n);
    expect(button()).toBeNull();
  });

  it.each([4, 12, 13, 40])('%i events: 3 first, the tap shows every one', (n) => {
    show(n);
    expect(screen.getAllByRole('link')).toHaveLength(3);
    fireEvent.click(button()!);
    expect(screen.getAllByRole('link')).toHaveLength(n);
    expect(button()).toBeNull();
  });
});
