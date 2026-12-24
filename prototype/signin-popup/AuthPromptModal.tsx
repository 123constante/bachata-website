// Prototype only: stands where the real popup stands on the event page, so the real "I'm going" button opens the new box.
import { Flow } from './Flow';

export function AuthPromptModal(p: { open: boolean; onOpenChange(o: boolean): void; title?: string }) {
  if (!p.open) return null;
  return <Flow open onClose={() => p.onOpenChange(false)} title="Say you’re going" reason="Your first name shows on the nights you’re going to." />;
}
