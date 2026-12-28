// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankCreate, withFirstDate, type CreateDraft } from '../model';
import { answersOf, kindFor, saveAnswers } from '../stepOneModel';
import { WhatAndWhen, type Every, type How } from '../WhatAndWhen';
import { choice, nextButton, picked } from './howOften';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), from: vi.fn(), storage: { from: vi.fn() } } }));
afterEach(cleanup);

const typed = (d: CreateDraft): CreateDraft => ({ ...withFirstDate(d, '2026-11-06'), name: 'Friday Bachata', sessions: [{ ...blankCreate('one_date').sessions[0], start: '20:00', end: '23:00' }] });
const ALL: [How, Every, string, number | null][] = [
  ['once', 'week', 'one_date', null], ['repeats', 'week', 'weekly', 1], ['repeats', 'fortnight', 'weekly', 2], ['repeats', 'month', 'monthly', null], ['dates', 'week', 'other_dates', null],
];

describe('step 1 answers and the draft', () => {
  it.each(ALL)('%s / %s -> %s, and reads back the same', (how, every, kind, interval) => {
    expect(kindFor(how, every)).toBe(kind);
    const d = saveAnswers(null, { how, every });
    expect(d.kind).toBe(kind);
    expect(d.sessions).toEqual([]); // no class or party is made up
    if (interval) expect(d.repeat.interval).toBe(interval);
    expect(answersOf(d)).toEqual({ how, every: how === 'repeats' ? every : null });
  });

  it('nothing kept: nothing picked', () => { expect(answersOf(null)).toEqual({ how: null, every: null }); });

  it.each(ALL.flatMap((a) => ALL.map((b) => [a, b] as const)))('from %j to %j keeps the name, the first date and every session', (a, b) => {
    const was = typed(saveAnswers(null, { how: a[0], every: a[1] }));
    const now = saveAnswers(was, { how: b[0], every: b[1] });
    expect(now).toMatchObject({ kind: b[2], seriesId: was.seriesId, name: was.name, firstDate: was.firstDate, sessions: was.sessions });
    if (b[3]) expect(now.repeat).toMatchObject({ interval: b[3], weekdays: [5] });
  });

  it('every 2 weeks, then every week: back to 1', () => {
    const two = typed(saveAnswers(null, { how: 'repeats', every: 'fortnight' }));
    expect(saveAnswers(two, { how: 'repeats', every: 'week' }).repeat.interval).toBe(1);
  });

  it('the same answer again changes nothing, a gap of 3 weeks set by hand included', () => {
    const d = typed(saveAnswers(null, { how: 'repeats', every: 'week' }));
    const three = { ...d, repeat: { ...d.repeat, interval: 3 } };
    expect(saveAnswers(three, { how: 'repeats', every: 'week' })).toBe(three);
  });
});

describe('the step 1 screen', () => {
  const show = (p: Partial<Parameters<typeof WhatAndWhen>[0]> = {}) => {
    const onNext = vi.fn();
    render(createElement(MemoryRouter, null, createElement(WhatAndWhen, { initial: { how: null, every: null }, onNext, ...p })));
    return onNext;
  };
  const text = () => document.body.textContent ?? '';

  it('Next is off until answered, nothing is preselected, and Repeats asks how often', () => {
    const onNext = show();
    expect(picked()).toEqual([]);
    expect(nextButton().disabled).toBe(true);
    fireEvent.click(choice('Repeats'));
    expect(nextButton().disabled).toBe(true);
    fireEvent.click(choice('Every 2 weeks'));
    fireEvent.click(nextButton());
    expect(onNext).toHaveBeenCalledWith({ how: 'repeats', every: 'fortnight' });
  });

  it('the flyer button only shows when it does something; Next waits for a save', () => {
    show();
    expect(text()).not.toContain('Start from a flyer');
    cleanup();
    show({ onFlyer: () => undefined, initial: { how: 'once', every: null }, busy: true });
    expect(text()).toContain('Start from a flyer');
    expect(nextButton().disabled).toBe(true);
  });

  it('none of the old words, on any answer', () => {
    show();
    for (const label of ['One day only', 'Dates I pick', 'Repeats', 'Every month']) {
      fireEvent.click(choice(label));
      expect(text()).toContain('How often?');
      for (const old of [/What.s on/, /How do dancers pay/, /What kind of night/, /What are you listing/, /More kinds/, /Class, then party/, /Workshop/]) expect(text()).not.toMatch(old);
    }
  });

  it('no create screen can draw the old tiles any more', () => {
    for (const f of ['CreateFlow.tsx', 'CreateStepsV2.tsx', 'CreateStepsV2.parts.tsx', 'NewNightPage.tsx']) {
      expect(readFileSync(`src/modules/organiser/p3/new/${f}`, 'utf8')).not.toMatch(/KindTilesStep|function KindStep|p3-new-kinds|What kind of night/);
    }
  });
});
