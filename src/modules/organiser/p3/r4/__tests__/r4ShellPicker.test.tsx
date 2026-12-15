// @vitest-environment jsdom
import { useContext, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const f = vi.hoisted(() => ({ organiserMatchCreatePicker: false, organiserLookYou: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: null }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: null, selected: null, loading: false }) }));
vi.mock('../EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
import { R4Shell, R4PickerCtx } from '../R4Shell';
import { P3_BASE } from '../../shell/paths';

function Picker({ asks }: { asks: boolean }) {
  const set = useContext(R4PickerCtx);
  useEffect(() => { if (asks) set?.(true); }, [asks, set]);
  return <div data-testid="screen" />;
}
const view = (asks: boolean) => render(
  <MemoryRouter initialEntries={[`${P3_BASE}/create`]}>
    <Routes><Route element={<R4Shell />}><Route path="*" element={<Picker asks={asks} />} /></Route></Routes>
  </MemoryRouter>,
);
afterEach(() => { cleanup(); f.organiserMatchCreatePicker = false; });

describe('R4Shell with the create picker', () => {
  it('flag on + picker asks: no exit bar, no bottom nav', () => {
    f.organiserMatchCreatePicker = true;
    view(true);
    expect(document.querySelector('.r4-exit')).toBeNull();
    expect(document.querySelector('nav.r4-tabs')).toBeNull();
  });
  it('flag off, picker asks: exit bar and nav stay', () => {
    view(true);
    expect(document.querySelector('.r4-exit')).not.toBeNull();
    expect(document.querySelector('nav.r4-tabs')).not.toBeNull();
  });
  it('flag on, picker does not ask: exit bar and nav stay', () => {
    f.organiserMatchCreatePicker = true;
    view(false);
    expect(document.querySelector('.r4-exit')).not.toBeNull();
    expect(document.querySelector('nav.r4-tabs')).not.toBeNull();
  });
});
