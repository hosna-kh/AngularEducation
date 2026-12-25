# Phase 4 · Article library

**PASSED** · 2026-12-25 · Local development only

## Summary

Started from a clean main branch at 776d2a4. Inspected the approved design documents, review response, renderer comparison, compatibility record, earlier reports, README, repository and available instructions. Used the isolated Node 24.24.0 and npm 11.21.3 runtime. No global installation changes.

The existing shell now displays three original English articles and a searchable library. The header, themes, mobile dialogs and independent assistant placeholder remain in place. The root keeps the animations landing page. Direct navigation to /articles opens the library.

| Route | Format | Educational material |
| --- | --- | --- |
| /articles/animations | Hybrid | CSS transitions and keyframes, Angular enter and leave, dismissible notice, reduced motion and a local illustration exported from the existing shell artwork |
| /articles/signals | Markdown | Shopping basket demonstrating reads, set, update, computed, effect and common mistakes |
| /articles/components | Angular | Standalone reading list with native controls, input, output and parent composition |

Reviewed framework behavior against Angular's [animation guide](https://angular.dev/guide/animations), [signals guide](https://angular.dev/guide/signals), [inputs](https://angular.dev/guide/components/inputs) and [outputs](https://angular.dev/guide/components/outputs). The product compiles only application components. A separate local no-emit compiler check used manually authored equivalents of the teaching examples. It did not compile or execute arbitrary Markdown.

## Architecture and review

- A typed static manifest in the source tree gives compile-time checking of discriminated references and registry names. Each entry has a stable ID, slug, title, description, category, keywords, content type and ordered references. Version and local image with alt text are optional. A prebuild test checks metadata, paths, files and Markdown heading levels. The explicit registry maps approved own keys to literal lazy imports. No database or dynamic template compiler.
- The sidebar and library use the same search component. Each normalized term must occur in the combined metadata. Blank queries restore the collection. Results initially display 20 entries with a More articles control. The larger benchmark is a separate build.
- The reader loads the active article only. Independent references resolve concurrently and display in manifest order. Successes are cached in memory. An abort signal and stale-result checks protect navigation. Failed assets show retry and library recovery. Unknown slugs have a recovery link.
- The shared lexer extracts top-level H2 and H3 headings. Each registered block declares headings in display order. A common allocator handles Unicode, duplicate headings, literal suffixes and reserved shell IDs. Nested fragment links restore focus after asynchronous rendering with sticky-header clearance. The metadata title supplies H1.
- The shared renderer remains the sole Markdown view. Its nested fence handling now restores original line separators after Marked removes list and quote markers. Tests inspect the actual text passed to the clipboard API, including tabs, CRLF and mixed line endings. No direct system clipboard access is required.
- Review resolved type-only narrowing, category-aware accessible selectors and keyboard wrap order. Limited Node types to test configuration. The assistant owner and the rendered code node remained intact through their respective navigation and theme checks.

## Files

**Added**

- web/src/app/articles/{catalog,manifest,search,loader,contents,reader}.ts, reader.html and blocks/{registry,notice,components}.ts.
- web/public/articles/signals.md and motion/{intro.md,practice.md,entry.png}.
- web/checks/articles.test.ts, web/checks/search.ts, web/tsconfig.search.json, e2e/articles.spec.ts and e2e/article-performance.spec.ts.
- docs/authoring.md, this report and eight screenshots linked below.

**Modified**

- web/src/app/app.routes.ts, web/src/app/shell/layout.html and layout.ts, web/src/styles.scss, web/src/app/content/markdown.ts.
- web/angular.json, web/tsconfig.checks.json, web/package.json, package.json and e2e/shell.spec.ts.
- README.md, docs/03-architecture.md and docs/compatibility.md.

## Production build and performance

Windows x64, Intel Core i7-1355U, 12 logical processors, about 23.6 GiB visible RAM. Headless Edge 159.0.4402.55 via Playwright. Five fresh 1440 × 960 contexts loaded optimized files through intercepted loopback requests without HTTP caching. Timings below are medians from the final suite. Browser performance observers captured LCP and layout shifts before navigation. DOM visibility sampled by animation frame is a paint proxy.

