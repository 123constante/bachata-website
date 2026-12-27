// MOCKUP ONLY. A screen answers one database call (/rpc/<name>) with made-up data by registering it here.
// Handler gets the parsed request body and returns the JSON the live call would return. Unregistered /rpc/ calls get null.
// Register at import time in your own screens/<group>/ files (the module loads before the first render).
export const rpcHandlers = new Map<string, (args: unknown) => unknown>();

export function onRpc(name: string, handler: (args: unknown) => unknown): void {
  rpcHandlers.set(name, handler);
}
