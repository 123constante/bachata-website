// @vitest-environment jsdom
// P311: every winner photo failure reaches the error reporter as a fixed,
// countable tag (no raw message, no file name, no user id).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({ upload: vi.fn(), report: vi.fn(), cut: vi.fn(), flags: { raffleCutout: false } }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('../cutout', () => ({ cutOutPerson: m.cut }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: async () => ({ kind: 'ok' }) }));

const chrome = {
  index: 0, total: 6, intro: 'intro',
  night: { date: 'Thu 26 Nov', title: 'Sensual Thursdays' }, onBack: vi.fn(), onBackToPick: vi.fn(),
};
const pick = (name: string, type: string) => {
  render(<PhotoStep value="" onChange={() => {}} onContinue={() => {}} chrome={chrome} userId="user-secret-1" name="Ana" />);
  fireEvent.change(screen.getByTestId('photo-library'), { target: { files: [new File(['x'], name, { type })] } });
};
const tags = () => m.report.mock.calls.map(([err, kind]) => `${kind}|${(err as Error).message}`);
afterEach(() => { cleanup(); vi.clearAllMocks(); m.flags.raffleCutout = false; });

describe('PhotoStep logs every photo failure (P311)', () => {
  it.each([
    ['a server refusal', new Error('R2 said no to ana-selfie.jpg'), 'error|raffle_photo:upload:failed'],
    ['a dropped connection', new TypeError('Failed to fetch'), 'error|raffle_photo:upload:network'],
  ])('upload fails with %s', async (_n, cause, tag) => {
    m.upload.mockRejectedValue(cause);
    pick('ana-selfie.jpg', 'image/jpeg');
    await screen.findByRole('alert');
    expect(tags()).toEqual([tag]);
  });

  it('a refused file is logged as validate, and still shows its own words', async () => {
    pick('ana-cv.pdf', 'application/pdf');
    expect((await screen.findByRole('alert')).textContent).toContain('Only image files are allowed');
    expect(tags()).toEqual(['error|raffle_photo:validate:failed']);
    expect(m.upload).not.toHaveBeenCalled();
  });

  it('a failed cut-out upload is logged as cutout_upload', async () => {
    m.flags.raffleCutout = true;
    m.cut.mockResolvedValue(new Blob(['p'], { type: 'image/png' }));
    m.upload.mockRejectedValue(new Error('boom'));
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    pick('ana-selfie.jpg', 'image/jpeg');
    fireEvent.click(await screen.findByRole('button', { name: 'Use this photo' }));
    await screen.findByRole('alert');
    expect(tags()).toEqual(['error|raffle_photo:cutout_upload:failed']);
  });

  it('logs nothing on success', async () => {
    m.upload.mockResolvedValue('https://img/x.jpg');
    pick('ana-selfie.jpg', 'image/jpeg');
    await vi.waitFor(() => expect(m.upload).toHaveBeenCalled());
    expect(m.report).not.toHaveBeenCalled();
  });
});
