import type { Drill, WritingPrompt } from "../types";
import { toolkit } from "../content";
import type { Persisted } from "./persist";
import { taughtSet, textAllowed } from "./taught";

export function drillUnlocked(drill: Drill, state: Persisted): boolean {
  const taught = taughtSet(state);
  const blob = [...(drill.bank ?? []), ...(drill.accept ?? []), ...(drill.answer ?? [])].join("\n");
  return taught.grammarIds.includes(drill.grammarId) && textAllowed(blob, taught);
}

export function promptUnlocked(prompt: WritingPrompt, state: Persisted): boolean {
  const taught = taughtSet(state);
  const blob = [prompt.stem ?? "", prompt.model, ...(prompt.bullets ?? [])].join("\n");
  return textAllowed(blob, taught);
}

export function promptChips(prompt: WritingPrompt): string[] {
  return prompt.task === "53" ? toolkit.graph : prompt.task === "54" ? toolkit.essay : toolkit.sentence;
}
