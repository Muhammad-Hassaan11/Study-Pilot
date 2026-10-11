# Phase 7 implementation plan

## Scope

Work only on private Study Help sources and grounded summaries. Do not add Phase 8 quizzes,
practice or Ask AI. Preserve the existing planner, academic and social implementation.

## First increment: private PDF sources

- Add `/study-help` to the existing authenticated guest workspace.
- Keep source content in account-owned SQLite tables, with cascading personal-account deletion.
- Validate PDF bytes, parse actual page trees, reject encrypted/corrupt/over-limit documents.
- Use PDF.js 6.4.299 in short-lived Node processes for text extraction and on-demand PNG previews.
  Disable evaluation, bound JS heap and elapsed time, exclude app secrets from child environment.
  This is process isolation, not an OS security sandbox or antivirus service.
- Keep canonical ordered page numbers, extraction quality and immutable revision IDs.
- Make replacement transactional: previous current source survives a failed replacement.
- Persist active/finished/failed/cancelled source state. Expire interrupted extraction after
  two minutes. Do not restart jobs invisibly or synthesize progress.
- Deduplicate account-local identical sources and upload retries; retain request tombstones
  so retrying a deleted upload cannot resurrect its content.
- Preview limits: 10 MB/file, 50 pages, one active extraction/account, ten extraction attempts
  per UTC day, twenty stored revisions and 100 MB/account. Attempts are separate from the
  proposed AI document quota; generation and its three-document allowance are not active.
- Keep PPT/PPTX, OCR and AI unavailable with explicit explanation.

## Subsequent Phase 7 increments

1. Choose/configure a real summary provider and publish its actual handling disclosure.
2. Source-grounded short and detailed generation with durable job ownership/leases, explicit
   retry/regeneration, preserved prior outputs, canonical references and structural validation.
3. Atomic three-revision UTC reservations committed at first usable validated output, plus
   independent attempt/compute budgets. Verify concurrent writers, midnight and account linking.
4. Summary/section copying, ordered citation navigation, section-level issue reports routed
   to a real review process, and defined provider/output retention and purge procedures.
5. Authored twelve-page teaching deck and adversarial/scanned/formula/conflict fixtures,
   human output review and recorded representative usability/performance results.

This increment starts Phase 7. It does not mark the phase complete or ready for public release.
