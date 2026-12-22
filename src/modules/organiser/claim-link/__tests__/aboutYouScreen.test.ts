// @vitest-environment jsdom
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AboutYouScreen from '../AboutYouScreen';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/components/profile/AvatarUpload', () => ({ AvatarUpload: () => null }));

describe('About you screen', () => {
  afterEach(() => { cleanup(); h.rpc.mockReset(); });
  const mount = (avatarUrl = '') => render(createElement(MemoryRouter, null, createElement(AboutYouScreen, {
    saved: { firstName: 'Ana', avatarUrl }, userId: 'u1', signInEmail: 'a@b.co', onSaved: () => {}, onSkip: () => {}, onBack: () => {},
  })));
  const box = () => document.getElementById('aboutYouPhone') as HTMLInputElement;
  const type = (value: string) => fireEvent.change(box(), { target: { value } });
  const save = () => fireEvent.click(screen.getByTestId('about-you-save'));

  it('UK 07 number is sent as +447', async () => {
    h.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    mount(); type('07700900123'); save();
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('save_my_about_you_v1', expect.objectContaining({ p_phone: '+447700900123' })));
  });
  it('a half-typed number blocks Save, shows the field error and keeps the digits', () => {
    mount(); type('770090'); save();
    expect(screen.getByTestId('aboutYouPhone-error').textContent).toContain('not complete');
    expect(box().value).toBe('770090');
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('pressing Save does not blur the phone box, so the button cannot move under the finger', () => {
    mount(); expect(fireEvent.mouseDown(screen.getByTestId('about-you-save'))).toBe(false);
  });
  it('an empty phone with an email saves', async () => {
    h.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    mount(); fireEvent.click(screen.getByTestId('about-you-use-email')); save();
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('save_my_about_you_v1', expect.objectContaining({ p_phone: null, p_email: 'a@b.co' })));
  });
  it('server invalid_phone shows the field error, not the failed screen', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'invalid_phone' } });
    mount(); type('7700900123'); save();
    expect((await screen.findByTestId('aboutYouPhone-error')).textContent).toContain('not complete');
    expect(screen.queryByTestId('about-you-failed')).toBeNull();
    expect(box().value).toBe('7700900123');
  });
  it('a failed save keeps every typed value', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    mount();
    fireEvent.click(screen.getByTestId('about-you-show-contact'));
    fireEvent.click(screen.getByTestId('about-you-use-email'));
    type('7700900123');
    save();
    fireEvent.click(await screen.findByTestId('about-you-try-again'));
    expect(box().value).toBe('7700900123');
    expect((screen.getByTestId('about-you-email') as HTMLInputElement).value).toBe('a@b.co');
    expect((screen.getByTestId('about-you-show-contact') as HTMLInputElement).checked).toBe(true);
  });
  it('only a saved photo has its remove x hidden', () => {
    mount('https://x.test/me.jpg');
    expect(screen.getByTestId('about-you-photo').className).toContain('hidden');
    cleanup(); mount();
    expect(screen.getByTestId('about-you-photo').className).not.toContain('hidden');
  });
});
