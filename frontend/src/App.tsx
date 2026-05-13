import { useEffect, useState } from "react";
import type { GameSettings } from "./game";
import { SetupScreen } from "./SetupScreen";
import { GameScreen } from "./GameScreen";

export function App() {
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastKey, setToastKey] = useState(0);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast, toastKey]);

  function showError(msg: string) {
    setToast(msg);
    setToastKey((k) => k + 1);
  }

  return (
    <>
      <div
        className={`toast ${toast ? "show" : ""}`}
        role="alert"
        aria-live="polite"
        key={toastKey}
      >
        {toast || ""}
      </div>
      {settings ? (
        <GameScreen
          settings={settings}
          onQuit={() => setSettings(null)}
          onError={showError}
        />
      ) : (
        <SetupScreen onStart={setSettings} onError={showError} />
      )}
    </>
  );
}
