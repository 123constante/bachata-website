import { Link } from 'react-router-dom';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { helpRows } from '@/modules/organiser/more/help/helpRows';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * /account/o/more/help (C41), and P3's /you/help: the short list of jobs, each a link into its flow.
 * Weekly layout (owner 2026-12-23). Same rows, links and test ids as before: centred title with
 * "What do you want to do?" as the small line, and each job is a round chip.
 * No './week.css' import here (css order, see week.css).
 */
export default function HelpPage() {
  const { paths, moreTitle } = useOrgSurface();
  return (
    <main className="p3-main" data-testid="org-page-help">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-help">
        <div className="evs-top">
          <Link className="evs-back" to={paths.more} data-testid="org-back">{'\u2039'} {moreTitle}</Link>
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">Help</h1>
            <div className="evs-l2">What do you want to do?</div>
          </div>
        </div>
        <div className="nb-root">
          <div className="nb-chips" data-testid="help-rows">
            {helpRows(paths).map((row) => (
              <Link key={row.id} to={row.to} className="nb-chip wk-go" data-testid={`help-${row.id}`}>{row.label}</Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
