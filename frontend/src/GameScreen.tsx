import { useEffect, useRef, useState } from "react";
import type { GameSettings, PoemLine, ScheduleStep } from "./game";
import { buildSchedule } from "./game";
import { composeFollow, composeLead, judgeRhyme } from "./api";
import { Timer } from "./Timer";
import { FinalCard } from "./FinalCard";

interface Props {
  settings: GameSettings;
  onQuit: () => void;
  onError: (msg: string) => void;
}

export function GameScreen({ settings, onQuit, onError }: Props) {
  const [schedule] = useState<ScheduleStep[]>(() => buildSchedule(settings.couplets));
  const [stepIndex, setStepIndex] = useState(0);
  const [lines, setLines] = useState<PoemLine[]>([]);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [composing, setComposing] = useState(false);
  const [composingText, setComposingText] = useState("The LLM is composing…");
  const [judgeComment, setJudgeComment] = useState("—");
  const [timerBudget, setTimerBudget] = useState(settings.secondsPerLine);
  const [inputValue, setInputValue] = useState("");

  const inputRef = useRef("");
  inputRef.current = inputValue;
  const linesRef = useRef<PoemLine[]>([]);
  linesRef.current = lines;
  const submittingRef = useRef(false);
  const startedStepRef = useRef<number>(-1);

  // Drive the state machine off stepIndex changes.
  useEffect(() => {
    if (stepIndex >= schedule.length) return;
    // Guard against double-invocation (e.g. StrictMode dev double-render).
    if (startedStepRef.current === stepIndex) return;
    startedStepRef.current = stepIndex;

    const step = schedule[stepIndex];
    if (step.who === "llm") {
      runLLMStep();
    } else {
      // user's turn — input form mounts with current state
      setComposing(false);
      setInputValue("");
      submittingRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  async function runLLMStep() {
    setComposing(true);
    setComposingText("The LLM is composing…");
    try {
      const currentLines = linesRef.current;
      const last = currentLines[currentLines.length - 1];
      const text =
        last && last.who === "you"
          ? await composeFollow({
              model: settings.model,
              apiKey: settings.apiKey,
              lines: currentLines,
              lineToRhymeWith: last.text,
              theme: settings.theme,
            })
          : await composeLead({
              model: settings.model,
              apiKey: settings.apiKey,
              lines: currentLines,
              theme: settings.theme,
            });
      if (!text) throw new Error("LLM returned an empty line.");
      const next = [...currentLines, { who: "llm" as const, text }];
      linesRef.current = next;
      setLines(next);
      setComposing(false);
      setStepIndex((idx) => idx + 1);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      onError(`LLM error: ${msg}`);
      setComposing(false);
    }
  }

  async function submitUserLine(text: string) {
    if (submittingRef.current) return;
    submittingRef.current = true;

    const step = schedule[stepIndex];
    if (!step || step.who !== "you") {
      submittingRef.current = false;
      return;
    }

    const cleaned = text.trim();
    const userLine: PoemLine = { who: "you", text: cleaned };
    const nextLines = [...linesRef.current, userLine];
    linesRef.current = nextLines;
    setLines(nextLines);

    if (step.judged) {
      const llmLine = nextLines.length >= 2 ? nextLines[nextLines.length - 2].text : "";
      setMaxScore((m) => m + 3);

      if (cleaned === "") {
        // Blank line: short-circuit to 0/3, no judge round-trip.
        userLine.score = 0;
        userLine.label = "none";
        userLine.comment = "(no line submitted)";
        setLines([...nextLines]);
        setJudgeComment(userLine.comment);
      } else {
        setComposing(true);
        setComposingText("Judge is thinking…");
        try {
          const verdict = await judgeRhyme({
            model: settings.model,
            apiKey: settings.apiKey,
            llmLine,
            userLine: cleaned,
          });
          userLine.score = verdict.score;
          userLine.label = verdict.label;
          userLine.comment = verdict.comment;
          setScore((s) => s + verdict.score);
          setJudgeComment(verdict.comment || "—");
          setLines([...nextLines]);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : String(e);
          onError(`Judge error: ${msg}`);
        }
        setComposing(false);
      }

      // Apply speed-up after a judged user turn completes.
      if (settings.speedUp) {
        setTimerBudget((b) => Math.max(5, Math.round(b * 0.85)));
      }
    }

    setStepIndex((idx) => idx + 1);
  }

  const isDone = stepIndex >= schedule.length;
  const isUserTurn = !isDone && schedule[stepIndex]?.who === "you" && !composing;
  const coupletDisplay = Math.min(
    settings.couplets,
    Math.floor(stepIndex / 2) + 1,
  );

  return (
    <main className="screen">
      <header className="game-header">
        <h2>Poetry Battle</h2>
        <button type="button" className="ghost" onClick={onQuit}>
          ↩ New game
        </button>
      </header>

      <section className="game-body">
        <div className="poem-pane card">
          <ol className="poem">
            {lines.map((line, i) => (
              <li key={i} className={`poem-line ${line.who}`}>
                <span className="line-badge">{line.who === "llm" ? "LLM" : "YOU"}</span>
                <span className="line-text">
                  {line.text || <em className="empty-line">(no line)</em>}
                </span>
                {typeof line.score === "number" ? (
                  <span className="score-chip" data-score={line.score}>
                    {line.score}/3 · {line.label || ""}
                  </span>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ol>

          {composing && (
            <div className="composing">
              <span className="spinner" />
              <span>{composingText}</span>
            </div>
          )}

          {isUserTurn && (
            <form
              className="line-form"
              onSubmit={(e) => {
                e.preventDefault();
                const v = inputValue;
                setInputValue("");
                submitUserLine(v);
              }}
            >
              <Timer
                total={timerBudget}
                resetKey={stepIndex}
                onExpire={() => {
                  const v = inputRef.current;
                  setInputValue("");
                  submitUserLine(v);
                }}
              />
              <div className="line-row">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Your line…"
                  autoFocus
                  autoComplete="off"
                />
                <button type="submit" className="primary">
                  Submit
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="score-pane card">
          <div className="score-block">
            <div className="score-label">Score</div>
            <div className="score-value">
              {score}
              <span className="score-max"> / {maxScore}</span>
            </div>
          </div>
          <div className="couplet-block">
            <div className="score-label">Couplet</div>
            <div className="couplet-value">
              {coupletDisplay} of {settings.couplets}
            </div>
          </div>
          <div className="comment-block">
            <div className="score-label">Judge says</div>
            <div className="judge-comment">{judgeComment}</div>
          </div>
          {settings.speedUp && (
            <div className="timer-block">
              <div className="score-label">Time budget</div>
              <div className="couplet-value">
                {timerBudget}s <small className="hint">(speeding up)</small>
              </div>
            </div>
          )}
        </aside>
      </section>

      {isDone && (
        <FinalCard
          settings={settings}
          lines={lines}
          score={score}
          maxScore={maxScore}
          onPlayAgain={onQuit}
          onError={onError}
        />
      )}
    </main>
  );
}
