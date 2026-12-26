# Phase 7 desktop verification

The approved working tree at 55163ad includes the completed Phase 6 recovery changes. This review uses the requirements, PRD, architecture, plan, authoring guide and Phase 1–6 reports, including the recovery assessment. Desktop is the acceptance target. Existing mobile cases run as regressions. REV-06-01 and manual screen reader verification are deferred.

| PRD criterion | Verification |
| --- | --- |
| A1 · Find and read | Article catalog unit checks, library search by metadata, empty results, missing route recovery, direct URLs, contents anchors and browser history in articles.spec.ts. The manifest selects three independent content types. |
| A2 · Learn by example | Hybrid animation lesson with a local image, original source, notice component, and motion preference controls. Markdown signals and component reading-list routes exercise the other loaders. Content and article suites check clipboard source, unique headings, approved registry keys and invalid metadata. |
| A3 · Shell | Desktop three-column bounds, theme persistence, panel toggle, focus restoration and twenty navigation cycles. The normal-server desktop check also opens an article by keyboard and preserves its conversation on panel close. |
| A4 / A4a · Conversation and formatting | Same-origin POST, multiline paste, IME handling, eligible prior turns, progressively formatted lists, tables, closed and open fences, Persian prose and LTR code. Tests compare clipboard output with source and inspect the DOM during fragmented unsafe input. |
| A5 · Interrupt and recover | Tests cover busy, rate, quota, timeout, malformed stream, incomplete EOF, duplicate sequence, cancellation, stale completion and setup retry. They verify editable rejection, bounded history, retained partial output, follow-up exclusion, New chat, panel visibility and reload. |
| A6 · Trust boundary | Request assertions across article routes permit only explicit role and content pairs. Fetch omits referrer and credentials. Node tests cover methods, Origin, Host, size, alternation, trusted instructions, concurrent reservations and transport interruption. |
| A7 · Inclusive use | Automated focus, keyboard, reduced motion, overflow, language direction, color samples and status tests. Native zoom passed in Edge at six levels through 200%. Automated checks passed in Edge, Firefox and WebKit. Manual screen reader verification is deferred. |

## Security review

The Markdown renderer maps tokens to fixed Angular templates. It escapes raw markup, restricts links, and accepts only approved editorial images. Only sanitized syntax-highlighter output reaches the HTML binding. Streaming tests inspect partial and final DOM. API validation counts serialized bytes, Unicode units, message and context limits. The client caps pending SSE frames at 64 KiB, checks sequencing and terminal events, and aborts expired generations. The server stops provider work on timeout, disconnect or overflow.

The browser stores only the theme preference. Tests inspect local and session storage, cookies, indexed databases, outbound chat bodies and referrer headers. The backend logs its listening address. The mock provider uses local timers and deterministic text. The bundle check probes a forbidden server import and scans production JavaScript for the private marker.

Process-local quotas reset on restart and proxy clients can share a bucket. Loopback trust, synthetic token costs and development tooling define the deployment boundary. A public deployment would require a separate security review. The dependency findings and local-only scope are recorded in the release report.

## Reproduction on Windows

Use the README's verified portable Node archive and run from the project root. For a clean-install rehearsal, copy the root manifests, .npmrc and both workspace package.json files into a temporary directory, preserving web and server folder names, then run npm.cmd ci there. Use the complete source tree for application builds.

```powershell
. .\tools\use-node.ps1
npm.cmd ls --all
npm.cmd run typecheck
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run e2e
npm.cmd audit --omit=dev
node --expose-gc server/test/measure.mjs
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD/.runtime/phase07-browsers"
node_modules\.bin\playwright.cmd install firefox webkit
node_modules\.bin\playwright.cmd test -c e2e/desktop/playwright.config.ts
git diff --check
```

The regression suite starts its fixture on 3106. The separate desktop suite starts the README commands on 3000 and 4200, checks real API health and sends a bilingual programming question through the ordinary development proxy in Edge, Firefox and WebKit. Run the suites sequentially. Edge native zoom checks cover 100, 110, 125, 150, 175 and 200 percent. Desktop screenshots and logs use .runtime/phase07. Automated screen reader checks cannot establish compatibility with a screen reader. Manual verification is deferred. The review ZIP includes command transcripts and source with original relative paths.
