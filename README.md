# Serbaisyo

Serbaisyo is a multi-service, multi-vendor digital marketplace connecting customers with registered service providers (**Vendors**) and independent field delivery personnel (**Staff**) for hardware repairs and software service inquiries.

> **Project Status:** Specification & Architecture Phase — core technical specs (`00`, `01`, `03`–`06`, `08`) are active; application scaffolding (`frontend/`, `backend/`) begins in Phase 0.

## Tech Stack

| Layer | Technology | Reference |
| :--- | :--- | :--- |
| **Frontend** | Vue 3, TypeScript, Vue Router, Tailwind CSS, Pinia, Leaflet/OSM | [00-decisions.md](./docs/00-decisions.md) (`D-03`, `D-05`) |
| **Backend** | FastAPI (Python 3.12+), Pydantic v2, SQLAlchemy 2.x, Alembic | [00-decisions.md](./docs/00-decisions.md) (`D-06`) |
| **Database & Storage** | PostgreSQL 16+, local private disk (dev) / S3-compatible R2 or Supabase (prod) | [00-decisions.md](./docs/00-decisions.md) (`D-06`) |

## Repository Structure

```text
serbaisyo/
├── README.md        # Repository hub (this file)
├── docs/            # Canonical technical specs, decisions, schemas & API contracts
│   └── README.md    # Documentation index, reading order, and domain glossary
├── backend/         # [Planned — Phase 0] FastAPI REST API + Alembic (will include backend/README.md)
└── frontend/        # [Planned — Phase 0] Vue 3 web client (will include frontend/README.md)
```

## Documentation

All architecture decisions, business rules, database schemas, API contracts, and user flows live under [`docs/`](./docs/README.md):

- **Start here:** [docs/README.md](./docs/README.md) — Reading order, document index, and canonical glossary
- **Product scope & architecture:** [docs/01-project-breakdown.md](./docs/01-project-breakdown.md)
- **Locked decisions:** [docs/00-decisions.md](./docs/00-decisions.md) (`D-01`–`D-11`)
- **System invariants:** [docs/05-business-rules.md](./docs/05-business-rules.md) (`BR-01`–`BR-14`)

## Local Development

Application code is not scaffolded yet. Once Phase 0 begins:
- End-to-end local setup and operational walkthroughs will live in `docs/07-runthrough-guide.md`.
- Service-specific commands (migrations, dev servers, tests) will live in `backend/README.md` and `frontend/README.md`.

## README & Documentation Conventions

- **One canonical owner per topic:** Never copy specs, schemas, or setup commands across multiple READMEs—link to the owning file instead.
- **Scoped subfolder READMEs:** Add a `README.md` only to self-contained top-level directories (`docs/`, `backend/`, `frontend/`, and future `infra/` or `scripts/` if added).
