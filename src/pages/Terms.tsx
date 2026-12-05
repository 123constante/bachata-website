import { Link } from 'react-router-dom';
import { useSeo } from '@/lib/seo';
import { LegalShell, Section } from '@/pages/legal/LegalShell';

// Date shown as "Last updated". Wording-only: deliberately NOT TERMS_VERSION, which drives terms re-acceptance.
const TERMS_PAGE_DATE = '2026-12-05';

export const TERMS_SEO = {
  title: 'Terms of use',
  description: 'The rules for using Bachata Calendar, the UK bachata community calendar.',
  noindex: false,
};

const Terms = () => {
  useSeo(TERMS_SEO);
  return (
    <LegalShell routeId="terms" title="Terms of use" updated={TERMS_PAGE_DATE}>
      <Section title="What this site is">
        <p>
          Bachata Calendar is a community calendar for bachata parties, classes and festivals in the UK. We list events
          and let dancers make a simple profile. We do not run the events.
        </p>
      </Section>

      <Section title="Accounts">
        <ul className="list-disc space-y-1 pl-5">
          <li>One person, one account. Do not share your sign-in.</li>
          <li>Keep your details accurate and up to date.</li>
          <li>
            You must have a clear photo of your own face and your real first name on your profile, so that everyone in
            the community knows who they are connecting with. This is a condition of having an account and of winning
            any raffle. If you win, your first name and photo are shown publicly on this website and shared with the
            organiser, including as a QR code. We may disqualify a raffle entry and draw another winner, or hide an
            account, if this is not met.
          </li>
        </ul>
      </Section>

      <Section title="Acceptable use">
        <ul className="list-disc space-y-1 pl-5">
          <li>No harassment, hate or threats.</li>
          <li>No pretending to be someone else.</li>
          <li>No spam, adverts or links in places meant for people.</li>
          <li>No uploading anything you do not have the right to share.</li>
        </ul>
      </Section>

      <Section title="Events and organisers">
        <p>
          Organisers are responsible for their own events and for the details they list. We cannot guarantee that an
          event happens as listed (time, place, price or line-up can change). Check with the organiser before you travel.
        </p>
      </Section>

      <Section title="Removing content and accounts">
        <p>
          We can remove content, hide a profile or close an account that breaks these rules. You can delete your own
          account any time in Account settings. It is hidden at once, and signing in again within 30 days restores it.
          To have your data permanently erased, ask us; see the Privacy page.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          We may change these terms. The date above shows the latest version. If a change matters, we will ask you to
          accept it again. How we handle your data is in the <Link to="/privacy" className="underline">Privacy page</Link>.
        </p>
      </Section>
    </LegalShell>
  );
};

export default Terms;
