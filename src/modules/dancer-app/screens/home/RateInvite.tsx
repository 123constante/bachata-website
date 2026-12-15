import { Link } from 'react-router-dom';
import { DANCER_TABS } from '../../shell/routes';
import { HOME_QUIET_ENABLED } from './homeQuiet';
import '../nights/rateList.css';
import './rateQuiet.css';

const nightsTab = () => DANCER_TABS.find((t) => t.id === 'nights')?.path ?? '/app';

/** Home invitation to rate events (S4b). The caller decides when it shows. */
const RateInvite = () => {
  if (HOME_QUIET_ENABLED()) {
    return (
      <div className="rl" data-testid="rate-invite">
        <div className="rq">
          <div className="rq-text">
            <h4>Went out lately?</h4>
            <p>Rate the dancing at the events you went to.</p>
          </div>
          <Link className="rq-btn" to={nightsTab()} data-testid="rate-invite-go">Rate an event</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="rl" data-testid="rate-invite">
      <div className="rl-intro">
        <h4>Went out lately?</h4>
        <p>Rate the dancing at the events you went to.</p>
        <Link className="rl-btn rl-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', textDecoration: 'none' }} to={nightsTab()} data-testid="rate-invite-go">Rate an event</Link>
      </div>
    </div>
  );
};

export default RateInvite;
