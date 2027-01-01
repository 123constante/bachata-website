// @vitest-environment jsdom
/**
 * The frozen cream screens and parts (copied byte for byte from the approved draw). Several jobs share
 * the files, so each export is drawn once here, including the ones the Me screen does not use yet.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SettingsScreen, Tabs, type Out } from '@/modules/dancer-app/screens/cream/Me';
import { Badge, Btn, Chip, Face, Frame, Who } from '@/modules/dancer-app/screens/cream/parts';

afterEach(cleanup);
const card = { name: 'Sam', line: 'Follower' };

describe('frozen cream parts', () => {
  it('Tabs and SettingsScreen report where they were tapped', () => {
    const out = vi.fn<Out>();
    render(<><Tabs onTab={out} onMe={() => undefined} /><SettingsScreen onOut={out} onFeedback={() => undefined} onInstall={() => undefined} /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    fireEvent.click(screen.getByRole('button', { name: /^Terms/ }));
    expect(out.mock.calls.map((c) => c[0])).toEqual(['Home', 'Terms']);
  });
  it('the sign-up parts draw', () => {
    render(
      <Frame onBack={() => undefined} count="1 of 7" error foot={<Btn>Next</Btn>}>
        <Badge card={card} slot="city" />
        <Face card={card} empty />
        <Who card={{ name: '', line: '' }} />
        <Chip on onClick={() => undefined}>Leader</Chip>
      </Frame>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Your name')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Leader/ }).getAttribute('aria-pressed')).toBe('true');
  });
});
