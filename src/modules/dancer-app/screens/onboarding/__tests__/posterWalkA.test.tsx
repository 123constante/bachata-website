// @vitest-environment jsdom
/** Sign-up poster walk fixes A: step 7 default answer (rule 6) and the finished screen's Home (rule 7). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { APP_HOME_PATH, onboardingEnd } from '@/lib/accountRouting';
import { partnerDelta, partnerDraftFrom, partnerPosterBase, posterReturnTo } from '../modelV3';
import { readPosterDraft, writePosterDraft } from '../posterDraft';
import { PosterDone } from '../PosterSteps';

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const stored = (looking_for_partner: boolean | null) => ({ looking_for_partner, partner_search_role: null, partner_years_min: null, partner_years_max: null, partner_details: null, partner_practice_goals: [] });

describe('poster step 7 default answer', () => {
  it('stored false preselects nothing; stored true still preselects Yes; null stays empty', () => {
    expect(partnerPosterBase(stored(false)).answer).toBeNull();
    expect(partnerPosterBase(stored(true)).answer).toBe('yes');
    expect(partnerPosterBase(stored(null)).answer).toBeNull();
  });

  it('what is saved for a tapped No is unchanged', () => {
    expect(partnerDelta({ ...partnerPosterBase(stored(false)), answer: 'no' })).toEqual({ looking_for_partner: false });
  });

  it('a tapped No is restored from the draft after Back or reload, even over a stored false', () => {
    const base = partnerPosterBase(stored(false));
    writePosterDraft('u1', 'partner', { ...base, answer: 'no' }, base);
    expect(readPosterDraft('u1', 'partner', base)?.answer).toBe('no');
    // untouched: no draft, so Continue stays off
    expect(readPosterDraft('u2', 'partner', base)).toBeNull();
    // today's flow base is unchanged
    expect(partnerDraftFrom(stored(false)).answer).toBe('no');
  });
});

describe('poster finished screen button', () => {
  const label = (rawReturnTo: string | null) => {
    render(<PosterDone end={onboardingEnd(posterReturnTo(rawReturnTo))} onDone={vi.fn()} />);
    return screen.getByTestId('onboarding-continue').textContent;
  };

  it('returnTo "/" and no returnTo both mean the app Home', () => {
    expect(onboardingEnd(posterReturnTo('/'))).toBe(APP_HOME_PATH);
    expect(label('/')).toBe('Go to my Home');
    cleanup();
    expect(label(null)).toBe('Go to my Home');
  });

  it('any other returnTo keeps its own label and target', () => {
    expect(posterReturnTo('/account/o')).toBe('/account/o');
    expect(label('/account/o')).toBe('Next: set up your organiser page');
  });
});
