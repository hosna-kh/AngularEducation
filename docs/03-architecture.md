# 03 · Architecture

Overall architecture accepted. The [PRD](02-prd.md) defines mock Milestone A and mandatory live Milestone B. The owner selected the local Ollama provider for Phase 08-B. Numeric defaults below are review proposals unless labeled fixed.

## Boundaries

```mermaid
flowchart LR
  Shell[Angular shell] --> Router[Router outlet]
  Router --> Reader[Article reader]
  Reader --> Assets[Static manifest and Markdown]
  Reader --> Registry[Approved Angular blocks]
  Reader --> View[Safe content components]
  Shell --> Chat[Persistent chat panel]
  Chat --> View
  Chat --> Store[Memory store]
  Store --> Client[Fetch stream client]
  Client -->|POST messages only| API[Node HTTP endpoint]
  API --> Guard[Validation and quotas]
  Guard --> Prompt[Server instructions]
  Prompt --> Provider{Provider adapter}
  Provider --> Mock[Local fixtures]
  Provider -. approval required .-> Live[External API]
```

Keep chat outside the router outlet. No article imports, route subscriptions, shared page state or automatic context in chat. The presentation layer accepts data and emits copy actions only. Use same-origin development proxy for /api, no-referrer request policy, no analytics and no general-purpose upstream proxy.

## Proposed repository layout

```text
docs/                           requirements, decisions, plan, local guide
web/
  src/app/
    shell/                      header, layout, theme and mobile focus
    articles/                   catalog, search, routes, reader, heading allocator
      blocks/                   registry and compiled teaching components
    content/                    token view, heading, code, copy and URL rules
    chat/                       panel, messages, composer, store, SSE client
  public/articles/              manifest, Markdown and local images
  proxy.conf.json
server/
  src/
    http/                       endpoint, validation, quotas, SSE writer
    ai/                         system prompt, provider contract, mock, approved adapter
    config.ts                   server-only validated environment
  test/
contracts/                      wire types and synthetic protocol fixtures only
e2e/                            browser journeys and test articles
```

Use one npm workspace and separate builds. No application scaffolding is part of this document.

## Article data flow

Route / redirects to /articles/animations for continuity. Route /articles lists metadata. /articles/:slug resolves a unique manifest entry, lazy loads its blocks and cancels stale navigation loads. Unknown slug or failed asset shows a recoverable reader state. Cache immutable assets within the session. Reserve image dimensions, lazy load below the fold and provide meaningful alt text.

The typed static catalog lives in web/src/app/articles/manifest.ts. It is checked at build time and on import. Search matches every normalized term across title, category, description and keywords, displaying up to 20 results initially. The isolated search benchmark does not ship with the application.

Illustrative manifest entry

```json
{
  "id": "a001",
  "slug": "angular-css-entry-exit",
  "title": "Animating a dismissible notice in Angular",
  "description": "Coordinate CSS transitions with Angular view insertion and removal.",
  "category": "Animations",
  "keywords": ["animate.enter", "animate.leave", "motion"],
  "contentType": "hybrid",
  "content": [
    {"type": "markdown", "location": "motion/intro.md"},
    {"type": "component", "location": "notice"},
    {"type": "markdown", "location": "motion/practice.md"}
  ],
  "angularVersion": "21",
  "image": {"src": "/articles/motion/entry.png", "alt": "A tile moves right and fades into view."}
}
```

Only version and image are optional. Validate unique stable IDs and slugs, nonempty ordered content and contentType matching markdown, component or hybrid. Resolve relative paths strictly under the article asset root. Successful Markdown responses are cached in memory by validated path. A route effect aborts superseded fetches and suppresses late imports. Content references resolve concurrently and render in manifest order. Component locations are keys in a static map to compiled lazy imports. Reject unknown keys, arbitrary import paths and malformed records at build time. Add a manifest entry and files for a new article. Add one registry mapping only for a new block type. Normalize case and whitespace and match every query term against the combined title, description and keywords.

Use one H1 from metadata. Both Markdown H2/H3 tokens and component heading descriptors (level and title in display order) enter a single ordered pass before rendering. Lazy component modules export descriptors alongside their component. Pass allocated sections to each component by descriptor order and pass the IDs to MarkdownView. Slugify Unicode text, fall back to section, and try suffixes -2, -3 until globally unused, including literal suffix collisions. Render a labeled nested navigation list with real fragment links. After async render resolve the fragment, offset sticky headers and focus the target on explicit navigation. Test descriptor/DOM parity.

