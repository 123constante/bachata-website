// MOCKUP ONLY: the ten drawn join cards, in the order the owner sees them.
import type { ComponentType } from 'react';
import JoinTicket from './JoinTicket';
import JoinYourPage from './JoinYourPage';
import JoinGoing from './JoinGoing';
import JoinLeadFollow from './JoinLeadFollow';
import JoinThreeSteps from './JoinThreeSteps';
import JoinPoster from './JoinPoster';
import JoinTickList from './JoinTickList';
import JoinSlim from './JoinSlim';
import JoinGlow from './JoinGlow';
import JoinMessage from './JoinMessage';

export type CardProps = { to: string; onClose: () => void };
export const VARIANTS: ReadonlyArray<readonly [name: string, Card: ComponentType<CardProps>]> = [
  ['Ticket', JoinTicket],
  ['Your page', JoinYourPage],
  ['Going', JoinGoing],
  ['Lead or follow', JoinLeadFollow],
  ['Three steps', JoinThreeSteps],
  ['Poster', JoinPoster],
  ['Tick list', JoinTickList],
  ['Slim strip', JoinSlim],
  ['Glow', JoinGlow],
  ['Message', JoinMessage],
];
