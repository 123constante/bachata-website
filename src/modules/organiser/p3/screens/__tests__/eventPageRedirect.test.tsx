// @vitest-environment jsdom
/** /events/:id/all: an event with the one event screen goes to its Every tab; the rest keep the settings page. */
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasEditor } from '../../v2/editorModel';

const h = vi.hoisted(() => ({ series: { id: 'e1', format: 'recurring', lifecycle_status: 'published', festival_id: null as string | null } }));
vi.mock('../../../shared/runCommands', () => ({ useEventWorkspace: () => ({ data: { series: h.series, dates: [] }, isPending: false, isError: false }), useSendOnce: () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('@/lib/featureFlags', async (orig) => ({ flags: { ...((await orig()) as { flags: object }).flags, organiserEditorV2: true } }));

import { EventPage } from '../EventPage';

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
afterEach(cleanup);

describe('hasEditor', () => {
  it.each([
    ['recurring', null, true], ['one_off', null, true], ['course', null, true], ['festival', null, true],
    ['recurring', 'f1', false], ['festival', 'f1', false], [null, null, false], ['other', null, false],
  ])('format %s, festival %s: %s', (format, festival_id, want) => {
    expect(hasEditor({ format, festival_id })).toBe(want);
  });

  it('an event with the editor lands on its Every tab', async () => {
    render(
      <MemoryRouter initialEntries={['/x']}>
        <Routes><Route path="/x" element={<EventPage />} /><Route path="*" element={<Where />} /></Routes>
      </MemoryRouter>,
    );
    expect((await screen.findByTestId('where')).textContent).toMatch(/\/events\/e1\?tab=every$/);
  });
});
