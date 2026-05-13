export type Who = "llm" | "you";

export interface ScheduleStep {
  who: Who;
  judged: boolean; // true for user-follow lines that get rhyme-judged
}

export interface PoemLine {
  who: Who;
  text: string;
  score?: number;
  label?: string;
  comment?: string;
}

export interface GameSettings {
  provider: string;
  model: string;
  apiKey: string;
  couplets: number;
  theme: string;
  secondsPerLine: number;
  speedUp: boolean;
}

// Couplet pattern: LLM-led couplets alternate with user-led ones.
//   couplet 1 (i=0, LLM-leads):  L, U*   (* = judged)
//   couplet 2 (i=1, user-leads): U, L
//   couplet 3 (i=2, LLM-leads):  L, U*
//   ...
export function buildSchedule(numCouplets: number): ScheduleStep[] {
  const out: ScheduleStep[] = [];
  for (let i = 0; i < numCouplets; i++) {
    const llmLeads = i % 2 === 0;
    if (llmLeads) {
      out.push({ who: "llm", judged: false });
      out.push({ who: "you", judged: true });
    } else {
      out.push({ who: "you", judged: false });
      out.push({ who: "llm", judged: false });
    }
  }
  return out;
}

export function maxRhymeScore(numCouplets: number): number {
  return 3 * Math.ceil(numCouplets / 2);
}

export function blurbFor(score: number, max: number): string {
  if (max === 0) return "A short, mysterious poem.";
  const ratio = score / max;
  if (ratio >= 0.95) return "A rhymesmith of the highest order.";
  if (ratio >= 0.75) return "Sharp couplets — well played.";
  if (ratio >= 0.5) return "Some lovely lines in there.";
  if (ratio > 0) return "A noble attempt at the form.";
  return "Free verse, perhaps?";
}
