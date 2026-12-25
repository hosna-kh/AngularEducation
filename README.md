# Local development · Phase 3

This workspace contains a responsive Angular shell with temporary article routes and an inactive assistant panel and a loopback health API. Only mock mode is accepted. No chat endpoint, credentials or external provider are needed.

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

Browser tests launch both services and headless Edge. The e2e pre-script also builds the isolated content fixture automatically. Set $env:CAPTURE_CONTENT to 1 to refresh its screenshots. The optimized local tests intercept fixture requests. See [versions and constraints](docs/compatibility.md) and the [Phase 3 report](docs/reports/phase-03-report.md).
