// The one reading of a guest-entry token reply (/erase/:token and /export/:token, B76):
// did the server refuse the link, or could we not ask? Only a known answer from the
// server means the link is dead; anything else can be tried again.

const REFUSALS = ["token_required", "invalid_token", "token_consumed", "entry_not_found", "entry_already_removed"] as const;
export type GuestTokenRefusal = (typeof REFUSALS)[number];

export type GuestTokenReply =
  | { kind: "ok"; payload: Record<string, unknown> }
  | { kind: "refused"; reason: GuestTokenRefusal }
  | { kind: "retry" };

/** Postgres "invalid input syntax": the token in the address is not a uuid, so no retry can help. */
const NOT_A_UUID = "22P02";

type RpcReply = { data: unknown; error: { code?: string } | null };

export const readGuestTokenReply = async (call: () => PromiseLike<RpcReply>): Promise<GuestTokenReply> => {
  try {
    const { data, error } = await call();
    if (error) return error.code === NOT_A_UUID ? { kind: "refused", reason: "invalid_token" } : { kind: "retry" };
    const payload = (data ?? {}) as Record<string, unknown>;
    if (payload.ok === true) return { kind: "ok", payload };
    const reason = REFUSALS.find((r) => r === payload.reason);
    return reason ? { kind: "refused", reason } : { kind: "retry" };
  } catch {
    return { kind: "retry" };
  }
};
