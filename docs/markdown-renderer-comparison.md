# Phase 3 renderer decision

**Selected Marked 18.4.4 with restricted Angular views.** Only this implementation passed the mandatory security and feature gates. No ranking by size was needed.

## Method

Both candidates used standalone Angular 21.2.28 production builds, the same shell stylesheet and the prose and hostile strings retained in [content-fixtures.ts](../e2e/content-fixtures.ts). Playwright fulfilled the build files from disk and intercepted all other browser requests. The first probe bound a changing string to ngx-markdown 21.3.0 with provideMarkdown and normal Angular sanitization inside a dir=auto section. A sibling element checked composition. A second probe supplied a partial heading and paragraph, an open TypeScript fence, the closed fence and partial hostile text. The wrapper was removed after measurement.

The second candidate uses the Marked lexer, fixed Angular templates and a shared code component. It adds a 100 ms buffer, stable prefix and bounded mutable suffix. The retained [browser suite](../e2e/content.spec.ts) tests both assistant and editorial modes. Comparison applies to the tested integrations. A custom wrapper with additional transformations could behave differently.

## Scorecard

Security, all required presentation behaviors and the progressive budgets are hard gates. Missing evidence cannot count as a pass. The wrapper trial ended at the security gate, so no full performance qualification was attempted for it.

| Gate | ngx-markdown trial | Restricted Angular trial |
| --- | --- | --- |
| Angular 21 build and bootstrap | Pass with Zone peer installed | Pass without wrapper or Zone |
| Heading, bold, italic, lists, quote, table and inline code | Pass | Pass |
| Partial prose and unfinished fences | Recognizable text and pre/code, including a synthesized newline | Pass, retain source until a matching close |
| Buffered formatting and cancellation | No stable block or terminal controller in the binding | Pass, one terminal reconciliation and retained pending source |
| Highlight.js and original-source copy | Missing in trial. Needs code transformation and clipboard integration | Pass, ten grammars, escaped fallback, exact copy and denial feedback |
| Direction and accessibility | Outer direction only. No per-block isolation, copy status or scroll region controls | Pass for tested mixed prose, isolated code, table headers, focusable overflow and live copy status |
| Script and event attributes | Sanitizer stripped script and event attributes in probe | Pass, inert interpolation throughout |
| URL and network policy | **Fail**. Kept data and protocol-relative links and initiated image requests | Pass. Explicit HTTPS links only for assistant, no image requests or executable DOM |
| Approved images | Failed separation between contexts | Pass, exact local raster allowlist only |
| Article composition and heading IDs | Sibling works, generated heading lacked required ID | Pass, sibling retained and supplied ID present. No registry or contents feature implemented |
| Stable highlighting and latency | Unqualified after security failure | Pass, see [measured evidence](reports/phase-03-report.md) |
| Complexity and maintenance | Small initial binding. Requires pre-DOM link/image filtering, block direction, code controls and streaming lifecycle adapters | More template code, one explicit policy surface and no generated HTML traversal. Maintain token mappings and regression fixtures |

### Browser evidence

The wrapper produced an img for both raw HTML and a Markdown tracker. Across five hostile updates Playwright intercepted five attempts each to invalid.test/x and invalid.test/pixel. No requests reached those destinations. It retained a data:text/html link, a protocol-relative address and a percent-encoded relative path. The probe did not demonstrate JavaScript execution. The attempted resource loads alone disqualify the tested binding.

The restricted trial inspected live DOM mutations across partial prefixes and the terminal view, checked an execution sentinel, and recorded zero unexpected requests. Raw scripts, event markup, SVG, iframes, malformed tags and encoded protocols stayed inert. The separate editorial test intercepted exactly one approved local path. No security bypass, custom compiler, automatic AI images or executable demos.

## Size and timing

| Optimized build | Initial raw | Estimated transfer |
| --- | ---: | ---: |
| Phase 2 shell | 243.48 kB | 66.94 kB |
| Phase 3 shell | 243.48 kB | 66.94 kB |
| Empty Angular fixture with shared styles | 96.45 kB | 28.98 kB |
| Wrapper fixture | 233.56 kB | 68.01 kB |
| Restricted fixture with controls and instrumentation | 234.21 kB | 70.46 kB |

Shell delta is zero because neither test entry is imported by a route. Relative to the empty fixture the selected content implementation adds 137.76 kB raw and 41.48 kB estimated transfer, including its harness. Each grammar is a separate lazy chunk of 0.62–17.52 kB raw. These are isolated costs, not a prediction for the future integrated application.

The wrapper's five prose updates took 121.1, 32.9, 33.0, 33.4 and 33.3 ms from changing the input to two animation frames. Its open fence and closed fence median times were 33.2 and 33.0 ms. The restricted trial waits for actual syntax highlighting plus a frame. Its longer stream test measures visibility per character. These endpoints differ, so timings cannot establish a direct speed ranking. See the [phase report](reports/phase-03-report.md) for hardware and results.

## Residual risk

Only the documented Markdown subset is supported. Long ambiguous suffixes can temporarily lose formatting and later syntax can revise tentative blocks. New token types require explicit review. Revalidate on Marked and Highlight.js updates. Clipboard tests check the argument supplied to the browser API, independent of OS clipboard normalization.
