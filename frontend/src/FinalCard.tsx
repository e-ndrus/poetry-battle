import { useEffect, useRef, useState } from "react";
import type { GameSettings, PoemLine } from "./game";
import { blurbFor } from "./game";
import {
  improvePoem,
  judgeCoherence,
  type CoherenceEval,
  type ImproveTip,
} from "./api";

interface Props {
  settings: GameSettings;
  lines: PoemLine[];
  score: number;
  maxScore: number;
  onPlayAgain: () => void;
  onError: (msg: string) => void;
}

export function FinalCard({
  settings,
  lines,
  score,
  maxScore,
  onPlayAgain,
  onError,
}: Props) {
  const [coherence, setCoherence] = useState<CoherenceEval | null>(null);
  const [coherenceLoading, setCoherenceLoading] = useState(true);
  const [tips, setTips] = useState<ImproveTip[] | null>(null);
  const [tipsLoading, setTipsLoading] = useState(false);
  const coherenceFetchedRef = useRef(false);

  useEffect(() => {
    if (coherenceFetchedRef.current) return;
    coherenceFetchedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const result = await judgeCoherence({
          model: settings.model,
          apiKey: settings.apiKey,
          lines,
        });
        if (!cancelled) setCoherence(result);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!cancelled) onError(`Coherence judge error: ${msg}`);
      } finally {
        if (!cancelled) setCoherenceLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchTips() {
    setTipsLoading(true);
    try {
      const result = await improvePoem({
        model: settings.model,
        apiKey: settings.apiKey,
        lines,
      });
      setTips(result);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      onError(`Improve error: ${msg}`);
    } finally {
      setTipsLoading(false);
    }
  }

  return (
    <section className="card final-card">
      <h3>Final result</h3>

      <div className="final-row">
        <div className="final-block">
          <div className="score-label">Rhyme score</div>
          <div className="final-score">
            {score} <span className="score-max">/ {maxScore}</span>
          </div>
          <p className="muted">{blurbFor(score, maxScore)}</p>
        </div>

        <div className="final-block">
          <div className="score-label">Coherence</div>
          {coherenceLoading ? (
            <div className="composing">
              <span className="spinner" />
              <span>Reading the whole poem…</span>
            </div>
          ) : coherence ? (
            <>
              <div className="final-score">
                {coherence.score} <span className="score-max">/ 10</span>
              </div>
              <p className="muted">
                <strong>{coherence.label}</strong> — {coherence.comment}
              </p>
            </>
          ) : (
            <p className="muted">(no critique available)</p>
          )}
        </div>
      </div>

      <div className="improve-section">
        <button
          type="button"
          className="primary"
          onClick={fetchTips}
          disabled={tipsLoading}
        >
          {tipsLoading ? "Thinking…" : tips ? "Get more suggestions" : "Improve this poem"}
        </button>
        {tips && tips.length > 0 && (
          <ul className="tips">
            {tips.map((t, i) => (
              <li key={i}>
                {t.line != null && (
                  <span className="tip-line-ref">Line {t.line}:</span>
                )}{" "}
                {t.tip}
              </li>
            ))}
          </ul>
        )}
        {tips && tips.length === 0 && !tipsLoading && (
          <p className="muted">(no tips parsed)</p>
        )}
      </div>

      <button type="button" className="ghost play-again" onClick={onPlayAgain}>
        Play again
      </button>
    </section>
  );
}
