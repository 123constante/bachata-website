import { useState } from 'react';
import { Link } from 'react-router-dom';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { emitProfileView } from '@/lib/profileViewEmit';
import { NationalityFlag } from '@/components/people/NationalityFlag';
import type { PersonBadge } from '@/modules/person-page/badges';
import type { TeamList, TeamPerson } from './organiserTeam';
import { RetryButton } from './RetryButton';
import { teamPersonLink, type BadgesState } from './teamPersonLink';

/**
 * The team (read side): the buildOrganiserTeam() answer as one centred row that
 * wraps -- no role labels, each person links to their own page (or is shown, not
 * tappable, when there is no page), nothing when the list is empty. A failed read
 * is one error line with a retry, never "no team".
 *
 * Each circle carries the person's nationality flag, and the link is ROLE-AWARE --
 * the people-badges mapping picks the page (DJ, dancer, or teacher while teacher
 * pages are open) and the profile view is typed by that page. While the badges
 * read loads or after it failed, a person with a dancer page keeps that link
 * (typed dancer); once it answered with no row, there is no link.
 *
 * P2: everyone shows (no "+N more"); the list comes from organiser_public_team_v1
 * in the RPC's order (teamFromPublicRows). Look: organiserPhoneLook.css.
 */
const CIRCLE = 64;
function Face({ p, nationalityCode }: { p: TeamPerson; nationalityCode: string | null }) {
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <span className="org-t-face">
      <span className="org-t-photo">
        <span className="org-t-img">
          {p.avatarUrl && !imgFailed ? (
            <img src={optimizedImageUrl(p.avatarUrl, srcWidthFor(CIRCLE))} alt="" width={CIRCLE} height={CIRCLE} loading="lazy" onError={() => setImgFailed(true)} />
          ) : (
            <span aria-hidden="true">{p.initials}</span>
          )}
        </span>
        <NationalityFlag code={nationalityCode} size={CIRCLE} />
      </span>
      <span data-team-name className="org-t-name">{p.name}</span>
    </span>
  );
}

export function OrganiserTeamSection({ team, failed, ownEmptyHref = null, retrying = false, onRetry, nationality, badges, badgesState }: {
  team: TeamList;
  failed: boolean;
  /** Set only when the viewer runs this page: an empty team then says so and links to Team. Visitors get null and see nothing. */
  ownEmptyHref?: string | null;
  /** The team refetch is running: Try again shows its pending state. */
  retrying?: boolean;
  onRetry: () => void;
  /** personId -> nationality code (dancer_profiles.nationality). */
  nationality: ReadonlyMap<string, string | null>;
  badges: ReadonlyMap<string, PersonBadge>;
  badgesState: BadgesState;
}) {
  if (failed && team.mode === 'empty') {
    return (
      <section data-testid="org-feed-error-team">
        <h2 className="org-title">The team</h2>
        <div className="org-fail" role="status">
          <p>Couldn&rsquo;t load the team.</p>
          <RetryButton onRetry={onRetry} pending={retrying} />
        </div>
      </section>
    );
  }
  if (team.mode === 'empty') {
    if (!ownEmptyHref) return null;
    return (
      <section data-testid="org-team-own-empty">
        <h2 className="org-title">The team</h2>
        <p style={{ padding: '0 24px', textAlign: 'center', color: 'rgba(246,241,234,0.75)' }}>
          Your Team is empty. <Link to={ownEmptyHref} className="underline" style={{ color: '#F6F1EA' }}>Add people in Team.</Link>
        </p>
      </section>
    );
  }
  return (
    <section data-testid="org-team">
      <h2 className="org-title">The team</h2>
      <ul className="org-t-list">
        {team.people.map((p) => {
          const link = teamPersonLink(p, badges.get(p.personId), badgesState);
          const face = <Face p={p} nationalityCode={nationality.get(p.personId) ?? null} />;
          return (
            <li key={p.personId} data-team-person={p.personId} className="org-t-item">
              {link ? (
                <Link
                  to={link.href}
                  onClick={() => emitProfileView({ personId: link.personId, profileType: link.profileType, context: 'organiser:team' })}
                >
                  {face}
                </Link>
              ) : (
                face
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
