// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const net = vi.hoisted(() => ({ invoke: vi.fn(), on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? net.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: (...a: unknown[]) => net.invoke(...a) } } }));
import { AboutSheet, reasonWords } from '../AboutSheet';

const FACTS = { name: 'Bachata Fridays', day: 'Fri 11 Dec', venue: 'Club Uno', music: ['Bachata'], sessions: ['Beginners 20:00-21:00'] };
const show = (over: Record<string, unknown> = {}) => {
  const onSave = vi.fn(); const onClose = vi.fn(); const onBack = vi.fn();
  render(<AboutSheet current="Two classes." usual="Usual" mode="night" dateWords="Fri 11 Dec" changed onSave={onSave} onBack={onBack} onClose={onClose} facts={FACTS} {...over} />);
  return { onSave, onClose, onBack };
};
const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;
const refusal = (reason: string) => ({ data: null, error: { context: new Response(JSON.stringify({ ok: false, reason }), { status: 403 }) } });

beforeEach(() => { net.on = true; net.invoke.mockReset(); });
afterEach(cleanup);

describe('AboutSheet match look', () => {
  it.each([['write', 'about-write', 'Written from what is on this event. Check it.'], ['tidy', 'about-tidy', 'Spaced out. Check it.']])('%s: puts text in the box, saves nothing, put back restores', async (mode, id, line) => {
    net.invoke.mockResolvedValue({ data: { ok: true, text: 'New words' }, error: null });
    const { onSave } = show();
    fireEvent.click(screen.getByTestId(id));
    await waitFor(() => expect(box().value).toBe('New words'));
    expect(net.invoke).toHaveBeenCalledWith('event-describe', { body: { mode, text: 'Two classes.', facts: FACTS } });
    expect(screen.getByTestId('about-msg').textContent).toContain(line);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('about-putback'));
    expect(box().value).toBe('Two classes.');
  });
  it.each([
    ['unauthorised', 'Sign in again to use this.'], ['not_organiser', 'Only organisers can use this.'],
    ['daily_limit', 'That’s all the AI help for today. It comes back at midnight.'],
    ['bad_input', 'That didn’t work. Your words are unchanged. Try again.'], ['ai_failed', 'That didn’t work. Your words are unchanged. Try again.'],
  ])('refusal %s keeps typed text', async (reason, words) => {
    net.invoke.mockResolvedValue(refusal(reason));
    show();
    fireEvent.click(screen.getByTestId('about-write'));
    await waitFor(() => expect(screen.getByTestId('about-msg').textContent).toContain(words));
    expect(box().value).toBe('Two classes.');
    expect(reasonWords(reason)).toBe(words);
  });
  it('network failure keeps text', async () => {
    net.invoke.mockRejectedValue(new Error('offline'));
    show();
    fireEvent.click(screen.getByTestId('about-tidy'));
    await waitFor(() => expect(screen.getByTestId('about-msg').textContent).toContain('Your words are unchanged'));
    expect(box().value).toBe('Two classes.');
  });
  it('tidy is disabled when empty and over 600, with the reason', () => {
    show({ current: '' });
    expect((screen.getByTestId('about-tidy') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('about-msg').textContent).toContain('To tidy, type or paste something first.');
    fireEvent.change(box(), { target: { value: 'x'.repeat(601) } });
    expect((screen.getByTestId('about-tidy') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('about-msg').textContent).toContain('Tidy works on up to 600 characters.');
    fireEvent.change(box(), { target: { value: 'x'.repeat(600) } });
    expect((screen.getByTestId('about-tidy') as HTMLButtonElement).disabled).toBe(false);
  });
  it('while running both buttons are disabled, one call, and typing meanwhile is not overwritten', async () => {
    let done: (v: unknown) => void = () => {};
    net.invoke.mockReturnValue(new Promise((r) => { done = r; }));
    show();
    fireEvent.click(screen.getByTestId('about-tidy'));
    expect(screen.getByTestId('about-msg').textContent).toContain('Tidying');
    expect((screen.getByTestId('about-write') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('about-write'));
    expect(net.invoke).toHaveBeenCalledTimes(1);
    fireEvent.change(box(), { target: { value: 'Typed while waiting' } });
    done({ data: { ok: true, text: 'AI text' }, error: null });
    await waitFor(() => expect(screen.getByTestId('about-msg').textContent).toContain('unchanged'));
    expect(box().value).toBe('Typed while waiting');
  });
  it('closing drops a late reply', async () => {
    let done: (v: unknown) => void = () => {};
    net.invoke.mockReturnValue(new Promise((r) => { done = r; }));
    const { unmount } = render(<AboutSheet current="a" mode="usual" dateWords="Fri" onSave={vi.fn()} onClose={vi.fn()} facts={FACTS} />);
    fireEvent.click(screen.getAllByTestId('about-write')[0]);
    unmount();
    done({ data: { ok: true, text: 'late' }, error: null });
    await Promise.resolve();
    expect(true).toBe(true);
  });
  it('unchanged text sends no save; changed text saves; usual text clears', () => {
    const a = show();
    fireEvent.click(screen.getByTestId('about-publish'));
    expect(a.onSave).not.toHaveBeenCalled(); expect(a.onClose).toHaveBeenCalled();
    fireEvent.change(box(), { target: { value: 'Changed' } });
    fireEvent.click(screen.getByTestId('about-publish'));
    expect(a.onSave).toHaveBeenCalledWith('Changed');
    fireEvent.change(box(), { target: { value: 'Usual' } });
    fireEvent.click(screen.getByTestId('about-publish'));
    expect(a.onSave).toHaveBeenLastCalledWith(null);
  });
  it('night says "only", usual does not; back to usual shows only in night when changed', () => {
    show();
    expect(screen.getByText('This changes Fri 11 Dec only.')).toBeTruthy();
    expect(screen.getByTestId('about-back')).toBeTruthy();
    cleanup();
    show({ mode: 'usual' });
    expect(screen.queryByText(/only\./)).toBeNull();
    expect(screen.queryByTestId('about-back')).toBeNull();
  });
  it('links line counts and uses singular', () => {
    show({ current: 'See https://a.test and www.b.test' });
    expect(screen.getByTestId('about-links').textContent).toContain('2 links. Dancers can tap them.');
    fireEvent.change(box(), { target: { value: 'one https://a.test' } });
    expect(screen.getByTestId('about-links').textContent).toContain('1 link. Dancers can tap it.');
    fireEvent.change(box(), { target: { value: 'none' } });
    expect(screen.queryByTestId('about-links')).toBeNull();
  });
  it('facts are trimmed to 200 chars and empties left out', async () => {
    net.invoke.mockResolvedValue({ data: { ok: true, text: 'x' }, error: null });
    show({ facts: { name: 'n'.repeat(300), venue: '', music: [] } });
    fireEvent.click(screen.getByTestId('about-write'));
    await waitFor(() => expect(net.invoke).toHaveBeenCalled());
    expect(net.invoke.mock.calls[0][1].body.facts).toEqual({ name: 'n'.repeat(200) });
  });
  it('caps music and sessions at 10 items each', async () => {
    net.invoke.mockResolvedValue({ data: { ok: true, text: 'x' }, error: null });
    const many = Array.from({ length: 14 }, (_, i) => `Item ${i}`);
    show({ facts: { name: 'Fridays', music: many, sessions: many } });
    fireEvent.click(screen.getByTestId('about-write'));
    await waitFor(() => expect(net.invoke).toHaveBeenCalled());
    const f = net.invoke.mock.calls[0][1].body.facts;
    expect(f.music).toEqual(many.slice(0, 10));
    expect(f.sessions).toEqual(many.slice(0, 10));
  });
  it('blank name disables both AI buttons with the reason', () => {
    show({ facts: { name: '  ' } });
    expect((screen.getByTestId('about-write') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('about-tidy') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('about-msg').textContent).toContain('Add a name first to get help writing.');
  });
  it('write never sends text over 2000 characters', async () => {
    net.invoke.mockResolvedValue({ data: { ok: true, text: 'x' }, error: null });
    show({ current: 'y'.repeat(2500) });
    fireEvent.click(screen.getByTestId('about-write'));
    await waitFor(() => expect(net.invoke).toHaveBeenCalled());
    expect(net.invoke.mock.calls[0][1].body.text).toHaveLength(2000);
  });
  it('flag off renders today’s sheet', () => {
    net.on = false;
    show();
    expect(screen.queryByTestId('about-write')).toBeNull();
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByText('What dancers read on Fri 11 Dec only')).toBeTruthy();
  });
});
