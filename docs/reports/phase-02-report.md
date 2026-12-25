# Phase 2 · Shell and navigation

**PASSED** · 2026-12-25 · Local development only

## Objective and implementation

Provide the reading layout and preserve one assistant host across routes without adding article infrastructure or chat. Reviewed the six design documents, Phase 1 report, compatibility record, README and Git inventory. No applicable AGENTS.md found. Corrected the stale Node gate statement in the Phase 1 report. Verified isolated Node 24.24.0 and npm 11.21.3.

- Standalone Layout owns the sticky header, navigation, main router outlet and separate AssistantHost. Only the routed sample changes. The host remains mounted even when its dialog closes. Playwright retained the original DOM element across closing, reopening and browser history.
- The neutral Angular Articles label is temporary. The root redirects to /articles/animations. Other fixtures use /articles/signals and /articles/components. The wildcard displays a recovery link. Router scroll restoration handles history.
- Desktop uses three grid columns. Closing the assistant removes its track while the article stays within 68ch. Below 960 CSS pixels the navigation drawer and full-screen assistant use native modal dialogs with scroll lock, keyboard wrapping, Escape and opener restoration. The sticky header includes a keyboard skip link.
- Theme uses a Signal, system color preference, CSS light-dark values and semantic custom properties. Light, dark and system are the only choices. Only the theme key is stored. Storage denial leaves in-memory switching available.
- Added only @angular/router 21.2.28 to match core. No UI kit, tracking, permanent branding, Markdown selection, search, AI calls, streaming or persistent conversation state.

## File inventory

Created web/src/app/app.routes.ts and web/src/app/shell/{layout.ts,layout.html,theme.ts,icon.ts}, e2e/shell.spec.ts, this report and four images below. Modified web/src/{main.ts,styles.scss}, web/package.json, package-lock.json, e2e/foundation.spec.ts, README.md and docs/reports/phase-01-report.md. The foundation assertion now checks the routed heading while retaining the bootstrap, API, proxy and browser error checks. No server changes.

## Security review

The prior audit and post-install npm audit both show **13 moderate and 5 high development findings**. npm audit --omit=dev found **zero**. Counts include dependent packages, not 18 independent attack paths. High packages are beasties, css-select, htmlparser2, domutils and tar. Remaining packages below are moderate. Representative paths follow the lockfile. Version ranges describe the affected leaf ranges in this audit, not recommended pins.

| Dependency path | Exposure and mitigation |
| --- | --- |
| @angular/build → beasties → css-select → css-what or domutils. Beasties also uses htmlparser2 → domutils. | [CSS selector processing](https://github.com/advisories/GHSA-4x64-245j-54h4) through css-what 8.0.0 and [expensive DOM operations](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) through domutils 4.0.2. Critical CSS inlining remains disabled. Build only trusted templates and styles. |
| @angular/build and @angular/cli → semver | [Range parsing denial of service](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) in affected 7.x through 7.8.5. Keep dependency ranges reviewed and fixed by lockfile. |
| @angular/cli → pacote → npm-packlist → ignore-walk → minimatch. Parallel path through sigstore → @sigstore/tuf → tuf-js → @tufjs/models → minimatch. | [Pattern amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249) through minimatch 11.0.7 in affected majors. Do not feed untrusted package metadata or patterns to CLI tasks. |
| @angular/cli → pacote → cacache → glob → minimatch | [Ignore pattern expansion](https://github.com/advisories/GHSA-qxr8-q827-836c) in glob 9 through 14.0.5. Keep glob inputs local and reviewed. |
| @angular/cli → pacote → tar | [Archive handling](https://github.com/advisories/GHSA-25mm-r35j-6hgm) and [symlink containment](https://github.com/advisories/GHSA-3wwj-8j6r-q339) findings through tar 8.0.1. Avoid untrusted archives, CLI package additions and privileged builds. Use lockfile integrity checks. |

npm suggests a non-forced fix for glob and tar, but current parents constrain them to affected majors 13 and 7 respectively. Verify actual resolution before accepting a future update. For other paths npm proposes Angular tooling 22.3.2, outside approved major 21. No forced fixes or unrelated upgrades applied. Track compatible upstream patches and repeat audits before adding external build inputs. The shell serves only local compiled fixtures. No untrusted archive, version, glob or CSS inputs are accepted by the application. No material Phase 2 blocker identified. A clean production audit does not eliminate build supply-chain risk.

## Commands and acceptance evidence

From the repository root in PowerShell, executed the following checks, including reruns after corrections.

```powershell
git status --short --branch -uall
. .\tools\use-node.ps1
npm.cmd install -w web @angular/router@21.2.28 --save-exact --prefer-offline --no-audit --no-fund --fetch-retries=1
npm.cmd audit --omit=dev
npm.cmd audit --json
npm.cmd ls --all
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run typecheck
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run build -w web -- --configuration=marked
npm.cmd run build -w web -- --configuration=wrapper
$env:CAPTURE_SHELL='1'
npm.cmd run e2e
```

| Acceptance check | Result |
| --- | --- |
| Strict compilation and dependency tree | PASS. Angular templates, TypeScript fixtures, server, browser tests and npm tree. |
| Production builds | PASS. Angular initial 243.48 kB, estimated transfer 66.94 kB. Node compiled. Both isolated Phase 1 candidate builds passed. |
| Isolation and unit checks | PASS. Secret sentinel and forbidden backend import checks, 2/2 Vitest and 2/2 Node tests including loopback API. |
| Browser regression | PASS. 6/6 Playwright tests on installed Edge, including direct and proxied health agreement. |
| A3 shell | PASS. Desktop columns, width expansion, panel identity, fixture links, back/forward, unknown route recovery, theme override and reload. |
| A7 shell | PASS. Skip navigation, keyboard activation, modal containment, Escape, focus return, reading position and no page overflow at 320, 390 and 959 CSS pixels. |

Review corrected a strict type-only import, reverse-Tab handling and a test that sampled theme colors before repaint. The skip link focuses main without resetting the route. No additional listeners persist after layout destruction. The production increase includes Angular Router and shell code. No new runtime service was added.

## Screenshots and limitations

[Desktop](screenshots/desktop.png) · [Dark](screenshots/dark.png) · [Mobile](screenshots/mobile.png) · [Mobile assistant](screenshots/mobile-panel.png)

These are local fixture screenshots. Coverage uses headless Edge with viewport resizing. Physical devices, other browser engines, assistive technology and a fresh checkout were not verified. The assistant is an accessible placeholder only. The sample text and illustration are temporary. No claim of full WCAG conformance.

## Startup and Git state

In two PowerShell terminals at the project root run `. .\tools\use-node.ps1`. Build once with `npm.cmd run build`, then use `npm.cmd run server` in one and `npm.cmd run web` in the other. Visit http://127.0.0.1:4200. See [README](../../README.md) for dependency setup.

Final branch master has no commits. All project files, including earlier work, are untracked. No staged files, commits or pushes. Phase 3 remains pending explicit approval.
