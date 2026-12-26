# Dependency compatibility · Windows x64

Phase 1 baseline verified 2026-12-25 with strict engine and peer checks. The lockfile records the complete dependency graph. Reproduce with the [local instructions](../README.md).

| Package or tool | Resolved version | Evidence |
| --- | --- | --- |
| Node.js / npm | 24.24.0 Krypton LTS / 11.21.3 | Verified portable distribution, npm ci and npm ls --all |
| @angular/core, common, platform-browser, compiler, compiler-cli | 21.2.28 each | Standalone production build and template checks |
| @angular/build and @angular/cli | 21.2.34 each | Local CLI, SCSS and proxy smoke |
| typescript / @types/node | 5.9.3 / 24.19.5 | Strict Angular, Node and test compilation |
| rxjs / tslib | 7.8.2 / 2.9.1 | Angular peers resolved |
| marked | 18.4.4 | Direct candidate build and lexer smoke |
| ngx-markdown / zone.js | 21.3.0 / 0.16.4 | Separate wrapper build. Zone satisfies the declared peer. |
| highlight.js | 11.13.0 | TypeScript grammar smoke |
| vitest | 4.1.12 | Two tests passed |
| @playwright/test / playwright | 1.66.1 / 1.66.1 | Launched installed Edge 159.0.4402.55 headlessly |

[Angular 21](https://angular.dev/reference/versions) accepts Node ^24, TypeScript >=5.9 <6 and RxJS ^7.4. Angular build accepts Vitest ^4.0.8. The [wrapper manifest](https://raw.githubusercontent.com/jfcere/ngx-markdown/v21.3.0/lib/package.json) accepts Angular 21, Marked 17/18 and Zone 0.15/0.16. Installed Marked, Highlight.js and Playwright manifests require Node 20 or newer. Vitest supports Node 24. Independent candidate entry points and output directories share the lockfile. Neither is imported by the application. Renderer behavior and selection remain Phase 3 work.

## Phase 2 and 3 updates

- Angular Router 21.2.28 matches core. Phase 2 passed strict builds, isolation, two Vitest tests, two Node tests and six Edge tests including shell navigation, themes, history, responsive layout and focus. See [Phase 2 evidence](reports/phase-02-report.md).
- Phase 3 promotes Marked 18.4.4 and Highlight.js 11.13.0 to runtime dependencies. The wrapper and Zone entries above describe historical trials only. Removed ngx-markdown and zone.js after [comparison](markdown-renderer-comparison.md). The optimized content fixture replaces the trial build commands. No Angular version changed.
- Current npm ls --all passed under strict peers and engines. Fresh npm audit --omit=dev found zero production findings. Full audit repeated the same 13 moderate and 5 high development findings. The [path analysis and mitigations](reports/phase-02-report.md) still apply.

## Dependency review

Production audit returned zero findings. Full npm audit reported 13 moderate and 5 high development findings including transitive tar, htmlparser2, domutils, css-select and beasties. Angular CLI also brings deprecated glob 13.0.7. Angular 21 pins build tooling and several fixed dependency ranges require major changes. Avoid forced peer changes or untested major overrides. Critical CSS inlining is disabled. Use only trusted build inputs and the lockfile. Recheck advisories on Angular 21 updates and before handling external content. This remains a development supply-chain risk.

npm also reported unclassified install hooks for esbuild, lmdb, msgpackr-extract and @parcel/watcher. No global allowlist was changed. The Node API has no external runtime dependencies.

## Phase 4 verification

The article reader uses the existing Angular 21.2.28 router and compiler, Marked 18.4.4 and Highlight.js 11.13.0. No new dependencies or lockfile changes. Node 24.24.0 and npm 11.21.3 remain isolated. Strict dependency resolution passed. Phase 4 npm audits repeated zero production findings and the same 13 moderate and five high development findings. Continue the mitigations above. See [article verification](reports/phase-04-report.md) and [authoring instructions](authoring.md).

## Phase 5 verification

The mock API uses built-in Node 24 HTTP, event, timer, UTF-8 and cancellation facilities. No provider SDK, framework, dependency or lockfile change. Isolated Node 24.24.0 and npm 11.21.3 passed strict resolution, type checks, production builds and the [Phase 5 test suite](reports/phase-05-report.md). The Angular 21 development proxy forwarded progressive SSE and client disconnects without configuration changes. Phase 6 adds browser consumption below.

The repeated production audit found zero vulnerabilities. The full audit returned the same 13 moderate and five high development findings listed above. Keep the existing mitigations. The loopback server and in-memory quotas are not suitable for anonymous public access.

## Phase 6 verification

Angular 21.2.28 standalone components, Signals, deferred views, Fetch streams, AbortController, fatal UTF-8 decoding and ResizeObserver passed local tests under Edge 159.0.4402.55 on Windows. The browser and Node 24.24.0 share a declaration file without broadening the browser compiler root. npm 11.21.3 resolved the existing lockfile tree under strict peers and engines. No dependency changes. Production audit returned zero findings. Full audit repeated 13 moderate and five high development findings. Continue the development mitigations above. Playwright uses the development proxy with a test-only target on port 3106. See the [recovery assessment](reports/phase-06-recovery.md) and [verification report](reports/phase-06-report.md).

## Phase 7 desktop verification

The pinned Node and npm runtime completed a clean workspace installation and strict builds. Playwright uses installed Edge and project-local Firefox and WebKit builds for the desktop compatibility checks. Browser versions, outcomes and remaining acceptance checks are recorded in the [Phase 7 report](reports/phase-07-report.md).