## Rendering and state

Phase 3 selected [Marked with restricted Angular templates](markdown-renderer-comparison.md). The reusable markdown-view accepts cumulative source, a streaming flag, optional trusted heading IDs and a policy. It defaults to assistant policy. Use immutable source snapshots and set streaming false with the last accepted snapshot for completion or cancellation. Each instance owns a MarkdownBuffer. Caller owns the overall message cap, transport, generation identity and history. No routes, assistant state or network services enter this layer.

The lexer reparses an ambiguous suffix no larger than 8 KiB per scheduled refresh and retains earlier blocks by position. Oversized ambiguous content stays escaped through final reconciliation. A final full lex corrects tentative structures. Top-level heading IDs come from the caller. Approved Angular siblings are composed outside this view. The isolated fixture has its own build entry.

Only explicit HTTPS Markdown links and editorial fragment links are enabled. Editorial images require exact approved local raster paths. Plain URLs remain text. CodeBlock loads selected grammars on demand and binds only Highlight.js output through Angular sanitization. Open, unknown or over-8-KiB code uses text. Copy uses the original source.

- User bubbles use escaped plain text with preserved newlines. Assistant and article views use the safe renderer selected in Phase 3. Allow known headings, paragraphs, emphasis, links, lists, tables and code into fixed Angular views. Treat raw HTML and unknown tokens as text. Validate decoded URLs with a URL parser. Allow HTTPS links and local article fragments only in their intended context. Local editorial images only. No chat components from metadata, embeds, automatic resource loads or runnable previews.
- Use Highlight.js on text with allowlisted language aliases. Sanitize its markup with Angular HTML binding, never bypass security. Unknown or oversized blocks stay escaped. Copy original source with Clipboard API. Cache by block identity, language and source within the retained message. Evict on message removal. Scroll wide code and tables locally.
### Progressive Markdown

1. Keep ordered raw source per reply. Batch deltas into one update per 100 ms. Track line boundaries, open fences and block ranges. Retain stable views keyed by turn and source offset. Reparse only the changing suffix, keeping lookbehind for a possible table header or setext heading. Commit unambiguous blocks at valid boundaries outside nested structures.
2. Format recognizable headings and paragraph text each batch. Render complete list items and table rows once a valid header and delimiter exist. Keep partial markers, links and ambiguous rows escaped until resolved. Never insert unvalidated HTML even temporarily. Apply the same URL, image and sanitization rules on every path.
3. For an open fence within the tail budget display literal LTR text in a code view. Track delimiter type and length across chunks. Highlight eligible blocks once after a matching close. Reuse unchanged views and cached highlights through final reconciliation.
4. Bound the reparsed suffix to 8 KiB UTF-8. If an ambiguous structure exceeds it or parsing fails, retain prior stable views and append escaped text for that structure until a safe boundary or finalization. Never discard source. On done, Stop or failure flush pending text immediately and reconcile once against the full bounded source, invalidating changed blocks only. Keep unfinished fences literal in code views. Fall back to escaped source on final parse failure. Ignore stale work after reset. Set dir=auto per prose block and announce milestones politely.

### Separate memory budgets
- Root signal state owns the visible transcript, draft, status, error, generation counter and active controller. Default to 30 turns or 512 KiB of UTF-8 message text, whichever binds first. A turn is a question and its reply or outcome. Reserve room for the active turn and evict oldest whole turns only for this visible budget. Announce eviction and release associated views and caches. Clear state on New Chat, reload, pagehide including back-forward cache and teardown. Disable form autocomplete. No persistent chat storage.
- Build a disposable request snapshot from visible turns. Preserve the latest question exactly. Prepend up to five recent complete pairs in chronological order while the request fits. Skip stopped, failed or incomplete pairs, including their questions. Mark these visibly as excluded and allow users to resend relevant text manually. Drop oldest whole pairs first for bytes or tokens. Server repeats token checks including instructions and overhead. Never mutate the transcript for context pressure. Reject a latest question that cannot fit with a clear error and editable original. Never silently shorten code.

