# 03 · Implementation plan for approval

**Gate zero** Scope and overall architecture accepted. Explicit plan approval required before Phase 1. No local toolchain changes without approval. Phases 1–7 deliver Milestone A, the Local Technical MVP. Phase 8 is mandatory for Milestone B, the Local Functional Release. No permanent name, purchases or deployment.

## Delivery rules

Each phase includes code, tests and review. For completion, record commands, results, acceptance evidence, unresolved risks and changed files in the phase report. Review the diff for scope, accessibility, privacy, unnecessary dependencies and regressions. Resolve failed gates before dependent work. Use deterministic mock data and synthetic code exclusively in automation. Paths below describe future work relative to the repository. UI feature paths are under web/src/app.

## Phase 1 · Local foundation

- **Objective and scope** Establish reproducible separate browser and server builds, shared wire types and local test harness.
- **Dependencies** Gate zero. Check Node 24 availability. Obtain explicit permission before changing the local toolchain. If unavailable, record the blocker and keep this gate open.
- **Tasks** Create npm workspaces, align Angular 21 CLI and runtime, enable strict TS, verify dependency peers and engine support, configure SCSS, Vitest, Node tests, Playwright and same-origin local proxy. Keep environment files ignored. Set server defaults to loopback and mock.
- **Expected files** package.json, package-lock.json, .gitignore, web/angular.json, web/proxy.conf.json, server/tsconfig.json, contracts/chat.ts, e2e/playwright.config.ts, README.md.
- **Output and tests** Clean install, type checks, production build, smoke tests and proxied local request with no external credentials. Confirm browser bundles cannot import server configuration.
- **Acceptance and completion** A fresh checkout builds and runs locally using documented commands. Record exact versions and dependency review. No paid calls. Mandatory compatibility gate in docs/compatibility.md covering Angular 21 CLI/runtime, Node 24, TypeScript 5.9, RxJS 7, ngx-markdown and Marked candidate stacks, Highlight.js, Vitest and Playwright. Check official matrices, engines and strict peer resolution, then build each isolated candidate, run a grammar smoke test, Vitest and browser launch checks. Document exact versions and evidence. Resolve conflicts or obtain approval for a revised baseline before proceeding. No forced peer overrides.

## Phase 2 · Shell and navigation

- **Objective and scope** Establish the reading layout and persistent chat host independent of real content.
- **Dependencies** Phase 1.
- **Tasks** Implement routes, header, navigation, outlet and persistent panel. Add semantic color tokens, system preference, optional theme override, mobile modal, focus containment, Escape and opener restoration.
- **Expected files** app.routes.ts, shell/layout.*, shell/theme.ts, web/src/styles.scss, e2e/shell.spec.ts.
- **Output and tests** Responsive shell with temporary route fixtures. Exercise two routes, back/forward, theme changes, keyboard focus, 320 px reflow and desktop widths.
- **Acceptance and completion** A3 and A7 shell checks pass. Same chat owner survives routing. Only theme preference is stored.

## Phase 3 · Safe shared content

