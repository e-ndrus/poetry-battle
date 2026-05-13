import { useEffect, useRef, useState } from "react";

interface TimerProps {
  total: number;
  onExpire: () => void;
  // When this changes, the timer resets to `total` seconds.
  resetKey: number | string;
}

export function Timer({ total, onExpire, resetKey }: TimerProps) {
  const [remaining, setRemaining] = useState(total);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    setRemaining(total);
    expiredRef.current = false;
    const id = window.setInterval(() => {
      setRemaining((r) => {
        const next = Math.max(0, r - 0.25);
        if (next <= 0 && !expiredRef.current) {
          expiredRef.current = true;
          // Defer to avoid setState-during-render warnings.
          window.setTimeout(() => onExpireRef.current(), 0);
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [resetKey, total]);

  const pct = total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;
  const danger = remaining <= 5;

  return (
    <div className={`timer ${danger ? "danger" : ""}`} aria-live="polite">
      <div className="timer-bar">
        <div className="timer-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="timer-num">{Math.ceil(remaining)}s</div>
    </div>
  );
}
