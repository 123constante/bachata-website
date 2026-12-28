// MOCKUP ONLY. The REAL WeekShell, with the "For X" line above its children while an admin creates for someone.
// Every other screen has no ForContext and gets the real frame unchanged.
import { useContext, type ComponentProps } from 'react';
import { WeekShell as Real } from '../../../../src/modules/organiser/p3/v2/WeekShell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { ForContext } from './forStore';
import { ForLine } from './WhoIsItFor';

export function WeekShell(props: ComponentProps<typeof Real>) {
  const forPage = useContext(ForContext);
  if (!forPage) return <Real {...props} />;
  // Back from the kind step goes to "Who is it for?", not out to My events.
  const toWho = props.title === 'What kind of night?' && props.backTestId === 'org-back' && props.back === 'Cancel';
  return (
    <Real {...props} {...(toWho ? { back: 'Back', to: P3_PATHS.create } : {})}>
      <ForLine forPage={forPage} />
      {props.children}
    </Real>
  );
}
