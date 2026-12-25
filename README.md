# Local development · Phase 5

This workspace contains a responsive Angular shell with three independent articles, a library, an inactive assistant panel and a loopback health API. The backend provides a simulated programming stream. The Angular assistant remains a placeholder. No credentials or external provider are needed.

## Windows x64 setup

Use PowerShell from the repository root with Microsoft Edge installed for the Playwright smoke test. Use the pinned portable [Node distribution](https://nodejs.org/dist/v24.24.0/) and its [official checksums](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt). On a new checkout download once.

```powershell
New-Item -ItemType Directory -Force .runtime | Out-Null
curl.exe -fSL https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip -o .runtime/node.zip
. .\tools\use-node.ps1
npm.cmd ci
npm.cmd run build
```

The script verifies the archive SHA-256 against the pinned value before extraction. It selects Node 24.24.0 and npm 11.21.3 in the current terminal only. Keep the archive and extracted directory together. Use a fresh extraction if the local binaries may have changed. The runtime and cache are ignored by Git. Never add them to the system PATH.

## Start locally

In each new PowerShell terminal run `. .\tools\use-node.ps1`. Then run `npm.cmd run server` in one and `npm.cmd run web` in the other. Open http://127.0.0.1:4200 and check /api/health via that origin or directly on http://127.0.0.1:3000/api/health. Expect status ok and provider mock. Stop each process with Ctrl+C.

The API reads optional server/.env at startup. See server/.env.example. PORT defaults to 3000. If changed, match web/proxy.conf.json and restore defaults before browser checks. Rebuild backend changes with `npm.cmd run build -w server`. Keep private values out of the web workspace.

## Local mock stream

From the repository root in PowerShell, run the following after dependency installation.

```powershell
. .\tools\use-node.ps1
npm.cmd run build -w server
npm.cmd run server
```

In another PowerShell terminal at the same root, send the checked-in synthetic request. The file avoids Windows JSON quoting problems. Use curl.exe with no output buffering.

```powershell
curl.exe --noproxy "*" -sS -N -H "Content-Type: application/json" -H "Accept: text/event-stream" --data-binary "@contracts/fixtures/question.json" http://127.0.0.1:3000/api/ai/chat
```

The [request](contracts/fixtures/question.json) contains `{"messages":[{"role":"user","content":"Show a counter example."}]}`. Expect successive delta events and one done event. Press Ctrl+C in the curl terminal before completion to disconnect. The server stops its mock timer. A disconnected reader cannot expect a terminal event. Press Ctrl+C in the server terminal to shut down the API.

To slow the demonstration, set `MOCK_DELAY_MS=500` in server/.env and restart the API. Copy missing defaults from [server/.env.example](server/.env.example) without overwriting existing settings. AI_PROVIDER must be mock. The [API guide](docs/mock-api.md) lists all limits, status codes, SSE examples and Phase 6 requirements. The existing development proxy also forwards /api/ai/chat via port 4200. No frontend stream consumer is installed.

For backend checks run `npm.cmd test -w server` after enabling the isolated runtime. To repeat the measurement probe after building, use `node --expose-gc server/test/measure.mjs`. Tests use ephemeral loopback ports. No external service is contacted.

## Author an article

Browse [the library](http://127.0.0.1:4200/articles) or open /articles/animations, /articles/signals or /articles/components directly. The root keeps the existing animation landing page.

Add an entry to [manifest.ts](web/src/app/articles/manifest.ts). Supply a unique stable id and lowercase hyphenated slug, English title, description, category, keywords, contentType and ordered content. Angular version and image are optional. The title becomes the only H1.

- **Markdown** Put UTF-8 files under web/public/articles. Use contentType `markdown` and references like `{ type: 'markdown', location: 'guides/state.md' }`. Use H2 sections and H3 subsections.
- **Component** Use contentType `component` and a registered reference such as `{ type: 'component', location: 'components' }`. To register a new block, add a standalone component under web/src/app/articles/blocks with a required sections signal input. Export the component and ordered heading descriptors together. Add a literal lazy import in [registry.ts](web/src/app/articles/blocks/registry.ts). Follow notice.ts and bind each rendered heading to the corresponding allocated ID and title.
- **Hybrid** Use contentType `hybrid` and interleave both reference types in display order. See the animations entry. Use existing keys without changing routes or reader logic.
- **Images** Add an optimized local raster to web/public/articles and supply `image: { src: '/articles/guides/state.png', alt: 'Description of the illustrated change' }`. This displays the lead image and approves that exact path for the shared renderer. Prefer the existing 1280 × 460 proportions.

Run the verification steps below and check the new deep link, mobile layout and contents links. See [authoring details](docs/authoring.md).

## Verification

Stop manual servers first. From a runtime-enabled terminal run the following in order. The canary is synthetic.

```powershell
npm.cmd ls --all
npm.cmd run typecheck
$env:PHASE_ONE_CANARY = 'phase-one-private-canary'
npm.cmd run build
npm.cmd run verify
npm.cmd test
npm.cmd run build -w web -- --configuration=content
npm.cmd run e2e
```

Browser tests launch both services and headless Edge. The e2e pre-script builds the application, the isolated content fixture and a 500-entry search benchmark. Set $env:CAPTURE_ARTICLES to 1 to refresh article screenshots. Set $env:CAPTURE_CONTENT to 1 to refresh its screenshots. The optimized local tests intercept fixture requests. See [versions and constraints](docs/compatibility.md) and the [Phase 5 report](docs/reports/phase-05-report.md).
