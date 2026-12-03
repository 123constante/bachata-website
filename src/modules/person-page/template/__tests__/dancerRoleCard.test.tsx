// @vitest-environment jsdom
// S3-3a: dancer card view. Cards are always built from personTemplateModel (role: 'dancer'), never by hand.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { personTemplateModel, type PersonTemplateInput } from '../model';
import { DancerRoleCard } from '../DancerRoleCard';

type D = NonNullable<PersonTemplateInput['dancer']>;

const input = (dancer: D | null): PersonTemplateInput => ({
  role: 'dancer', id: 'p1', roles: ['dancer'], teacherPagesOpen: false, team: null, classes: [], today: '2026-12-01',
  row: { entity_id: 'p1', first_name: 'Ana', surname: 'Lopez' }, dancer,
});

function show(dancer: D | null) {
  const m = personTemplateModel(input(dancer));
  if (m.roleCard.kind !== 'dancer') throw new Error('not a dancer card');
  return render(<DancerRoleCard card={m.roleCard} />);
}

const sections = () => {
  const root = screen.getByTestId('pt-dancer-card');
  return [...root.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));
};
const dividers = () => screen.getByTestId('pt-dancer-card').querySelectorAll('[style*="border-top"]').length;

afterEach(cleanup);

describe('DancerRoleCard', () => {
  it('full shape: every section in order', () => {
    show({
      yearsDancing: '6', danceRole: 'Follower', styles: ['Sensual', 'Dominican', 'Moderna'],
      songs: ['Song A', 'Song B'], achievements: ['Won X', 'Won Y'],
      partner: { looking: true, role: 'Leader', levels: ['Intermediate'], yearsMin: 2, yearsMax: 5, goals: ['Socials'], note: 'Keen to practise' },
    });
    expect(sections()).toEqual(['pt-headline', 'pt-dancer-rows', 'pt-styles', 'pt-songs', 'pt-achievements', 'pt-partner']);
    expect(screen.getByTestId('pt-headline').textContent).toBe('6 years dancing');
    const partner = screen.getByTestId('pt-partner');
    expect(partner.textContent).toContain('Partner experience');
    expect(partner.textContent).toContain('2 to 5 years');
    expect(partner.textContent).toContain('Keen to practise');
    expect(dividers()).toBe(4);
  });

  it('years + one achievement only: no empty sections, no stray dividers', () => {
    show({ yearsDancing: '4', achievements: ['Regional final'] });
    expect(sections()).toEqual(['pt-headline', 'pt-achievements']);
    expect(dividers()).toBe(0);
  });

  it('years only: no empty body wrapper under the head', () => {
    show({ yearsDancing: '4' });
    const root = screen.getByTestId('pt-dancer-card');
    expect(sections()).toEqual(['pt-headline']);
    expect([...root.children].filter((c) => (c.textContent ?? '') === '')).toEqual([]);
    expect(root.querySelector('.pb-1')).toBeNull();
  });

  it('looking with no other partner fields: partner block is the title only', () => {
    show({ yearsDancing: '3', partner: { looking: true } });
    const partner = screen.getByTestId('pt-partner');
    expect(partner.textContent).toBe('Looking for a partner');
    expect(partner.children.length).toBe(1);
  });

  it('not looking but partner fields filled: no partner block', () => {
    show({ yearsDancing: '3', partner: { looking: false, role: 'Leader', yearsMin: 2, yearsMax: 5 } });
    expect(screen.queryByTestId('pt-partner')).toBeNull();
  });

  it('dancer null: only the empty note', () => {
    show(null);
    expect(sections()).toEqual(['pt-empty-note']);
    expect(screen.getByTestId('pt-empty-note').textContent).toBe('No dancing details added yet.');
  });

  it('200-character song and achievement render in full', () => {
    const long = 'x'.repeat(200);
    show({ songs: [long], achievements: [long] });
    for (const id of ['pt-songs', 'pt-achievements']) {
      const el = screen.getByTestId(id);
      expect(el.textContent).toBe(long);
      expect(el.outerHTML).not.toMatch(/truncate|ellipsis|…/);
    }
  });

  it('no hex colour and no raw non-ASCII in DancerRoleCard.tsx', () => {
    const src = readFileSync(resolve(__dirname, '..', 'DancerRoleCard.tsx'), 'utf8');
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect([...src].filter((c) => c.charCodeAt(0) > 127)).toEqual([]);
  });
});
