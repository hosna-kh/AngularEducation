# 01 · Requirements

**Status** Scope and overall architecture accepted. Implementation awaits explicit plan approval. Product name TBD. No toolchain change or external service activation without approval.

Accepted directions include Angular 21 standalone components, TypeScript, Signals, selective RxJS, SCSS and CSS variables, a static hybrid article manifest, Highlight.js, a persistent panel outside the router outlet, root memory state, lightweight Node backend, mock-first Fetch streaming with SSE framing and AbortController. Phase 1 verified compatibility. Phase 3 selected [restricted Marked views](markdown-renderer-comparison.md).

**Milestone A · Local Technical MVP** requires all article and chat features, mock streaming, cancellation, conversation management and automated tests.

**Milestone B · Local Functional Release** additionally requires a separately approved and verified real provider, configuration instructions and successful live programming, correction and follow-up evaluations in English and Persian. Groq is a candidate only.

## Starting point

Repository inspection on 2026-12-25 found only Git metadata, an unborn master branch and no tracked files, source, configuration, project documentation or applicable AGENTS.md in the workspace or ancestor directories. The shell reports Node 20.20.0 and npm 10.8.2. No dependencies installed or project generated during planning.

## Objective

Let a developer read any independent English Angular article while consulting a general programming assistant. Reading and chat share screen space and presentation utilities. The reader alone decides what to send.

## Functional requirements

| ID | Required behavior |
| --- | --- |
| R1 | Angular 21 and TypeScript. Independent deep links and client search by title, description and keywords. No learning order. First original article covers modern CSS entry and exit animations in Angular. |
| R2 | Support Markdown, component articles and approved Angular blocks within articles. Include headings, prose, lists, tables, optimized educational images, inline and fenced code, Highlight.js and copy. Derive accessible section links with unique IDs for every format. New articles use files and metadata without architecture changes. |
| R3 | Header, article sidebar, reading column and persistent collapsible chat across pages. Responsive mobile presentation and cohesive light/dark themes including controls, errors and code. |
| R4 | General programming Q&A, corrections, explanations, improvements and follow-ups. Accept multiline code and errors within visible limits. Match question language including Persian and English, with bidirectional layout. |
| R5 | Chat header, New Chat, close, scrollable user and assistant messages, textarea, Send, Stop Generating, progress and errors. Stream safe Markdown progressively. Keep partial output after Stop. Distinguish incomplete replies and failures. | Show formatted headings and prose before completion, complete list and table structures as available, and safe open fences with highlighting after closure.
| R6 | One active generation. Abort through all layers where possible. New Chat cancels and clears messages, draft, pending work and errors. Ignore late events. Preserve bounded in-memory conversation through navigation, theme and visibility changes. Clear on reload or session end. | Bound visible turns separately from provider context. Context trimming never removes visible messages. Keep the latest question intact or reject it explicitly. Exclude interrupted pairs from follow-ups.
| R7 | Send only trusted server instructions, explicit messages and relevant history. Never include article data, site context or route. No automatic attachment of page content. |
| R8 | Replaceable server provider with mock streaming, delays, cancellation and errors. Validate roles, content and size. Enforce input/output token limits, timeouts, configurable rate and global usage caps. Stream normalized results. | Configure input, context, output, visible history, deadlines, rates, global usage and concurrency independently. Respect stricter provider limits and expose only safe UI settings.

## Non-functional requirements and constraints

- **Privacy** Keep keys in server environment only. No chat persistence in browser storage, logs, database or server sessions. Theme preference alone may persist. Distinguish provider retention from application storage.
- **Safety** Restrict origins and URL protocols. Sanitize untrusted markup throughout streaming. Never execute generated content, compile arbitrary templates or expose tools or secrets to the model. Plan for anonymous abuse before any public release.
- **Access** Keyboard operation, visible focus, readable contrast and reflow, screen reader updates and correct text direction.
- **Efficiency** Lazy content, bounded state, batched rendering, reuse highlighted blocks and release resources. See [measurable targets](02-prd.md).
- **Maintenance** English source, discussion, docs and CLI output. Lightweight dependencies, focused components, documented decisions and reproducible local instructions. Automated tests use mocks without paid accounts.

## Exclusions

No accounts, authentication, user management, administration, database, saved chats or history sidebar. No LMS, courses, tracking, exams or payments. No RAG, article-aware AI, vectors, agents, MCP, fine-tuning, code execution or AI-generated demos, charts or diagrams. No public deployment, service activation, hosting or domain purchases.

## Assumptions and questions

Assume one conversation per tab, editorial content shipped with the app and a single local API process. Assume current evergreen browsers with a readable fallback for unsupported motion. Confirm target browsers if older devices matter.

- Is the mock-first implementation plan approved? Which phases may proceed?
- For any live trial, what is the actual service region, permitted data classification, retention policy and maximum spend? Which provider and model are approved?
- Should a permanent name be supplied later? Until then use technical folder names only.

See the [PRD](02-prd.md), [analysis](02-analysis-discussion.md), [architecture](03-architecture.md) and [phase plan](03-plan.md).
