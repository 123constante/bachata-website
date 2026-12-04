// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { isRealFirstName } from '../../profileFields';
import { NameStep } from '../NameStep';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({ upload: vi.fn(), report: vi.fn(), face: vi.fn(), flags: { raffleCutout: false, raffleWinnerRules: true } }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('../cutout', () => ({ cutOutPerson: vi.fn(), hasFace: m.face }));

const chrome = { index: 0, total: 6, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };
afterEach(() => { cleanup(); vi.clearAllMocks(); m.flags.raffleWinnerRules = true; });

describe('isRealFirstName', () => {
  it.each([
    ['S', false], ['Li', false], ['Jo', false], ['Ana', true], ['Mary-Jane', true], ["O'Neil", true],
    ['J0hn', false], ["O\u2019Neil", true], ['Zoe\u0308', true], ['Jose\u0301', true], ['Ann-', false], ['-Ann', false], ['A1a', false], ['Ana2', false], ['\u{1F600}\u{1F600}\u{1F600}', false], ['  Ana  ', true], ['Ana Maria', true], ['A.na', false],
  ])('%j -> %s', (s, ok) => expect(isRealFirstName(s)).toBe(ok));
});

describe('NameStep', () => {
  const go = (value: string) => {
    const onContinue = vi.fn();
    const onChange = vi.fn();
    render(<NameStep value={value} onChange={onChange} onContinue={onContinue} chrome={chrome} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    return { onContinue, onChange };
  };
  it('flag off: any non-blank name continues, no error', () => {
    m.flags.raffleWinnerRules = false;
    const { onContinue } = go('Li');
    expect(onContinue).toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('flag on: bad name shows error, keeps text, error clears on typing', () => {
    const { onContinue, onChange } = go('Li');
    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Use your real first name (3 letters or more).');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Li');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Lia' } });
    expect(onChange).toHaveBeenCalledWith('Lia');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('flag on: real name continues', () => {
    expect(go('Ana').onContinue).toHaveBeenCalled();
  });
});

describe('PhotoStep face rule', () => {
  const pick = () => {
    const onChange = vi.fn();
    render(<PhotoStep value="old.jpg" onChange={onChange} onContinue={() => {}} chrome={chrome} userId="u" name="Ana" />);
    fireEvent.change(screen.getByTestId('photo-library'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    return onChange;
  };
  it('false blocks upload, keeps photo, reports tag', async () => {
    m.face.mockResolvedValue(false);
    const onChange = pick();
    expect((await screen.findByRole('alert')).textContent).toBe('We could not see your face. Add a clear photo of your face.');
    expect(m.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(m.report.mock.calls[0][0].message).toBe('raffle_photo:no_face');
  });
  it('no-face message sits after the avatar and before the buttons', async () => {
    m.face.mockResolvedValue(false);
    pick();
    const alert = await screen.findByRole('alert');
    const retake = screen.getByRole('button', { name: 'Retake photo' });
    expect(alert.compareDocumentPosition(retake) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.className).toContain('text-[#ff8a9d]');
    expect(alert.className).toContain('text-center');
  });
  it('no-face message clears on the next pick', async () => {
    m.face.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    m.upload.mockResolvedValue('new.jpg');
    pick();
    await screen.findByRole('alert');
    fireEvent.change(screen.getByTestId('photo-library'), { target: { files: [new File(['x'], 'b.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
  it('other errors keep the old place and colour', async () => {
    m.face.mockResolvedValue(true);
    m.upload.mockRejectedValue(new Error('boom'));
    pick();
    const alert = await screen.findByRole('alert');
    expect(alert.className).toContain('text-[#ff5470]');
    const retake = screen.getByRole('button', { name: 'Retake photo' });
    expect(retake.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it.each([[null], [true]])('%s allows upload', async (r) => {
    m.face.mockResolvedValue(r);
    m.upload.mockResolvedValue('new.jpg');
    pick();
    await waitFor(() => expect(m.upload).toHaveBeenCalled());
  });
  it('flag off never checks', async () => {
    m.flags.raffleWinnerRules = false;
    m.upload.mockResolvedValue('new.jpg');
    pick();
    await waitFor(() => expect(m.upload).toHaveBeenCalled());
    expect(m.face).not.toHaveBeenCalled();
  });
});
