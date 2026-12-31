import { describe, expect, it } from 'vitest';
import { matchFlyer, type FlyerFacts, type MatchDate, type MatchSeries } from '../match';

const TODAY = '2026-12-31';
const on = (date: string): MatchDate =>
  ({ occurrence_id: `o-${date}`, date, start: '19:00', end: '23:00', cancelled: false, venue_name: 'Sample Hall', city: 'London', own_cover_url: null });
const S = (name: string, dates: MatchDate[] = [], o: Partial<MatchSeries> = {}): MatchSeries =>
  ({ series_id: name, name, status: 'live', organisers: ['Example Dance Co'], venue_name: 'Sample Hall', city: 'London', dates, ...o });
const F = (o: Partial<FlyerFacts> = {}): FlyerFacts => ({ title: null, organiser: null, venue: null, start: null, end: null, dates: [], yearGuessed: false, ...o });
const kind = (f: Partial<FlyerFacts>, all: MatchSeries[]) => matchFlyer(F(f), all, TODAY).kind;

describe('names that differ only in date or time words are never sure', () => {
  // Day, venue and organiser all agree, so only the name can hold it back.
  it.each<[string, string, string]>([
    ['Bachata Fridays', 'Bachata Saturdays', 'unsure'],
    ['Fusion Friday', 'Fusion Sunday', 'unsure'],
    ['Harbour Ball January', 'Harbour Ball February', 'unsure'],
    ['Harbour Ball 8 January', 'Harbour Ball 9 February', 'unsure'],
    ['Harbour Social Afternoon', 'Harbour Social Evening', 'unsure'],
    ['Harbour Social 7pm', 'Harbour Social 9pm', 'unsure'],
    ['Fusion Fri', 'Fusion Fridays', 'unsure'],
    ['Fusion Friday 8 January', 'Fusion Friday', 'sure'],
    ['Fusion Friday', 'Fusion Friday', 'sure'],
  ])('%s / %s: %s', (title, name, want) => {
    expect(kind({ title, venue: 'Sample Hall', organiser: 'Example Dance Co', dates: ['2027-01-10'] }, [S(name, [on('2027-01-10')])])).toBe(want);
  });
});

describe('a flyer like nothing on the calendar is a new event', () => {
  it.each<[string, Partial<FlyerFacts>, MatchSeries[], string]>([
    ['only "social" is shared', { title: 'Moonlight Social' }, [S('Sunday Social')], 'none'],
    ['only "social" is shared, many socials', { title: 'Moonlight Social', dates: ['2027-01-09'] }, [S('Sunday Social', [on('2027-01-10')]), S('Harbour Social'), S('Friday Fusion')], 'none'],
    ['the same place on another day says nothing', { title: 'Moonlight Social', venue: 'Sample Hall', dates: ['2027-01-09'] }, [S('Sunday Social', [on('2027-01-10')])], 'none'],
    ['the same place on the same day is a real candidate', { title: 'Moonlight Social', venue: 'Sample Hall', dates: ['2027-01-10'] }, [S('Sunday Social', [on('2027-01-10')])], 'unsure'],
    ['the whole event name is on the flyer', { title: 'Sunday Social Winter' }, [S('Sunday Social')], 'unsure'],
    ['the flyer has part of the name', { title: 'Bachata Night' }, [S('Bachata Night North'), S('Bachata Night South')], 'unsure'],
    ['a word of its own is shared', { title: 'Moonlight Party' }, [S('Moonlight Social')], 'unsure'],
    ['over 100 other socials', { title: 'Moonlight Social' }, Array.from({ length: 120 }, (_, i) => S(`Place${i} Social`)), 'none'],
    ['no name read', { venue: 'Sample Hall' }, [S('Sunday Social')], 'unsure'],
  ])('%s', (_n, facts, all, want) => expect(kind(facts, all)).toBe(want));
});
