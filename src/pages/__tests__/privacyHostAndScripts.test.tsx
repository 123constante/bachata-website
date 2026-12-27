// @vitest-environment jsdom
/**
 * B101 (hunt_w3_pages_b101_fixed): /privacy names the real host and discloses
 * every third-party script the CSP lets the site load. A new script-src host
 * reds this until the privacy page names it.
 */
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', async (orig) => ({ ...(await orig<object>()), useSeo: () => undefined }));

import Privacy from '@/pages/Privacy';
import { TILE_HOSTS } from '@/modules/home-map/basemapTiles';
import { contentSecurityPolicy } from '../../../app/csp';

afterEach(cleanup);
const page = () => (render(<MemoryRouter><Privacy /></MemoryRouter>).container.textContent ?? '').replace(/\s+/g, ' ');

describe('B101: privacy page matches what the site does', () => {
  it('names Cloudflare as host and discloses its analytics script', () => {
    const text = page();
    expect(text).toContain('hosted on Cloudflare');
    expect(text).toContain('Cloudflare Web Analytics');
    expect(text).not.toMatch(/do not load third-party analytics/i);
    expect(text).not.toMatch(/none are sent to an analytics company/i);
    expect(text).not.toMatch(/hosted on Vercel/i);
  });

  it('names the map and venue search services the browser calls', () => {
    const connect = contentSecurityPolicy('n').split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src '))!;
    expect(connect).toContain('arcgis.com');
    expect(connect).toContain('https://photon.komoot.io');
    const text = page();
    expect(text).toContain('Esri ArcGIS');
    for (const host of TILE_HOSTS) expect(text).toContain(host.split('.').slice(-2).join('.'));
    expect(text).toMatch(/Photon.*photon\.komoot\.io/);
  });

  it('names every third-party host the CSP allows scripts from', () => {
    const scriptSrc = contentSecurityPolicy('n').split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src '))!;
    const hosts = scriptSrc.split(' ').filter((s) => s.startsWith('https://')).map((s) => new URL(s).host);
    expect(hosts.length).toBeGreaterThan(0);
    const text = page();
    for (const host of hosts) expect(text).toContain(host);
  });
});
