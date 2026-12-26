# Phase 6 · Conversation and integration

**PASSED** · Local mock only · 2026-12-25

## Recovery and review scope

Resumed main at 55163ad (Test Phase 6), matching origin/main. The [recovery assessment](phase-06-recovery.md) records the clean starting point and the 14-file delta from 445831c. Reviewed the original instructions, approved requirements, PRD, analysis, architecture, plan, review resolutions, compatibility history, earlier reports, mock contract and Phase 5 wire captures against both the committed work and the working tree. No applicable AGENTS.md was found.

The checkpoint already contained the contract, backend corrections and seven client files. Its panel was unreachable. Recovery connected that panel, restored keyboard traversal with the new controls, removed placeholder styling, tightened frame and response cleanup, clarified eviction, exercised races and supplied the missing verification and documentation.

## Review findings from Phase 5

| ID | Disposition |
| --- | --- |
| REV-05-01 | Resolved. Public outputBytes limits generated UTF-8 bytes and historical assistant content. chat-types.d.ts owns every wire type. chat.ts re-exports types for existing imports. Both sides compile against the same declarations. |
| REV-05-02 | Resolved. Validate positive safe limits, fixed ceilings, individual text caps within context, context plus minimum envelope within body, visible space for a maximum turn and finite deadlines. Server checks minimum mock input with instructions and a daily output reservation. Each actual serialization is checked separately. Deliberately tight caps can still reject individual questions or cut off the mock example. |
| REV-05-03 | Resolved. Signal upstream inside the failing write or provider event branch before async iterator cleanup. Regression tests observe the signal inside finally and verify stream release on transport failure, disconnect, deadline, overflow and shutdown. |
| REV-05-04 | Documented. Recounting cumulative bytes and synthetic tokens scans the prefix on each delta, quadratic in equal-size chunk count and linear in retained output space. Keep the bounded mock simple. Accurate provider accounting belongs to Phase 8. |
| REV-05-05 | Deferred by scope. Only mock configuration is accepted. Real provider settings require Phase 8 approval. |
| REV-05-06 | Deferred by scope. Per-process limits and socket peer buckets suit local testing only. No distributed or public rate controls. |

## Application behavior and boundaries

- A standalone AssistantHost outside RouterOutlet injects one root Conversation. Signals and Fetch are sufficient. Draft, validation, transcript, eviction count and generation state are memory-only. Each increasing generation number identifies a turn with separate user and assistant ID prefixes. Closing, routing, resizing and theme switches preserve the owner. Reset, pagehide and destruction clear conversation state.
- Setup validates same-origin GET /api/ai/config and disables sending until valid. Retry is explicit. Enter sends, Shift+Enter adds a line and IME composition is protected. A pending generation rejects overlapping sends. Stop remains available while connecting and streaming. The scroll region follows growth within 60 px of the bottom and offers a return control when reading above it.
- A disposable JSON snapshot contains only role and content. Keep the current question intact. Add up to five recent completed pairs in chronological order while UTF-8 and serialized limits allow. The API independently enforces prompt and token accounting. Failed and interrupted pairs remain visibly excluded. The transcript reserves active answer capacity and evicts whole turns with a notice at the configured limits (defaults of 30 turns and 512 KiB). Validation keeps the draft editable. A pre-stream failure restores the question if no replacement draft exists.
- Each POST has a unique controller and timer. Connecting becomes streaming on accepted text, then completed, interrupted or failed. Terminal processing clears active identity and timer. Stop aborts immediately and reconciles partial text. Reset also clears the draft and outcomes. Old completions cannot write into a new generation. Readers cancel and release locks in finally. There is no replay or automatic retry.
- Fetch uses JSON and accepts SSE, omitting credentials, referrer, caching and redirects. A fatal streaming UTF-8 decoder consumes bounded frames across arbitrary reads. The parser accepts LF and CRLF, validates payloads, ignores repeated sequence numbers, retains repeated text and rejects gaps, malformed frames, excess bytes and early EOF. It stops at the terminal event. HTTP and SSE error codes select local messages. Private backend details never become UI text.
- The Phase 3 MarkdownView handles progressive blocks and final reconciliation, including Stop with an open fence. Article policy stays separate. User text is escaped. Hostile links, HTML and image references remain inert. Copy uses original code. No article data, conversation logging, persisted chat, third-party model calls or new dependencies. Only synthetic tests and screenshots appear in review evidence.

