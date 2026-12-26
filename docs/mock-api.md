# Phase 6 · Local mock API

The backend binds to 127.0.0.1. The only configured provider is mock. No language model runs. [Startup and curl.exe example](../README.md) · [Wire types](../contracts/chat-types.d.ts) · [Settings](../server/.env.example)

## Routes

- GET /api/health returns the existing status and mock mode.
- GET /api/ai/config projects only mode, maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes, maxPairs, visibleTurns, visibleBytes and clientTimeoutMs. It excludes environment contents, quota counters, endpoints, operational settings and secrets.
- POST /api/ai/chat accepts uncompressed application/json with optional UTF-8 charset. Request text/event-stream using Accept. The server always uses SSE for successful POSTs. Query strings and extra routes are unsupported. Use the same-origin development proxy from the browser. Host must match 127.0.0.1 or localhost on the listening or web port. If supplied, Origin must match an allowed HTTP origin. Non-browser callers can omit it. No CORS permissions are granted.

## Request and context

```json
{"messages":[{"role":"user","content":"Explain this counter."},{"role":"assistant","content":"It increments by one."},{"role":"user","content":"Show the TypeScript."}]}
```

Only messages is accepted. Each entry contains exactly role and content. Submit one current question or up to five complete earlier pairs followed by that question. Alternate user and assistant, beginning and ending with user. Content must be nonblank valid Unicode. Whitespace, code and line endings are preserved. No system role, scenario, article, route, model or configuration fields. No headers are forwarded. Explicitly pasted user text is treated as untrusted conversation input.

Excess wire size, message size, pair count or combined text is rejected. Within those bounds the server discards oldest whole pairs until trusted instructions, message overhead and input fit. It reserves maximum output too. A question that cannot fit is rejected intact. No transcript is persisted. The mock cost is the ceiling of UTF-8 bytes divided by four for each text, plus four per message and the similarly measured prompt. This is synthetic accounting only.

## Response framing

HTTP 200 begins with the first nonempty accepted delta. Headers include Content-Type: text/event-stream; charset=utf-8, Cache-Control: no-cache and X-Accel-Buffering: no. Each frame has one event line, one JSON data line and an empty line. Sequence numbers start at one and increase by one across all types. Only delta carries new text. Examples use shortened illustrative content.

```text
event: delta
data: {"seq":1,"text":"Simulated response (mock)\n"}

event: delta
data: {"seq":2,"text":"Use a counter."}

event: done
data: {"seq":3}

```

A failure after streaming has started replaces done with error.

```text
event: delta
data: {"seq":1,"text":"Simulated response (mock)"}

event: error
data: {"seq":2,"code":"timeout","message":"Request timed out."}

```

After headers, possible error codes are provider_error, incomplete, refused, output_limit, timeout and cancelled. A writable stream ends once. No heartbeat, retry, replay or event IDs are needed for bounded local responses. Backpressure pauses pulling until drain or abort. Frames split at up to 10,000 UTF-16 units without cutting a valid surrogate pair. Worst-case JSON escaping fits below 64 KiB.

Before the first delta the server sends JSON such as `{"code":"invalid_request","message":"Invalid chat request."}`. No upstream exception text, stack or private settings are returned.

| HTTP | Codes |
| --- | --- |
| 400 / 403 / 405 | invalid_request / forbidden / method |
| 413 / 415 | too_large / unsupported_media |
| 422 | context_limit or refused |
| 429 | rate_limit, busy or quota with Retry-After in seconds |
| 502 | provider_error, incomplete or output_limit |
| 503 / 504 | cancelled / timeout |

## Configuration

Restart after changing server/.env. All numeric settings require positive decimal integers within 2,147,483,647 and the smaller caps below. Invalid settings fail startup. The visible byte budget must cover one maximum user and output turn. Both maximum message and output bytes must fit the context budget. Context plus the 43-byte minimum single-question JSON envelope must fit the raw body budget. Escaping and additional messages cost extra, so each actual request is checked again. UTF-16, UTF-8 and token caps can bind independently. The client timeout sum must fit a timer. Input tokens must cover instructions and a minimal question, and daily tokens must also reserve maximum output.

