# Serbaisyo Documentation (`/docs`)

← Back to [Repository Root](../README.md)

> **Serbaisyo** is a multi-service, multi-vendor digital marketplace connecting customers with registered service providers (**Vendors**) and independent field delivery personnel (**Staff**).

This directory is the canonical technical source of truth for developers and AI coding agents. Every spec conforms to [00-decisions.md](./00-decisions.md) (`D-01`–`D-11`) and [05-business-rules.md](./05-business-rules.md) (`BR-01`–`BR-14`).

## Reading Order

1. [00-decisions.md](./00-decisions.md) — Locked architecture, stack (Vue 3 + FastAPI + PostgreSQL), and policy decisions
2. [01-project-breakdown.md](./01-project-breakdown.md) — Product vision, MVP cutlines, user roles, and high-level architecture *(human onboarding; coding agents may skip to `05`)*
3. [05-business-rules.md](./05-business-rules.md) — System invariants (`BR-01`–`BR-14`), fee policies, and ledger rules
4. [06-database-design-and-schema.md](./06-database-design-and-schema.md) — PostgreSQL ERDs, 32-table data dictionary (+ post-MVP stub), constraints, and indexes
5. [03-api-contracts.md](./03-api-contracts.md) — `/api/v1` FastAPI endpoints, JSON schemas, idempotency, and error codes
6. [04-backend-workflow-and-logic.md](./04-backend-workflow-and-logic.md) — FastAPI modules, state machines, atomic QR locks, and ledger/payout logic
7. `02-frontend-layout-and-workflow.md` & [08-user-flow-and-navigation.md](./08-user-flow-and-navigation.md) — Vue 3 routes, layouts, 3-mode pickup/return flows, and QR matrix
8. `09-development-implementation-plan.md` & `phases/` — Phased build guides (`phase-0` to `phase-5`) and acceptance tests

## Document Index

| # | File | Canonical Scope | Status |
| :---: | :--- | :--- | :---: |
| 00 | [00-decisions.md](./00-decisions.md) | Locked architecture, stack, and policy decision log (`D-01`–`D-11`) | Active |
| 01 | [01-project-breakdown.md](./01-project-breakdown.md) | Vision, MVP scope, roles, stack, and system architecture | Active |
| 02 | `02-frontend-layout-and-workflow.md` | Vue 3 frontend structure, routes, layouts, and components | Planned |
| 03 | [03-api-contracts.md](./03-api-contracts.md) | `/api/v1` REST conventions, endpoints, payloads, and error codes | Active |
| 04 | [04-backend-workflow-and-logic.md](./04-backend-workflow-and-logic.md) | FastAPI modules, state machines, QR security, and ledger logic | Active |
| 05 | [05-business-rules.md](./05-business-rules.md) | Invariants (`BR-01`–`BR-14`), fees, deposits, warranty, and accounting rules | Active |
| 06 | [06-database-design-and-schema.md](./06-database-design-and-schema.md) | PostgreSQL ERDs, data dictionary, constraints, and indexes | Active |
| 07 | `07-runthrough-guide.md` | Local dev setup and end-to-end operational trace | Planned |
| 08 | [08-user-flow-and-navigation.md](./08-user-flow-and-navigation.md) | Role navigation trees, 3-mode flowcharts, and 4-QR / 2-QR matrix | Active |
| 09 | `09-development-implementation-plan.md` | Phased roadmap, acceptance scenarios, and MVP release checklist | Planned |
| 10 | `phases/` | Executable phase checklists (`phase-0` to `phase-5`) | Planned |

## Glossary

| Term | Definition |
| :--- | :--- |
| **Service Request** | Top-level order record for a hardware repair (`RPR-YYYY-NNNN`) or software inquiry (`SWI-YYYY-NNNN`), scoped to one specific Vendor. |
| **Vendor** | Approved service provider or business operating an isolated dashboard and listing `1 -> N` services. |
| **Staff** | Approved independent platform-level field deliverer with task-scoped access for assigned pickup or return legs only. |
| **Pickup / Return Mode** | Per-leg fulfillment choice (`STAFF_PICKUP` / `VENDOR_PICKUP` / `CUSTOMER_DROPOFF`, and matching return modes) configured independently per `BR-05`. |
| **Quotation** | Versioned, server-calculated itemized cost breakdown (+ optional parts deposit & snapshotted warranty terms); explicit customer approval gates chargeable repair. |
| **Handover** | Physical transfer of a device verified by a short-lived, single-use QR token (or admin-audited OTP fallback). |
| **Payment** | Confirmed customer settlement (Cash or manually verified GCash) toward a parts deposit or repair bill. |
| **Remittance** | Custody transfer of already-collected physical cash from Independent Staff to **Platform Admin / Finance**; never counted as new revenue. |
| **Vendor Payout** | Settlement transfer of net earned vendor share from Platform to Vendor (after configured commission/fees); never counted as new revenue. |
| **Outstanding Balance** | Final approved billable amount minus confirmed net customer payments and authorized adjustments. |
