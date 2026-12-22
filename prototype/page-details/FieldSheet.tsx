// Edit in place: the bottom sheet for ONE field. Done only changes the local
// draft (the page's single Save sends it); for the photo, Done uploads the
// picture first so the draft holds its public URL.
//
// Keyboard: the sheet is positioned against window.visualViewport so it stays
// ABOVE the phone keyboard with Done visible (bottom = innerHeight - vv.height
// - vv.offsetTop, max-height = vv.height - 12px, scrolling inside), inputs are
// 16px (no iOS zoom), safe-area padding at the bottom. It is a modal dialog:
// focus moves into the field on open, Tab is trapped inside, Escape and the
// overlay close it, and the caller returns focus to the pencil.
//
// City is a pick from the list (CitySheetBody.tsx): for it the sheet is a column
// whose list is the part that scrolls, so the search box stays at the top above
// the keyboard.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useKeyboardInset } from '@/modules/organiser/ui/useKeyboardInset';
import {
  checkAbout,
  CATEGORY_OPTIONS,
  FIELD_LABEL,
  NAME_MAX,
  aboutLength,
  checkField,
  nameLength,
  type FieldKey,
} from '@/modules/organiser/edit-in-place/fieldRules';
import { BIO_LIMIT, BIO_SHORTEN_REASON, bioLength, limitBioInput } from '@/modules/profile/organiserHeroBio';
import CitySheetBody from '@/modules/organiser/edit-in-place/CitySheetBody';
import { useCityCheck, type CityLookups } from '@/modules/organiser/edit-in-place/cityCheck';
import { PHOTO_ACCEPT } from '@/modules/organiser/edit-in-place/organiserPhotoModel';
import { PUBLIC_LINK_REL } from '@/lib/organiserLinkLabels';
import { inBody } from '@/modules/organiser/edit-in-place/layers';
import { Meter } from './Meter';
import { FOCUSABLE, btn, inputStyle as darkInput } from '@/modules/organiser/edit-in-place/sheetStyles';

// Light look (the dashboard's colours) over the shared sheet's layout.
const CREAM = '#17161a';
const GOLD = '#b9481a';
const inputStyle: CSSProperties = { ...darkInput, fontSize: 17, minHeight: 56, padding: '12px 14px', borderRadius: 14, border: '1px solid #cfc5bc', background: '#fff', color: '#17161a' };

export interface FieldSheetProps {
  field: FieldKey;
  /** What the sheet opens with: the draft if there is one, else the stored value. */
  initial: string;
  storedCategory: string | null;
  /** City only: the name of the city the sheet opens with. */
  initialCityName?: string | null;
  /** The server refused this field's value on the last Save (a taken name): shown while the box still holds that value. */
  serverError?: { value: string; message: string } | null;
  /** `label`: City only, the picked city's confirmed name. */
  onDone: (value: string, label?: string) => void;
  onClose: () => void;
  /** Photo only: uploads the picked file and resolves its public URL (throws plain copy). */
  uploadPhoto: (file: File) => Promise<string>;
  /** City only: the list search and the confirm-by-id lookup. */
  cityLookups: CityLookups;
  saving?: boolean;
  saveError?: string | null;
  progress?: { done: number; total: number };
}

const PLACEHOLDER: Partial<Record<FieldKey, string>> = {
  name: 'e.g. Ritmo Latino',
  founded_year: 'e.g. 2019',
  instagram: '@yourname',
  website: 'yourschool.com',
  facebook: 'Your page name or facebook.com link',
};
const HELP: Partial<Record<FieldKey, string>> = {
  name: 'The name dancers see at the top of your page. Your page link stays the same.',
  city: 'Where you run your nights. Search, then pick your city from the list.',
  founded_year: 'The year you started running nights or classes.',
  instagram: 'Your Instagram name, like @yourname, or a link to your profile.',
  website: 'Your own website, if you have one.',
  facebook: 'Your Facebook page name, or the link from your page.',
  organisation_category: 'What best describes you.',
  bio: 'Shown as plain text on your page.',
};
// Fields whose sheet shows "We will save" (City shows its own, from the confirmed city).
const PREVIEW_FIELDS = new Set<FieldKey>(['name', 'instagram', 'website', 'facebook']);
const LINK_FIELDS = new Set<FieldKey>(['instagram', 'website', 'facebook']);


