// @vitest-environment jsdom
/** The short join no longer asks styles, bio or a link: each can still be added and saved on Edit my profile. */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES } from '@/modules/dancer-app/api/fixtures';

afterEach(() => { cleanup(); resetShell(); });

const style = async () => {
  const chip = (await waitFor(() => { const b = within(screen.getByTestId('field-favorite_styles')).getAllByRole('button'); expect(b.length).toBeGreaterThan(0); return b; }))[0];
  fireEvent.click(chip);
};
const text = (label: RegExp, value: string) => async () => { fireEvent.change(await screen.findByLabelText(label), { target: { value } }); };
it.each<[string, string, () => Promise<void>]>([
  ['styles', 'favorite_styles', style],
  ['bio', 'bio', text(/about me/i, 'I dance on Tuesdays')],
  ['Instagram', 'instagram', text(/^instagram/i, 'ana.dances')],
  ['website', 'website_url', text(/^website/i, 'https://ana.example')],
])('%s: added on Edit, and only that is saved', async (_n, key, fill) => {
  const backend = createFakeBackend({ profile: { ...DANCER_SHAPES.fourFieldComplete.profile!, favorite_styles: [], bio: null, instagram: null, website_url: null } });
  renderInShell({ path: '/app/me/edit', backend });
  await screen.findByTestId('edit-save', undefined, { timeout: 5000 });
  await fill();
  fireEvent.click(screen.getByTestId('edit-save'));
  await screen.findByTestId('edit-saved');
  const sent = backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args as Record<string, unknown>);
  expect(sent).toHaveLength(1);
  expect(Object.keys(sent[0])).toEqual([key]);
});
