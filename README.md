# Poetry Battle

A browser game where you trade rhymed lines with an LLM — under a countdown timer. You pick the provider, the model, the couplet count, and how many seconds you get per line. The LLM judges each rhyme, then critiques the whole poem for coherence at the end and (on demand) suggests specific improvements.

## How it plays

The poem builds as alternating couplets. The LLM leads the first couplet, you lead the second, and so on:

```
LLM      A line opens the game.
YOU      Your rhyme — the LLM scores it 0–3.
YOU      You lead with a new line of your choice.
LLM      The LLM rhymes back with yours.
LLM      A fresh line — new couplet, new rhyme.
YOU      You rhyme — scored again.
...
```

Only lines where you follow the LLM are scored for rhyme. Max rhyme score per round is 3 (perfect rhyme + good meter). When the poem is done, the LLM also rates the whole piece for **coherence** (0–10) and you can hit **Improve this poem** for bulleted suggestions.

### Timer

You pick how many seconds you have per line at setup (10–120s). If you flip on **Speed up each turn**, the timer shrinks by 15% after every judged turn (floor 5s). When time runs out, whatever's in the input box is submitted as-is — a blank box scores 0/3.

## Install

Requires Python 3.10+ and Node 18+.

```bash
cd poetry-battle

# backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# frontend
cd frontend
npm install
npm run build
cd ..
```

## Run

```bash
python server.py
```

Then open <http://localhost:8000>.

### Dev mode (HMR)

In one terminal:

```bash
source .venv/bin/activate
python server.py
```

In another:

```bash
cd frontend
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api/llm` to the FastAPI backend on `:8000`, so the React app hot-reloads while the LLM calls go through unchanged.

## Providers

Any LiteLLM-supported provider works. Enter the model name in LiteLLM's `provider/model` format. A few examples:

| Provider  | Model string                                |
|-----------|---------------------------------------------|
| Anthropic | `anthropic/claude-opus-4-7-20251024`        |
| Anthropic | `anthropic/claude-haiku-4-5-20251001`       |
| OpenAI    | `openai/gpt-4o`                             |
| OpenAI    | `openai/gpt-5` *(reasoning model — temperature is dropped automatically)* |
| Google    | `gemini/gemini-2.5-pro`                     |
| Groq      | `groq/llama-3.3-70b-versatile`              |
| Mistral   | `mistral/mistral-large-latest`              |
| Ollama    | `ollama/llama3.1` *(set api key to anything)* |

Full list: <https://docs.litellm.ai/docs/providers>

The backend passes `drop_params=True` to LiteLLM, so model-specific param quirks (e.g. GPT-5 / o-series rejecting `temperature`) are handled silently.

## API keys

Your key is typed into the browser and sent to the local FastAPI backend on each call. The backend forwards it to the provider via LiteLLM and never writes it to disk. If you tick "Remember key in this browser", the key is saved to `localStorage` on your machine only.

This is meant for local single-user play. Don't expose this server to the public internet.
