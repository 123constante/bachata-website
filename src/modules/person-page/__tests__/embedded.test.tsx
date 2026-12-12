// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { EmbeddedProfileContext } from '@/lib/embeddedProfile';
import { DjHero } from '@/components/dj/DjTiles';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

afterEach(cleanup);

describe('DjHero embedded', () => {
  const props = { name: 'DJ Ana', photoUrl: null, cityName: 'London', nationality: null, bio: 'Plays sensual', isLive: false, stats: { gigs: 3, upcoming: 1, genres: 2 } };
  it('standalone keeps the name h1; embedded drops identity but keeps bio and stats', () => {
    installJsdomPolyfills();
    render(<DjHero {...props} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('DJ Ana');
    cleanup();
    render(<EmbeddedProfileContext.Provider value={true}><DjHero {...props} /></EmbeddedProfileContext.Provider>);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByText('Plays sensual')).toBeTruthy();
    expect(screen.getByText('Gigs')).toBeTruthy();
  });
});
