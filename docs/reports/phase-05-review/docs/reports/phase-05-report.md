# Phase 5 · Mock streaming API

**PASSED** · Local backend only · 2026-12-25

## Objective and result

Implemented a bounded programming-response simulator over native Node HTTP for use by a future Fetch client. Reviewed the requirements, PRD, technical analysis, architecture, plan, review response, compatibility, renderer comparison, earlier phase reports, README, repository and applicable instructions. Started with a clean main branch at 6394c93. Used the isolated Node 24.24.0 and npm 11.21.3 runtime.

The API supplies deterministic text, Markdown and code examples. No model executes, no supplied code runs and no external AI calls occur. The Angular shell, articles, renderer and placeholder panel remain unchanged. No frontend stream reader or conversation store was added.

## File inventory

**Modified** README.md, docs/03-architecture.md, docs/compatibility.md, contracts/chat.ts, server/.env.example, server/src/{config,http,index}.ts, server/test/api.test.mjs and e2e/playwright.config.ts.

**Created** contracts/fixtures/question.json, server/src/ai/{provider,prompt,mock,chat}.ts, server/src/http/{chat,validation,limits,stream}.ts, server/src/errors.ts, server/test/{helpers,chat.test,validation.test,lifecycle.test,measure}.mjs, e2e/mock-api.spec.ts, docs/mock-api.md and this report.

## Architecture and protocol

- [Shared contracts](../../contracts/chat.ts) retain the user/assistant messages array, existing health schema and delta/done/error discriminated union. Error codes and the public configuration projection are typed.
- HTTP dispatch restricts hosts, origins, routes and methods. GET /api/health is preserved. GET /api/ai/config returns allowlisted browser limits. POST /api/ai/chat accepts exact JSON fields and validates actual UTF-8 bytes during upload, including chunked requests.
- Context preparation counts trusted server instructions, message overhead and text. It removes oldest complete pairs for tighter token budgets, without mutating the caller's messages. If the intact latest question cannot fit it returns 422. Wire, role, ordering and content checks precede provider work.
- The provider interface returns an async iterable of text plus an explicit finish reason. An adapter supplies cost functions and may impose tighter model limits. It must cooperate with AbortSignal. Only MockProvider is configurable. English and Persian examples cover inline code, lists, headings and TypeScript, JavaScript, HTML, CSS, C# and Python fences. Test-only constructor scenarios exercise slow, fragmented, empty, refused, missing finish, too long, timeout and fault paths.
- The transport validates output before writing, splits long frames at Unicode-safe boundaries, awaits drain and defers headers until a usable delta. No heartbeat or automatic retry. Sanitized failures before streaming use JSON. Later failures use one error instead of done, if writable. No raw exception or system data is sent.

### Local example

From a PowerShell terminal at the root, run `. .\tools\use-node.ps1`, then `npm.cmd run build -w server` and `npm.cmd run server`. In another terminal run the following command.

```powershell
curl.exe --noproxy "*" -sS -N -H "Content-Type: application/json" -H "Accept: text/event-stream" --data-binary "@contracts/fixtures/question.json" http://127.0.0.1:3000/api/ai/chat
```

This posts `{"messages":[{"role":"user","content":"Show a counter example."}]}`. The actual curl.exe check used an ephemeral loopback port and received 17 deltas followed by done at sequence 18. First two events shown below.

```text
event: delta
data: {"seq":1,"text":"Simulated response (mock"}

event: delta
data: {"seq":2,"text":") 🧪\n\n## A small counter\n"}

```

Press Ctrl+C during the stream to test cancellation. The [API guide](../mock-api.md) includes complete success and error examples, status codes and configuration instructions.

## Limits and privacy

Default limits are 256 KiB raw body, 16,000 UTF-16 user units, 48 KiB per user or assistant message, 96 KiB combined text, five previous pairs plus one question, 8,000 synthetic input tokens and 2,048 output tokens. Mock delay is 100 ms. Upload deadline is 10 seconds, generation deadline 60 seconds and client grace five seconds. The future visible-history defaults are 30 turns and 512 KiB. No history is stored here.

Admission permits two simultaneous streams globally and six POST attempts per peer per rolling minute. The process reserves up to 100 generations and 200,000 tokens per UTC day. Reservations count effective input plus maximum output and remain charged on failure or cancellation. Restart clears counters. Browser clients behind the local proxy share its peer identity. Settings and fixed caps are documented in [the limits table](../mock-api.md).

