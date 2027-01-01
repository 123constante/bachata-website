import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/modules/organiser/ui';
import { answerMatch, fetchMatchCandidates, type MatchAnswer, type MatchCandidate } from '@/lib/profileMatch';
import { buttonStyle } from '../nights/nightsStyles';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';

const matchCandidatesKey = (userId: string | null | undefined) => ['profile-match-candidates', userId ?? null] as const;

const Photo = ({ c }: { c: MatchCandidate }) => <PersonAvatar photoUrl={c.avatar_url} name={c.name} size={64} />;

const OneCandidate = ({ c, onHide }: { c: MatchCandidate; onHide: () => void }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [thanks, setThanks] = useState(false);
  const send = async (answer: MatchAnswer) => {
    setBusy(true);
    setError(false);
    try {
      await answerMatch(c.id, answer);
      if (answer === 'me') setThanks(true);
      else onHide();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card variant="padded" testId={`match-ask-card-${c.id}`}>
      {thanks ? (
        <p style={{ margin: 0, fontSize: 15 }} data-testid="match-ask-thanks">Thanks. We'll check and link it to you, usually within a day.</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Photo c={c} />
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 18, display: 'block' }}>{c.name}</b>
              {c.city && <span className="da-muted" style={{ fontSize: 15 }}>{c.city}</span>}
            </div>
          </div>
          <button type="button" className="da-tap" disabled={busy} data-testid="match-ask-yes" style={{ ...buttonStyle, border: 0, width: '100%' }} onClick={() => void send('me')}>
            {busy ? 'Saving...' : 'Yes, this is me'}
          </button>
          <button type="button" className="da-tap" disabled={busy} data-testid="match-ask-no" style={{ background: 'none', border: '1px solid var(--da-border)', borderRadius: 12, color: 'var(--da-text)', fontWeight: 700 }} onClick={() => void send('not_me')}>
            {busy ? 'Saving...' : 'No, not me'}
          </button>
          {error && <p role="alert" style={{ margin: 0, fontSize: 15 }} data-testid="match-ask-error">Something went wrong. Try again.</p>}
        </div>
      )}
    </Card>
  );
};

/** Top of the signed-in dancer home. No candidates: renders nothing. */
export const MatchAskCard = ({ onShowing }: { onShowing?: (showing: boolean) => void }) => {
  const uid = useAuth().user?.id;
  const q = useQuery({ queryKey: matchCandidatesKey(uid), queryFn: fetchMatchCandidates, staleTime: 60_000 });
  // "No, not me" hides that card here, so the heading goes with the last one.
  const [gone, setGone] = useState<string[]>([]);
  const list = (q.data ?? []).filter((c) => !gone.includes(c.id));
  const showing = list.length > 0;
  useEffect(() => onShowing?.(showing), [showing, onShowing]);
  if (!showing) return null;
  return (
    <div style={{ display: 'grid', gap: 12, marginBottom: 12 }} data-testid="match-ask">
      <div>
        <h2 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>Is this you?</h2>
        <p className="da-muted" style={{ margin: '4px 0 0', fontSize: 15 }}>The Bachata Calendar team may have made a page for you already.</p>
      </div>
      {list.map((c) => (
        // No refetch after an answer: the card thanks or hides locally; the next visit reads fresh.
        <OneCandidate key={c.id} c={c} onHide={() => setGone((g) => [...g, c.id])} />
      ))}
    </div>
  );
};

export default MatchAskCard;