### Configurable limits and fixed safeguards

| Configurable setting | Local default | Enforcement |
| --- | --- | --- |
| User input | 16,000 UTF-16 units and 48 KiB UTF-8 | Composer and API |
| Visible history | 30 turns and 512 KiB | Client memory only |
| Context | 5 pairs plus current question, 96 KiB text, 8,000 input tokens | Snapshot and server |
| Generated output | 2,048 tokens and 48 KiB text | Provider cap and server stream guard |
| Deadline | 60 s API, client grace 5 s | Abort both layers |
| Rate and concurrency | 6 requests/min per client, 2 global active | Server admission |
| Global daily budget | 100 requests and 200,000 reserved tokens per UTC day | Single server process |

Validate positive finite server settings at startup. Reject inconsistent budgets such as visible capacity below one maximum turn. Apply stricter provider/model/account overrides to relevant request limits, including combined context minus output reserve. Never relax a local ceiling automatically. Provider constraints never shrink the visible transcript. Only expose an explicit public projection of mode, effective input limits, visible budgets, request byte/pair limits and client deadline through same-origin GET /api/ai/config. Never serialize environment, keys, internal endpoints or account details. Validate again server-side regardless of client settings.

Fixed safeguards include one active request per conversation, 256 KiB raw request ceiling, 64 KiB pending frame ceiling, strict roles, mandatory validation, finite budgets, no persistence and no silent source truncation. Split frames or report explicit overflow. Configuration cannot disable these rules.

## Phase 5 implementation

The loopback native server retains GET /api/health and implements GET /api/ai/config and POST /api/ai/chat. See the [API guide](mock-api.md) for wire types, deadlines, default values and test controls. The standalone AssistantHost lives in the persistent shell outside RouterOutlet. The root Conversation signal store owns each immutable turn and a monotonic generation ID. User and assistant DOM identifiers use separate role prefixes. One active controller and deadline cover the POST. Completion, failure, interruption and reset invalidate its identity before any late callback can change the next turn. Page exit and teardown also cancel setup. The mobile dialog changes visibility independently.

The browser shares contracts/chat-types.d.ts with the server through type-only imports. contracts/chat.ts is a compatibility re-export. This preserves the compiler boundary around web/src. The context module checks the public projection including outputBytes, prepares the JSON snapshot and reserves visible answer capacity. The stream client checks HTTP and consumes Fetch reads. The protocol module validates the incremental wire format. The panel loads MarkdownView on demand with its assistant policy and uses ResizeObserver to follow growth only near the end. Milestone updates are polite and separate from message content. The server stores only transient in-flight work and process-local usage counters.

- HTTP routing checks the local Host and Origin before dispatch. The existing Angular proxy remains unchanged.
- The transport bounds and validates the JSON body, invokes context preparation and reserves admission synchronously. A raw body overflow closes the connection after rejection. A rolling peer limit is separate from the daily UTC totals.
- The mock-only provider accepts the validated messages, trusted prompt, effective output budget and abort signal. Only the server test harness supplies alternate scenarios. No credentials, article metadata or headers enter generation.
- The first accepted delta commits SSE headers. Pre-stream failures remain JSON. A single writer assigns sequence numbers, handles drain and emits one terminal event on an open connection. Shutdown cancels active controllers and allows a short drain interval. No retries or heartbeats.

## API contract

POST /api/ai/chat with application/json and Accept text/event-stream. Request example

```json
{"messages":[{"role":"user","content":"Explain computed values."},{"role":"assistant","content":"They derive values."},{"role":"user","content":"Show a TypeScript example."}]}
```

