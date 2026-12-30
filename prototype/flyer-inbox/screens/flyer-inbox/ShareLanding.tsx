// Where an Android share lands. Shows only: what happened to the pictures, and what to do next.
import { flyerArt } from './data';

type Copy = { title: string; body: string; pictures: number; action?: string; next?: string };

const COPY: Record<string, Copy> = {
  saved: { title: 'Saved, reading', body: 'Your flyer is in the inbox. It takes about a minute to read.', pictures: 1, next: 'inbox' },
  many: { title: '10 saved, reading', body: 'One card each. You can share up to 10 pictures at a time.', pictures: 10, next: 'inbox' },
  link: { title: 'Send a screenshot', body: 'Only a link arrived, and we cannot read a picture from it. Take a screenshot of the flyer and share that.', pictures: 0 },
  signedout: { title: 'Sign in to finish', body: 'Your flyer is held on this phone. Sign in and it uploads.', pictures: 1, action: 'Sign in' },
  offline: { title: 'No signal', body: 'Your flyer is held on this phone. It sends when you are back online.', pictures: 1 },
  failed: { title: 'That did not send', body: 'Your flyer is still on this phone.', pictures: 1, action: 'Try again' },
  already: { title: 'Already here', body: 'You have shared this flyer before, so there is no second card.', pictures: 1, next: 'card-art' },
};

export default function ShareLanding({ kind }: { kind: string }) {
  const copy = COPY[kind];
  return (
    <div className="p3-stack">
      <h1 className="p3-name">{copy.title}</h1>
      <div className="p3-card p3-stack-s">
        <p className="p3-row-s">{copy.body}</p>
        {copy.pictures > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: copy.pictures > 1 ? 'repeat(5, 1fr)' : '120px', gap: 8 }}>
            {Array.from({ length: copy.pictures }, (_, i) => (
              <img key={i} src={flyerArt('EXAMPLE', (i * 47) % 360)} alt={`Flyer ${i + 1}`} style={{ width: '100%', borderRadius: 8 }} />
            ))}
          </div>
        )}
      </div>
      {copy.action && <a className="p3-btn p3-btn-link" href="#share-saved">{copy.action}</a>}
      {copy.next && <a className="p3-btn p3-btn-link" href={`#${copy.next}`}>{kind === 'already' ? 'Open the card' : 'Open the inbox'}</a>}
      {!copy.next && !copy.action && <a className="p3-link" href="#inbox">Open the inbox</a>}
    </div>
  );
}