| Setting | Default and meaning |
| --- | --- |
| AI_PROVIDER | `mock` by default, or `ollama` for the reviewed local model |
| PORT / WEB_PORT | 3000 / 4200, maximum 65535. Match the development proxy and frontend port. |
| MOCK_DELAY_MS | 100 ms between mock chunks, normally up to 24 Unicode code points |
| BODY_TIMEOUT_MS | 10000 ms from request handling until body received |
| RESPONSE_TIMEOUT_MS / CLIENT_GRACE_MS | 60000 ms mock or 600000 ms Ollama generation deadline plus 5000 ms client fallback grace. Grace also bounds shutdown draining. |
| MAX_BODY_BYTES | 262144 including JSON overhead, also the fixed maximum |
| MAX_INPUT_UNITS / MAX_MESSAGE_BYTES | 16000 UTF-16 units and 49152 UTF-8 bytes per user message |
| MAX_PAIRS / MAX_CONTEXT_BYTES | 5 previous pairs maximum and 98304 combined message bytes |
| INPUT_TOKENS / OUTPUT_TOKENS | 8000 / 2048 synthetic tokens |
| OUTPUT_BYTES | 49152 UTF-8 bytes per assistant message or new response |
| VISIBLE_TURNS / VISIBLE_BYTES | 30 turns and 524288 bytes, browser history including the active turn |
| MAX_STREAMS | 2 mock generations or exactly 1 Ollama generation across the process |
| REQUESTS_PER_MINUTE | 6 POST attempts per socket peer address in a rolling minute, including rejected payloads |
| DAILY_REQUESTS / DAILY_TOKENS | 100 / 200000 per process per UTC day |

All local browsers using the proxy can share a rate bucket. Forwarded IP headers are ignored. Daily reservations are synchronous and conservative, including failed and cancelled generations. Active slots are released in finally. Restart resets all counters. These controls are only for a local single process.

## Provider and lifecycle

The [provider contract](../server/src/ai/provider.ts) accepts trusted instructions, validated messages, maximum output tokens and AbortSignal. It supplies input/output cost functions, optional tighter input, output and combined limits, and an AsyncIterable of Unicode text and an explicit finish reason. Only stop after nonblank output is successful. Length, refusal, missing finish, empty output and exceptions are handled separately. Adapters must honor cancellation promptly during reads and iterator cleanup. Only the server constructs the provider. Scenario overrides exist exclusively in the test harness.

A premature response close, request abort, deadline, overflow or shutdown aborts generation. The mock uses abortable timers. SIGINT and SIGTERM stop admission and abort pending work. A disconnected connection cannot receive a final frame. No external cancellation or billing behavior was tested.

## Browser integration

Use Fetch POST through /api with no referrer and a single AbortController per generation. Submit only the latest intact question and eligible complete pairs. Trim by the public limits without changing the visible transcript. Decode UTF-8 incrementally across arbitrary network reads. Buffer split LF or CRLF frames up to 64 KiB, validate event shapes, ignore duplicate sequence numbers, fail gaps and treat EOF before a terminal as incomplete. Never deduplicate by text. Preserve partial text and exclude interrupted pairs from future context. Guard stale callbacks after reset. Stop must restore local controls immediately. Do not retry automatically. Only a manual setup retry or new user submission starts another request.

Transport writes and invalid provider output signal cancellation before iterator cleanup. The mock measures cumulative UTF-8 bytes and synthetic cost again on every delta. For n equal-size chunks this scans a quadratic amount of text in n, with memory bounded by the response cap. The Ollama adapter is opt-in and accepts only `http://127.0.0.1:11434`, verifies the installed Qwen2.5-Coder model metadata and reviewed chat-template fingerprint, renders that template for a conservative UTF-8 byte upper bound, reserves the configured output budget, and checks Ollama's exact terminal output-token count. It uses native streaming NDJSON and passes the request signal to Fetch. Model absence, service failure, template drift and malformed streams fail without cloud fallback. Set `MAX_STREAMS=1` when enabling Ollama. Rate and quota controls remain local only.
