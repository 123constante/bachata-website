// MOCKUP ONLY, and the NEW part that moves into src unchanged once built. Presentational: words and link come in as props.
// The dark bar above the real editor: "ADMIN" + whose event, and a link back to the admin list.
export function AdminBar({ words, backHref }: { words: string; backHref: string }) {
  return (
    <div className="ap-admin-bar" data-testid="ap-admin-bar" role="region" aria-label="Admin">
      <span className="ap-admin-tag">ADMIN</span>
      <span className="ap-admin-words">{words}</span>
      <a className="ap-admin-back" href={backHref} data-testid="ap-admin-back">Back to admin</a>
    </div>
  );
}
