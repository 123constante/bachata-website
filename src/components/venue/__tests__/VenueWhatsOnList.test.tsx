// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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

const tree = (events: ReturnType<typeof rows>) => (
  <MemoryRouter><VenueWhatsOnList events={events} venueName="V" /></MemoryRouter>
);
const withPosters = (n: number) => rows(n).map((r) => ({ ...r, poster_url: `https://x.test/${r.occurrence_id}.jpg` }));

describe('VenueWhatsOnList: server HTML', () => {
  afterEach(() => { vi.useRealTimers(); cleanup(); });

  it.each([1, 3, 4, 120])('%i events: a link for each, 4th onwards hidden and with no poster', (n) => {
    const box = document.createElement('div');
    box.innerHTML = renderToString(tree(withPosters(n) as never));
    const links = [...box.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(rows(n).map((r) => `/event/${r.event_id}?occurrenceId=${r.occurrence_id}`));
    expect(links.map((a) => a.hidden)).toEqual(links.map((_, i) => i >= 3));
    expect(links.map((a) => a.classList.contains('flex'))).toEqual(links.map((_, i) => i < 3));
    expect(box.querySelectorAll('img')).toHaveLength(Math.min(n, 3));
  });

  it('See all shows the rows and their posters', () => {
    render(tree(withPosters(5) as never));
    fireEvent.click(button()!);
    expect(document.querySelectorAll('a[hidden]')).toHaveLength(0);
    expect(document.querySelectorAll('img')).toHaveLength(5);
  });

  it('HTML made yesterday hydrates today with no recoverable error', async () => {
    const events = rows(4).map((r) => ({ ...r, instance_start: '2026-11-02T20:00:00+00:00' }));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-01T12:00:00Z'));
    const box = document.createElement('div');
    box.innerHTML = renderToString(tree(events));
    expect(box.textContent).not.toMatch(/Tomorrow|Tonight|Past/);
    document.body.append(box);
    vi.setSystemTime(new Date('2026-11-02T12:00:00Z'));
    const errors: unknown[] = [];
    const root = await act(async () => hydrateRoot(box, tree(events), { onRecoverableError: (e) => errors.push(e) }));
    expect(errors).toEqual([]);
    expect(box.textContent).toContain('Tonight');
    act(() => root.unmount());
    box.remove();
  });
});
