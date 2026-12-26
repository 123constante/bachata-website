// @vitest-environment jsdom
// B107: a truncated line only truncates when its flex parent may shrink (min-w-0).
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import VenueDirectionsSheet from '../VenueDirectionsSheet';

const ADDRESS = 'Patch East, 80 Leadenhall Street, EC3A 3DH, London, United Kingdom';

describe('VenueDirectionsSheet copy row', () => {
  it('lets the long address shrink and truncate', () => {
    render(<VenueDirectionsSheet open venueName="Dance Station" shortAddress="EC3A" fullAddress={ADDRESS} onClose={() => {}} onCopy={() => {}} />);
    const line = screen.getByText(ADDRESS);
    expect(line.className).toContain('truncate');
    expect(line.parentElement?.className).toContain('min-w-0');
  });
});
