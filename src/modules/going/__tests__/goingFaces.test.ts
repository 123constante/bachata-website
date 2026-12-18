/**
 * Going faces C: the line under the faces (every count the brief names), the
 * get_nights_going_people_v1 parse (never a cast; signed out = kind only), and
 * the readers that must keep the OLD function.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { facesLine, facesLineText, sheetSubText } from '../goingCopy';
import { GOING_RPC, parseNightGoingFaces } from '../goingRpc';

const text = (names: string[], total: number, past = false) => facesLineText(facesLine(names, total, past));

describe('facesLine x counts', () => {
  it.each([
    [0, [], ''],
    [1, ['Ana'], 'Ana is going'],
    [2, ['Ana', 'Leo'], 'Ana and Leo are going'],
    [5, ['Ana', 'Leo'], 'Ana, Leo and 3 others are going'],
    [6, ['Ana', 'Leo'], 'Ana, Leo and 4 others are going'],
    [3, ['Ana', 'Leo'], 'Ana, Leo and 1 other are going'],
    [200, ['Ana', 'Leo'], 'Ana, Leo and 198 others are going'],
    [201, ['Ana', 'Leo'], 'Ana, Leo and 199 others are going'],
    [7, ['Ana'], 'Ana and 6 others are going'],
    [7, [], '7 people are going'],
    [1, [], '1 person is going'],
  ])('%i going, names %j -> %s', (total, names, line) => {
    expect(text(names, total)).toBe(line);
  });
  it('past nights say went', () => {
    expect(text(['Ana'], 1, true)).toBe('Ana went');
    expect(text(['Ana', 'Leo'], 7, true)).toBe('Ana, Leo and 5 others went');
    expect(text([], 4, true)).toBe('4 people went');
  });
  it('never names more people than the count', () => {
    expect(text(['Ana', 'Leo'], 1)).toBe('Ana is going');
  });
  it('sheet sub line', () => {
    expect(sheetSubText(7, false, 'Friday 18 Dec')).toBe('7 going to Friday 18 Dec');
    expect(sheetSubText(3, true, null)).toBe('3 went');
  });
});

describe('parseNightGoingFaces', () => {
  it('signed-out row (kind only): no id, name or photo; count kept', () => {
    const n = parseNightGoingFaces({ occurrence_id: 'o', going_count: 9, people: [{ kind: 'dancer', dancer_profile_id: null, first_name: null, photo_url: null }] });
    expect(n).toEqual({ occurrence_id: 'o', going_count: 9, people: [{ kind: 'initial', dancer_profile_id: null, first_name: null, photo_url: null }] });
  });
  it('an initial never carries a link id; junk is dropped, never cast', () => {
    const n = parseNightGoingFaces({ occurrence_id: 'o', going_count: '3', people: [{ kind: 'initial', dancer_profile_id: 'x', first_name: ' Yuki ', photo_url: 5 }, 'junk', { kind: 'dancer', dancer_profile_id: 'd1', first_name: 'Ana', photo_url: 'a.jpg' }] });
    expect(n?.people).toEqual([
      { kind: 'initial', dancer_profile_id: null, first_name: 'Yuki', photo_url: null },
      { kind: 'dancer', dancer_profile_id: 'd1', first_name: 'Ana', photo_url: 'a.jpg' },
    ]);
    expect(n?.going_count).toBe(2);
  });
  it('no occurrence id: no row', () => {
    expect(parseNightGoingFaces({ going_count: 1 })).toBeNull();
  });
});

describe('who reads which count', () => {
  const src = (p: string) => readFileSync(path.resolve(__dirname, '../../../..', p), 'utf8');
  it('the event page reads the new function', () => {
    expect(GOING_RPC.people).toBe('get_nights_going_people_v1');
    expect(src('src/modules/event-page/bento/blocks/RsvpBlock.tsx')).toMatch(/useNightGoing\(\{[^}]*faces: true/);
  });
  it.each(['src/modules/going/OrganiserGoing.tsx', 'src/modules/going/useMyEventGoing.ts', 'src/pages/FestivalHubGoing.tsx'])('%s keeps the old reads', (p) => {
    expect(src(p)).not.toMatch(/faces: true|get_nights_going_people_v1|useNightsGoingFaces|fetchNightsGoingFaces/);
  });
});
