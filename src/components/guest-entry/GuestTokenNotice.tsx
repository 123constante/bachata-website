import { Button } from "@/components/ui/button";
import type { GuestTokenRefusal } from "@/lib/guestEntryToken";

const REFUSAL_COPY: Partial<Record<GuestTokenRefusal, string>> = {
  invalid_token: "The token does not match any record. The link may have been mistyped.",
  token_required: "Missing token in the URL.",
  entry_not_found: "We could not find this sign-up. It may already have been removed.",
};

/** The server refused this link: trying again cannot help. */
export function GuestTokenInvalid({ reason }: { reason: GuestTokenRefusal }) {
  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
      <div className="font-medium text-destructive">This link is not valid</div>
      <div className="text-muted-foreground mt-1">
        {REFUSAL_COPY[reason] ?? "Please contact the organiser if you believe this is wrong."}
      </div>
    </div>
  );
}

/** We could not ask the server: says nothing about the link itself. */
export function GuestTokenRetry({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-md border bg-muted/30 p-4 text-sm space-y-3">
      <div>
        <div className="font-medium">We could not open this link just now</div>
        <div className="text-muted-foreground mt-1">Check your connection and try again.</div>
      </div>
      <Button onClick={onRetry} size="lg" className="w-full min-h-[44px]">
        Try again
      </Button>
    </div>
  );
}
