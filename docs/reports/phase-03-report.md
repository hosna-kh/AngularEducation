# Phase 3 · Safe shared content

**PASSED** · 2026-12-25 · Local development only

## Objective and result

Built a shared Markdown presentation layer for future article and assistant content. Preserved the Phase 2 shell, routes and backend. Reviewed the six design documents, both earlier reports, compatibility record, README, repository and Git state. Isolated Node 24.24.0 and npm 11.21.3 were used. No global installation changes.

[Renderer comparison](../markdown-renderer-comparison.md) records the trial builds, security decision and scorecard. Selected Marked 18.4.4 lexer with restricted standalone Angular views. The default ngx-markdown integration allowed unsolicited image loads and links outside policy. Removed that trial and its dependencies. The final fixture is deliberately separate from application routing.

## Files and responsibilities

| Created under web/src/app/content | Role |
| --- | --- |
| markdown-view.ts, markdown-view.html, markdown-view.scss | Angular views for headings 1–6, prose, emphasis, links, images, ordered, unordered and nested lists, blockquotes, tables, inline code and fences. Accept caller-provided heading IDs. Theme tokens, direction and local scrolling. |
| markdown.ts | Per-view stable token prefix, suffix lexer, final reconciliation, fence detection and original line endings for top-level fence copy. |
| content-policy.ts | Explicit HTTPS link policy and local editorial image checks. |
| code-block.ts, code-block.scss | Language label, bounded scrollable code, original-source copy, accessible success and manual selection feedback. |
| highlight.ts | Highlight.js 11.13.0 core with ten lazy grammar imports and alias mapping. |

- Added web/checks/content.ts, web/checks/content.test.ts, web/tsconfig.content.json, e2e/content-fixtures.ts, e2e/content.spec.ts and e2e/performance.spec.ts. Removed trial-only e2e/trial.spec.ts and replaced both previous marked and wrapper build entries, check files and respective tsconfig files with the content fixture.
- Updated web/angular.json, web/package.json, package.json and package-lock.json. The pree2e script builds the fixture. The single test worker keeps timing checks separate from other tests.
- Updated README, docs/01-requirement.md, docs/02-analysis-discussion.md, docs/03-architecture.md, docs/03-plan.md and docs/compatibility.md. Created the comparison, this report and six captures.

## Safety and behavior

- Input is a cumulative source snapshot. Streaming schedules at most one update per 100 ms. Completed prefix blocks retain their positions. The last ambiguous block is re-lexed within an 8 KiB UTF-8 suffix budget. Excess stays escaped until finalization. Ending streaming immediately flushes the latest snapshot, including pending partial content, cancels the timer and performs a full reconciliation. Destroying the view cancels callbacks. Future callers must enforce the message cap and ignore stale generations.
- Code stays literal until a matching fence closes. Unknown languages, failed imports and snippets over 8 KiB stay plain. Supported labels include TypeScript/ts, JavaScript/js, HTML/xml, CSS, SCSS, JSON, Bash/sh/shell, C#/cs/csharp, Python/py and SQL. No auto-detection. The component effect depends on source, language and closure. Stable inputs avoid re-highlighting. Copy excludes fences, delimiter newline and controls. Clipboard rejection shows manual instructions.
- Assistant is the default policy. Explicit HTTPS Markdown links only, with no URL credentials. HTML becomes text. No automatic assistant image loads. Editorial policy also permits local fragments and exact approved /articles/ raster paths. No arbitrary component compilation. Only Highlight.js output uses Angular-sanitized HTML binding. No trust bypasses.
- Prose uses automatic direction. Inline code and Latin sentence endings in mixed text use bidirectional isolation. Source blocks remain LTR. Semantic tables and lists, column headers, focusable scroll regions, native buttons and live status support keyboard and assistive use.

## Measurement evidence

Windows x64, Intel Core i7-1355U, 12 logical processors, about 23.6 GiB visible RAM. Headless Microsoft Edge 159.0.4402.55 via Playwright 1.66.1, default 1280 × 720 desktop, no emulated CPU throttling. Optimized fixture served by Playwright interception on a loopback URL. No remote content. Five independent browser runs. Each loaded the fixture five times with routing disabling HTTP caching. Timed from source update through visible syntax markup plus one animation frame. Median of the five per-run medians **38.9 ms**. Excludes bootstrap. The paint proxy samples DOM visibility and waits a further frame, not physical display timing.