export default function FieldSheet({ field, initial, storedCategory, initialCityName = null, serverError = null, onDone, onClose, uploadPhoto, cityLookups, saving = false, saveError = null, progress }: FieldSheetProps) {
  const titleId = useId();
  const helpId = useId();
  const errorId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLElement | null>(null);
  const { inset, height } = useKeyboardInset(true);
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  // Photo
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const check = useMemo(
    () => (field === 'bio' ? checkAbout(value, BIO_LIMIT) : checkField(field, value, { storedCategory })),
    [field, value, storedCategory],
  );
  const bioTooLong = field === 'bio' && bioLength(value) > BIO_LIMIT;
  const label = FIELD_LABEL[field];
  // City: the pick confirmed against the cities table ('none' for every other field).
  const city = useCityCheck(field === 'city' && value !== initial ? value : '', cityLookups.resolveCity);
  const cityChanged = field === 'city' && value !== initial;

  useEffect(() => {
    firstRef.current?.focus();
  }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!uploading) onClose();
      return;
    }
    if (e.key !== 'Tab' || !sheetRef.current) return;
    const items = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const done = async () => {
    if (field === 'avatar_url') {
      if (file) {
        setUploading(true);
        setPhotoError(null);
        try {
          const url = await uploadPhoto(file);
          onDone(url);
        } catch (e) {
          setPhotoError(e instanceof Error ? e.message : 'The logo did not upload. Try again.');
        } finally {
          setUploading(false);
        }
        return;
      }
      if (removed) onDone('');
      else onClose();
      return;
    }
    if (field === 'city') {
      if (!cityChanged) onDone(initial, initialCityName ?? undefined);
      else if (city.state === 'ok') onDone(city.city.cityId, city.city.cityName);
      return;
    }
    setTouched(true);
    if (!check.ok) return;
    onDone(check.value);
  };

  const serverSays = serverError && value.trim() === serverError.value.trim() ? serverError.message : null;
  const cityError = city.state === 'refused' ? city.message : null;
  const showError = field === 'city'
    ? cityError ?? serverSays
    : ((touched || value !== initial) && !check.ok && check.error) || serverSays;
  const doneDisabled = uploading || saving || (field !== 'avatar_url' && field !== 'city' && !initial && !value.trim())
    || (field === 'city' ? cityChanged && city.state !== 'ok' : field !== 'avatar_url' && !check.ok);

  const describedBy = [HELP[field] ? helpId : null, showError ? errorId : null].filter(Boolean).join(' ') || undefined;

  let body: JSX.Element;
  if (field === 'bio') {
    const n = aboutLength(value);
    body = (
      <>
        <textarea
          id={`${titleId}-input`}
          ref={(el) => { firstRef.current = el; }}
          value={value}
          onChange={(e) => setValue(limitBioInput(e.target.value, initial))}
          rows={6}
          aria-describedby={describedBy}
          aria-invalid={!!showError}
          style={{ ...inputStyle, resize: 'vertical', minHeight: 140 }}
        />
        <p aria-live="polite" style={{ margin: '4px 0 0', fontSize: 12, textAlign: 'right', color: n > BIO_LIMIT ? '#b3261e' : '#6b5f57' }} data-testid="eip-about-counter">
          {n} / {BIO_LIMIT}
        </p>
        {bioTooLong && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#b3261e' }} data-testid="eip-about-reason">{BIO_SHORTEN_REASON}</p>}
      </>
    );
  } else if (field === 'organisation_category') {
    const opts = [...CATEGORY_OPTIONS] as string[];
    if (storedCategory && !opts.includes(storedCategory)) opts.push(storedCategory);
    body = (
      <fieldset style={{ border: 'none', margin: 0, padding: 0 }} aria-describedby={describedBy}>
        <legend className="sr-only">{label}</legend>
        {[...opts, ''].map((o, i) => (
          <label key={o || 'none'} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 16, color: CREAM, cursor: 'pointer' }}>
            <input
              type="radio"
              name={`${titleId}-cat`}
              value={o}
              checked={value === o}
              onChange={() => setValue(o)}
              ref={(el) => { if (i === 0 || value === o) firstRef.current = el; }}
              style={{ width: 20, height: 20, accentColor: GOLD }}
            />
            {o || 'None'}
          </label>
        ))}
      </fieldset>
    );
  } else if (field === 'city') {
    body = (
      <CitySheetBody
        value={value}
        currentName={initialCityName}
        onPick={setValue}
        searchCities={cityLookups.searchCities}
        inputStyle={inputStyle}
        inputRef={(el) => { firstRef.current = el; }}
        describedBy={describedBy}
        labelledBy={titleId}
      />
    );
  } else if (field === 'avatar_url') {
    const shown = preview ?? (removed ? null : initial || null);
    body = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', overflow: 'hidden', background: 'rgba(246,241,234,0.08)', flexShrink: 0 }}>
            {shown && <img src={shown} alt="" loading="eager" width={72} height={72} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className="eip-file" style={{ ...btn, position: 'relative', display: 'inline-flex', alignItems: 'center', background: GOLD, color: INK, border: 'none' }}>
              {shown ? 'Choose a new logo' : 'Choose a logo'}
              <input
                type="file"
                accept={PHOTO_ACCEPT}
                ref={(el) => { firstRef.current = el; }}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setPhotoError(null);
                  setFile(f);
                  setRemoved(false);
                  setPreview(f ? URL.createObjectURL(f) : null);
                }}
                aria-describedby={photoError ? errorId : undefined}
                style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
              />
            </label>
            {(initial || file) && !removed && (
              <button type="button" onClick={() => { setFile(null); setPreview(null); setRemoved(true); }} style={{ ...btn, background: 'none', border: '1px solid #d8d0c8', color: CREAM }}>
                Remove logo
              </button>
            )}
          </div>
        </div>
        <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#6b5f57' }}>JPEG, PNG or WebP. We make it smaller before it uploads.</p>
        {uploading && <p role="status" style={{ margin: '6px 0 0', fontSize: 13, color: GOLD }}>Uploading your logo&hellip;</p>}
        {photoError && <p id={errorId} role="alert" style={{ margin: '6px 0 0', fontSize: 13, color: '#b3261e' }}>{photoError}</p>}
      </>
    );
  } else {
    body = (
      <input
        id={`${titleId}-input`}
        ref={(el) => { firstRef.current = el; }}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void done(); } }}
        placeholder={PLACEHOLDER[field]}
        inputMode={field === 'founded_year' ? 'numeric' : field === 'website' ? 'url' : undefined}
        enterKeyHint="done"
        autoCapitalize={field === 'name' ? 'words' : 'none'}
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={describedBy}
        aria-invalid={!!showError}
        style={inputStyle}
      />
    );
    if (field === 'name') {
      const n = nameLength(value);
      body = (
        <>
          {body}
          <p aria-live="polite" style={{ margin: '4px 0 0', fontSize: 12, textAlign: 'right', color: n > NAME_MAX ? '#b3261e' : '#6b5f57' }} data-testid="eip-name-counter">
            {n} / {NAME_MAX}
          </p>
        </>
      );
    }
  }

  const sheetStyle: CSSProperties = {
    position: 'fixed', left: 0, right: 0, bottom: inset, zIndex: 61,
    maxHeight: height ? Math.max(160, height - 12) : '85vh', overflowY: 'auto', boxSizing: 'border-box',
    // City: a column whose list (flex 1, min-height 0) is the part that scrolls.
    ...(field === 'city' ? { display: 'flex', flexDirection: 'column' as const } : null),
    background: '#fff', color: CREAM, borderRadius: '24px 24px 0 0', boxShadow: '0 -12px 40px rgba(29,10,3,0.18)',
    padding: '10px 20px calc(16px + env(safe-area-inset-bottom))', maxWidth: 560, margin: '0 auto',
  };

  // In document.body (see layers.tsx), so no page ancestor can re-anchor it.
  return inBody(
    <>
      <div aria-hidden="true" data-testid="eip-sheet-overlay" onClick={() => { if (!uploading) onClose(); }} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(20,12,8,0.6)' }} />
      <div ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown} style={sheetStyle} data-testid="eip-sheet" className="pd-sheet">
        <span aria-hidden="true" style={{ display: 'block', width: 40, height: 4, margin: '0 auto 16px', borderRadius: 999, background: '#ddd5ce', flexShrink: 0 }} />
        {progress && <div style={{ marginBottom: 16, flexShrink: 0 }}><Meter done={progress.done} total={progress.total} /></div>}
        <h2 id={titleId} style={{ margin: '0 0 4px', fontSize: 22, lineHeight: '28px', fontWeight: 800, letterSpacing: '-0.02em', color: '#17161a' }}>
          <label htmlFor={field === 'organisation_category' || field === 'avatar_url' || field === 'city' ? undefined : `${titleId}-input`}>{label}</label>
        </h2>
        {HELP[field] && <p id={helpId} style={{ margin: '0 0 14px', fontSize: 14, lineHeight: '19px', color: '#6b5f57' }}>{HELP[field]}</p>}
        {body}
        {showError && <p id={errorId} role="alert" style={{ margin: '6px 0 0', fontSize: 13, color: '#b3261e', flexShrink: 0 }}>{showError}</p>}
        {field === 'city' && city.state === 'refused' && city.retry && (
          <button type="button" onClick={city.retry} style={{ ...btn, alignSelf: 'flex-start', marginTop: 6, background: 'none', border: '1px solid #d8d0c8', color: CREAM, flexShrink: 0 }}>
            Check again
          </button>
        )}
        {field === 'city' && cityChanged && city.state === 'checking' && (
          <p role="status" style={{ margin: '6px 0 0', fontSize: 13, color: '#6b5f57', flexShrink: 0 }}>Checking the city&hellip;</p>
        )}
        {field === 'city' && city.state === 'ok' && (
          <p style={{ margin: '8px 0 0', fontSize: 13, display: 'flex', gap: 4, minWidth: 0, flexShrink: 0 }} data-testid="eip-will-save">
            <span style={{ flexShrink: 0, color: '#6b5f57' }}>We will save:</span>
            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{city.city.cityName}</span>
          </p>
        )}
        {PREVIEW_FIELDS.has(field) && check.ok && check.willSave && (
          <div style={{ marginTop: 8, fontSize: 13 }}>
            <p style={{ margin: 0, display: 'flex', gap: 4, minWidth: 0 }} data-testid="eip-will-save">
              <span style={{ flexShrink: 0, color: '#6b5f57' }}>We will save:</span>
              <span title={check.willSave} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{check.willSave}</span>
            </p>
            {check.hints.map((h) => <p key={h} style={{ margin: '4px 0 0', color: GOLD }} data-testid="eip-hint">{h}</p>)}
            {LINK_FIELDS.has(field) && check.href && (
              <a href={check.href} target="_blank" rel={PUBLIC_LINK_REL} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: GOLD, fontWeight: 700 }}>
                Open the link to check it
              </a>
            )}
          </div>
        )}
        {saveError && <p role="alert" style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 12, background: '#fdeceb', fontSize: 14, lineHeight: '19px', color: '#8c1d18', flexShrink: 0 }}>{saveError}</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 16, flexShrink: 0 }}>
          <button type="button" onClick={() => void done()} disabled={doneDisabled} aria-disabled={doneDisabled} style={{ ...btn, minHeight: 52, borderRadius: 14, fontSize: 16, background: doneDisabled ? '#eee7e0' : GOLD, color: doneDisabled ? '#75685f' : '#fff', border: 'none' }}>
            {uploading ? 'Uploading\u2026' : saving ? 'Saving\u2026' : 'Save'}
          </button>
          <button type="button" onClick={onClose} disabled={uploading} style={{ ...btn, background: 'none', border: 'none', color: '#6b5f57' }}>
            Cancel
          </button>
        </div>
      </div>
    </>,
  );
}
