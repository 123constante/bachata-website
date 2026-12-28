/**
 * True only when the server says THIS function is not there yet (old database): the caller takes the fallback path.
 * A missing column or table, or another function missing inside it, is a real failure and must not look like "not there yet".
 */
export const isFunctionMissing = (message: string, fn: string): boolean =>
  /PGRST202/i.test(message) ||
  (message.toLowerCase().includes(fn.toLowerCase()) && /could not find the function|function \S+?\(.*\) does not exist/i.test(message));
