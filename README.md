# Freight Bidding Agent — CLI MVP

Node.js command-line prototype for AMZ Prep–style freight intake, mock carrier quotes, benchmark pricing, and customer-specific markup. **ES modules** (`"type": "module"` in `package.json`). **No web UI, no database** (per scope).

**Setup:** Install dependencies from `package.json` so `node_modules` is present. Create a `.env` at the project root with `OPENAI_API_KEY` and `OPENAI_BASE_URL` (OpenAI-compatible endpoint, e.g. Groq). The **command list below uses `node` only** (no `npm run` scripts).

---

## 1. Project layout & responsibilities

| Path | Role |
|------|------|
| **`index.js`** | **Entry point.** Parses CLI args (`--verbose`, `--demo-parse-error`, optional input file path). Reads request text, runs `parseFreightRequest` → `validateIntakeForQuoting` → (if OK) `fetchMockQuotes` → `processPricing` → receipt. Handles fatal errors and intake blocks (no quote when required fields are missing). |
| **`services/llmParser.js`** | **`parseFreightRequest(text)`** — Calls Chat Completions with `response_format: json_object` and a strict system prompt; returns structured intake fields (PRD §5.A). Validates env before the HTTP call; logs `[INTAKE]` / `[ERROR]`. |
| **`services/carrierMock.js`** | **`fetchMockQuotes(shipmentDetails)`** — Simulates async fan-out (delay ~1–1.5s); returns **5** mock quotes `{ carrierName, rate, transitDays }` (random rates). Logs `[DISTRIBUTION]`. |
| **`services/pricingEngine.js`** | **`processPricing(mockQuotes, customerId)`** — Picks **lowest** `rate`, applies markup (Customer A/B/C or default 15%); logs `[BENCHMARK]` / `[MARKUP]`. **`previewAllQuotes`** — Used in verbose mode to show sell price per carrier if each were the winner. |
| **`utils/logger.js`** | Colored, tagged audit logs: `[INTAKE]`, `[DISTRIBUTION]`, `[BENCHMARK]`, `[MARKUP]`, `[SUCCESS]`, `[ERROR]`. |
| **`utils/requestValidator.js`** | **`validateIntakeForQuoting(parsed)`** — Ensures required string fields are present before carrier distribution; if not, orchestration stops with follow-up messaging (exit code 1). |
| **`context/sample_input.txt`** | **Happy-path** sample email-style request (full fields). Default input when no file is passed. |
| **`context/sample_incomplete.txt`** | **Intake demo** — Intentionally incomplete; after LLM parse, validation **blocks** quoting (demonstrates ops follow-up flow). |
| **`docs/official-submission-architecture.md`** | Short architecture write-up for reviewers. |
| **`docs/personal-study-guide-zh.md`** | Personal study notes (Chinese); not part of the runtime. |
| **`package.json` / `package-lock.json`** | Project metadata and locked dependency versions (`openai`, `dotenv`). |
| **`.env`** | **Local secrets** (not committed). `OPENAI_API_KEY`, `OPENAI_BASE_URL`. |

**Not listed:** `node_modules/` (dependencies).

---

## 2. Commands (`node` only)

Run from the **project root** (the directory that contains `index.js`). On Windows, paths may use backslashes; examples below use forward slashes and work with `node`.

| Command | Purpose |
|---------|---------|
| `node index.js` | Default run: read `context/sample_input.txt`, full pipeline, **SUCCESS** receipt if intake passes. |
| `node index.js --verbose` | Same as above, plus extracted JSON, raw mock quotes, and a per-carrier pricing preview table. |
| `node index.js --help` | Print usage and flags. |
| `node index.js context/sample_incomplete.txt` | Incomplete request file → validation **fails** after parse; **no** mock quotes, **no** SUCCESS receipt; exit code **1**. |
| `node index.js context/sample_incomplete.txt --verbose` | Same block, but prints extracted JSON before stopping (for debugging). |
| `node index.js --demo-parse-error` | **Offline** demo: skips LLM; simulates invalid JSON / `JSON.parse` failure; **no** API call; exit code **1**. |
| `node index.js context/sample_incomplete.txt --demo-parse-error` | Same offline demo; logs which input path *would* be used (file is **not** read). |
| `node index.js path/to/custom_request.txt` | Use any UTF-8 text file as the freight email body (relative path is resolved from project root). Combine with `--verbose` as needed. |

**Note:** Flags can be combined with an explicit file, e.g. `node index.js ./context/sample_input.txt --verbose`. The `--demo-parse-error` path exits before reading the file or calling carriers.

---