Only validated messages and server-authored instructions enter mock context. Captured provider input excluded authorization, referrer, article context and secret sentinels. Unsupported fields, client system roles, encoded bodies, malformed UTF-8 and unpaired surrogates are rejected. No application request logging, transcript storage, wildcard CORS, tools or credentials. The frontend compiler boundary and production sentinel checks passed.

## Cancellation and reliability

Request abortion, premature response close, deadline, shutdown and output overflow propagate cancellation. The mock awaits abortable timers. A review correction signals overflow before async iterator cleanup. Drain waits detach on abort. Completion and failure clear timers and listeners and release the concurrency slot in finally. SIGINT and SIGTERM stop admission and shut down pending work. A disconnected consumer need not receive a terminal event.

The proxy test used a single active slot, observed a busy response during the initial stream, aborted the fetch and sent an independent probe after 100 ms. That request succeeded and completed. Abort to replacement headers was 243.9 ms including the test wait, new mock delay and proxy overhead. This is separate from direct server cleanup.

## Measurements

Windows x64, Intel Core i7-1355U, isolated Node 24.24.0 on loopback. Five sequential direct HTTP samples at the default 100 ms mock delay used Fetch, a body reader and performance.now(). Cancellation was measured from the second read and immediate abort until active count returned to zero, including polling delay.

| Measurement | Evidence |
| --- | --- |
| First mock event | Median 113.2 ms, range 108.9–131.4 ms |
| First to second event | Median 108.2 ms, range 99.7–110.9 ms |
| Direct cancellation cleanup | Median 11.8 ms, range 1.7–15.2 ms |
| Generation deadline | 240 ms test deadline yielded two deltas then one timeout event at 244.2 ms elapsed |
| Concurrency | Two accepted, third rejected with 429, both active streams cancelled on shutdown, final count zero |
| Repeated requests | 110 completed at a reduced 1 ms configured delay with raised test quotas. Active count zero after every response. One server connection listener at all checkpoints. |

The measurement process included both client and server. After forced GC at requests 10, 60 and 110, heap usage was 9,878,600 / 10,342,152 / 10,425,632 bytes. RSS was 60,076,032 / 58,089,472 / 61,796,352 bytes. The sample shows bounded active resources over the exercise and some heap growth. It cannot prove absence of all leaks. The proxy test and deterministic drain test complement the large real HTTP response test.

The mock timings are below the PRD's 500 ms first-text and 150 ms Stop targets at the backend boundary. Actual visible text and control restoration require Phase 6. These results establish neither real AI latency nor quality.

## Commands and acceptance

```powershell
git status -sb
git log -2 --oneline
. .\tools\use-node.ps1
npm.cmd ls --all
npm.cmd audit --omit=dev
npm.cmd audit --json
npm.cmd test -w server
node --expose-gc server/test/measure.mjs
node_modules\.bin\playwright.cmd test -c e2e/playwright.config.ts mock-api.spec.ts
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run typecheck
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run e2e
git diff --check
```

| Acceptance | Result |
| --- | --- |
| Strict resolution, type checks, frontend and backend builds | PASS. Shell unchanged at 273.35 kB raw and 77.37 kB estimated transfer. |
| Frontend unit tests | PASS 33/33. The 16 article prebuild tests are a subset. |
| Node tests | PASS 23/23 including validation, status codes, context trimming, quotas, timing, cancellation, backpressure and terminal races. |
| Playwright | PASS 25/25 including development proxy, health API, shell, article, content security and performance regressions. |
| Phase 3 and 4 budgets | PASS. Progressive p95 149.8 ms, 251 renders, one highlight. Median LCP 180 ms, CLS zero, 500-entry search 10.3 ms. |
| A6 server checks | PASS. Invalid payloads rejected before generation, upstream isolation, secret redaction, no application history storage and verified cancellation. |

## Review, limitations and handoff

Strict peers passed without new dependencies. Production audit found zero vulnerabilities. The same 13 moderate and five high development findings remain. Keep the [existing mitigations](../compatibility.md). No forced upgrade. Local host checks and per-process quotas are insufficient for public hosting. Synthetic counts are not suitable for real billing. Future adapters must implement bounded cancellation, accurate accounting and explicit completion. No external provider has been selected.

Phase 6 will need a single active generation, no-referrer Fetch POST, incremental UTF-8 decoding, bounded frame assembly, terminal validation, identity guards and local cancellation. Exclude failed and interrupted pairs from future context. Preserve already received content after Stop. See [integration notes](../mock-api.md).

Final branch main remains at 6394c93. Changes are unstaged, including new files. No commits, pushes, history changes, deployments or global toolchain modifications. Phase 6 requires explicit approval.
