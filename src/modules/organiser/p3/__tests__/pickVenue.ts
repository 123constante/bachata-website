import { fireEvent, screen } from '@testing-library/react';

/** The "Find it by" search, opened: finds `text` by name and returns the listed row with that name. */
export async function findVenueRow(text: string, name: string | RegExp = text): Promise<HTMLElement> {
  fireEvent.click(await screen.findByTestId('vf-how-name'));
  fireEvent.change(screen.getByTestId('vf-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('vf-go'));
  const rows = await screen.findAllByTestId('vf-row');
  const row = rows.find((r) => (typeof name === 'string' ? (r.textContent ?? '').startsWith(name) : name.test(r.textContent ?? '')));
  if (!row) throw new Error(`no venue row "${name}" in: ${rows.map((r) => r.textContent).join(' | ')}`);
  return row;
}
export async function pickVenue(text: string, name?: string | RegExp): Promise<void> {
  fireEvent.click(await findVenueRow(text, name));
}
