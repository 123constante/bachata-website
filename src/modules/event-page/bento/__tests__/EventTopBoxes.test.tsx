// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ share: vi.fn(), click: vi.fn() }));
vi.mock('@/modules/event-page/bento/utils/eventActions', () => ({ shareEvent: h.share }));
vi.mock('@/lib/eventLinkClicks', () => ({ recordEventLinkClick: h.click }));

import { EventShareButton, EventTopBoxes } from '../EventTopBoxes';

const base = {
  eventId: 'e1', loading: false, cover: <i>cover</i>, date: <i>date</i>, cityOrPromo: <i>city</i>, venue: <i>venue</i>,
  directionsUrl: 'https://maps.example/x', canAddToCalendar: true, onAddToCalendar: () => {},
};

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('EventTopBoxes', () => {
  it.each([
    ['both boxes', {}, ['Get directions', 'Add to calendar']],
    ['no directions url: calendar only', { directionsUrl: null }, ['Add to calendar']],
    ['no start time: directions only', { canAddToCalendar: false }, ['Get directions']],
    ['past/cancelled/paused: neither', { directionsUrl: null, canAddToCalendar: false }, []],
    ['loading: neither', { loading: true }, []],
  ])('%s', (_n, patch, want) => {
    render(<EventTopBoxes {...base} {...patch} />);
    for (const l of ['Get directions', 'Add to calendar']) expect(!!screen.queryByText(l)).toBe(want.includes(l));
  });

  it('venue box: shown with a venue, gone (no empty shell) when the page passes none', () => {
    render(<EventTopBoxes {...base} />);
    expect(screen.getByTestId('top-venue').textContent).toBe('venue');
    cleanup();
    render(<EventTopBoxes {...base} venue={null} />);
    expect(screen.queryByTestId('top-venue')).toBeNull();
  });

  it('hides the emoji from screen readers', () => {
    render(<EventTopBoxes {...base} />);
    expect(document.querySelectorAll('[data-testid="top-action-boxes"] [aria-hidden="true"]').length).toBe(2);
  });

  it('records directions and shares with the existing sources', () => {
    render(<EventTopBoxes {...base} />);
    fireEvent.click(screen.getByText('Get directions'));
    expect(h.click).toHaveBeenCalledWith(expect.objectContaining({ source: 'bento_quick_row:directions' }));
    render(<EventShareButton eventId="e1" title="t" subtitle={null} night={null} />);
    fireEvent.click(screen.getByLabelText('Share'));
    expect(h.share).toHaveBeenCalledWith(expect.objectContaining({ source: 'bento_quick_row' }));
  });

  it('has no old Directions / Calendar / Share text row', () => {
    render(<EventTopBoxes {...base} />);
    expect(screen.queryByText('Calendar')).toBeNull();
    expect(screen.queryByText('Directions')).toBeNull();
  });
});
