# 02 · Product requirements

## Product and audience

An English Angular reading site with an independent programming conversation beside it. Success means a reader can find a section, try its example elsewhere and ask a follow-up without losing their place or exposing what they read.

| Persona | User story | Observable outcome |
| --- | --- | --- |
| Angular learner | I want to find an animation technique directly and copy a working example. | A keyword finds the article, a section link opens the example and copy returns clean source. |
| Working developer | I want to paste a stack trace and refine a fix while browsing. | The follow-up uses my messages across navigation without receiving page context. |
| Persian-speaking mobile reader | I want to ask in Persian and read TypeScript in its normal direction. | Prose reads RTL, code reads LTR and closing chat returns me to the section. |
| Author | I want to add a lesson with a custom illustration. | A manifest entry and content files suffice for existing block types. |

## MVP journeys and acceptance

**A1 · Find and read (R1–R2).** Open the library, type a partial title, description or keyword, clear a no-results state and open a stable article URL. Reloading that URL works. Missing articles offer a return link. Each article has a title, short summary and keyboard-accessible contents list. Duplicate headings navigate to different targets. Back and forward restore the selected section.

**A2 · Learn by example (R2).** The launch article explains element insertion and removal, Angular enter/leave classes, CSS keyframes versus transitions, starting styles, reduced motion and a troubleshooting example. Include an original labeled image with alternative text, a comparison table, a registered Angular example and copyable template and style snippets. Copy preserves whitespace and excludes controls. Announce success or offer manual selection on failure. A component-only fixture verifies equivalent navigation.

**A3 · Read and converse (R3–R5).** On desktop keep search and navigation left, article center and chat right. Close chat to expand reading space. On narrow screens use independent navigation and full-screen chat controls. Return focus to the opener and preserve reading position. Both themes cover every state. Chat opens with an empty state explaining its independence and warning against pasting secrets. Show mock or live mode before sending.

**A4 · Ask and refine (R4–R7).** Paste multiline code and an error. Empty or oversized submissions stay editable with a reason. Proposed keyboard behavior uses Enter to send on desktop, Shift+Enter for newline, native mobile newline and no submission during IME composition. Send remains accessible by button. Show the user text once and append assistant output progressively. Support headings, lists, tables, inline code and language-labeled fences. Preserve natural paragraph direction and isolate code. A second question includes eligible previous turns. No automatic reading of the page, selection or clipboard.

**A4a · Watch formatting develop.** Pause a mock response before its terminal event. Verify a formatted heading, growing paragraph, complete list items and a table after its delimiter and complete rows. Show open fenced code literally in a code container. Highlight a supported closed fence once before completion. Split unsafe links and HTML across chunks. Every intermediate view must remain inert. Stop with an open fence preserves all received source.

**A5 · Interrupt and recover (R5–R6).** While busy, prevent another send. Stop preserves received text and marks it stopped. Offline, timeout, provider refusal, quota exhaustion and unexpected end show distinct helpful states, retain available output and allow a fresh send without automatic retry. New Chat during generation immediately returns to empty idle state even if the old response arrives later. Closing is reversible and does not stop generation. Reload starts empty. Force a small upstream budget and verify older turns remain readable while absent from requests. Exclude stopped and incomplete pairs from subsequent context. Announce separate visible-history eviction. Preserve oversized source in the composer for editing.

**A6 · Trust boundary (R7–R8).** Inspect browser requests and mock upstream captures across two routes. Only explicit conversation messages cross the API body boundary. No article identifiers or referrer reach the assistant. Reject malformed, oversized, over-budget and system-role requests before generation. No credentials in browser bundles, errors or logs. Unsafe markup remains inert during and after streaming. No conversation survives in application storage.

**A7 · Inclusive use (R3–R5).** Complete search, navigation, copy, theme switch, send, stop and reset with keyboard alone. Label icon controls, announce milestones without reading each token, preserve focus while streaming and avoid forced scrolling when reading earlier messages. Target WCAG 2.2 AA with 4.5:1 normal text contrast. At 320 CSS pixels and 200% zoom allow horizontal scrolling only inside wide tables and code.

## Proposed performance gates

Use an optimized local build in current Chromium, a documented desktop profile, localhost, five cold runs and median timings. Record hardware and versions. Exclude live provider latency.

| Scenario | Target |
| --- | --- |
| First article with local image | LCP ≤2.5 s, CLS ≤0.1, unrelated article bodies absent from network trace |
| Filter 500 metadata records | Input to result paint ≤100 ms |
| Mock stream with 100 ms first delta | First visible text ≤500 ms from send, Stop restores controls ≤150 ms |
| 30 s at 50 chunks/s within the output cap | ≤10 scheduled renders/s plus terminal flush, p95 eligible block to formatted paint ≤200 ms, no full-response parse per delta, one highlight per unchanged supported fence |
| Split syntax and long unfinished blocks | No renderer task over 50 ms on the reference profile. Finish matches safe one-shot fixture output. Stop preserves pending text. |
| 20 route and panel cycles | One chat owner, no orphan readers, timers or growing listener count |

## Release milestones

The project owner's current target is Desktop Web. Mobile specific work and acceptance are deferred. Existing responsive behavior and automated mobile regressions remain supported. Defer REV-06-01. Verify desktop browser zoom through 200%. Manual screen reader verification is deferred. Automated accessibility, keyboard and focus checks remain required.

**Milestone A · Local Technical MVP** requires A1–A7 including A4a, all article features, one publishable article, a second test route, complete chat UI, mock streaming and cancellation, bounded conversation management, automated regression tests and setup instructions. Verify configurable limits, stricter overrides and secret-free public configuration.

**Milestone B · Local Functional Release** requires A plus a separately approved real provider and reproducible configuration guide. With authorized synthetic inputs, run one real programming question, one bug correction and a dependent follow-up in each of English and Persian. Require all six replies to match language and expected behavior, both fixes to identify the cause and preserve intent, and both follow-ups to use the previous answer. Record human review against prepared answers. A blocked or failed live evaluation leaves B open. Automated suites remain mock-only.

Full-text indexing and public hosting remain deferred.
