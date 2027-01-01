// The one "Your photo" screen, for teachers and DJs. Shows only what it is given.
import { Camera, Square, SquareCheck } from 'lucide-react';
import { Face, Quiet } from '@/modules/areas/shared/look/parts';
import { RowEditor, type RowEditorProps } from './RowEditor';
import { One } from './parts';

export type PhotoProblem = 'badphoto' | 'manyfaces' | 'uploadfail';
const PROBLEM: Record<PhotoProblem, string> = {
  badphoto: 'We can\u2019t see a real face. Choose a clear photo of you.',
  manyfaces: 'We found more than one person. Choose a photo of just you.',
  uploadfail: 'Photo upload failed. Check your connection and try again.',
};

export interface YourPhotoProps extends Omit<RowEditorProps, 'title' | 'children' | 'help'> {
  name: string;
  photo?: string;
  uploading: boolean;
  problem: PhotoProblem | null;
  couple: boolean;
  onCouple: () => void;
  onChoose: () => void;
  onMessage: () => void;
}

export function YourPhoto(p: YourPhotoProps) {
  const has = !!p.photo;
  return (
    <RowEditor title="Photo" saveLabel={p.saveLabel} saveDisabled={p.saveDisabled} saveError={p.saveError} onSave={p.onSave} onBack={p.onBack} help2={p.help2}>
      <One full={has} icon={has ? <Face photo={p.photo} name={p.name} /> : <Camera size={40} />} big={has ? 'Looking good' : 'Add a photo of your face'} line="A clear photo of your face." />
      <div style={{ textAlign: 'center' }}>
        <button type="button" className="th-chip" style={{ minHeight: 44, padding: '0 18px', borderRadius: 999, fontWeight: 700 }} onClick={p.onChoose} disabled={p.uploading} data-testid="choose">{p.uploading ? 'Uploading\u2026' : has ? 'Change photo' : 'Add a photo'}</button>
      </div>
      {p.problem ? <p role="alert" style={{ color: 'var(--bad)', fontWeight: 700 }}>{p.couple && p.problem === 'manyfaces' ? 'Only the two of you, please. Choose another photo.' : PROBLEM[p.problem]}</p> : null}
      {p.problem === 'manyfaces' ? (
        <button type="button" aria-pressed={p.couple} onClick={p.onCouple} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontWeight: 700 }}>{p.couple ? <SquareCheck size={22} aria-hidden="true" /> : <Square size={22} aria-hidden="true" />}We are a couple act</button>
      ) : null}
      {p.problem && p.problem !== 'uploadfail' ? <Quiet center onClick={p.onMessage}>Message us</Quiet> : null}
    </RowEditor>
  );
}
