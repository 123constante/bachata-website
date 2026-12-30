import type { TonightMeet } from './meetApi';
import { lookingCount } from './meetApi';

export const AnonFace = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="16" r="7" fill="#8fa0c4" /><ellipse cx="20" cy="38" rx="13" ry="11" fill="#8fa0c4" /></svg>
);

type Props = { partner: TonightMeet['partner']; city: string; onSeeWho: () => void; onSayLooking: () => void };

/** How many dancers want a partner. Faces only for someone who is looking too (the server sends none otherwise). */
const PartnerBox = ({ partner, city, onSeeWho, onSayLooking }: Props) => (
  <section className="pb" data-testid="tonight-partner-box">
    <h2>Find a Dance Partner</h2>
    {partner.count > 0 ? (
      <>
        <div className="fgrid" aria-hidden="true">
          {Array.from({ length: Math.min(partner.count, 5) }, (_, i) => {
            const src = partner.meLooking ? partner.faces[i] : null;
            return <span key={i} className="fc ph">{src ? <img src={src} alt="" width={40} height={40} loading="lazy" /> : <AnonFace />}</span>;
          })}
        </div>
        <p className="pc" data-testid="tonight-partner-count">{lookingCount(partner.count, city)}</p>
        <button type="button" className="btn" onClick={onSeeWho} data-testid="tonight-see-who">See who</button>
      </>
    ) : partner.meLooking ? (
      <p className="pc">Nobody to show in {city} yet. You are saved as looking.</p>
    ) : (
      <>
        <span className="you" aria-hidden="true">You?</span>
        <p className="pc">Be the first face dancers in {city} see here. Other dancers will see you.</p>
        <button type="button" className="btn" onClick={onSayLooking} data-testid="tonight-say-looking">Say you are looking</button>
      </>
    )}
  </section>
);

export default PartnerBox;
