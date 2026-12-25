# 02 · Analysis and decisions

The [requirements](01-requirement.md) record accepted directions. Phases 1–3 have implementation approval. Live provider approval remains open. Vendor details below are earlier research snapshots. Recheck official sources at the Phase 8 gate.

## Local backend

| Option | Development, streaming and cancellation | Security, maintenance and future hosting |
| --- | --- | --- |
| Node 24, TypeScript, built-in HTTP and Fetch | Same toolchain as Angular. Async iteration, backpressure and AbortSignal map to all three HTTP providers. | Small dependency surface. Explicit body, origin, validation and limiter tests essential. Portable single process, modest always-on hosting potential. |
| ASP.NET Core Minimal API | Excellent async streaming, RequestAborted and HTTP clients. Separate SDK, build and language. | Built-in rate policies and configuration reduce custom controls. Portable process with similar hosting model. Prefer if team already maintains .NET. |
| Serverless HTTP function | Vendor emulator and gateway. Provider APIs accessible over HTTPS. Verify buffering, duration, cold starts and disconnect propagation per host. | Managed secrets and low idle costs possible. Duration charges, distributed quotas and platform coupling complicate local parity. |

Recommend Node for one local process with no database. Separate server and browser builds keep environment access on the server. No framework needed for one endpoint. Revisit middleware if routes expand. No hosting cost assumed.

## Provider evidence and choice

Start with deterministic mock only. For a first **approved live evaluation**, consider Groq for inexpensive short code experiments, a documented free plan and straightforward delta streaming. Its example free token rate can be lower than one proposed request. Derate the local budget to actual account limits before testing. If larger prompts or Persian quality dominate, compare OpenAI on the same fixtures. No provider has been activated, benchmarked or selected.

Illustrative standard text prices in USD per million input/output tokens. Context sizes are model ceilings, separate from account throughput and local limits.

