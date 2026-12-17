import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMyDancerSummary } from '@/hooks/useMyDancerSummary';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { danceRoleLabel } from '@/lib/auth-otp-routing';
import './setupProfile.css';

export interface YoureInProps {
  /** Clears the marker and goes back to where the person came from (one call). */
  onCarryOn: () => void;
}

/**
 * P491 W3c: the "You're in" poster screen (SPEC screen 4), shown once the setup is
 * complete and until "Carry on". Reads the person's own row; a loading or failed read
 * only leaves the missing part out -- Carry on always works.
 */
export function YoureIn({ onCarryOn }: YoureInProps) {
  const queryClient = useQueryClient();
  // The last save happened a moment ago: ask again rather than show the cached row.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: [MY_DANCER_SUMMARY_ROOT] });
  }, [queryClient]);
  const { data } = useMyDancerSummary();
  const [imgFailed, setImgFailed] = useState(false);
  const [tapped, setTapped] = useState(false);

  const name = data?.firstName ?? null;
  const role = data?.danceRole ? danceRoleLabel(data.danceRole) : null;
  const line = [data?.cityName ?? null, role].filter(Boolean).join(' \u00b7 ');
  const photo = data?.avatarUrl && !imgFailed ? data.avatarUrl : null;

  return (
    <main className="spf" data-testid="youre-in">
      <div className="top" />
      <h1 className="big">You&rsquo;re in! &#127881;</h1>
      <p className="when">Welcome to the bachata scene.</p>
      <div className="ticket">
        <div className="ring">
          {photo ? <img src={photo} alt="" onError={() => setImgFailed(true)} /> : (name ?? '').charAt(0).toUpperCase() || <>&#128075;</>}
        </div>
        {name && <b>{name}</b>}
        {line && <p className="when">{line}</p>}
        <div className="tear" />
        <p className="kick">Your dancer profile</p>
      </div>
      <div className="sp" />
      <button
        type="button"
        className="go"
        disabled={tapped}
        onClick={() => {
          if (tapped) return;
          setTapped(true);
          onCarryOn();
        }}
      >
        Carry on
      </button>
    </main>
  );
}
