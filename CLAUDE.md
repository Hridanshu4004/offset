# Offset

HackOrbit Problem 04, "Which van took the case?" Team Zoviar.
Deadline: 2 Jan 2027, 11:00 IST. Aim to submit by 10:00.

## Commands

- `npm run dev`: local app
- `npm test`: Vitest
- `npm run typecheck`: TypeScript, no output
- `npm run build`: typecheck and production build
- `npm run check`: tests, then build. Run before every commit.
- `npm run bench`: run the benchmark and rewrite `bench/results.json` and `bench/RESULTS.md`.
- `npm run record`: save real AI readings to `src/recorded/`. Needs a key in `.env`. Only fills gaps; `-- --all` reads everything again.
- `npm run bench:ai`: ask the real model about 20 scenes and write `bench/ai.json` and `bench/AI.md`. Only fills gaps; `-- --report` rebuilds the report without calls.

On Windows, run tests from a path with a capital `C:`. From `c:` Vitest loads twice and every file fails.

## Rules

1. All code is written here. Do not copy, port or paraphrase code from MapleTrace or any other project, and do not open a clone of one. npm packages are fine.
2. Commit at the end of each phase with real timestamps and honest messages. Never rewrite history or change dates.
3. Never open, print or commit `.env` or any key. API keys stay on the server and never reach browser code.
4. Never invent results. Every number in the UI, README and video comes from code that ran.
5. The verdict always comes from the solver. A language model never decides it or writes it.
6. If the brief conflicts with a test, tell the user. Do not change expected values to make a test pass.
7. Keep it small. No login, database, chat page, settings page or extra dashboards.

Work one phase at a time: passing checks, a commit, a 5-line summary, then stop.

## Layout

- `src/engine/`: pure solver. No React, network or AI.
- `src/scenes/`: scene data as JSON
- `src/ui/`: screens and components
- `src/readings/`: AI reply schemas, the unconfirmed draft, and `buildScene`, the only way from a draft to the solver
- `api/read.ts`: the only place that calls an AI provider
- `src/recorded/`: saved real AI responses
- `bench/`: benchmark script and saved results
- `docs/`: demo script, AI results and README screenshot
- `stills-second-venue/`: our own drawings, made by `scripts/draw-second-venue.mjs`
- `stills/`: the four official HackOrbit images, extracted unmodified from the problem PDF

Core formula: `trip = dock_time - offset - desk_time`
