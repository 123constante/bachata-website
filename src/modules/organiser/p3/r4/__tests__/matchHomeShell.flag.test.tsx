// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const f = vi.hoisted(() => ({ organiserMatchHome: false, organiserHomeV2: true, organiserLookYou: false, organiserMatchCreatePicker: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: null, loading: false }) }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
import { R4Shell } from '../R4Shell';
import { P3_PATHS } from '../../shell/paths';

const view = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route element={<R4Shell />}><Route path="*" element={<div data-testid="screen" />} /></Route></Routes>
  </MemoryRouter>,
);
afterEach(() => { cleanup(); f.organiserMatchHome = false; });

describe('R4Shell, flag organiserMatchHome', () => {
  it('flag on, Home: no R4 header and no exit bar', () => {
    f.organiserMatchHome = true;
    view(P3_PATHS.home);
    expect(document.querySelector('header')).toBeNull();
    expect(document.querySelector('.r4-exit')).toBeNull();
    expect(document.querySelector('nav.r4-tabs')).not.toBeNull();
  });
  it('flag off, Home: header and exit bar stay', () => {
    view(P3_PATHS.home);
    expect(document.querySelector('header')).not.toBeNull();
    expect(document.querySelector('.r4-exit')).not.toBeNull();
  });
  it('flag on, another tab: header stays', () => {
    f.organiserMatchHome = true;
    view(P3_PATHS.events);
    expect(document.querySelector('header')).not.toBeNull();
  });
});