| Run | 40,000 character fence finalization ms | Renders including terminal flush | p95 ms | Peak ms | Highlights |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 11.5 | 250 | 149.2 | 159.7 | 1 |
| 2 | 12.6 | 251 | 152.3 | 160.4 | 1 |
| 3 | 9.4 | 251 | 149.2 | 159.9 | 1 |
| 4 | 9.3 | 251 | 149.3 | 159.4 | 1 |
| 5 | 12.8 | 250 | 149.0 | 159.8 | 1 |

Every 30-second run delivered all 1,500 text increments at a target 50/s after a heading and a TypeScript fence. The harness counted buffer renders and Highlight.js calls. Median p95 **149.2 ms** against 200 ms. At most 251 renders against 301 allowed including terminal flush. No observed browser long task over 50 ms during the large-tail and stream measurement. The large code sample used plain fallback as intended. Separate fragmented cases exercise changing syntax, lists, table delimiters and cancellation.

Shell initial size 243.48 kB raw and 66.94 kB estimated transfer. Phase 2 delta zero. Optimized content fixture 234.21 kB and 70.46 kB, an increase over an empty isolated Angular entry of 137.76 kB and 41.48 kB including harness code. Lazy grammars are separate. Integrated route size remains unmeasured.

## Execution and acceptance

Representative executed commands from the workspace root, including the temporary trial before cleanup.

```powershell
. .\tools\use-node.ps1
git status --short --branch
npm.cmd run build -w web -- --configuration=wrapper
npm.cmd run e2e -- trial.spec.ts
npm.cmd uninstall -w web ngx-markdown zone.js --offline --no-audit --no-fund
npm.cmd install -w web --save-prod marked@18.4.4 highlight.js@11.13.0 --offline --no-fund --no-audit
npm.cmd ls --all
npm.cmd audit --omit=dev
npm.cmd audit --json
npm.cmd run typecheck
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run build -w web -- --configuration=content
$env:CAPTURE_CONTENT='1'
npm.cmd run e2e
npm.cmd run e2e -- performance.spec.ts --repeat-each=4
```

| Acceptance | Result |
| --- | --- |
| Strict peers, engines and builds | PASS. Dependency tree, Angular templates, TypeScript, backend build, shell and optimized fixture. |
| Editorial content and code | PASS. Heading ID, sibling composition, nested lists, tables, ten grammars, unknown code, exact copy and denial. |
| Progressive display | PASS. Fragment replay, stable fence DOM, final equivalence, pending text on cancellation and performance thresholds. |
| Security | PASS for tested hostile inputs. Mutation checks, execution sentinel, intercepted resource attempts, encoded link rejection and secret isolation. |
| Accessibility and layout | PASS for tested cases. Dark/light, Persian and English, inline direction, 320 px viewport and local overflow. |
| Regression | PASS. Vitest 17/17, Node 2/2, Playwright 12/12 including Phase 1 proxy and Phase 2 layout/history/focus. Four additional timing repetitions passed. |

## Review and limitations

Review fixed unwanted autolinks in malformed markup, wide cell wrapping, mixed punctuation direction and a test predicate that also matched complete closing fences. The clipboard test intercepts the API argument. The image test verifies approved requests without fetching real assets. Browser coverage is Edge only. No full accessibility certification, clean clone or physical mobile test. Performance is fixture-specific. Very large or pathological documents need separate evaluation before increasing caps. No real network stream or provider timing measured.

Production audit returned zero findings. Full audit repeated 13 moderate and 5 high development findings in the previously reviewed build dependency paths. [Compatibility and mitigations](../compatibility.md) remain applicable. No forced resolution or Angular major upgrade.

## Captures

[Light](screenshots/content-light.png) · [Dark](screenshots/content-dark.png) · [Highlighted code](screenshots/content-code.png) · [Mixed Persian and English](screenshots/content-mixed.png) · [Progressive](screenshots/content-progressive.png) · [Mobile](screenshots/content-mobile.png)

## Final Git status and boundary

Unborn master, all project files untracked including previous phases. No staged files, commits or pushes. Runtime, dependencies, dist and transient test output remain ignored. No article engine, search, manifest, table of contents, chat UI, history, SSE, backend feature, external AI request or deployment. Phase 4 requires explicit approval.