## Verification

| Gate | Result |
| --- | --- |
| Strict resolution and builds | PASS. Node 24.24.0, npm 11.21.3, Angular 21.2.28. Strict Angular, web checks, server and Playwright types, optimized browser and Node builds, import boundary and bundle secret checks passed. |
| Automated regression | PASS. 44 Vitest, 24 Node and 35 Edge tests including previous phases. Build-time article checks are included in the unit count. |
| A3 and responsive access | PASS. Keyboard handling, restored focus, polite milestones, reduced-motion profile, desktop and modal behavior, no page or panel overflow at 320, 390, 768, 959, 1024 and 1440 CSS pixels. |
| A4 and A4a | PASS. Proxy POST, live incremental output, bilingual text, follow-ups, clipboard, progressive heading, list, table, syntax, fragmented hostile input and unfinished code. |
| A5 | PASS. Abort before and after text, stale completion and rejection, reset, offline setup, retry, quota and error mapping, partial provider failure, independent trimming, history eviction and refresh. |
| A6 | PASS. Captured request assertions on two routes, no referrer or route fields, strict server validation, no transcript in application storage, inert hostile fragments and clean browser bundles. |
| Dependency audit | Production audit clean. Full audit reported 13 moderate and 5 high development findings in Angular build and package tooling. Retain the [documented mitigations](../compatibility.md), locked trusted inputs and disabled critical CSS inlining. No forced updates. |

### Measurements

Windows x64, Intel Core i7-1355U, headless Edge 159.0.4402.55, one Playwright worker and loopback HTTP. Five cold browser contexts loaded optimized files at 1440 × 960. API calls went through the Angular development proxy to a mock with 100 ms delay. The default API port was occupied, so the test-only proxy imports the development rules and targets port 3106. Normal development remains on 3000. No existing server was stopped. The fixture server extends the mock only for browser tests. Setup faults, HTTP throttling and fast retention tests use isolated interceptions.

| Scenario | Final observation | Comparison |
| --- | --- | --- |
| First formatted text and Stop | Cold medians 248 ms and 28.3 ms. Ranges 242.3–274.2 and 18.1–32.1 ms. Development run 250.5 and 8.3 ms. | Within 500 and 150 ms. Phase 5 measured backend events only. |
| Integrated stream | 1,500 timed samples at 50/s, 30.02 s, 268 observed paragraph updates and 134 ms p95 | Within 200 ms. Includes local transport and browser scheduling. |
| Optimized shared renderer | 149.6 ms p95, 250 renders, one highlight, no observed long tasks, 40,000-character code finalization 8 ms | Phase 5 recorded 149.8 ms and 251 renders. Limit 301 including final reconciliation. |
| Backend | Five direct runs yielded median first event 115.3 ms and median abort to zero active streams 10.1 ms. Proxy abort to new headers 229.3 ms including deliberate 100 ms wait and next mock delay. | Phase 5 medians 113.2 and 11.8 ms. A second UI generation also used the sole slot successfully after Stop. |
| Retention | 34 submitted, 30 visible, four evicted and zero after reset. Three turns remained visible under a one-pair request cap. One pagehide and one pageshow listener throughout 20 route and panel cycles. Collected JS heap 11.65 MB before, 13.31 MB after cycles, 12.82 MB after simulated page exit. | Server probe finished 110 requests with zero active streams and one connection listener. |
| Initial application | 296.37 kB raw and 85.22 kB estimated transfer. | Phase 5 measured 273.35 and 77.37 kB. Increases of 23.02 and 7.85 kB include the persistent chat. |
| Deferred rendering | MarkdownView entry 179 bytes. Shared lazy chunks 77.06 and 23.98 kB raw, with 22.25 and 8.95 kB estimated transfer. TypeScript grammar 8.24 kB raw. | Article and chat views share rendering code. Reading can already have loaded it. |
| Article and search regression | Median LCP 172 ms, CLS 0.0097 and 500-entry filter 11.2 ms | Phase 5 measured 180 ms, zero and 10.3 ms. Limits 2,500 ms, 0.1 and 100 ms. Static article benchmark blocks API access. |

