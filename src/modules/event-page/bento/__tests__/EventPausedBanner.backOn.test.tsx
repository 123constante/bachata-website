// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { EventPausedBanner, backOnLabel } from '@/modules/event-page/bento/EventPausedBanner';

const NOW = new Date('2026-12-15T12:00:00Z');
const OLD = 'Check back later or follow the organiser for updates.';
afterEach(cleanup);

describe('backOnLabel', () => {
  it('formats a future date in this year without the year', () => expect(backOnLabel('2026-12-23', NOW)).toBe('Wed 23 Dec'));
  it('never adds a year, even next year (mockup: Back on Wed 20 Jan)', () => expect(backOnLabel('2027-01-20', NOW)).toBe('Wed 20 Jan'));
  it('accepts today', () => expect(backOnLabel('2026-12-15', NOW)).toBe('Tue 15 Dec'));
  it('null for null / undefined / past / bad strings', () => {
    for (const v of [null, undefined, '', '2026-12-14', '2026-02-30', 'soon', '20/01/2027', '2027-01-20T00:00:00Z']) {
      expect(backOnLabel(v, NOW)).toBeNull();
    }
  });
});

describe('EventPausedBanner', () => {
  it('flag off (no prop): unchanged words', () => {
    render(<EventPausedBanner />);
    expect(screen.getByText(OLD)).toBeTruthy();
    expect(screen.getByText('PAUSED')).toBeTruthy();
  });
  it('null backOn keeps the old words', () => {
    render(<EventPausedBanner backOn={null} />);
    expect(screen.getByText(OLD)).toBeTruthy();
  });
  it('past and bad strings keep the old words', () => {
    render(<EventPausedBanner backOn="2020-01-01" />);
    render(<EventPausedBanner backOn="garbage" />);
    expect(screen.getAllByText(OLD)).toHaveLength(2);
  });
  it('far-future date shows Back on <day>', () => {
    render(<EventPausedBanner backOn="2099-01-20" />);
    expect(screen.getByText(/^Back on \w{3} 20 Jan 2099\.$/)).toBeTruthy();
    expect(screen.queryByText(OLD)).toBeNull();
  });
});
