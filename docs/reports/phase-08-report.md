# Phase 08-B — Local Ollama Integration Report

**Date:** 2026-12-26  
**Scope:** Desktop Web, local-only Ollama  
**Decision:** Backend integration ready for review. Bilingual answer-quality milestone is **not passed** (3 of 6 refined cases passed).

## Objective and implementation

Added an opt-in Ollama provider behind the existing `Provider` interface. `AI_PROVIDER=mock` remains the default. The Ollama adapter uses the native streaming `/api/chat` NDJSON endpoint and supports ordered conversation history and follow-ups, stop and length finish reasons, UTF-8 streaming, deadlines, request cancellation, malformed or interrupted responses, missing models, service failures, and safe generic client errors.

The provider accepts `OLLAMA_MODEL` as configuration. The currently enabled model profile is the owner-selected `qwen-coder-local:latest`. Model metadata, Qwen2.5-Coder family and a reviewed chat-template fingerprint are checked before generation. The rendered prompt includes system instructions, message wrappers and conversation history. UTF-8 byte length gives the conservative input bound. With 4096 context and 1024 reserved output tokens, the effective input limit is 3072. Ollama's terminal `eval_count` checks actual output tokens. Concurrency is fixed at one. A different model such as Qwen3.5:9b can be selected through configuration after its model family, context metadata and template/token-accounting profile are reviewed. That does not change the Provider architecture. An unreviewed model is rejected.

The Angular UI retains its existing shared Markdown/highlight renderer and displays `Ollama · local` when configured. Requests contain chat messages only. The article reader remains independent. Mock remains the safe default, and provider errors never switch modes.

## Environment and dependencies

- Windows x64, isolated Node.js `v24.24.0`, npm `11.21.3`.
- Ollama `0.40.26`; model `qwen-coder-local:latest`, model ID prefix `5f25efd4ef02`, Q4_K_M, 7.6B, 4096 runtime context, reported size 5.1 GB, 100% CPU on the owner-reported i7-1355U / 24 GB / Iris Xe machine.
- No npm dependencies were added. No Ollama or model download was performed.
- No API key, credential, hosted provider, external AI request, or article content was used.
- `server/.env.example` keeps `AI_PROVIDER=mock`. Ollama setup requires `AI_PROVIDER=ollama`, `MAX_STREAMS=1`, and the documented local settings. No real `.env` file is included.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| Isolated runtime | Passed | Node `v24.24.0`, npm `11.21.3` |
| Local connectivity and model load | Passed | Actual synthetic runs through the local API and Ollama; `ollama ps` showed the selected model at context 4096 and 100% CPU |
| Backend and frontend typecheck | Passed | `npm.cmd run typecheck` |
| Frontend production and backend builds | Passed | `npm.cmd run build`; backend rebuilt after the final prompt change by the backend test command |
| Backend fake-upstream regression | Passed, 30 tests | `npm.cmd test -w server` |
| Stream decoding, finish mapping, malformed/truncated data, model/service errors | Passed in automated adapter tests | `server/test/ollama.test.mjs` |
| Cancellation after partial output | Passed in automated adapter test | Abort signal reaches the fake upstream while the NDJSON reader is blocked |
| Context and output limits | Passed in automated tests | Template fingerprint, rendered-byte upper bound, 3072 input / 1024 output reservation, terminal output-token check |
| Remote endpoint/cloud model rejection | Passed in automated tests | Provider requires `127.0.0.1:11434`, rejects redirects and cloud model names |
| No external AI requests | Passed by configuration and test inspection | Both Ollama routes are constructed from the enforced loopback origin; no cloud adapter or fallback exists |
| OS-level no-internet operation | Not independently tested | No network-interface changes were made. The configured integration has no external endpoint dependency. |
| Full browser stop-through-proxy test with live Ollama | Not run | Upstream cancellation is covered with a fake streaming response; local model calls were synthetic quality cases. |

The full build initially hit the sandbox's worker-spawn restriction. It passed outside that boundary. The first server test command also exposed a Windows wildcard issue and automatic test discovery of standalone evaluation/measurement scripts. The test script now lists test files explicitly, and all 30 tests pass.

Commands used: `. .\tools\use-node.ps1`, `node --version`, `npm.cmd --version`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test -w server`, `node server/test/local-evaluation.mjs` (two six-case runs), `ollama list`, `ollama ps`, and `git diff --check`.

## Synthetic answer quality and performance

Two six-case runs were preserved in the review package. Follow-up prompts used the actual prior generated answer. The second run used a narrowly refined, version-specific Angular Signals instruction. No additional evaluation or prompt optimization was performed after that run.

| Refined case | HTTP time | First delta | Output tokens | Review |
| --- | ---: | ---: | ---: | --- |
| English programming | 83.8 s | 6.9 s | 362 | **Fail:** responded in Persian and used incorrect terminology. |
| English bug correction | 47.7 s | 2.0 s | 214 | **Fail:** incorrectly said `quantity` used without `()` was correct. |
| English dependent follow-up | 84.4 s | 1.8 s | 372 | Pass: addressed the real preceding answer and gave a valid signal-read explanation and update example. |
| Persian programming | 71.7 s | 2.6 s | 322 | Pass: answered in Persian with a valid `signal()` / `computed()` example. |
| Persian bug correction | 37.6 s | 2.3 s | 166 | **Fail:** corrected the code but answered in English. |
| Persian dependent follow-up | 107.8 s | 3.0 s | 449 | Pass: answered in Persian and explained testing the dependent signal. |

Refined-run mean HTTP completion was 72.2 seconds, mean time to first delta was 3.1 seconds, and measured generation throughput was 4.28–4.71 tokens/second (weighted 4.55). The initial run measured 4.20–5.01 tokens/second (weighted 4.61). These are CPU measurements, not mock latency targets. The refined quality result is **3/6**. Milestone B is **not passed**. Do not treat the current model/prompt combination as meeting the required bilingual MVP quality gate.

## Review findings and limitations

- The provider boundary, local-only networking, cancellation, context accounting and automated adapter behavior are ready for technical review.
- The selected 7B model does not reliably follow the requested language or correct Angular Signals code. Prompt refinement improved some cases but did not satisfy the six-case gate.
- Qwen3.5:9b was not installed or tested. `OLLAMA_MODEL` is configurable, but each model must have a reviewed model/template accounting profile before the adapter accepts it.
- No GPU acceleration, disconnected-network test, live-model outage, or live missing-model test was performed. Unavailable service/model paths were covered with fake upstream responses.
- Article context is not included in the chat request. Conversation history remains in browser memory only.
- No mobile-specific work, deployment, external provider, database, authentication, commit or push was performed.

## Files and final status

Created: `server/src/ai/ollama.ts`, `server/test/ollama.test.mjs`, `server/test/local-evaluation.mjs`, and the reviewed Qwen template fixture. Modified the provider event contract, chat token-limit check, provider/config selection, HTTP provider construction, shared public mode contract, chat mode label, README, `.env.example`, provider review, architecture and local API docs, and server test command. No dependencies were installed.

**Backend integration:** ready for owner review.  
**Bilingual quality milestone:** not passed (3/6).  
**Phase 08-B acceptance:** blocked on owner decision about model quality or a separately approved model evaluation.
