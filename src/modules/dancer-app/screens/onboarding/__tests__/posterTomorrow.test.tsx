// @vitest-environment jsdom
/** P981: the day's photo limit must not trap someone who already has a photo. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FaceStage } from '@/components/profile/FaceUploader';

const h = vi.hoisted(() => ({ onStage: (_s: string) => {} }));
vi.mock('@/components/profile/FaceUploader', async (orig) => ({
  ...(await orig<object>()),
  FaceUploader: (p: { onStage: (s: string) => void; frame: (c: null, a: JSX.Element) => JSX.Element }) => {
    h.onStage = p.onStage;
    return p.frame(null, <button type="button">Upload photo</button>);
  },
}));
import { PosterPhoto } from '../PosterSteps';

afterEach(cleanup);
const mount = (photoUrl: string | null) => {
  render(<PosterPhoto photoUrl={photoUrl} send={async () => {}} onSignIn={() => {}} onStage={() => {}} onContinue={() => {}} />);
  act(() => { h.onStage('tomorrow' satisfies FaceStage); });
};

describe('photo step at the day limit', () => {
  it('a saved photo can still be used', () => {
    mount('https://x/y.jpg');
    expect(screen.getByTestId('onboarding-continue').textContent).toBe('Use this photo');
  });
  it('the off button keeps the name the line above it uses; before the limit it offers another photo (P989)', () => {
    mount('https://x/y.jpg');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Use this photo', 'Upload photo']);
    act(() => { h.onStage('idle' satisfies FaceStage); });
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Use this photo', 'Choose another photo']);
  });
  it('without a photo there is no way on', () => {
    mount(null);
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
  });
});
