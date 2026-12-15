// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const f = vi.hoisted(() => ({ organiserMatchCreatePicker: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
import { StartScreen } from '../StartGate';
import { R4PickerCtx } from '../../r4/R4Shell';
import { P3_PATHS } from '../../shell/paths';

const pages = [
  { id: 'a', name: 'Latin Nights London', lifecycle_status: 'live' },
  { id: 'b', name: 'Sunday Social Crew', lifecycle_status: 'live' },
  { id: 'c', name: 'Paused Crew', lifecycle_status: 'draft' },
];
const view = (setPicker?: (v: boolean) => void) => render(
  <MemoryRouter initialEntries={['/x']}>
    <R4PickerCtx.Provider value={setPicker ?? null}>
      <Routes>
        <Route path="/x" element={<StartScreen gate={{ s: 'pick' }} organisers={pages} kind={null} />} />
        <Route path="*" element={<div data-testid="elsewhere" />} />
      </Routes>
    </R4PickerCtx.Provider>
  </MemoryRouter>,
);

afterEach(() => { cleanup(); f.organiserMatchCreatePicker = false; });

describe('organiserMatchCreatePicker', () => {
  it('flag off: old DOM (h1 New event, Events back link, no data-mcp)', () => {
    const set = vi.fn(); view(set);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New event');
    expect(screen.getByTestId('org-back').textContent).toContain('Events');
    expect(document.querySelector('[data-mcp]')).toBeNull();
    expect(set).not.toHaveBeenCalled();
  });
  it('flag on: no h1, My events link, bare shell requested', () => {
    f.organiserMatchCreatePicker = true;
    const set = vi.fn(); view(set);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    const back = screen.getByTestId('org-back');
    expect(back.textContent).toContain('My events');
    expect(back.getAttribute('href')).toBe(P3_PATHS.events);
    expect(document.querySelector('[data-mcp="on"]')).not.toBeNull();
    expect(screen.getByText('Which organiser page is this for?')).toBeTruthy();
    expect(set).toHaveBeenCalledWith(true);
  });
  it('flag on: tiles navigate, disabled tile stays disabled', () => {
    f.organiserMatchCreatePicker = true;
    view();
    const rows = screen.getAllByTestId('p3-new-pick-row');
    expect(rows).toHaveLength(3);
    expect((rows[2] as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Cannot take new events right now')).toBeTruthy();
    fireEvent.click(rows[0]);
    expect(screen.getByTestId('elsewhere')).toBeTruthy();
  });
});
