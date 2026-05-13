import type { PoemLine } from "./game";

interface CallOpts {
  model: string;
  apiKey: string;
  system: string;
  user: string;
  jsonMode?: boolean;
  temperature?: number;
}

export async function callLLM(opts: CallOpts): Promise<string> {
  const res = await fetch("/api/llm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: opts.model,
      api_key: opts.apiKey,
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
      json: opts.jsonMode ?? false,
      temperature: opts.temperature ?? 0.9,
    }),
  });
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok || data.error) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return String(data.content ?? "");
}

export function cleanLine(raw: string): string {
  if (!raw) return "";
  let line = raw.split("\n").map((s) => s.trim()).filter(Boolean)[0] || "";
  line = line.replace(/^["'“‘]+|["'”’]+$/g, "");
  line = line.replace(/^[-*\d.)\s]+/, "").trim();
  return line;
}

function poemAsText(lines: PoemLine[]): string {
  return lines.map((l) => l.text).join("\n");
}

function poemNumbered(lines: PoemLine[]): string {
  return lines.map((l, i) => `${i + 1}. ${l.text}`).join("\n");
}

// ----------------------------------------------------------------- compose

export interface ComposeLeadArgs {
  model: string;
  apiKey: string;
  lines: PoemLine[];
  theme: string;
}

export async function composeLead(args: ComposeLeadArgs): Promise<string> {
  const themeBit = args.theme ? `Theme: ${args.theme}.` : "";
  const system = [
    "You are playing a friendly rhyming-poetry game with a human.",
    "Write ONE line of poetry — 6 to 10 words.",
    "Aim for a strong, easily-rhymable ending word.",
    "Do not add quotes, commentary, line numbers, or markdown. Output the bare line only.",
    themeBit,
  ]
    .filter(Boolean)
    .join(" ");
  const user = [
    "Poem so far:",
    poemAsText(args.lines) || "(empty — write the opening line.)",
    "",
    "Write the next line. It starts a new couplet, so it can rhyme freely.",
  ].join("\n");
  const raw = await callLLM({
    model: args.model,
    apiKey: args.apiKey,
    system,
    user,
    temperature: 0.95,
  });
  return cleanLine(raw);
}

export interface ComposeFollowArgs {
  model: string;
  apiKey: string;
  lines: PoemLine[];
  lineToRhymeWith: string;
  theme: string;
}

export async function composeFollow(args: ComposeFollowArgs): Promise<string> {
  const themeBit = args.theme ? `Theme: ${args.theme}.` : "";
  const system = [
    "You are playing a friendly rhyming-poetry game with a human.",
    "Write ONE line of poetry — 6 to 10 words — that RHYMES with the user's previous line.",
    "Match its meter as closely as you can.",
    "Do not add quotes, commentary, line numbers, or markdown. Output the bare line only.",
    themeBit,
  ]
    .filter(Boolean)
    .join(" ");
  const user = [
    "Poem so far:",
    poemAsText(args.lines) || "(empty)",
    "",
    `The user's last line was: "${args.lineToRhymeWith}"`,
    "Write a single line that rhymes with it.",
  ].join("\n");
  const raw = await callLLM({
    model: args.model,
    apiKey: args.apiKey,
    system,
    user,
    temperature: 0.95,
  });
  return cleanLine(raw);
}

// ----------------------------------------------------------------- judge

export interface RhymeJudgement {
  score: number; // 0..3
  label: string;
  comment: string;
}

export async function judgeRhyme(args: {
  model: string;
  apiKey: string;
  llmLine: string;
  userLine: string;
}): Promise<RhymeJudgement> {
  const system = [
    "You are a friendly poetry judge.",
    "Given two lines, judge whether the SECOND rhymes with the FIRST, and how well its meter matches.",
    'Reply ONLY as JSON: {"score": 0|1|2|3, "label": "perfect|slant|near|none", "comment": "<one playful sentence, ≤ 90 chars>"}.',
    "Scoring: 3 = perfect rhyme AND meter feels right; 2 = perfect rhyme with shaky meter OR strong slant rhyme with good meter; 1 = slant/near rhyme only; 0 = no real rhyme.",
  ].join(" ");
  const user = `Line A: "${args.llmLine}"\nLine B: "${args.userLine}"`;
  const raw = await callLLM({
    model: args.model,
    apiKey: args.apiKey,
    system,
    user,
    jsonMode: true,
    temperature: 0.3,
  });
  try {
    const p = JSON.parse(raw);
    return {
      score: Math.max(0, Math.min(3, parseInt(String(p.score), 10) || 0)),
      label: String(p.label || "").slice(0, 20),
      comment: String(p.comment || "").slice(0, 140),
    };
  } catch {
    return { score: 0, label: "?", comment: "Judge couldn't parse that one." };
  }
}

// ----------------------------------------------------------------- coherence

export interface CoherenceEval {
  score: number; // 0..10
  label: string;
  comment: string;
}

export async function judgeCoherence(args: {
  model: string;
  apiKey: string;
  lines: PoemLine[];
}): Promise<CoherenceEval> {
  const system = [
    "You are a friendly poetry critic.",
    "The poem below was composed line-by-line as a back-and-forth between an AI and a human.",
    "Judge the WHOLE poem on coherence and meaning — does it tell a story, hold imagery, feel like a piece?",
    "Per-line rhyme is scored elsewhere; do NOT score rhyme here.",
    'Reply ONLY as JSON: {"score": <0-10>, "label": "<one word, e.g. coherent|fragmented|surreal>", "comment": "<1-2 sentences, ≤ 200 chars>"}.',
  ].join(" ");
  const user = `Here is the completed poem:\n${poemNumbered(args.lines)}`;
  const raw = await callLLM({
    model: args.model,
    apiKey: args.apiKey,
    system,
    user,
    jsonMode: true,
    temperature: 0.3,
  });
  try {
    const p = JSON.parse(raw);
    return {
      score: Math.max(0, Math.min(10, parseInt(String(p.score), 10) || 0)),
      label: String(p.label || "").slice(0, 24),
      comment: String(p.comment || "").slice(0, 260),
    };
  } catch {
    return { score: 0, label: "?", comment: "Critic couldn't parse the verdict." };
  }
}

// ----------------------------------------------------------------- improve

export interface ImproveTip {
  line: number | null; // 1-indexed line number, or null for general
  tip: string;
}

export async function improvePoem(args: {
  model: string;
  apiKey: string;
  lines: PoemLine[];
}): Promise<ImproveTip[]> {
  const system = [
    "You are a friendly poetry coach.",
    "Given the poem below, suggest 3 to 5 specific, actionable improvements.",
    "Where it makes sense, reference a specific line by its number and propose a concrete change.",
    "Keep each tip under 140 characters.",
    'Reply ONLY as JSON: {"tips": [{"line": <number|null>, "tip": "<text>"}, ...]}.',
  ].join(" ");
  const user = `Poem:\n${poemNumbered(args.lines)}`;
  const raw = await callLLM({
    model: args.model,
    apiKey: args.apiKey,
    system,
    user,
    jsonMode: true,
    temperature: 0.6,
  });
  try {
    const p = JSON.parse(raw);
    const arr: unknown[] = Array.isArray(p.tips) ? p.tips : [];
    return arr
      .slice(0, 6)
      .map((raw): ImproveTip => {
        const t = raw as { line?: unknown; tip?: unknown };
        const lineNum =
          typeof t.line === "number"
            ? t.line
            : typeof t.line === "string" && t.line && !isNaN(parseInt(t.line, 10))
            ? parseInt(t.line, 10)
            : null;
        return {
          line: lineNum,
          tip: String(t.tip ?? "").slice(0, 200),
        };
      })
      .filter((t) => t.tip.length > 0);
  } catch {
    return [];
  }
}
