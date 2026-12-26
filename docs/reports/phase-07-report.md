# Phase 7 Â· Desktop technical MVP review

## Verification scope

Reviewed the approved local mock application on main at 55163ad with the Phase 6 working-tree additions present. Desktop Web is primary. Mobile-specific work and REV-06-01 are deferred while prior responsive behavior and regression cases stay intact. The baseline includes the article library, persistent assistant, shared Markdown renderer and loopback Node API. The acceptance matrix and reproduction commands are in [Phase 7 verification](phase-07-verification.md).

## Build, installation and authoring

The project runtime verified its pinned archive and selected Node 24.24.0 and npm 11.21.3. An isolated npm ci with the workspace manifests, lockfile and strict npm settings installed 439 packages and audited 442. npm ls --all, type checking, frontend and backend builds, browser import and bundle isolation, and production audit succeeded. The clean installation also built an isolated copy of the source after adding one Markdown file and one manifest entry. The optimized output contained the new article. Component content uses the existing explicit component registry.

The regression suite passed 44 Vitest tests, 24 Node tests and 35 Edge tests. The dedicated desktop suite passed nine checks across Edge, Firefox and WebKit. Six native Edge zoom checks passed. A desktop check passed in Edge 159.0.4402.78, Firefox 162.0.1 and WebKit 27.2 through the real README services and default mock. Native Edge zoom checks passed at 100%, 110%, 125%, 150%, 175% and 200%. The normal README services used ports 3000 and 4200. One preliminary launch overlapped the regression server on 4200. After its ordinary shutdown, the normal workflow passed. No unrelated process was terminated.

## Performance

Windows x64, Intel Core i7-1355U, Edge 159.0.4402.78, loopback and one browser worker. Cold timings use five independent optimized browser contexts. Performance targets come from the approved PRD. Client timings measure simulated provider responses.

| Measurement | Phase 7 | Phase 6 | Budget |
| --- | --- | --- | --- |
| Initial JS and CSS / estimated transfer | 296.37 / 85.22 kB | Phase 6 baseline unavailable | Track growth |
| Median article LCP / CLS | 200 ms / 0.0097 | Phase 6 desktop baseline unavailable | 2500 ms / 0.1 |
| Median search paint, 500 entries | 14.1 ms | 11.2 ms | 100 ms |
| Median visible response / Stop | 263.1 / 15.6 ms | 248 / 28.3 ms | 500 / 150 ms |
| Integrated Markdown p95 | 133 ms over 1500 samples | 134 ms | 200 ms |
| Renderer harness | 149.4 ms p95, 251 renders, one highlight | 149.6 ms, 250 renders, one highlight | 200 ms, at most 301 renders |
| Long fence finalization | 12.2 ms, zero observed long tasks | 8 ms | 50 ms |
| Median abort to zero backend streams | 1.94 ms | 10.1 ms | Record cleanup |

After 34 submissions the browser retained 30 turns. Reset released all turn views. The 20-cycle navigation probe retained one listener each for pagehide and pageshow. JS heap after collection was 11.67 MB before cycling, 13.33 MB after cycling and 12.96 MB after clearing. At request 110 the backend reported zero active streams and one connection listener. Heap samples include application caches.

Edge 159.0.4402.78, Firefox 162.0.1 and WebKit 27.2 passed the normal local workflow. Native Edge zoom at 100%, 110%, 125%, 150%, 175% and 200% retained equal page and viewport widths. Mock badge contrast measured 6.29:1 in light mode and 6.38:1 in dark mode. Manual screen reader verification is deferred.

## Findings and scope

| Severity | Finding and disposition |
| --- | --- |
| High and moderate, development dependencies | Full install audit reported the known five high and 13 moderate findings. Production npm audit reported zero. Continue locked, trusted build inputs and the compatibility guide's mitigations. |
| Informational, resolved | A temporary port collision came from overlapping verification commands. Sequential execution verified the normal workflow. |
| Deferred | REV-06-01 mobile keyboard behavior and mobile-specific acceptance follow the desktop-first scope. Manual screen reader verification is deferred. Automated keyboard, focus, status, color contrast, native zoom and cross-browser checks passed. |

Security checks exercised role validation, context and byte limits, hostile Markdown, remote images, error redaction, storage and request isolation, SSE sequence validation and cancellation. Automated desktop checks measured 6.29:1 mock badge contrast in Edge and verified polite status roles without a per-token live region. Manual screen-reader interaction was not performed. The mock provider abstraction stays local. Production deployment, distributed rate controls and real provider quality require separate evidence.


