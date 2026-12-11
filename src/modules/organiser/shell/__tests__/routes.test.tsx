// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
// The real pages read data: keep every read pending and give them a signed-in user.
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: () => new Promise(() => {}), from: () => ({}) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null }) }));
// Not about the gate (gate.matrix.test.tsx is): the account is complete.
vi.mock('@/lib/accountGate', () => ({ useAccountGate: () => ({ status: 'complete', dancerProfileId: 'p1', deletion: null }) }));

import { OrganiserShell } from '..';

vi.setConfig({ testTimeout: 20_000 });

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-16T12:00:00Z'));
});
afterAll(() => {
  vi.useRealTimers();
});
afterEach(cleanup);

describe('every R1 route has landed (no placeholder left)', () => {
  it('OrganiserRoutes points no route at ./placeholders', () => {
    const src = readFileSync(resolve(__dirname, '../OrganiserRoutes.tsx'), 'utf8');
    expect(src).not.toMatch(/import\(['"]\.\/placeholders['"]\)/);
  });
});

describe('OrganiserShell (no tabs, D32)', () => {
  it('stacks top bar, content and action bar, and renders nothing below them', () => {
    render(
      <MemoryRouter>
        <OrganiserShell title="Edit" actionBar={<button>Save</button>}>body</OrganiserShell>
      </MemoryRouter>,
    );
    const shell = screen.getByTestId('org-shell');
    expect(shell.className).toContain('org-theme');
    const order = Array.from(shell.children).map((c) => c.getAttribute('data-testid') ?? c.tagName);
    expect(order).toEqual(['HEADER', 'org-content', 'org-actionbar']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Edit');
  });

  it('without an action bar the content is the last thing', () => {
    render(
      <MemoryRouter>
        <OrganiserShell title="Home">body</OrganiserShell>
      </MemoryRouter>,
    );
    const order = Array.from(screen.getByTestId('org-shell').children).map((c) => c.getAttribute('data-testid') ?? c.tagName);
    expect(order).toEqual(['HEADER', 'org-content']);
  });

  it('pads the scroller for the bottom safe area only when no action bar does', () => {
    // jsdom's CSS parser drops env() and Chromium resolves it to 0, so assert the
    // inline style string React writes, from static markup.
    const scrollerStyle = (html: string) => /data-testid="org-content"[^>]*?style="([^"]*)"/.exec(html)?.[1] ?? '';
    const without = renderToStaticMarkup(
      <MemoryRouter>
        <OrganiserShell title="Home">body</OrganiserShell>
      </MemoryRouter>,
    );
    expect(scrollerStyle(without)).toBe('padding-bottom:env(safe-area-inset-bottom)');
    const withBar = renderToStaticMarkup(
      <MemoryRouter>
        <OrganiserShell title="Edit" actionBar={<button>Save</button>}>body</OrganiserShell>
      </MemoryRouter>,
    );
    expect(scrollerStyle(withBar)).toBe('');
    expect(withBar).toMatch(/data-testid="org-actionbar"[^>]*style="padding-bottom:env\(safe-area-inset-bottom\)"/);
  });

  it('keeps the two-column split', () => {
    render(
      <MemoryRouter>
        <OrganiserShell list={<p>list</p>} detail={<p>detail</p>} />
      </MemoryRouter>,
    );
    expect(document.querySelector('.org-split')?.getAttribute('data-has-detail')).toBe('true');
  });
});
