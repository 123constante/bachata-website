import { Card } from '@/modules/organiser/ui/Card';
import { askedOn, declinedNextLine } from '@/modules/organiser/home/onboarding/onboardingModel';
import { askAgainFrom } from '../accessRequestModel';
import type { MyAccessRequest } from '../selfServeApi';

/** The answer to a declined access request (from declinedRequests). Nothing declined: nothing on screen. */
export function DeclinedRequestsCard({ declined }: { declined: readonly MyAccessRequest[] }) {
  if (declined.length === 0) return null;
  return (
    <Card label="Request declined" testId="onboarding-declined">
      {declined.map((r) => (
        <div key={r.requestId} className="px-[16px] py-[12px]" data-testid="onboarding-declined-row">
          <p className="text-[15px] text-[var(--fg)]">
            {r.organiserName ?? 'An organiser'} said no on {askedOn(r.resolvedAt ?? r.createdAt)}.
          </p>
          {r.decisionNote ? (
            <p className="text-[13px] text-[var(--mut)]">Their note: &ldquo;{r.decisionNote}&rdquo;</p>
          ) : null}
          <p className="text-[13px] text-[var(--mut)]" data-testid="declined-ask-again">
            {declinedNextLine(askAgainFrom(r.resolvedAt, r.createdAt))}
          </p>
        </div>
      ))}
    </Card>
  );
}
