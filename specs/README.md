# StudyPilot specifications

All product specifications are organized here. The application source stays in `mobile/`, `web/`, and `backend/`.

| Area | Start here | Contents |
| --- | --- | --- |
| Shared rules | [Constitution](constitution.md) | Project principles and quality requirements. |
| Product designs | [Overview](product/overview.md) | Original screen and feature design briefs. |
| Web | [Phased product specification](web/spec.md) | Web phases, plans, tasks, checklists, and verification. |
| Mobile | [Mobile specification index](mobile/README.md) | Mobile phases, visuals, acceptance, and implementation audits. |
| Supabase/backend | [Backend specification index](backend/README.md) | Shared cloud contracts, migrations, functions, and setup sources. |

The web SpecKit commands create new feature specifications under `specs/web/`. Prompt records created in the future go under `specs/records/`; the old `history/` folder has been removed.

Code-generated documentation and installed package files under `node_modules/` are excluded from the Obsidian graph. They remain available to the application and development tools.
