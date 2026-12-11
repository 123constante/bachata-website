// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const f = vi.hoisted(() => ({ organiserReviewMatch: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
import { ObShell } from '../ObShell';

const shell = (screenId: string) => render(
  <ObShell screen={screenId} dir="fwd" percent={50} onBack={() => {}} backLabel="Back" onEscape={() => {}} theme="light" foot={null}>x</ObShell>,
);
const rm = () => screen.getByTestId('p3-ob-shell').getAttribute('data-rm');

afterEach(() => { cleanup(); f.organiserReviewMatch = false; });

describe('organiserReviewMatch data-rm', () => {
  it('flag off: none on review', () => { shell('review'); expect(rm()).toBeNull(); });
  it('flag on + review: on', () => { f.organiserReviewMatch = true; shell('review'); expect(rm()).toBe('on'); });
  it('flag on + other screen: none', () => { f.organiserReviewMatch = true; shell('name-page'); expect(rm()).toBeNull(); });
});
