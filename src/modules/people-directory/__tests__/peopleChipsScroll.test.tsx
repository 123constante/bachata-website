// @vitest-environment jsdom
// B104: the shared chip row brings the selected chip into view by moving the row, not the page.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/featureFlags', () => ({ flags: { organisersDirectory: true } }));

import { PeopleChips } from '../PeopleChips';

const rect = (left: number, width: number) => ({ left, width }) as DOMRect;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PeopleChips scroll', () => {
  it('scrolls the row to centre the selected chip', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.getAttribute('aria-current') === 'page' ? rect(400, 80) : rect(0, 320);
    });
    const { container } = render(
      <MemoryRouter initialEntries={['/vendors']}>
        <PeopleChips />
      </MemoryRouter>,
    );
    expect((container.querySelector('nav > div') as HTMLElement).scrollLeft).toBe(280);
  });
});
