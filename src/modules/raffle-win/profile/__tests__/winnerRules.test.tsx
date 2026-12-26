// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isRealFirstName } from '../../profileFields';
import { NameStep } from '../NameStep';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({ upload: vi.fn(), report: vi.fn(), flags: { raffleCutout: false } }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('../cutout', () => ({ cutOutPerson: vi.fn() }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: async () => ({ kind: 'ok' }) }));

const chrome = { index: 0, total: 6, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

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
  it('bad name shows error, keeps text, error clears on typing', () => {
    const { onContinue, onChange } = go('Li');
    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Use your real first name (3 letters or more).');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Li');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Lia' } });
    expect(onChange).toHaveBeenCalledWith('Lia');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('real name continues', () => {
    expect(go('Ana').onContinue).toHaveBeenCalled();
  });
});

describe('PhotoStep errors', () => {
  it('other errors keep the old place and colour', async () => {
    m.upload.mockRejectedValue(new Error('boom'));
    render(<PhotoStep value="old.jpg" onChange={() => {}} onContinue={() => {}} chrome={chrome} userId="u" name="Ana" />);
    fireEvent.change(screen.getByTestId('photo-library'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    const alert = await screen.findByRole('alert');
    expect(alert.className).toContain('text-[#ff5470]');
    const retake = screen.getByRole('button', { name: 'Retake photo' });
    expect(retake.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
