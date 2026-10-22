# Phase 6: Groq planning and text

Date: 2026-10-13. Scope: implementation authorized by the user's Groq migration request.

## Outcome

Groq interprets typed instructions and voice transcripts and generates questions and
read-only text answers within the existing study-planner scope. Groq Whisper remains
the transcription provider. Device speech remains the spoken-reply mechanism.
This supersedes Gemini provider setup for the mobile AI planner; it does not expand
the assistant into general-purpose chat or change the separate Next.js app.

## Requirements

| ID | Requirement |
|---|---|
| GRQ-01 | Use Groq chat completions with strict JSON schema output and the existing plan schema. Default model: `openai/gpt-oss-120b`. |
| GRQ-02 | Require only server-side `GROQ_API_KEY` and `AI_PLANNER_ENABLED=true` for planning availability. Optional `AI_PLANNER_GROQ_MODEL` overrides the default. Ignore legacy Gemini secrets and `AI_PLANNER_MODEL`. |
| GRQ-03 | Keep authentication, ownership, quotas, operation identity, parser, domain validation, conflict confirmation, atomic saves and Undo intact. Both typed and transcribed input use the same planning path. |
| GRQ-04 | Accept only completed, non-refused JSON responses. Reject empty, malformed, truncated, tool-call and transport-error responses without domain mutations. Never expose provider response bodies, reasoning or credentials. |
| GRQ-05 | Make one provider attempt per planning invocation, with a 45-second timeout and 4,096 completion-token cap. Do not rotate keys, automatically retry or automatically fall back to Gemini. Preserve existing durable replay behavior. |
| GRQ-06 | Log provider, model, input and output token counts without logging prompt text or generated plans. Show safe configuration, quota and temporary-service errors. |
| GRQ-07 | No database migration, new dependency or client contract change is required. Voice enablement and write enablement remain independent flags. |

## Verification and release

Automated checks must cover request schema/authentication, message roles, default and
override configuration, missing key, safe HTTP/transport errors, refusal, truncation,
malformed output, token usage and the existing domain/atomic-save regressions.

Before release, configure the Groq secret and deploy the Edge Function, then test:
an undated task; a class requiring clarification; a complete class; exam/reminder
creation; a read-only question; overlap confirmation; a voice instruction; Undo;
and duplicate request replay. Verify canonical records and receipts, not only text.
Real-model accuracy and hosted integration remain release gates until exercised.

Implementation evidence (2026-10-13): the Groq adapter, configuration and Edge
Function routing are implemented. All 18 focused backend tests and 7 mobile
planner/domain tests pass. Mobile lint, mobile TypeScript checking and standalone adapter
TypeScript checking pass; the six generated deployment domain modules match
their sources. No live provider request or deployment has been performed.

Rollback: redeploy the previous function version with its existing Gemini secrets.
The previous adapter is retained for rollback development, but is not called by
the new handler. No stored-data rollback is necessary.

References: [Groq structured outputs](https://console.groq.com/docs/structured-outputs),
[API reference](https://console.groq.com/docs/api-reference),
[quota documentation](https://console.groq.com/docs/rate-limits).
