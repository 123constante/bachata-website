// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const flags = vi.hoisted(() => ({ navV3: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));

import { INSTAGRAM_URL, WHATSAPP_GROUP_URL } from '@/lib/contactLinks';
import { BottomNav } from '../BottomNav';

afterEach(cleanup);
const mount = () => render(<MemoryRouter><BottomNav /></MemoryRouter>);
const hrefs = () => Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));

describe('BottomNav lower row', () => {
  it('navV3 on: Instagram (external), no WhatsApp', () => {
    flags.navV3 = true;
    mount();
    const a = screen.getByTestId('bottom-nav-instagram');
    expect(a.getAttribute('href')).toBe(INSTAGRAM_URL);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a.textContent).toBe('Instagram');
    expect(hrefs()).not.toContain(WHATSAPP_GROUP_URL);
    expect(screen.getByText('Organisers')).toBeTruthy();
    expect(screen.getByText('Venues')).toBeTruthy();
  });
  it('navV3 off: Community WhatsApp, no Instagram', () => {
    flags.navV3 = false;
    mount();
    expect(hrefs()).toContain(WHATSAPP_GROUP_URL);
    expect(screen.queryByText('Instagram')).toBeNull();
  });
});