- **Objective and scope** Provide one renderer for editorial Markdown and assistant output.
- **Dependencies** Phase 1. Can proceed independently of shell development.
- **Tasks** First run a small isolated proof of concept comparing ngx-markdown and restricted Marked views on identical article and streamed fixtures. Use shared code controls and public hooks. Record results in docs/markdown-renderer-comparison.md. Adopt only the simplest passing option and remove unused trial dependencies. Implement the selected renderer with the [stable blocks and buffered tail design](03-architecture.md), URL and asset policies, accessible tables, grammar loading, copy feedback and direction handling.
- **Expected files** content/markdown-view.*, content/content-policy.ts, content/code-block.*, content/*.spec.ts.
- **Output and tests** Render fixture sets covering nested lists, headings, tables, links, images, mixed Persian and English, malformed and incomplete fences, raw HTML, encoded unsafe schemes and event attributes. Test exact clipboard contents and permission denial. Replay split headings, paragraphs, nested lists, partial table delimiters, links, fences and oversized tails. Pause before done, Stop mid-fence and interrupt during pending updates. Compare final source and formatted output to safe fixtures. Count parses, highlight calls and paint latency.
- **Acceptance and completion** Both trials must be assessed against A2, A4a, A6, mixed direction, component siblings, heading ID parity and all applicable [stream performance gates](02-prd.md). Require zero unsafe intermediate DOM or network effects, exact copy and no unchanged fence rehighlight. Reject failures. Rank passing solutions by fewer custom adapters, then maintained lines, then extra dependencies. If neither passes, pause selection for review.

## Phase 4 · Article library

- **Objective and scope** Deliver the first original Angular article and reusable author workflow.
- **Dependencies** Phases 2 and 3.
- **Tasks** Validate manifest, filter normalized metadata, fetch requested blocks only, resolve registry and descriptors, allocate heading IDs, navigate fragments and handle missing files. Author notice example, original illustration, Markdown sections and reduced-motion behavior. Add component-only and Markdown-only test routes.
- **Expected files** articles/catalog.ts, articles/reader.*, articles/search.*, articles/contents.*, articles/blocks/registry.ts, articles/blocks/notice-example.*, web/public/articles/manifest.json, web/public/articles/motion/, docs/authoring.md, e2e/articles.spec.ts.
- **Output and tests** Verify deep links, refresh, rapid route changes, no results, duplicate and Unicode headings, literal suffix collisions, descriptor parity, unknown component rejection, copy and asset loading. Compile editorial examples separately as trusted fixtures.
- **Acceptance and completion** A1–A2 pass. Add a test article using existing blocks without changing app logic. Review English prose, alt text and motion fallback.

## Phase 5 · Mock streaming API

- **Objective and scope** Deliver a bounded server endpoint independent of the UI.
- **Dependencies** Phase 1 and agreed [wire contract](03-architecture.md).
- **Tasks** Implement origin and body checks, strict schema, context trimming, prompt builder, rate and usage reservations, provider interface, mock and SSE writer. Add configurable mock delay, bilingual content, midstream failure, timeout and missing finish via test configuration only. Implement the limits table and public configuration allowlist from the architecture.
- **Expected files** server/src/http/{chat,limits,validation,stream}.ts, server/src/ai/{provider,prompt,mock}.ts, server/src/config.ts, server/.env.example, server/test/, contracts/fixtures/.
- **Output and tests** Exercise real local HTTP with malformed JSON, unknown fields, forged roles, overflow including chunked uploads, quota races, daily reset, timeout, upstream errors, slow consumers and disconnect. Capture fake upstream arguments and scan logs/errors for sentinel secrets. Test invalid settings, stricter provider overrides, exact boundaries, combined token reserve, configuration redaction and rejection of an intact oversized question.
- **Acceptance and completion** A6 server checks pass. Invalid requests never reach generation. Verify sequence and terminal rules, mock cancellation and cleanup. Record limiter behavior across restarts.

## Phase 6 · Conversation and integration

- **Objective and scope** Complete independent streaming chat and interruption UX.
- **Dependencies** Phases 2, 3 and 5. Use phase 4 for final cross-article checks.
- **Tasks** Implement Fetch decoder, generation guards, bounded root store, turn trimming, composer shortcuts, user and assistant views, scroll behavior, statuses and accessible errors. Wire Stop, New Chat, page exit and timeout. Show explicit mock status.
- **Expected files** chat/{store,stream-client}.ts, chat/panel.*, chat/composer.*, chat/user-message.*, chat/assistant-message.*, chat/*.spec.ts, e2e/chat.spec.ts. Apply separate visible and request budgets. Integrate progressive rendering and generation-safe terminal reconciliation.
- **Output and tests** Split Persian UTF-8 bytes and SSE delimiters, coalesce events, repeat text, duplicate sequence, skip sequence and cut EOF. Test rapid send, IME, follow-ups, close/reopen, navigation, theme, refresh, Stop before/after first delta, reset during abort, late callbacks, offline and provider errors. Force context trimming without visible loss, visible eviction with notice, incomplete pair exclusion, editable rejection and cache release. Repeat A4a through the proxy.
- **Acceptance and completion** A3–A6 pass with mock. Compare captured requests across article routes. Verify actual proxy disconnect aborts the mock, partial output survives Stop and stale events cannot repopulate reset chat.

## Phase 7 · Milestone A verification and review

- **Objective and scope** Validate the combined local release and document operation.
- **Target priority** Desktop Web is primary. Verify desktop browsers and native browser zoom through 200%. Mobile specific work and acceptance are deferred. Preserve existing responsive behavior and regression cases. REV-06-01 is deferred. Manual screen reader verification is deferred, and automated accessibility, keyboard and focus checks remain required.
- **Dependencies** Phases 1–6.
- **Tasks** Run full regression, inspect browser storage and network, review security boundaries, measure [PRD budgets](02-prd.md) and check focus, contrast, zoom, touch, RTL, reduced motion and screen reader announcements manually. Test desktop Chromium, Firefox and WebKit plus mobile emulation.
- **Expected files** e2e/{accessibility,performance,privacy}.spec.ts, README.md, docs/local-development.md, docs/verification.md.
- **Output and tests** Record A1–A7 evidence and performance profile. Rehearse installation, frontend and backend startup, environment variables, mock scenarios, tests and troubleshooting from a clean checkout. Document live configuration prerequisites without inventing credentials.
- **Acceptance and completion** All mock A1–A7 checks including A4a pass. Resolve review findings and deliver local instructions. Mark Milestone A complete. Keep B pending until Phase 8 passes.

## Phase 8 · Milestone B required live integration

- **Objective and scope** Deliver the Local Functional Release through one approved replaceable live adapter.
- **Dependencies** Phase 7. Groq remains a candidate only. Before integration record dated official links for model and streaming availability, free-tier eligibility, pricing, region, retention and data controls. Obtain separate explicit approval for provider and model selection, budget, data use, activation and live requests before any account action or external AI call. Verify actual account quotas and eligibility before sending. Run the authorized six-case bilingual trial from the PRD before integration. Pause for a new decision if evidence is missing or results fail.
- **Tasks** Configure server-only model and key, validate token accounting, disable provider storage where applicable, translate streams and finish reasons, propagate abort and enforce account-specific caps. Document real setup, data handling, rollback to mock and key rotation.
- **Expected files** server/src/ai/live-provider.ts, server/src/config.ts, server/.env.example, server/test/live-provider.spec.ts, docs/local-development.md. Record eligibility, quality scores and approval scope without message bodies in docs/provider-review.md.
- **Output and tests** Automate only against fake upstream including malformed responses, quota errors, redaction and cancellation. Within approved authorization repeat the six live cases manually through the local UI and verify configuration instructions from a clean setup.
- **Acceptance and completion** Require adapter contract tests, fail-closed configuration, documented real setup and all six [Milestone B cases](02-prd.md) passing through the approved provider. Keep mock as default. Missing approval, access or live evidence blocks B. No deployment.
