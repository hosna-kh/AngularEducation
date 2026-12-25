# Phase 1 · Local foundation

**Status PASSED** — 2026-12-25. Phase 1 only. Phase 2 awaits explicit approval.

## Objective and scope

Establish separately buildable Angular 21 and Node workspaces with shared contracts, a local proxy, mock-only configuration and reproducible unit, browser and API smoke tests. Authorization covers Phase 1 only.

## Preflight and review

Reviewed [requirements](../01-requirement.md), [PRD](../02-prd.md), [analysis](../02-analysis-discussion.md), [architecture](../03-architecture.md), [plan](../03-plan.md) and [review response](../03-plan-review-response.md). No blocking conflicts or removed confirmed requirements found. R1–R8 and exclusions remain intact.

- REV-001 and REV-002 agree on progressive Markdown and a Phase 3 renderer comparison. Phase 1 checks candidate compatibility only.
- REV-003 separates the mock technical MVP through Phase 7 from the mandatory separately authorized live functional release in Phase 8.
- REV-004 and REV-005 separate context from visible history and distinguish settings from fixed safeguards.
- REV-006 requires the complete compatibility matrix, strict peer resolution and execution evidence. REV-007 keeps provider verification and authorization separate.

Initial Git status was an unborn master branch with six untracked Markdown files under docs and no other project files. No AGENTS.md found in the repository or ancestors. Windows PowerShell, Git 2.55.0.windows.4, Node 20.20.0, npm 10.8.2, global Angular CLI 21.1.2, VS Code and Edge available. No Node version manager found on PATH.

[Angular's compatibility matrix](https://angular.dev/reference/versions) accepts Node ^20.19.0, ^22.12.0 or ^24.0.0, TypeScript >=5.9 <6 and RxJS ^6.5.3 or ^7.4.0 for Angular 21. The installed runtime is compatible with Angular. The isolated Node 24 verification below closed the additional runtime gate.

## Commands and findings

- git status --short --branch -uall, git --version, Get-ChildItem, Get-Content, Get-FileHash and Get-Command inspected repository, documents and available tools.
- node -v, npm.cmd -v, npm.cmd list -g --depth=0, npm.cmd config get registry and npm.cmd cache ls inspected installed versions and availability.
- npm.cmd view @angular/core@21 version and npm.cmd view @angular/build@21 peerDependencies queried metadata. Sandbox cache-only lookup failed. Direct npm registry queries succeeded. Build 21.2.34 declares Vitest ^4.0.8 and TypeScript >=5.9 <6.

## Runtime resolution

The user authorized an isolated runtime after preflight. Downloaded the Windows x64 archive and SHASUMS256.txt from https://nodejs.org/dist/latest-v24.x/ using curl.exe -fsSL. Compared Get-FileHash SHA-256 with the published entry before Expand-Archive. The archive node-v24.24.0-win-x64.zip matched 97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc.

The ignored .runtime/node-v24.24.0-win-x64 directory supplies Node 24.24.0 Krypton LTS and npm 11.21.3. Reuse with `. .\tools\use-node.ps1` from the root in each terminal. No permanent PATH, system Node or global package changes. See [setup](../../README.md).

## Implementation and files

- Created .gitignore, .npmrc, package.json, package-lock.json, tsconfig.base.json, README.md, tools/use-node.ps1 and docs/compatibility.md.
- Created contracts/chat.ts with type-only wire definitions and checks/verify.mjs for browser isolation.
- Created web/package.json, web/angular.json, web/proxy.conf.json, web/tsconfig{,.checks,.marked,.wrapper}.json, web/src/{index.html,main.ts,styles.scss} and web/checks/{dependencies.test,marked,wrapper}.ts. Standalone bootstrap only. Candidate builds use separate entry points.
- Created server/package.json, server/tsconfig.json, server/.env.example, server/src/{config,http,index}.ts and server/test/api.test.mjs. Built-in Node HTTP serves only loopback health. Mock-only configuration fails closed.
- Created e2e/{playwright.config.ts,foundation.spec.ts,tsconfig.json}. Playwright starts both services and uses installed Edge.
- Updated this existing phase report. The six approved design documents remain unchanged.

## Dependencies and commands

Clean installation added 440 packages. [Compatibility record](../compatibility.md) lists all direct versions. Angular runtime and compiler 21.2.28, CLI/build 21.2.34, TypeScript 5.9.3, @types/node 24.19.5, RxJS 7.8.2, tslib 2.9.1, Marked 18.4.4, ngx-markdown 21.3.0, Zone 0.16.4, Highlight.js 11.13.0, Vitest 4.1.12 and Playwright 1.66.1.

Executed in the isolated environment, with retries summarized below.

```powershell
npm.cmd install --prefer-offline --no-fund --no-audit --fetch-retries=4 --fetch-timeout=180000 --maxsockets=5
npm.cmd ci --offline --no-audit --no-fund
npm.cmd ls --depth=0
npm.cmd ls --all
npm.cmd explain glob
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run typecheck
$env:PHASE_ONE_CANARY='phase-one-private-canary'
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run e2e
npm.cmd run build -w web -- --configuration=marked
npm.cmd run build -w web -- --configuration=wrapper
git status --short --branch -uall
```

## Acceptance and review

| Check | Result |
| --- | --- |
| Runtime integrity and strict dependency resolution | PASS. Clean lockfile install from cached registry artifacts and complete npm tree check. No peer bypass. |
| Type checks | PASS. Angular strict templates, compatibility fixtures, server and Playwright. |
| Production builds | PASS. Angular 92.00 kB initial, estimated 27.62 kB transfer. Server entry server/dist/server/src/index.js. |
| Renderer compatibility | PASS. Separate Marked and ngx-markdown builds completed. No final selection. |
| Unit smoke | PASS. Vitest 2/2 lexer and grammar. Node 2/2 configuration and HTTP checks. |
| Browser, API and proxy | PASS. Playwright 1/1 on Edge. Angular booted without page errors. Direct and same-origin health responses matched. |
| Secret boundary | PASS. Synthetic backend import rejected with TS6059, actual browser graph clean, production JS free of sentinel and server markers. Health returns only status and mock mode. Environment and runtime files ignored. |
| Scope and documentation | PASS. Setup and verification steps recorded. No feature UI, AI requests, external activation or deployment. |

Initial registry reset prevented lockfile creation. Retried with cached downloads and reduced concurrency. Sandbox denied child processes during clean installation. A permitted rerun completed without administrator changes. Initial server rootDir excluded the shared contract, preventing emission and browser startup. Expanded the server compiler root and corrected output paths. Final regression passed. The browser check uses a synthetic secret and the API rejects unsupported modes.

## Remaining risks and Git state

Production audit found zero vulnerabilities. Development tooling retains 13 moderate and 5 high findings. See the [dependency review](../compatibility.md) for affected packages and mitigations. The smoke suite uses Windows x64 and installed Edge only. No separate clone was tested because the repository has no commits. Verification used a clean npm ci in the workspace.

Final git status on unborn master shows only untracked project and documentation files. No staged files, commits or pushes. Runtime, dependencies, environment files, caches, builds and test outputs are ignored. Stop here pending explicit Phase 2 approval.