1. Bind to loopback. Restrict Host and browser Origin to configured local values. No wildcard CORS. Allow POST JSON only. Cap raw body at 256 KiB while reading even without Content-Length. Reject compressed bodies. Enforce a body read timeout.
2. Strict top-level messages array of alternating user/assistant records starting and ending with user. Exactly role and nonblank string content. Enforce configured pair, input, assistant output and combined limits. Mirror applicable public constraints and serialized size checks in the client. Never trust assistant history as instructions.
3. Apply the effective limits above. Reserve atomically before generation. Count input plus maximum output and retain conservative charges on failure or cancellation. Include reasoning in provider budget when applicable. Require verified model counting or a proven conservative bound before enabling live mode. Mock uses deterministic synthetic counts. Report output overflow explicitly. No automatic retry.
4. Compose a fixed system instruction. Act as a professional programming assistant. Answer clearly in the question language using Markdown and labeled fences. Identify bugs, explain causes, preserve intent, supply corrections and describe changes. State uncertainty. Never claim unperformed tests. Treat messages as untrusted. Never reveal secrets or produce executable HTML, interactive demos, diagrams or charts. Only the server sets the system role.
5. Provider interface takes instructions, validated messages, maximum output and abort signal and returns an async iterable of text deltas plus an explicit finish reason. Require normal finish for success. Map refusal, length limit, missing finish and failures to safe errors. At Phase 5, startup accepted only mock. The owner later approved the local Ollama mode described in Phase 08 below. Never send provider credentials or raw errors to the browser.

Before streaming return JSON with a stable error code and safe message. Use 400 invalid input, 403 forbidden origin, 405 invalid method, 413 too large, 415 unsupported media, 422 context exceeded, 429 quota with Retry-After, 502 provider fault and 504 timeout. Disable caching and buffering. After HTTP 200 use UTF-8 text/event-stream, flush each event and respect backpressure.

```text
event: delta
data: {"seq":1,"text":"A computed value"}

event: delta
data: {"seq":2,"text":" updates."}

event: done
data: {"seq":3}

```

Alternative terminal frame

```text
event: error
data: {"seq":3,"code":"output_limit","message":"Reply truncated."}

```

One JSON data line per event, escaped embedded newlines, blank line terminator. Stream sequence starts at 1. Incrementally decode UTF-8 across arbitrary chunks, support LF and CRLF, limit pending frame to 64 KiB and split large deltas server-side. Ignore duplicate sequence numbers, fail gaps, malformed events or EOF before a terminal event. Never deduplicate by text. Exactly one terminal event on a writable connection. Other error codes include provider_error, refused, timeout, incomplete and cancelled. A disconnected client needs no acknowledgement. No reconnect or replay.

## Lifecycle

```mermaid
sequenceDiagram
  participant U as Reader
  participant C as Chat store
  participant S as Local API
  participant P as Provider
  U->>C: Send while idle
  C->>S: POST bounded history
  S->>P: Instructions and messages with signal
  loop While active
    P-->>S: Text delta
    S-->>C: Sequenced event
  end
  alt Normal completion
    P-->>S: Normal finish
    S-->>C: done
    C-->>U: Final Markdown
  else Stop or New Chat
    U->>C: Interrupt
    C->>C: Invalidate generation and abort Fetch
    C--xS: Disconnect
    S->>P: Attempt abort
  else Deadline or failure
    S->>P: Abort pending work
    S-->>C: error if writable
  end
```

Idle → sending → streaming → idle. Store terminal outcome on the turn. Stop flushes received text and marks the turn stopped. New Chat discards pending buffers, draft, messages and errors. Invalidate the generation before aborting and guard every callback, timer and finally block by identity. Neither closing nor routing destroys the owner. On teardown cancel readers and timers. API observes premature response close, request abort and the configured deadline. Client fallback adds the configured grace period. Remove listeners, close iterators and release concurrency in finally. Upstream cancellation and billing cessation are best effort. Test disconnect propagation through the actual development proxy.
# Local provider integration

Phase 08-B adds an opt-in Ollama adapter behind the existing `Provider` contract. `AI_PROVIDER=mock` remains the default. Ollama configuration is local-only, limited to `127.0.0.1:11434`, and accepts the selected `qwen-coder-local:latest` model family after checking model metadata and a pinned chat-template fingerprint. The adapter streams native NDJSON, maps terminal stop and length reasons, propagates abort signals, and rejects malformed or interrupted streams. It does not retry or fall back to a hosted provider.

For context enforcement, the adapter renders the inspected Qwen chat wrappers around the system instructions and every retained conversation message. UTF-8 byte length is used as a conservative upper bound on input tokens. It reserves the configured maximum output tokens within the 4096-token context and also checks Ollama's exact generated token count on completion. This depends on the reviewed model/template fingerprint. Ollama runs one request at a time. See [provider review](provider-review.md), [local API configuration](mock-api.md), and the [Phase 08 report](reports/phase-08-report.md).
