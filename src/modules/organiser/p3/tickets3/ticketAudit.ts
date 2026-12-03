import { db } from '../../tickets/ticketsApi';

export type AuditAction = 'ticket_create' | 'ticket_edit' | 'ticket_price' | 'ticket_status';

/**
 * One ticket_audit_write_v1 row after a ticket write that went through. BEST EFFORT: never throws, never blocks a
 * save; a failure only warns with the error code (no ids, no names). The server decides who acted (acted_as).
 * Callers pass ids and numbers only: the server refuses free text.
 */
export async function auditTicketWrite(a: { seriesId: string; ticketTypeId: string | null; action: AuditAction; detail?: Record<string, number | boolean | null | string> }): Promise<void> {
  try {
    const { error } = await db().rpc('ticket_audit_write_v1', {
      p_series: a.seriesId, p_ticket_type: a.ticketTypeId, p_order: null, p_action: a.action, p_detail: a.detail ?? {},
    });
    if (error) console.warn('ticket audit not written', (error as { code?: string }).code ?? 'error');
  } catch (e) {
    console.warn('ticket audit not written', (e as { code?: string } | null)?.code ?? 'error');
  }
}
