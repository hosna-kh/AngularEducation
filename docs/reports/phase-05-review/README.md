# Phase 5 technical review

Snapshot of the working tree on main above commit 6394c93, including uncommitted Phase 5 files. This is a review subset. Reproduction uses the full project workspace with dependencies and its isolated Node 24 runtime. No frontend chat implementation is included.

## Source inventory

Each path is both the original repository-relative location and its copy inside this directory. The original source documents may refer to other files outside this subset. The tests contain literal dummy canaries used to check secret isolation. No environment files, private settings, installed dependencies, build output or runtime binaries are included.

| Original and packaged path | Purpose |
| --- | --- |
| [docs/reports/phase-05-report.md](docs/reports/phase-05-report.md) | Phase 5 implementation, test results and limitations. |
| [docs/compatibility.md](docs/compatibility.md) | Runtime, dependencies and audit history. |
| [docs/mock-api.md](docs/mock-api.md) | Request, response and configuration reference. |
| [contracts/chat.ts](contracts/chat.ts) | Shared request types, stream events and public settings. |
| [contracts/fixtures/question.json](contracts/fixtures/question.json) | Synthetic Windows curl request body. |
| [server/src/ai/provider.ts](server/src/ai/provider.ts) | Async provider interface and finish reasons. |
| [server/src/ai/mock.ts](server/src/ai/mock.ts) | Deterministic bilingual mock and scenario controls. |
| [server/src/ai/chat.ts](server/src/ai/chat.ts) | Context budgeting and generation guards. |
| [server/src/ai/prompt.ts](server/src/ai/prompt.ts) | Fixed server programming instructions. |
| [server/src/http.ts](server/src/http.ts) | Loopback dispatch, host and origin checks and shutdown. |
| [server/src/http/chat.ts](server/src/http/chat.ts) | POST endpoint, deadlines, cancellation and admission. |
| [server/src/http/stream.ts](server/src/http/stream.ts) | SSE serialization, sequencing, frame splitting and drain handling. |
| [server/src/http/validation.ts](server/src/http/validation.ts) | Bounded body reader and runtime message validation. |
| [server/src/http/limits.ts](server/src/http/limits.ts) | Rate, concurrency and UTC usage reservations. |
| [server/src/config.ts](server/src/config.ts) | Startup validation and safe public configuration projection. |
| [server/src/errors.ts](server/src/errors.ts) | Public error mapping. |
| [server/src/index.ts](server/src/index.ts) | Local startup and shutdown signals. |
| [server/test/api.test.mjs](server/test/api.test.mjs) | Health, method and startup checks. |
| [server/test/chat.test.mjs](server/test/chat.test.mjs) | Provider, HTTP, SSE, failure, backpressure and quota tests. |
| [server/test/lifecycle.test.mjs](server/test/lifecycle.test.mjs) | Abort, shutdown, overflow and history boundary tests. |
| [server/test/validation.test.mjs](server/test/validation.test.mjs) | Payload, request, origin, configuration and quota validation. |
| [server/test/helpers.mjs](server/test/helpers.mjs) | Local HTTP harness and SSE assertions. |
| [server/test/measure.mjs](server/test/measure.mjs) | Repeated-request, timing and memory probe. |
| [e2e/mock-api.spec.ts](e2e/mock-api.spec.ts) | Playwright proxy and disconnect integration test. |
| [e2e/playwright.config.ts](e2e/playwright.config.ts) | Local test processes and synthetic isolation settings. |
| [web/proxy.conf.json](web/proxy.conf.json) | Angular development proxy used by the integration test. |
| [server/package.json](server/package.json) | Backend scripts and module mode. |
| [server/tsconfig.json](server/tsconfig.json) | Backend compilation settings. |
| [tsconfig.base.json](tsconfig.base.json) | Shared strict compiler options. |

## New review materials

- README.md is this guide. capture.mjs is the reproducible local HTTP capture harness.
- [01-success.txt](captures/01-success.txt) contains the ordinary English mock stream, 17 deltas and done.
- [02-markdown-code.txt](captures/02-markdown-code.txt) contains the deliberately fragmented English stream, 392 deltas and done. Concatenate decoded JSON text fields to read the headings, list, inline code and six fenced languages. The deterministic mock uses the same English sample as the first case.
- [03-mixed.txt](captures/03-mixed.txt) contains Persian prose with English identifiers and programming examples, 17 deltas and done.
- [04-partial-error.txt](captures/04-partial-error.txt) contains a partial response and one provider_error terminal.
- [05-cancelled.txt](captures/05-cancelled.txt) preserves just the initial delta received before client cancellation. No terminal frame was added.
- [06-cancellation-trace.txt](captures/06-cancellation-trace.txt) records elapsed milliseconds from scenario start, client abort, provider signal, iterator cleanup and active streams after an additional wait.
- [07-http-metadata.txt](captures/07-http-metadata.txt) records request details, scenario, timestamp, observed headers, byte counts, reads and frame counts for each request.

## Capture and reproduction

Commands executed from the original project root in PowerShell with Node 24.24.0 and npm 11.21.3.

```powershell
. .\tools\use-node.ps1
node node_modules/typescript/bin/tsc -p server/tsconfig.json
node docs/reports/phase-05-review/capture.mjs
```

The last command regenerates the seven evidence files beside the script. Keep the original ZIP unchanged if repeating the run. Ports and timings will vary. Each scenario starts a fresh instance of the compiled backend using createApi on an ephemeral 127.0.0.1 port. Node Fetch sends POST /api/ai/chat with application/json and Accept text/event-stream. Only messages are sent in the request body. The provider scenario is injected on the server. No external service is contacted.

The five response files preserve the raw HTTP entity bytes returned by Fetch, including UTF-8 SSE framing. HTTP transport chunk markers and headers are outside the SSE body. The harness inspects a decoded copy for sequence and terminal assertions. For cancellation it calls AbortController.abort() after the first complete frame, checks that the next read rejects, observes the provider signal and waits longer than one slow interval to verify no further generation. The observer delegates output to the original mock without replacing its text.
