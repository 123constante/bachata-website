// MOCKUP ONLY: the real ticket helpers, with the two network calls made up.
import { TICKET_TYPES } from './data';

export * from '../../src/modules/tickets/ticketCheckoutApi';
export const fetchPublicTicketTypes = async () => TICKET_TYPES;
export const postTicketCheckout = () => new Promise<never>(() => undefined);
