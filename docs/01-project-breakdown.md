# 01 — Project Breakdown

> **Orientation:** Defines Serbaisyo's product scope, MVP cutlines, user roles, and system architecture. Conforms to [00-decisions.md](./00-decisions.md) (`D-01`–`D-11`) and defers detailed invariants, schema, API, and workflow contracts to `05`, `06`, `03`, and `04`.

## 1. Platform Summary

**Serbaisyo** (`D-01`) is a multi-service, multi-vendor commerce platform connecting customers with registered service providers (**Vendors**) and independent field delivery personnel (**Staff**) through a centralized responsive web marketplace (`D-02`).

- **Multi-Vendor:** Approved vendors operate isolated dashboards and exclusively own orders submitted to them (`BR-01`).
- **Multi-Service (`1 Vendor -> N Services`):** Each vendor lists and fulfills multiple services under supported service lines.
- **Independent Staff:** Field delivery personnel register at the platform level (not bound to any vendor) and receive temporary, task-scoped access only for assigned pickup or return legs (`BR-02`).

---

## 2. MVP Service Lines (`D-04`)

| Service Line | MVP Scope | Fulfillment Model |
| :--- | :--- | :--- |
| **Hardware Repair** | Phone (iOS & Android), Laptop, Desktop inspection and repair | Full physical lifecycle: Intake -> Vendor Review -> 3-Mode Pickup (`STAFF_PICKUP` / `VENDOR_PICKUP` / `CUSTOMER_DROPOFF`) & QR -> Diagnosis & Versioned Quotation (+ optional parts deposit) -> Repair & QA -> Return Scheduling & 3-Mode Delivery & QR -> Manual Payment -> Platform Cash Remittance & Vendor Payout |
| **Software Services** | Website Development, Web/Mobile Apps, UI Design, Automations | Lightweight inquiry pipeline: `NEW -> UNDER_REVIEW -> CONSULTATION -> PROPOSAL_SENT -> ACCEPTED / DECLINED / CLOSED`. No pickup address, QR handover, custody, or remittance. |

---

## 3. MVP In-Scope vs. Out-of-Scope

### In Scope (MVP)
- Public landing page, vendor/service discovery catalog, coverage lookup, policies, and customer authentication.
- Default Customer Portal with role-based workspace navigation for approved **Vendors**, **Staff**, and **Platform Admins**.
- Self-service **Apply as Vendor** and **Apply as Staff** workflows reviewed by Platform Admin.
- Hardware repair intake targeting one chosen vendor with **one immutable shared pickup/return address snapshot** (`BR-04`).
- Vendor-isolated order queues with independent **Pickup** and **Return** assignments across 3 fulfillment modes (`D-07`, `BR-05`).
- Short-lived, single-use **QR handover verification** (4-QR with independent staff; 2-QR when vendor self-handles) plus admin-audited OTP fallback (`BR-06`, `BR-07`).
- Privacy-scoped **3-or-4-point Leaflet/OpenStreetMap routing map** + Google Maps multi-stop directions link (4 points with client-side browser GPS `Staff` pin when Staff is assigned; 3 points when Vendor self-handles; zero live GPS streaming — `D-03`).
- Technician/vendor diagnosis, server-calculated **versioned quotations** with optional parts deposit & snapshotted warranty terms, and explicit customer approval gate (`BR-08`, `BR-09`, `D-08`, `D-10`).
- Manual **Cash** and manually verified **GCash** payment recording (default pay-before-return-QR with admin-only receivable exception), receipts, balance calculation, and append-only adjustments (`BR-11`, `BR-13`, `D-08`).
- **Platform-Centralized Cash Remittance** (Staff -> Platform Admin), configurable delivery fees & optional platform commission %, tracked **Vendor Payouts**, expense logging, and non-double-counted financial reporting (`BR-12`, `D-09`).
- Lightweight software inquiry pipeline, in-app notifications, `tel:` direct contact actions, and append-only audit logs.

### Out of Scope (Post-MVP)
- **In-app real-time chat & live GPS driver tracking** (`D-03`).
- **Customer reviews & landing page review moderation** (`D-11`).
- **Additional marketplace categories** (Motor Repair, Tarpaulin/Printing, Multimedia/Graphic Design commissions — `D-04`).
- Automated GCash payment gateway / signed webhooks (schema & endpoint stub reserved for drop-in addition later).
- Full software agency ERP (milestones, timesheets, deliverable sign-off, recurring invoicing).
- Spare-parts inventory management, supplier procurement, and automated warranty claims.
- Native mobile apps, biometric scans, unattended offline QR validation, and separate customer pickup vs. return addresses.
- Full general-ledger accounting, payroll, and automated BIR e-invoice generation.

---

## 4. User Roles & Access Boundaries

