// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ExtraSteps } from '../ExtraSteps';
import { extrasFrom, payloadFor, yearForBand, bandForYear } from '../extraFields';

vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn() }));

const night = { date: 'Fri 18 Dec', title: 'Bachata Sensual Night' };
const ok = () => Promise.resolve({ error: null });
afterEach(cleanup);

describe('extrasFrom', () => {
  it('empty profile asks all four, in order', () => {
    expect(extrasFrom({}).missing).toEqual(['dance_started_year', 'favorite_styles', 'looking_for_partner', 'bio']);
    expect(extrasFrom(null).missing.length).toBe(4);
  });
  it('answered ones are skipped; partner counts only when true', () => {
    const r = { dance_started_year: 2020, favorite_styles: ['Zouk'], looking_for_partner: false, bio: '  ' };
    expect(extrasFrom(r).missing).toEqual(['looking_for_partner', 'bio']);
    expect(extrasFrom({ ...r, looking_for_partner: true, bio: 'hi' }).missing).toEqual([]);
  });
  it('bands round trip and payloads carry only their own field', () => {
    expect(bandForYear(yearForBand('six-ten', 2026), 2026)).toBe('six-ten');
    expect(payloadFor('looking_for_partner', { band: '', styles: [], partner: 'no', bio: '' })).toEqual({ looking_for_partner: false });
    expect(payloadFor('bio', { band: '', styles: [], partner: '', bio: ' hi ' })).toEqual({ bio: 'hi' });
  });
});

describe('ExtraSteps', () => {
  it('walks 4 steps: Continue disabled until a choice, saves one field each, Finish last, then onDone', async () => {
    const save = vi.fn(ok); const onDone = vi.fn();
    render(<ExtraSteps row={{}} night={night} save={save} onDone={onDone} />);
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByText("You're in: Fri 18 Dec, Bachata Sensual Night")).toBeTruthy();
    const btn = (n: string) => screen.getByRole('button', { name: n }) as HTMLButtonElement;
    expect(btn('Continue').disabled).toBe(true);
    fireEvent.click(btn('3 to 5 years'));
    fireEvent.click(btn('Continue'));
    await screen.findByText('Step 2 of 4');
    expect(save).toHaveBeenLastCalledWith({ dance_started_year: new Date().getFullYear() - 5 });
    fireEvent.click(btn('Zouk'));
    fireEvent.click(btn('Continue'));
    await screen.findByText('Step 3 of 4');
    expect(save).toHaveBeenLastCalledWith({ favorite_styles: ['Zouk'] });
    fireEvent.click(btn('No'));
    fireEvent.click(btn('Continue'));
    await screen.findByText('Step 4 of 4');
    expect(save).toHaveBeenLastCalledWith({ looking_for_partner: false });
    fireEvent.change(screen.getByLabelText('Your bio'), { target: { value: 'Hello' } });
    expect(screen.getByText('5 / 1200')).toBeTruthy();
    fireEvent.click(btn('Finish'));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenLastCalledWith({ bio: 'Hello' });
  });

  it('Skip saves nothing; skipping all four ends the run', () => {
    const save = vi.fn(ok); const onDone = vi.fn();
    render(<ExtraSteps row={{}} night={night} save={save} onDone={onDone} />);
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('only unanswered steps are asked; none missing ends at once', async () => {
    const onDone = vi.fn();
    const { unmount } = render(<ExtraSteps row={{ dance_started_year: 2020, favorite_styles: ['Zouk'] }} night={night} onDone={onDone} save={ok} />);
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    unmount();
    render(<ExtraSteps row={{ dance_started_year: 2020, favorite_styles: ['Zouk'], looking_for_partner: true, bio: 'x' }} night={night} onDone={onDone} save={ok} />);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('save error: message shown, pick kept, stays on the step', async () => {
    const save = vi.fn(() => Promise.resolve({ error: { message: 'boom' } }));
    render(<ExtraSteps row={{ dance_started_year: 2020 }} night={night} save={save} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zouk' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Could not save. Please try again.');
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zouk' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('bio with a link: specific message, text kept', async () => {
    const save = vi.fn(() => Promise.resolve({ error: { message: 'bio_has_link' } }));
    render(<ExtraSteps row={{ dance_started_year: 2020, favorite_styles: ['Zouk'], looking_for_partner: true }} night={night} save={save} onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Your bio'), { target: { value: 'see www.x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Please take the link or web address out of your bio.');
    expect((screen.getByLabelText('Your bio') as HTMLTextAreaElement).value).toBe('see www.x.com');
  });

  it('Back keeps answers; Back on step 1 ends the run', async () => {
    const onDone = vi.fn();
    render(<ExtraSteps row={{}} night={night} save={ok} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: '1 to 2 years' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Step 2 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: '1 to 2 years' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
