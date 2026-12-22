// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const f = vi.hoisted(() => ({ organiserMatchHome: false, organiserHomeV2: true, organiserLookYou: false, organiserMatchCreatePicker: false, switchPillV2: false, switchSheetV2: false, dashboardSwitchR4: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: null, loading: false }) }));
vi.mock('../R4HomeBell', () => ({ R4HomeTopBar: () => <header data-testid="r4-home-topbar" />, R4ResendReady: () => null, R4JobsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>, r4HomeBellOn: () => f.switchPillV2 && f.switchSheetV2 && f.dashboardSwitchR4 }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
import { R4Shell } from '../R4Shell';
import { P3_PATHS } from '../../shell/paths';

const view = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route element={<R4Shell />}><Route path="*" element={<div data-testid="screen" />} /></Route></Routes>
  </MemoryRouter>,
);
afterEach(() => { cleanup(); f.organiserMatchHome = false; f.switchPillV2 = f.switchSheetV2 = f.dashboardSwitchR4 = false; });
const pill = () => { f.switchPillV2 = f.switchSheetV2 = f.dashboardSwitchR4 = true; };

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
  it('home-simple A, pill flags on, Home: the Design 2 top bar, not R4Header', () => {
    f.organiserMatchHome = true; pill();
    view(P3_PATHS.home);
    expect(document.querySelector('[data-testid="r4-home-topbar"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="r4-header"]')).toBeNull();
  });
  it('home-simple A, pill flags on, other tabs: the old R4Header, no Home top bar', () => {
    f.organiserMatchHome = true; pill();
    for (const p of [P3_PATHS.events, P3_PATHS.youTeam]) {
      view(p);
      expect(document.querySelector('[data-testid="r4-header"]')).not.toBeNull();
      expect(document.querySelector('[data-testid="r4-home-topbar"]')).toBeNull();
      cleanup();
    }
  });
});
