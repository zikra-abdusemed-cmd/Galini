import type { ChatMessage } from "@/types/chat";

/**
 * Decides which incoming messages should be auto-translated, and records state
 * so no message is ever sent to the provider twice in a session.
 *
 * - `seen` marks every rendered message id, even while auto-translation is off,
 *   so enabling it later never fans out requests for already-loaded history.
 * - `requested` dedups on `messageId:targetLanguage` against rerenders and
 *   repeated real-time events.
 * - Outgoing (`from_me`) and optimistic/unsent (`local`) messages are skipped.
 *
 * The sets are mutated in place; they live for the mounted conversation only.
 */
export function planAutoTranslations(
  items: ChatMessage[],
  seen: Set<string>,
  requested: Set<string>,
  enabled: boolean,
  target: string,
): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of items) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    if (!enabled || m.from_me || m.local) continue;
    const key = `${m.id}:${target}`;
    if (requested.has(key)) continue;
    requested.add(key);
    out.push(m);
  }
  return out;
}
