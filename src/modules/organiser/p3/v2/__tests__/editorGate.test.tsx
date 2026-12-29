// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const w = vi.hoisted(() => ({ series: { id: 's1', format: 'recurring', festival_id: null as string | null } }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => <>{children({ series: w.series })}</> }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));
vi.mock('../EditorV2', () => ({ EditorV2: () => <p data-testid="editor-v2" /> }));
import { R4EditorGate } from '../EditorGate';
import { ToEditor } from '../../shell/P3Routes';

afterEach(() => { cleanup(); });
const gate = () => render(<R4EditorGate fallback={<p data-testid="fallback" />} />);

describe('R4EditorGate', () => {
  it('weekly, one-off, course and festival events mount EditorV2', () => {
    for (const format of ['recurring', 'one_off', 'course', 'festival']) {
      w.series = { id: 's1', format, festival_id: null };
      gate();
      expect(screen.queryByTestId('editor-v2'), format).toBeTruthy();
      expect(screen.queryByTestId('fallback'), format).toBeNull();
      cleanup();
    }
  });
  it('a festival\u2019s own series (any format) gets the fallback', () => {
    for (const [format, festival_id] of [['recurring', 'f1'], ['one_off', 'f1'], ['course', 'f1']] as const) {
      w.series = { id: 's1', format, festival_id };
      gate();
      expect(screen.queryByTestId('fallback'), format).toBeTruthy();
      expect(screen.queryByTestId('editor-v2'), format).toBeNull();
      cleanup();
    }
  });
  // P348: with v2 on, /edit is the gate with the redirect as the v2 editor and the edit screen as the fallback
  it('/edit: a festival series shows the edit screen, no redirect; every other event redirects to the event page', () => {
    const at = () => render(
      <MemoryRouter initialEntries={['/account/p3/events/s1/edit']}>
        <Routes>
          <Route path="/account/p3/events/:seriesId/edit" element={<R4EditorGate editor={<ToEditor />} fallback={<p data-testid="edit-screen" />} />} />
          <Route path="/account/p3/events/:seriesId" element={<p data-testid="event-page" />} />
          <Route path="*" element={<p data-testid="elsewhere" />} />
        </Routes>
      </MemoryRouter>,
    );
    for (const [format, festival_id] of [['recurring', 'f1'], ['one_off', 'f1'], ['course', 'f1']] as const) {
      w.series = { id: 's1', format, festival_id };
      at();
      expect(screen.queryByTestId('edit-screen'), format).toBeTruthy();
      expect(screen.queryByTestId('event-page'), format).toBeNull();
      cleanup();
    }
    for (const format of ['recurring', 'one_off', 'course', 'festival']) {
      w.series = { id: 's1', format, festival_id: null };
      at();
      expect(screen.queryByTestId('edit-screen'), format).toBeNull();
      expect(screen.queryByTestId('event-page'), format).toBeTruthy();
      cleanup();
    }
  });
});
