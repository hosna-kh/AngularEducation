# Phase 08-A · AI provider selection

**Owner decision recorded 2026-12-26:** use local Ollama for Phase 08-B. Provider selection for this phase is approved. The owner reports Ollama installed and model imported/tested on the target PC. Local synthetic evaluation is authorized. Cloud API keys, paid services and cloud requests are outside this decision.

Selected model: `qwen-coder-local:latest`, endpoint `http://127.0.0.1:11434/api/chat`, requested context 4096, maximum generation 1024 tokens, temperature 0.2 and one concurrent generation. Hardware is Intel Core i7-1355U, 24 GB RAM and Intel Iris Xe Graphics.

The local API currently reports a 7.6B Qwen2.5-Coder Instruct GGUF model, Q4_K_M quantization and 131,072 model context metadata. Adapter startup verifies model family and a reviewed chat-template fingerprint. The application uses a conservative UTF-8 byte upper bound for rendered input tokens, reserves the requested output capacity, and uses Ollama's terminal `eval_count` for exact generated tokens. These local checks do not replace the six-case quality review.

## Comparison

| Provider | Free access and limits | Candidate and paid price per million tokens | Fit |
| --- | --- | --- | --- |
| GroqCloud | Developer free tier has model/account-specific RPM, daily requests and token limits. Confirm access in the owner's account. | GPT-OSS 120B: $0.33 input, $0.71 output, 131,072 context. | Streaming chat completions and OpenAI-compatible requests. Strong provisional cost/latency candidate. |
| Gemini API | AI Studio free tier offers limited models and quotas, which vary by project, model and account. Free prompts may be used to improve products. | Gemini 2.5 Flash paid: $0.30 input, $2.50 output. Confirm model lifecycle before selection. | Streaming and OpenAI-compatible endpoint. Paid-tier data is not used to improve products. |
| OpenAI API | No general free API access assumed. Credits are account-specific. | GPT-4.1 mini lists $0.40 input and $1.60 output, but is deprecated. Do not select it. Price an active model at approval. | Chat Completions or Responses streaming can map to the existing adapter. |
| Local Ollama | No hosted token charge. Hardware, electricity and operations still cost. | Model- and hardware-dependent. | Local streaming chat API can map to the adapter. Requires model licensing and performance review on the target machine. |

### Monthly estimate

Assume 4,000 input tokens per question, including prompt and history, plus 1,000 output tokens. Formula: questions × (4,000 × input price + 1,000 × output price) / 1,000,000. Excludes tools, retries, caching, tax and overages.

| Questions | Groq GPT-OSS 120B | Gemini 2.5 Flash paid | OpenAI GPT-4.1 mini* | Ollama |
| ---: | ---: | ---: | ---: | --- |
| 100 | $0.203 | $0.370 | $0.320 | No API token bill |
| 1,000 | $2.030 | $3.700 | $3.200 | No API token bill |
| 10,000 | $20.300 | $37.000 | $32.000 | No API token bill |

*Deprecated price reference only. Free tier can be $0 only for an eligible account/model within quotas. Monthly question count alone does not establish eligibility.

## Product and integration

The app needs Angular/TypeScript explanation and correction, follow-ups, English and Persian. Provider docs establish API features, not comparative Angular or Persian quality. No candidate has been tested against the six PRD cases. Quality, language matching, correction fidelity and latency remain unverified.

The existing server Provider interface accepts trusted instructions, ordered role/content messages, output token limit and AbortSignal. It streams text events and finishes with stop, length or refusal. The Phase 08-B adapter maps native Ollama events and usage to this contract, propagates cancellation and keeps errors server-side.

## Privacy and regional constraints

- **Groq** Inference is not retained by default. Reliability/abuse logs may retain content up to 30 days. ZDR is available. Groq documents US GCP data storage. Verify account and model tier.
- **Gemini** Free prompts may improve products. Paid prompts are not used for product improvement. Check supported region and account-specific quota.
- **OpenAI** API content is not used for training by default. Abuse logs may contain content and are generally retained up to 30 days. Check project data controls, residency and supported location.
- **Ollama** A local loopback model can keep prompts on the workstation. Review model license, artifact source, optional cloud mode and local network exposure.

The owner-reported target hardware is Intel Core i7-1355U, 24 GB RAM and Intel Iris Xe Graphics. Phase 08-B measured the installed Q4_K_M model locally. Its resident memory and response speed are recorded in the phase report. GPU acceleration and quality beyond the six synthetic cases remain unverified.

## Prior cloud comparison

The former Groq and Gemini candidates are not selected for Phase 08-B. Their pricing remains for reference only.

## Current recommendation

The approved primary provider is local Ollama with the selected Qwen2.5-Coder model. No cloud alternative is authorized. Locally hosted processing avoids sending code prompts to a hosted API, subject to loopback-only configuration, local host security, model license and artifact provenance. The adapter rejects non-loopback endpoints and verifies the reviewed model template before use. Exact speed and bilingual correction quality are measured in the Phase 08 report.

## Official sources

Checked 2026-12-26.

- [Groq supported models and pricing](https://console.groq.com/docs/models), [rate limits](https://console.groq.com/docs/rate-limits), [streaming](https://console.groq.com/docs/text-chat), [data retention](https://console.groq.com/docs/your-data)
- [Gemini pricing and tiers](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [terms](https://ai.google.dev/gemini-api/terms), [OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai)
- [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [GPT-4.1 mini lifecycle](https://developers.openai.com/api/docs/models/gpt-4.1-mini), [data controls](https://developers.openai.com/api/docs/guides/your-data), [supported countries](https://help.openai.com/en/articles/5347006-openai-api-supported-countries-and-territories)
- [Ollama quickstart](https://docs.ollama.com/quickstart), [streaming](https://docs.ollama.com/capabilities/streaming)
- Existing contract: [Provider interface](../server/src/ai/provider.ts)
