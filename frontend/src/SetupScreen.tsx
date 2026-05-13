import { useEffect, useState } from "react";
import type { GameSettings } from "./game";

const PROVIDER_DEFAULTS: Record<string, string> = {
  openai: "openai/gpt-5.5",
  anthropic: "anthropic/claude-opus-4-7-20251024",
  gemini: "gemini/gemini-2.5-pro",
  groq: "groq/llama-3.3-70b-versatile",
  mistral: "mistral/mistral-large-latest",
  custom: "",
};

interface Props {
  onStart: (settings: GameSettings) => void;
  onError: (msg: string) => void;
}

export function SetupScreen({ onStart, onError }: Props) {
  const [provider, setProvider] = useState("openai");
  const [model, setModel] = useState(PROVIDER_DEFAULTS.openai);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(false);
  const [couplets, setCouplets] = useState(4);
  const [theme, setTheme] = useState("");
  const [secondsPerLine, setSecondsPerLine] = useState(30);
  const [speedUp, setSpeedUp] = useState(false);

  useEffect(() => {
    const p = localStorage.getItem("pb.provider");
    const m = localStorage.getItem("pb.model");
    const k = localStorage.getItem("pb.apiKey");
    const s = localStorage.getItem("pb.secondsPerLine");
    const su = localStorage.getItem("pb.speedUp");
    if (p && p in PROVIDER_DEFAULTS) setProvider(p);
    if (m) setModel(m);
    if (k) {
      setApiKey(k);
      setRemember(true);
    }
    if (s) setSecondsPerLine(parseInt(s, 10) || 30);
    if (su) setSpeedUp(su === "1");
  }, []);

  function changeProvider(p: string) {
    setProvider(p);
    if (PROVIDER_DEFAULTS[p]) setModel(PROVIDER_DEFAULTS[p]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedModel = model.trim();
    const trimmedKey = apiKey.trim();
    if (!trimmedModel) return onError("Pick a model.");
    if (!trimmedKey) return onError("Paste your API key.");

    if (remember) {
      localStorage.setItem("pb.apiKey", trimmedKey);
    } else {
      localStorage.removeItem("pb.apiKey");
    }
    localStorage.setItem("pb.model", trimmedModel);
    localStorage.setItem("pb.provider", provider);
    localStorage.setItem("pb.secondsPerLine", String(secondsPerLine));
    localStorage.setItem("pb.speedUp", speedUp ? "1" : "0");

    onStart({
      provider,
      model: trimmedModel,
      apiKey: trimmedKey,
      couplets,
      theme: theme.trim(),
      secondsPerLine,
      speedUp,
    });
  }

  return (
    <main className="screen">
      <header className="hero">
        <h1>Poetry Battle</h1>
        <p className="tagline">Trade rhymed lines with an LLM. Beat the clock.</p>
      </header>

      <form className="card" onSubmit={submit}>
        <div className="row">
          <label htmlFor="provider">Provider</label>
          <select id="provider" value={provider} onChange={(e) => changeProvider(e.target.value)}>
            <option value="anthropic">Anthropic</option>
            <option value="openai">OpenAI</option>
            <option value="gemini">Google Gemini</option>
            <option value="groq">Groq</option>
            <option value="mistral">Mistral</option>
            <option value="custom">Other (custom)</option>
          </select>
        </div>

        <div className="row">
          <label htmlFor="model">Model</label>
          <input
            id="model"
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            required
          />
          <small className="hint">
            LiteLLM format: <code>provider/model-name</code>
          </small>
        </div>

        <div className="row">
          <label htmlFor="api-key">API key</label>
          <div className="key-row">
            <input
              id="api-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              required
            />
            <button
              type="button"
              className="ghost"
              onClick={() => setShowKey((v) => !v)}
              aria-label="Show or hide API key"
            >
              👁
            </button>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Remember key in this browser
          </label>
        </div>

        <div className="row">
          <label htmlFor="couplets">
            Couplets: <span className="num-val">{couplets}</span>
          </label>
          <input
            id="couplets"
            type="range"
            min={2}
            max={10}
            step={1}
            value={couplets}
            onChange={(e) => setCouplets(parseInt(e.target.value, 10))}
          />
        </div>

        <div className="row">
          <label htmlFor="seconds">
            Seconds per line: <span className="num-val">{secondsPerLine}</span>
          </label>
          <input
            id="seconds"
            type="range"
            min={10}
            max={120}
            step={5}
            value={secondsPerLine}
            onChange={(e) => setSecondsPerLine(parseInt(e.target.value, 10))}
          />
        </div>

        <div className="row">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={speedUp}
              onChange={(e) => setSpeedUp(e.target.checked)}
            />
            Speed up each turn
          </label>
          <small className="hint">
            Each user turn shrinks the timer by 15% (floor 5s).
          </small>
        </div>

        <div className="row">
          <label htmlFor="theme">
            Theme <small>(optional)</small>
          </label>
          <input
            id="theme"
            type="text"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            placeholder="e.g. the sea, regret, a stray cat"
            autoComplete="off"
          />
        </div>

        <button type="submit" className="primary">
          Start the battle
        </button>
      </form>

      <p className="footnote">
        Your API key is sent to the local backend on this machine only and is never stored on disk by the server.
      </p>
    </main>
  );
}
