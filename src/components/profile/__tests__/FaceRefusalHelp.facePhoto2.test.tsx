// @vitest-environment jsdom
/** Brief face-photo2-s5b: the help link under a refusal. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FaceRefusal } from '../FacePhotoParts';

afterEach(cleanup);
describe('FaceRefusal help link', () => {
  it('facePhoto2 look: 13px/21px, centred, only "Message us" underlined, full text kept', () => {
    render(<FaceRefusal verdict="none" words="Words" photoUrl={null} canZoom={false} tone="dark" showHelp />);
    const a = screen.getByTestId('face-help') as HTMLAnchorElement;
    expect(a.textContent).toBe('Think this is wrong?\u00a0Message us');
    expect(a.style.fontSize).toBe('13px');
    expect(a.style.lineHeight).toBe('21px');
    expect(a.style.textAlign).toBe('center');
    expect(a.style.minHeight).toBe('44px');
    expect(a.style.textDecoration).toBe('none');
    expect(a.querySelector('span')?.textContent).toBe('Message us');
    expect(a.querySelector('span')?.style.textDecoration).toBe('underline');
    expect(a.getAttribute('href')).toContain('wa.me');
  });
  it('flag-off look is unchanged', () => {
    render(<FaceRefusal verdict="none" photoUrl={null} canZoom={false} tone="dark" showHelp />);
    const a = screen.getByTestId('face-help');
    expect(a.textContent).toBe('Think this is wrong? Message us');
    expect(a.style.fontSize).toBe('15px');
    expect(a.style.textDecoration).toBe('underline');
  });
});