| Metric | Phase 4 | Comparison |
| --- | ---: | --- |
| Initial raw JS and CSS | 273.35 kB | Phase 3 243.48 kB, +29.87 kB |
| Estimated transfer | 77.37 kB | Phase 3 66.94 kB, +10.43 kB |
| LCP with image | 188 ms | ≤2500 ms |
| CLS | 0 | ≤0.1 |
| First rendered Markdown heading | 170.2 ms | From navigation start |
| Highlighted code visible | 184.1 ms | From navigation start |
| Animation to signals navigation | 40.7 ms | Click to next heading plus frame |
| 500-entry filter | 12.3 ms | ≤100 ms, input to unique match plus frame |
| Progressive p95 | 149.4 ms | Phase 3 149.2 ms, ≤200 ms |

Lazy chunks measured 83.16 kB for the reader, 23.98 kB for shared lazy code, 4.50 kB for the component lesson and 1.62 kB for the notification. Ten grammar chunks remain demand-loaded at 0.62–17.52 kB. The library requested no Markdown. The initial hybrid page requested only its two Markdown files. Twenty article and panel cycles fetched three unique Markdown files once each. The 500-entry test uses the same search component in a separate optimized entry. The Phase 3 isolated 30-second progressive regression showed 1,500 visible increments, 250 renders, one highlight and no observed long tasks. No chat transport was introduced.

## Verification and commands

| Gate | Final evidence |
| --- | --- |
| Strict dependency tree, type checks, production builds | PASS. Angular, TypeScript, backend, optimized content and search fixtures. No lockfile or dependency changes. |
| Unit and API tests | PASS. 33/33 Vitest including the 16 prebuild checks, 2/2 Node. |
| Playwright | PASS. 24/24 including article, performance, renderer, proxy and shell regression suites. |
| A1 finding and navigation | PASS. Metadata search, clear, empty state, three entry formats, direct refresh, history, unknown pages, failed and superseded requests. |
| A2 learning and copy | PASS. Article examples, working demos, image, duplicate fragments, heading parity and original clipboard text. |
| A3/A7 shell | PASS. Same owner through 20 switches, focus, keyboard, light/dark/system, reduced motion and no page overflow at 320, 390, 768, 959, 1024 and 1440 CSS pixels. |
| Security | PASS for tested cases. Path and registry rejection, approved local images, inert hostile markup, encoded URL tests, intercepted network checks, secret sentinel and backend import rejection. |

Executed commands included the following, with targeted test reruns during review.

```powershell
git status -sb
git log -1 --oneline
. .\tools\use-node.ps1
npm.cmd ls --all
npm.cmd audit --omit=dev
npm.cmd audit --json
npm.cmd run typecheck
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run build
npm.cmd run verify
npm.cmd test
node_modules\.bin\ngc.cmd -p .runtime/editorial-check/tsconfig.json --noEmit
$env:CAPTURE_ARTICLES='1'
npm.cmd run e2e
git diff --check
git status -uall --short
```

The example-only compiler fixture is temporary and ignored. Production and test builds require no such fixture. The screenshot flag was used in the capture run. The final regression ran without recapturing.

## Risks and boundaries

Production audit returned zero findings. Full audit repeated 13 moderate and five high development findings in the existing toolchain. Retain the [documented mitigations](../compatibility.md). No forced upgrade. Measurements describe local optimized assets, not remote hosting. Mobile tests used resized Edge viewports. No physical device, assistive technology or full accessibility certification. Cache lifetime is the page session. Refresh after changing a cached Markdown file. The table of contents covers top-level H2/H3 and registered descriptors. Full-text search remains out of scope.

## Captures

[Desktop](screenshots/article-desktop.png) · [Mobile](screenshots/article-mobile.png) · [Dark](screenshots/article-dark.png) · [Search results](screenshots/article-search.png) · [Contents](screenshots/article-contents.png) · [Hybrid demonstration](screenshots/article-hybrid.png) · [Highlighted code](screenshots/article-code.png) · [Component lesson](screenshots/article-component.png)

## Startup and Git state

In each PowerShell terminal run `. .\tools\use-node.ps1`. Build with `npm.cmd run build` and start `npm.cmd run server` and `npm.cmd run web` separately. Visit http://127.0.0.1:4200/articles. See the [README](../../README.md) and [authoring guide](../authoring.md).

Final branch main remains at 776d2a4. Changes are unstaged, including new files. Nothing committed, pushed, deployed or rewritten. No assistant feature, provider calls, server endpoints or Phase 5 work. Explicit approval is required for Phase 5.