| Candidate and evidence | Coding fit and local integration | Cost, context and access |
| --- | --- | --- |
| Google [Gemini 3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) | Software engineering candidate for long diagnostics. [Streaming](https://ai.google.dev/gemini-api/docs/text-generation) requires translating roles and parts. | 1,048,576 input tokens. [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash) lists free usage and $0.75/$3.75 through Dec 31 2026, then $1.50/$7.50. Thinking affects output cost. Check [project limits](https://ai.google.dev/gemini-api/docs/rate-limits) in AI Studio. |
| Groq [GPT OSS 120B](https://console.groq.com/docs/models) | Fast iteration candidate for debugging. [Chat deltas](https://console.groq.com/docs/text-chat) simplify integration. Filter out reasoning and non-text fields. | 131,072 context, $0.33/$0.71. [Free plan example](https://console.groq.com/docs/rate-limits) lists 10 requests/min, 100/day, 8K tokens/min and 200K/day. Verify organization entitlements. |
| OpenAI [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) | Instruction-following candidate for focused corrections and multi-turn explanations. [SSE](https://developers.openai.com/api/docs/guides/streaming-responses) via stateless chat completions. | 1,047,576 context, $0.40/$1.60. Model page excludes free tier and lists 5,000 requests/min for Build. Check actual project limits. |

- Google [terms](https://ai.google.dev/gemini-api/terms) allow improvement use and human review for applicable unpaid services. Regional and billing exceptions apply. Avoid sensitive code. Check [regions](https://ai.google.dev/gemini-api/docs/available-regions).
- Groq [data controls](https://console.groq.com/docs/your-data) distinguish retained usage metadata from limited content logging including abuse investigations up to 30 days with legal exceptions. Verify controls and actual regional eligibility directly with Groq before use. A definitive country list was not verified.
- OpenAI [data controls](https://developers.openai.com/api/docs/guides/your-data) describe no default API training and generally up to 30 days of abuse monitoring with exceptions. Disable storage and avoid stateful features. Check [supported countries](https://platform.openai.com/docs/supported-countries).
- If service access would be from Iran, neither linked Google nor OpenAI list included Iran at review. Language and time zone alone do not establish location. Keep mock active wherever eligibility is unresolved. No free access, zero retention or cancellation savings assumed.
- For an authorized trial use synthetic TypeScript, Python and SQL bugs, ambiguous diagnostics and follow-ups in English and Persian. Score cause identification, correctness against known expected results, behavior preservation, explanation and language match. Record latency, token usage and cost separately. Never execute model output in the site. Reject a candidate that fails privacy, region or budget checks regardless of quality.

Milestone A ends with mocks. Milestone B requires live evidence. Before integration, date and link official evidence for current model availability, streaming, free-tier eligibility, pricing, region, account quotas, retention and data controls. Mark unknowns explicitly. Obtain separate approval for provider, model, data handling, budget, activation and live evaluation before any account action or external AI request. Verify account-specific details before testing. Use an authorized provider console or isolated trial to evaluate the [six PRD cases](02-prd.md) before integration and repeat through the adapter before release. Documentation alone cannot establish response quality. If verification fails, keep A available and B pending.

## Frontend and compatibility

- [Angular 21 matrix](https://angular.dev/reference/versions) allows Node ^20.19, ^22.12 or ^24, TypeScript ≥5.9 and <6, RxJS ^6.5.3 or ^7.4. Local Node fits the matrix but prefer [Node 24 LTS](https://nodejs.org/en/about/previous-releases) for ongoing support. Align CLI, core, router and build packages on 21.x. Use TS 5.9 and RxJS 7.x ≥7.4.
- Standalone components simplify lazy routes and explicit imports compared with NgModule declarations. Signals and computed values own synchronous state. Use RxJS for router streams with lifecycle cleanup. Native Fetch supports imperative cancellation. Prefer component SCSS, CSS variables and native controls over a UI kit. Use CLI [Vitest](https://angular.dev/guide/testing), Node test runner and Playwright for real browser flows.
- Evaluated [ngx-markdown 21.3 peers](https://raw.githubusercontent.com/jfcere/ngx-markdown/v21.3.0/lib/package.json). Angular 21 and Marked 17/18 compatible, optional Prism, required Zone peer. Compare [Marked](https://marked.js.org/) 18 and [Highlight.js](https://highlightjs.org/) 11 core with selected grammars. Phase 1 verified both stacks. See [compatibility](compatibility.md).

### Phase 3 renderer decision

Selected Marked 18.4.4 with a restricted Angular view. The default wrapper admitted unsolicited image requests and links outside the application policy. The [comparison and evidence](markdown-renderer-comparison.md) cover both candidates. Only the lexer is used. Raw Markdown HTML never enters an HTML sink. The table below records the original comparison.

| Criterion | ngx-markdown | Marked with restricted Angular views |
| --- | --- | --- |
| Angular 21 | Matching 21.x wrapper, verify Zone requirements | Framework-independent lexer, own Angular bindings |
| Highlight.js and copy | Disable Prism, adapt code output to shared highlight and copy controls | Bind fence tokens directly to shared code view |
| Progressive display | Feed bounded segments to isolated views, check DOM replacement | Retain keyed blocks and update mutable tokens |
| Security | Enforce link and image policy before DOM insertion, retain sanitization | Restrict token types and URLs, escape unsupported input. Lexer alone offers no sanitization |
| RTL and LTR | Verify generated block direction and code isolation | Bind direction per block |
| Article components | Compose sibling registry blocks outside renderer, verify heading IDs | Map headings directly and use same sibling registry |
| Performance | Measure reparse and highlight churn per segment | Measure token reconciliation and view count |
| Complexity and upkeep | Smaller if public hooks suffice, wrapper upgrades and plugin interactions | More control, own nested Markdown views and regression coverage |

Prefer the smallest passing solution. Use identical fixtures and [PRD budgets](02-prd.md). Disqualify unsafe or incomplete implementations. Among passes compare required custom adapters and maintained production lines, then additional runtime dependencies. Avoid private APIs. If neither passes, report blockers before adopting a renderer.

### Streaming alternatives

Buffered whole-message rendering is simple but delays formatting or repeatedly parses growing text. A fully incremental grammar parser minimizes repeated work but adds state for ambiguous syntax and recovery. Select stable completed blocks with a buffered mutable tail. It bounds normal updates while allowing headings and prose to appear early. Limit ambiguous tails and fall back locally to escaped text. Reconcile once at termination for syntax affected by later lines. See [rendering rules](03-architecture.md).

## Reading experience

The [reference article](https://www.carmenansio.com/articles/css-entry-exit-animations/) was accessible as structured text. Its concise opening, section rhythm and examples inform the plan. Pixel-level typography was not inspected. Use an original layout with a roughly 68-character measure, generous line spacing, distinct code captions and diagrams close to explanations. Teach [Angular enter and leave](https://angular.dev/guide/animations) through an original dismissible notice.

Prefer ordered manifest blocks over shortcodes or runtime compilation. Authors interleave Markdown files and lazy registry keys. Component authors supply headings through a shared heading component so titles and IDs cannot drift from the contents list. A central allocator handles collisions across blocks. Filter normalized metadata locally. Full-body indexing would increase initial downloads and require extracting component text. Reconsider a build-time index only after observed missed queries.

Use system color preference until explicit toggle, then optionally save one theme key. CSS tokens cover focus, syntax, form states and alerts. Full-screen modal chat on mobile avoids a cramped split and allows focus restoration.

## Transport, risk and approval

POST Fetch with SSE framing combines a JSON body, one-way events and abort. Native EventSource lacks POST bodies. Raw text cannot reliably signal truncation. WebSocket and SignalR add lifecycle overhead without a duplex requirement. Prefer recent complete pairs over summarization to bound cost without changing the user's meaning. Build a separate context snapshot so trimming never changes the transcript. A larger visible budget keeps older examples available for manual reuse. See [protocol and lifecycle](03-architecture.md).

| Risk | Mitigation |
| --- | --- |
| XSS or remote tracking during partial Markdown | Allowlisted tokens and links, inert HTML, no AI images, [Angular sanitization](https://angular.dev/best-practices/security), no trust bypasses. |
| Prompt injection or accidental disclosure | No tools or secrets in prompts, strict field selection, no referrer, no body logging, visible paste warning. |
| Slow clients, stale chunks, unexpected bills | Backpressure, abort, request identity, deadline, per-client throttle and global reservation before upstream work. |
| Future anonymous abuse | Local counters reset on restart and fail across replicas. Before public access require shared quotas, trusted proxy configuration, abuse controls, provider spending caps, monitoring, privacy review and a kill switch. CORS alone cannot control costs. |

Approval required for the [plan](03-plan.md) and separately for live provider, region, model, privacy and spending. Permanent branding remains undecided.
