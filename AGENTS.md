# AGENTS.md — standing instructions for coding agents (Codex and others)

Anatomy Graph is a static, offline 3D anatomy PWA for clinical reasoning. The repo root *is* the website (GitHub Pages serves it as-is).

**Read first:** `HANDOFF/ARCHITECTURE.md` (formats, code map), `HANDOFF/ROADMAP.md` (what to build, acceptance criteria), `HANDOFF/QA.md` (how to verify). The full task prompt is `HANDOFF/PROMPT.md`.

## Rules
- Never invent a medical fact. Every new fact carries a nameable source; otherwise mark it `needs review` and keep it out of quizzes.
- Keep it a static site: no server, no accounts, no runtime build step. Python is allowed in `build/` only. AI runs locally (Ollama on localhost or WebLLM in the browser) behind one provider interface; no hosted backend until the owner decides.
- Don't break the data formats in ARCHITECTURE.md without migrating every reader and writer, and bump the cache name in `sw.js` when cached files change.
- Licences: `geom.bin` is CC BY-SA 4.0 (Z-Anatomy); BodyParts3D and the Visible Human SIO are CC BY 4.0. Credit new assets in README.md.
- Performance: first frame < 6 s, 30+ fps orbit on an iPad Air, first-load download ≤ 13 MB, heavy data lazy-loaded.
- User data (imported notes and cards, progress) stays on the device.

## Verify before you say done
```
pip install playwright && python -m playwright install chromium
USE_BUNDLED=1 python HANDOFF/tests/run_all.py
```
All checks must pass with no page errors. Add a `check_*` test for every feature (write it before the code), look at the screenshots in `HANDOFF/tests/shots/`, and log the change in `HANDOFF/CHANGELOG.md`, with design choices in `HANDOFF/DECISIONS.md`.
