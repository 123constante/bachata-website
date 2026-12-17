// Several emails C3b: the Keep, Joining / failed and Refused screens (mockup v4 screens 11 to 13).
// Rendered inside AddEmail's full-screen Dialog.Content; no server calls here.
import * as Dialog from "@radix-ui/react-dialog";
import { dancerMessageUsUrl } from "@/lib/contactLinks";
import { usedLabel, type JoinAccount } from "@/lib/signinEmails";

const OK_FG = "#8fe0b0";
const OK_BG = "#1f3a2a";
const CARD = "flex flex-col gap-[8px] rounded-[16px] border border-[var(--line)] bg-[var(--card)] p-[16px]";
const H2 = "text-[15px] font-semibold leading-[1.4] tracking-normal text-[var(--fg)]";
const NOTE = "text-[13px] leading-[1.4] text-[var(--mut)]";
const SOLID =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] border-0 bg-[var(--btn)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";
const OUTLINE =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] border border-[var(--line)] bg-transparent px-[16px] text-[14px] font-semibold text-[var(--fg)]";
const ROW = "flex min-h-[53px] items-center justify-between gap-[8px] border-t border-[var(--line)] pt-[8px]";

export type JoinScreenKind = "keep" | "joining" | "failed" | "refused";

type Props = {
  kind: JoinScreenKind;
  accounts: JoinAccount[];
  /** Same order as the two accounts: [mine, other]. */
  masks: [string, string];
  onJoin: () => void;
  onClose: () => void;
};

function AccountRow({ a, mask, badge }: { a: JoinAccount | undefined; mask: string; badge: boolean }) {
  const used = usedLabel(a?.lastUsedAt ?? null);
  const name = a?.displayName ?? mask;
  const sub = a?.displayName ? [mask, used].filter(Boolean).join(" \u00b7 ") : used;
  return (
    <div className={ROW}>
      <div className="min-w-0">
        <p className="truncate text-[15px] leading-[1.4] text-[var(--fg)]">{name}</p>
        {sub && <p className={NOTE}>{sub}</p>}
      </div>
      {badge && (
        <span className="shrink-0 whitespace-nowrap rounded-[8px] px-[8px] py-[2px] text-[11px] font-semibold" style={{ backgroundColor: OK_BG, color: OK_FG }}>
          Keep
        </span>
      )}
    </div>
  );
}

export default function JoinScreen({ kind, accounts, masks, onJoin, onClose }: Props) {
  const me = accounts.find((a) => a.isMe);
  const other = accounts.find((a) => !a.isMe);
  const keptMe = me?.kept === true;
  return (
    <>
      <button type="button" onClick={onClose} className="-my-[13px] min-h-[44px] self-start border-0 bg-transparent p-0 text-[13px] text-[var(--mut)]">
        &#8249; Bachata Calendar
      </button>
      <Dialog.Title asChild>
        <h1 className="text-[28px] font-extrabold leading-[34px]">Join your two profiles</h1>
      </Dialog.Title>

      {kind === "keep" && (
        <>
          <section className={CARD}>
            <h2 className={H2}>We keep this one</h2>
            <AccountRow a={keptMe ? me : other} mask={keptMe ? masks[0] : masks[1]} badge />
          </section>
          <section className={CARD}>
            <h2 className={H2}>This one is closed</h2>
            <AccountRow a={keptMe ? other : me} mask={keptMe ? masks[1] : masks[0]} badge={false} />
          </section>
          <section className={CARD}>
            <h2 className={H2}>What happens</h2>
            <p className="text-[15px] leading-[1.4]">Tickets, follows and bookings move to the one we keep.</p>
            <p className="text-[15px] leading-[1.4]">Empty details are filled from the other one.</p>
            <p className="text-[15px] leading-[1.4]">Both emails sign in to it.</p>
            <p className={NOTE}>Removing an email later doesn&rsquo;t move things back.</p>
          </section>
          <button type="button" className={SOLID} onClick={onJoin}>Join my profiles</button>
          <button type="button" className={OUTLINE} onClick={onClose}>Not now</button>
        </>
      )}

      {kind === "joining" && (
        <section className={CARD} aria-busy="true">
          <h2 className={H2}>Joining&hellip;</h2>
          <div className="h-[14px] w-[80%] rounded-[12px] bg-[var(--card2)]" />
          <div className="h-[14px] w-[55%] rounded-[12px] bg-[var(--card2)]" />
          <button type="button" className={SOLID} disabled>Joining&hellip;</button>
          <p className={NOTE}>Please keep this page open.</p>
        </section>
      )}

      {kind === "failed" && (
        <section className={CARD}>
          <p role="alert" className="text-[13px] leading-[1.4] text-[var(--danger)]">
            We couldn&rsquo;t join them. Nothing changed. Both accounts work as before.
          </p>
          <button type="button" className={SOLID} onClick={onJoin}>Try again</button>
          <button type="button" className={OUTLINE} onClick={onClose}>Not now</button>
        </section>
      )}

      {kind === "refused" && (
        <section className={CARD}>
          <h2 className={H2}>We can&rsquo;t join these here</h2>
          <p className="text-[15px] leading-[1.4]">Both accounts sell tickets or manage events, so we check them by hand. Nothing changed.</p>
          <a
            href={dancerMessageUsUrl("Hi! I want to join my two Bachata Calendar accounts.")}
            target="_blank"
            rel="noopener noreferrer"
            className={SOLID}
          >
            Message us and we will sort it
          </a>
          <button type="button" className={OUTLINE} onClick={onClose}>Back to settings</button>
        </section>
      )}
    </>
  );
}
