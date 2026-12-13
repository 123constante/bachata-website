// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ON = vi.hoisted(() => new Set(['organiserMatchEventPage', 'organiserPickerList', 'organiserPeoplePicker', 'organiserP3']));
vi.mock('@/lib/featureFlags', () => ({ flags: new Proxy({}, { get: (_t, k) => ON.has(k as string) }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('../../../team/useTeamContext', () => ({ useTeamContext: () => ({ members: [] }) }));
vi.mock('../../../dates/teacherList', async (orig) => ({
  ...(await orig<typeof import('../../../dates/teacherList')>()),
  fetchAllTeacherRows: vi.fn(async () => [
    { id: 'a', name: 'Ana', sublabel: '', avatarUrl: null },
    { id: 'b', name: 'Ben', sublabel: '', avatarUrl: null },
  ]),
}));
import { PeopleGroup } from '../PeopleGroup';

afterEach(cleanup);

describe('session sheet teacher picker, new look + organiserPickerList', () => {
  it('shows "On your team" first and the dashed add button', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PeopleGroup label="Teachers" role="teaching" people={[]} onIds={new Set()} teamIds={new Set(['b'])} onAdd={vi.fn()} onRemove={vi.fn()} look="match" />
      </QueryClientProvider>,
    );
    const add = screen.getByRole('button', { name: 'Teachers add' });
    expect(add.className).toBe('pm-addbtn');
    fireEvent.click(add);
    const team = await screen.findByText('On your team');
    const all = screen.getByText('All teachers');
    expect(team.compareDocumentPosition(all) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