The browser timing fixture stamps each sample on the same host clock, then observes paragraph text across animation frames. Timing approximates paint. The optimized renderer harness measures formatting separately. Browser heap includes route and grammar caches. These samples verify bounded retained views and stable lifecycle subscriptions, without proving absence of all leaks. Mock timing gives no estimate of real model quality or latency.

## Changed paths

- Checkpoint added contracts/chat-types.d.ts and web/src/app/chat/{context.ts,panel.html,panel.scss,panel.ts,protocol.ts,store.ts,stream-client.ts}. It modified contracts/chat.ts, server/src/{ai/chat.ts,config.ts,http/chat.ts} and server/test/{lifecycle.test.mjs,validation.test.mjs}.
- Recovery modified .gitignore, README.md, docs/{03-architecture,compatibility,mock-api}.md, e2e/{foundation.spec,playwright.config,shell.spec}.ts, web/src/app/chat/{context,protocol,store,stream-client}.ts, web/src/app/shell/layout.ts and web/src/styles.scss.
- Recovery added web/checks/chat.test.ts, e2e/{chat.spec.ts,chat-performance.spec.ts,mock-server.mjs,proxy.mjs}, docs/reports/phase-06-{recovery,report}.md and nine docs/reports/screenshots/chat-*.png files showing empty, completed, code, Persian, follow-up, interrupted, error, dark and mobile states.
- The ignored docs/reports/phase-06-review/ directory and docs/reports/phase-06-review.zip contain the path inventory, source copies, screenshots and recorded command output. No Phase 5 review artifacts changed.

## Commands and reproduction

From the repository root in PowerShell, use the existing portable runtime. The following commands summarize inspection and verification. The sandbox blocked worker creation during the initial run. The normal suites ran successfully with worker permission. An additional diagnostic run used node --test --test-isolation=none for the server and attempted Vitest with threads. The default runners passed in the full run.

```powershell
git status
git log --oneline --decorate -5
git diff --stat 445831c..55163ad
git diff --name-status 445831c..55163ad
git diff 445831c..55163ad
. .\tools\use-node.ps1
npm.cmd ls --all
npm.cmd audit --omit=dev
npm.cmd audit --json
npm.cmd run typecheck
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run build
npm.cmd run verify
npm.cmd test
node --expose-gc server/test/measure.mjs
$env:CAPTURE_CHAT='1'
node_modules\.bin\playwright.cmd test -c e2e/playwright.config.ts chat.spec.ts --workers=1
npm.cmd run e2e
git diff --check
git diff --check 445831c
git status -sb
```

For manual use, build once and activate the portable runtime in each terminal. Run npm.cmd run server in one terminal and npm.cmd run web in the other. Open http://127.0.0.1:4200 and confirm Mock mode. See [setup](../../README.md) for a fresh checkout.

## Final review and limits

Reviewed the complete Phase 6 delta against 445831c including new untracked files. Fixed placeholder wiring, focus wrapping, mixed-direction list spacing, late configuration handling, malformed terminal framing and unused body cleanup. No unresolved blocking finding. Accessibility evidence covers automated keyboard, DOM and browser checks. Physical devices, human screen-reader assessment, live providers and production deployment remain unverified. Local quotas reset with the process. The assistant simulates a fixed programming example and cannot answer arbitrary questions.

Git remains on main at 55163ad, aligned with origin/main at inspection. Recovery changes are unstaged, with 14 modified and 16 new trackable files. Git whitespace checks passed with Windows line-ending notices. Reports remain trackable. No commit, push, history edits, global runtime changes or Phase 7 work.
