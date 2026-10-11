# Phase 8 verification

Date: 2026-10-05. Implementation includes source-grounded quiz generation, saved practice,
issue review and external Ask AI. Public phase exit remains gated on real provider setup
and human output/usability evaluation.

## Automated checks

- TypeScript passed after adding provider, store, routes and UI.
- Production Turbopack build passed with `/api/study/practice`, `/api/study/issues` and
  `/study-review`; isolated output leaves the existing development preview alone.
- Full domain suite passed 44 tests before the additional two-writer quota test.
- Phase 8 suite passed seven groups, including the added concurrent quota/reopen test.
- Browser suite: `npx.cmd playwright test --config playwright.study.config.ts`.
  It shares the isolated Phase 7 test server/database and explicitly disables live generation.
  Authored quiz fixtures are inserted by the test process; no production seed endpoint exists.

Covered domain cases: five-question 3-correct/1-wrong/1-skipped = 60%; zero total has no numeric
score; stable-ID shuffling; hidden keys before feedback; duplicate retry receipts; stale writes;
source replacement; unchanged academic records; account isolation; issue annotation without
rescoring; source deletion cascades; failed/cancelled/insufficient generation reservations;
source reuse; per-source limits; UTC completion across midnight; timeout/late writes;
two real independent SQLite writers racing for the last quota slot; store reopen;
invalid keys/pages/quotes/duplicates; exact assembled Ask AI payload; provider request shape
with selected pages only, no tools, `store:false`, and truthful failure/refusal states.

## Provider and destination evidence

Implementation checked against official documentation:

- [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)
- [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data)
- [ChatGPT destination](https://chatgpt.com/)
- [Claude destination](https://claude.ai/) (redirects to login when unauthenticated)

The app never asserts zero retention, unlimited provider access, URL prefill support or
successful submission. It sends no conversation context through provider URLs. It neither
reads nor invents external replies. A Responses request with storage disabled does not
establish absence of other provider retention.

## Remaining release evidence

The workspace contains `.env.example`, not a configured local provider file. No live paid
provider call was made in this implementation run. Adapter tests use an injected mock HTTP
transport; browser tests use explicitly authored immutable fixtures. Their success does not
prove real-model subject accuracy or availability. No human reviewer/9-of-10 student study
has been fabricated. Google-link preservation still depends on Phase 1 linking.

Set `STUDYPILOT_QUIZ_AI=openai`, a real `OPENAI_API_KEY`, and an accessible
`STUDYPILOT_QUIZ_MODEL` supporting Responses structured outputs before real generation.
Issue intake also requires `STUDYPILOT_REPORT_OPERATOR` and a moderator key of at least
32 characters. A real operator must staff `/study-review`; a receipt is not a review promise.

Structural and quote checks cannot prove a correct interpretation, an unambiguous answer,
or sound distractors. Live-output review must include negation/qualifiers, contradictory,
formula-heavy, sparse, unreadable and adversarial documents before public release.

Phase 7 summaries, OCR/PPTX and its broader release gates remain separate outstanding work.