| Role | Data Scope | Core Capabilities | Hard Restrictions |
| :--- | :--- | :--- | :--- |
| **Guest** | Public | Browse catalog, vendors, coverage areas, policies; register/login. | Cannot submit requests, view quotes, or scan QR codes. |
| **Customer** *(Default)* | Own records only | Submit repair/software requests to one vendor; track progress; display pickup QR; approve/decline quotes; confirm return slots; scan return QR; view receipts; apply as Vendor or Staff. | Cannot self-approve requests (`BR-03`) or read other customers' records. |
| **Vendor / Service Provider** | Own shop & orders only | Manage vendor profile, shop coordinates, diagnostic fee, warranty defaults & services (`1 -> N`); accept/reject requests; configure 3-mode pickup/return assignments; scan/present handover QRs; record diagnosis, quotes, parts-ordered status, work logs & direct payments; view own payouts/transactions. | Zero visibility into other vendors' orders (`BR-01`); cannot confirm staff cash remittances (`D-09`). |
| **Staff (Independent Deliverer)** | Assigned tasks only | View assigned pickup/return tasks + 4-point route map (`Customer`, `Meeting Place`, `Vendor` + client-side `Staff` GPS pin); scan/present handover QRs; record doorstep payments (if authorized); view staff-held cash & submit cash remittance batches to Platform Admin. | **Zero access to any Vendor Dashboard** or unassigned orders (`BR-02`). |
| **Platform Admin / Finance** | System-wide | Approve/suspend Vendor & Staff applications; oversee disputes & audited overrides (OTP fallback, receivable exceptions, payment reversals); verify/dispute staff cash remittances & record vendor payouts (`D-09`); configure serviceable areas, fees & commission % (`D-10`); view reports & audit logs. | Every privileged override requires a mandatory reason and audit log (`BR-13`). |

---

## 5. System Architecture Overview

```mermaid
flowchart LR
    subgraph Client["Responsive Web Client (Vue 3 + TypeScript + Tailwind + Pinia)"]
        PUB["Public & Catalog"]
        CUST["Customer Portal (Default)"]
        VEND["Vendor Dashboard"]
        STAFF["Staff Tasks, Map & QR"]
        ADMIN["Platform Admin & Finance"]
    end

    subgraph API["FastAPI REST API (/api/v1) — HTTPS Only"]
        SEC["Auth, RBAC & Isolation Policies"]
        SVC["Explicit Use-Case Services (Intake, Assignments, QR, Quotes, Payments, Remittances, Payouts)"]
        BG["Post-Commit Background Tasks (Notifications, Expiry)"]
    end

    subgraph Infra["Persistence & Private Storage"]
        DB[("PostgreSQL 16+")]
        FS[("Private Storage (Local Dev / S3-R2-Supabase Prod)")]
    end

    Client -->|"JSON + Cookie/CSRF + Idempotency-Key"| SEC
    SEC --> SVC
    SVC --> DB
    SVC --> FS
    SVC -->|"Post-Commit"| BG
```

### Technical Stack Summary (`D-05`, `D-06`)
- **Frontend:** Vue 3 + TypeScript + Vue Router + Tailwind CSS + Pinia (session & notification state only; authoritative order/money data fetched from API) + Leaflet/OpenStreetMap for privacy-scoped 3-or-4-point routing maps (`D-03`).
- **Backend:** FastAPI (Python 3.12+), Pydantic v2, SQLAlchemy 2.x, Alembic migrations. OpenAPI spec exposed at `/api/docs` (protected in production).
- **Database:** PostgreSQL 16+. `UUID` primary keys, `BIGINT *_centavos` monetary columns, `TIMESTAMPTZ` UTC at rest (displayed in Philippine Time `Asia/Manila` `UTC+8`), `JSONB` snapshots.
- **Storage:** Storage-provider abstraction backed by private local disk in dev and S3-compatible object storage (Cloudflare R2 or Supabase Storage) in prod via short-lived signed/permission-checked URLs.

---

## 6. Non-Functional & Compliance Baseline

- **Security:** HTTPS everywhere (required for auth cookies and mobile browser camera QR scanning), HTTP-only cookies + CSRF protection, server-side ownership checks on every endpoint (`BR-01`, `BR-02`), SHA-256 digest-only QR storage (`BR-07`), PostgreSQL row-level transactional locks on money/QR mutations, and append-only audit logs (`BR-13`).
- **Data Privacy (Philippines):** Collect minimal customer/device PII; never routinely collect device unlock passcodes; restrict precise street addresses and coordinates to assigned delivery actors; align privacy notice and retention policies with the **Philippine Data Privacy Act of 2012 (NPC)**.
- **Tax & Receipts (Philippines):** App-generated payment acknowledgments are internal receipts only until official invoicing is verified against applicable **BIR** regulations (e.g., RR No. 11-2025 / RMC No. 98-2026).
