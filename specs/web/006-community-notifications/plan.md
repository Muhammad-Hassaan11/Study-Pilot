# Phase 6 implementation plan

Build signed-in subject Q&A on the same session identity as rooms. Proposed free-text subject
taxonomy is derived from posted questions, not private courses. Use plain text, stable
pagination, named posting, asker-only solved state, and no votes or rankings.
Persist report receipts in an operator queue. Public posting/report intake requires a named
operator and configured workflow; development preview must disclose the lack of an operator.

Derive due events from authoritative deadlines and current room reminder revisions. Persist
recipient/event/revision delivery keys and read state. Recheck current membership on every
alert read and delivery; invalidate superseded events. Due events reconcile on client polling
and reconnect. Browser permission is requested only by a Settings action. Generic browser
payloads contain no room names; no background/closed-site delivery is promised.

Tests cover duplicate posts and deliveries, nonauthor solve denial, cancellation/rescheduling,
departed members, unauthorized destinations, denied permission and persistent read state.
