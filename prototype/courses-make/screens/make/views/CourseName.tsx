import { useState } from 'react';
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { VenueSheet } from '@/modules/organiser/p3/new/sheets';
import type { CourseMake } from '../courseMake';
import { CourseStep, Problem, type StepProps } from './parts';

type Value = Pick<CourseMake, 'name' | 'venue' | 'cover'>;

/** Course screen 1: name, venue, picture. */
export function CourseName({ value: v, onChange, tried, badPicture, onPicture, ...step }: StepProps & {
  value: Value; onChange: (p: Partial<Value>) => void;
  /** Next was tapped with no name. */
  tried: boolean;
  /** Why the last picture was refused. */
  badPicture: string | null;
  onPicture: (file: File) => void;
}) {
  const [finding, setFinding] = useState(false);
  const noName = tried && !v.name.trim();
  return (
    <>
      <CourseStep {...step} step={2} title="Name and venue">
        <div className={noName ? 'cm-bad' : undefined}>
          <Field label="Course name" htmlFor="cm-name">
            <input id="cm-name" className="p3-in" maxLength={120} autoComplete="off" placeholder="For example Bachata for Beginners" value={v.name} aria-invalid={noName} onChange={(e) => onChange({ name: e.target.value })} />
          </Field>
          {noName && <Problem>Type a name to go on.</Problem>}
        </div>
        <div>
          <p className="wk-head">Venue</p>
          {v.venue ? (
            <div className="nnt-block wk-block wk-person" style={{ margin: 0 }}>
              <span><b>{v.venue.name}</b><br /><small>{[v.venue.place, v.venue.cityName].filter(Boolean).join(', ')}</small></span>
              <button type="button" className="nb-cancel" style={{ color: '#b9481a' }} onClick={() => setFinding(true)}>Change</button>
            </div>
          ) : (
            <button type="button" className="nb-add" onClick={() => setFinding(true)}>+ Add the venue</button>
          )}
        </div>
        <div>
          <p className="wk-head">Picture</p>
          {v.cover && <img className="p3-cover" style={{ maxHeight: 260, objectFit: 'cover', marginBottom: 8 }} src={v.cover} alt="Your course picture" />}
          <label className="nb-add">
            {v.cover ? 'Choose a different picture' : '+ Add a picture'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPicture(f); e.target.value = ''; }} />
          </label>
          {badPicture ? <Problem>{badPicture}</Problem> : !v.cover && <p className="p3-note">Needed to go live. You can add it later.</p>}
        </div>
      </CourseStep>
      {finding && <VenueSheet current={v.venue} onPick={(venue) => { onChange({ venue }); setFinding(false); }} onClose={() => setFinding(false)} />}
    </>
  );
}
