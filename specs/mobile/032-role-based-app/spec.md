# 032 Role-based app: spec overview

**In one line:** a new minimal sign-in (Microsoft, Google, email and password), a short onboarding that moves on as soon as you tap, and an app shaped around three roles: Student (Classroom), Teacher (Teaching) and Working professional (Work). LMS rights come from the LMS itself.

## Documents

| File | What's inside |
|---|---|
| [agent.md](agent.md) | How an agent or engineer works on this spec: rules, gates, workflow |
| [requirements.md](requirements.md) | All requirements (REQ-AUTH / ONB / ROLE / TCH / PRO / LMS-ROLE / Q) and acceptance criteria |
| [design.md](design.md) | Visual and interaction design, tokens, layouts, states, accessibility |
| [clarify.md](clarify.md) | Open questions with recommended defaults, assumptions, risks |
| [plan.md](plan.md) | Technical architecture, data model, phases, testing strategy |
| [tasks.md](tasks.md) | Ordered task list with dependencies and acceptance checks |
| [implementation.md](implementation.md) | Code-level guide: files, types, hooks, components, gotchas |
| [previews/](previews/) | Clickable HTML previews: sign-in and onboarding; teacher and professional screens |

## The experience at a glance

```
Sign in (Microsoft · Google · Email)
   │
   ├─ existing user ─────────────────────────────► Overview (role)
   │
   └─ new user ─► 1 Name ─► 2 Role (tap) ─► 3 Context (tap) ─► 4 Interests (ticks) ─► All set ─► Overview (role)

Role        Hub         Tabs                                   LMS
student     Classroom   Overview · Classroom · AI · Hisaab · More   student access
teacher     Teaching    Overview · Teaching  · AI · Hisaab · More   teacher access (per course, from LMS)
professional Work       Overview · Work      · AI · Hisaab · More   —
```

## Status

- Previews built. Waiting for the owner to approve the teacher and professional screens.
- Docs written. Nothing has been implemented in code yet.
