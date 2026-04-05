# Freight Bidding Agent — CLI MVP Architecture

**Document type:** Official submission (architecture overview)  
**Stack:** Node.js (ES modules), OpenAI-compatible Chat Completions API, in-memory pipeline — no web server, no database.

This repository implements a single-process, linear pipeline that turns unstructured freight request text into a priced “official quote” for the terminal. The stack is Node.js (ES modules), the OpenAI-compatible Chat Completions API for extraction, and in-memory data passing—no web server and no database.

## 1. What does the agent loop look like?

The runtime follows a **single linear pipeline**: **Intake → Parse → Distribute → Benchmark → Markup → Quote output.**

1. **Intake** — Read raw freight request text from disk (`context/sample_input.txt`).
2. **Parse** — Call the LLM to extract structured fields (origin, destination, weight, customer tier, etc.) into a JSON object.
3. **Distribute** — Invoke a mock carrier layer that simulates async fan-out and returns multiple quotes (`carrierName`, `rate`, `transitDays`).
4. **Benchmark** — Select the quote with the **lowest** `rate` as the base cost.
5. **Markup** — Apply **customer-specific** percentage rules to compute margin and final sell rate.
6. **Output** — Print a receipt-style quote and stage-tagged logs to the terminal (`[INTAKE]`, `[DISTRIBUTION]`, `[BENCHMARK]`, `[MARKUP]`, `[SUCCESS]`, `[ERROR]`).

## 2. How is state managed between steps?

State is **ephemeral and sequential**: each step returns plain JavaScript objects/arrays held in **local variables** in the orchestrator (`parsedData`, `quotes`, `pricing`). There is **no shared store, session, or persistence** across runs — appropriate for an MVP, simple to reason about, but not sufficient alone for multi-request concurrency or crash recovery.

## 3. What would you swap in for production?

- **Carriers:** Real broker/carrier **APIs or webhooks**, idempotent outbound requests, signed inbound callbacks, timeouts, and retries.
- **Async & scale:** A **message queue** (e.g. Amazon SQS, RabbitMQ) or workflow engine to decouple intake from slow I/O and support backoff/replay.
- **Persistence:** **PostgreSQL** (or similar) for pipeline stages, quotes, approvals, and analytics.
- **Platform:** Secrets management, authn/z, structured logging, metrics, and tracing.

## 4. What are the failure modes and how are they handled?

| Failure | Handling |
|--------|----------|
| Missing `OPENAI_API_KEY` / `OPENAI_BASE_URL` | Validated **before** the API call; fail fast with `[ERROR]`. |
| Network / API / empty completion | `try/catch` in the parser; log and **rethrow**; top-level orchestrator catches fatal errors, logs, sets **non-zero exit code**. |
| LLM shape / hallucination risk | Mitigated (not eliminated) by **`response_format: { type: "json_object" }`** and a strict system prompt listing required keys. Production would add **JSON Schema validation**, confidence checks, and **human-in-the-loop** for high-value quotes. |

---

*End of document — kept under one page for submission use.*
