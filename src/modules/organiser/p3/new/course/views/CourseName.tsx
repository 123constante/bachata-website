import { useState } from 'react';
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { DescriptionSheet, VenueSheet } from '@/modules/organiser/p3/new/sheets';
import { COPY, NAME_MAX } from '@/modules/organiser/p3/new/model';
import type { CourseMake } from '../courseMake';
import { CourseStep, Problem, type StepProps } from './parts';

type Value = Pick<CourseMake, 'name' | 'venue' | 'cover' | 'description'>;

/** Course screen 1: name, venue, description and photo, with the same fields and words as today's create screen. */
export function CourseName({ value: v, onChange, tried, badPicture, onPicture, ...step }: StepProps & {
  value: Value; onChange: (p: Partial<Value>) => void;
  /** Next was tapped with no name. */
  tried: boolean;
  /** Why the last photo was refused. */
  badPicture: string | null;
  onPicture: (file: File) => void;
}) {
  const [sheet, setSheet] = useState<'venue' | 'description' | null>(null);
  const noName = tried && !v.name.trim();
  const chip = (done: boolean) => (done ? 'nb-chip nb-chip-done' : 'nb-chip');
  return (
    <>
      <CourseStep {...step} step={2} title="Name and venue">
        <div className={noName ? 'cm-bad' : undefined}>
          <Field label="Name" htmlFor="cm-name" note={noName ? <Problem>Type a name to go on.</Problem> : <p className="p3-note">{v.name.length >= NAME_MAX ? `That is the most: ${NAME_MAX} letters.` : `Up to ${NAME_MAX} letters. Needed to save.`}</p>}>
            <input id="cm-name" className="p3-in" maxLength={NAME_MAX} autoComplete="off" placeholder="For example Bachata for Beginners" value={v.name} aria-invalid={noName} onChange={(e) => onChange({ name: e.target.value })} />
          </Field>
        </div>
        <div>
          <div className="nb-chips">
            <button type="button" id="cm-venue" className={chip(!!v.venue)} onClick={() => setSheet('venue')}>Venue</button>
            <button type="button" className={chip(!!v.description.trim())} onClick={() => setSheet('description')}>Description</button>
          </div>
          <p className="p3-note">{v.venue ? [v.venue.name, v.venue.place, v.venue.cityName].filter(Boolean).join(', ') : 'No venue yet'}</p>
          <p className="p3-note cm-words">{v.description.trim() || 'No description yet'}</p>
        </div>
        <div>
          {v.cover && <img className="p3-cover" loading="eager" src={v.cover} alt="Your cover" />}
          <label className={v.cover ? 'nb-add cm-gap' : 'nb-add'}>
            {v.cover ? 'Choose a different photo' : '+ Add a photo'}
            <input id="cm-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPicture(f); e.target.value = ''; }} />
          </label>
          {v.cover && <button type="button" className="nb-cancel" onClick={() => onChange({ cover: null })}>Remove photo</button>}
          {badPicture ? <Problem>{badPicture}</Problem> : <p className="p3-note">{v.cover ? `${COPY.photoNote} Needed to go live.` : `A flyer is required to go live. ${COPY.photoNote}`}</p>}
        </div>
      </CourseStep>
      {sheet === 'venue' && <VenueSheet current={v.venue} onPick={(venue) => { onChange({ venue }); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === 'description' && <DescriptionSheet value={v.description} onSave={(description) => { onChange({ description }); setSheet(null); }} onClose={() => setSheet(null)} />}
    </>
  );
}
