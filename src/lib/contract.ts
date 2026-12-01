import type { Pact } from "../shared/types";

export const NOT_MEDICAL_ADVICE =
  "Not medical advice. Talk to a doctor or occupational health (työterveys) about anything health-related.";

type ContractInput = Pick<Pact, "lengthDays" | "mode" | "name" | "ruleText" | "returns">;

function joinReturns(texts: string[]): string {
  if (texts.length <= 1) return texts[0] ?? "";
  return `${texts.slice(0, -1).join(", ")} and ${texts[texts.length - 1]}`;
}

/** The contract sentence (D-013). Pure. */
export function contractSentence(p: ContractInput): string {
  const effort = p.mode === "abstain" ? `no ${p.name}` : p.ruleText;
  const listed = p.returns.slice(0, 3);
  const returns = listed.length > 0 ? joinReturns(listed.map((r) => r.text)) : "the returns I write down as I go";
  const day = listed.length > 0 ? Math.min(p.lengthDays, Math.max(...listed.map((r) => r.windowEndDay))) : p.lengthDays;
  return `I put in ${p.lengthDays} days of ${effort} and lock this in. In return I expect ${returns} by day ${day}.`;
}
