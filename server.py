"""Poetry Battle — local FastAPI backend that routes browser requests through LiteLLM."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import litellm
import uvicorn
from fastapi import FastAPI
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

logging.getLogger("LiteLLM").setLevel(logging.WARNING)

ROOT = Path(__file__).parent
FRONTEND_DIST = ROOT / "frontend" / "dist"

BUILD_PROMPT_HTML = """<!doctype html>
<html><head><meta charset="utf-8"><title>Poetry Battle — build needed</title>
<style>body{font-family:ui-sans-serif,system-ui,sans-serif;max-width:640px;margin:80px auto;padding:0 20px;color:#222;line-height:1.55}
code{background:#f3f3f7;padding:2px 6px;border-radius:4px}
pre{background:#f3f3f7;padding:14px;border-radius:8px;overflow-x:auto}</style>
</head><body>
<h1>Frontend not built yet</h1>
<p>The React app at <code>frontend/dist</code> doesn't exist. Build it once:</p>
<pre>cd frontend
npm install
npm run build</pre>
<p>Then refresh this page. Or run the dev server: <code>npm run dev</code> in <code>frontend/</code> and open <a href="http://127.0.0.1:5173">http://127.0.0.1:5173</a>.</p>
</body></html>"""

app = FastAPI(title="Poetry Battle")


class Message(BaseModel):
    role: str
    content: str


class LLMRequest(BaseModel):
    model: str
    api_key: str
    system: str = ""
    messages: list[Message]
    json_mode: bool = Field(default=False, alias="json")
    temperature: float = 0.9

    model_config = {"populate_by_name": True}


@app.post("/api/llm")
def call_llm(req: LLMRequest) -> JSONResponse:
    messages: list[dict[str, Any]] = []
    if req.system:
        messages.append({"role": "system", "content": req.system})
    messages.extend(m.model_dump() for m in req.messages)

    kwargs: dict[str, Any] = {
        "model": req.model,
        "messages": messages,
        "api_key": req.api_key,
        "temperature": req.temperature,
        # Generous cap: reasoning models (GPT-5, o-series) spend tokens on
        # internal reasoning before emitting the visible line, so a tight
        # budget can yield empty output. LiteLLM also translates this to
        # `max_completion_tokens` automatically for those models.
        "max_tokens": 2048,
        # Silently drop params the target model rejects (e.g. GPT-5 / o-series
        # reject `temperature`; reasoning models prefer `max_completion_tokens`).
        "drop_params": True,
    }
    if req.json_mode:
        kwargs["response_format"] = {"type": "json_object"}

    try:
        resp = litellm.completion(**kwargs)
        content = resp["choices"][0]["message"]["content"] or ""
        return JSONResponse({"content": content.strip()})
    except Exception as exc:  # LiteLLM raises a wide variety of provider errors
        return JSONResponse({"error": str(exc)}, status_code=400)


if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
else:
    @app.get("/", response_class=HTMLResponse)
    def _build_prompt() -> HTMLResponse:
        return HTMLResponse(BUILD_PROMPT_HTML)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
