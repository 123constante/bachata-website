// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/seo', () => ({ useSeo: () => {}, buildSeoForRoute: () => ({}) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import Privacy from '@/pages/Privacy';
import PrivacyRaffleData from '@/pages/PrivacyRaffleData';
import { formatAgreedDate } from '@/pages/ExportGuestEntry';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('raffle privacy line', () => {
  afterEach(cleanup);

  it('privacy keeps its sections and always shows the raffle line', () => {
    wrap(<Privacy />);
    expect(screen.getByText('Your rights')).toBeTruthy();
    expect(screen.getByText('Download or delete your data')).toBeTruthy();
    expect(screen.getByTestId('privacy-raffle-line')).toBeTruthy();
    expect(screen.getByText('Ask us here.').getAttribute('href')).toBe('/privacy/raffle-data');
  });

  it('raffle data page has Email us', () => {
    wrap(<PrivacyRaffleData />);
    const a = screen.getByText('Email us');
    expect(a.getAttribute('href')).toContain('subject=Raffle%20data%20request');
  });

  it('formats the agreed date', () => {
    expect(formatAgreedDate('2026-11-24T20:00:00.000Z')).toBe('24 Nov 2026');
  });
});
