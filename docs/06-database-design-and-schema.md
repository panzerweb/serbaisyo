# 06 — Database Design & Schema (PostgreSQL 16+)

> **Orientation:** Canonical PostgreSQL schema, ERDs, constraints, indexes, and derived-metric guarantees for Serbaisyo. Conforms to [00-decisions.md](./00-decisions.md) (`D-02`, `D-06`–`D-10`) and [05-business-rules.md](./05-business-rules.md) (`BR-01`–`BR-14`); API payloads and service transitions live in [03-api-contracts.md](./03-api-contracts.md) and [04-backend-workflow-and-logic.md](./04-backend-workflow-and-logic.md).

## 1. Storage Conventions (`D-06`)

- **Engine & ORM:** PostgreSQL 16+, managed via SQLAlchemy 2.x + Alembic migrations.
- **Identifiers:** `UUID` primary keys on every table; separate human-readable unique `public_ref` on `service_requests` (`RPR-YYYY-NNNN` for Hardware, `SWI-YYYY-NNNN` for Software).
- **Money:** Integer `BIGINT` columns named `*_centavos` (`₱1,050.00 = 105000`); commission rates in integer basis points (`*_bps`, e.g., `500 = 5.00%`, `0 = 0%`). Never use `FLOAT`/`DOUBLE`.
- **Time:** `TIMESTAMPTZ` stored in UTC (`DEFAULT now()`). UI formats to `Asia/Manila` (`UTC+8`).
- **Immutability:** Financial, handover, quotation-decision, status-event, and audit tables are **append-only** (no hard delete, no soft-delete `deleted_at` to hide mistakes per `BR-13`).
- **Snapshots:** `JSONB` for immutable request address, contact snapshot, quotation `terms_snapshot`, and condition/accessory checklists.

---

## 2. Entity-Relationship Diagrams

### 2.1 Core Marketplace, Intake & Repair Lifecycle ERD

```mermaid
erDiagram
    USERS ||--o{ ROLE_ASSIGNMENTS : holds
    USERS ||--o| VENDORS : owns
    USERS ||--o{ VENDOR_APPLICATIONS : applies
    USERS ||--o{ STAFF_APPLICATIONS : applies
    VENDORS ||--o{ SERVICES : lists
    USERS ||--o{ SERVICE_REQUESTS : submits
    VENDORS ||--o{ SERVICE_REQUESTS : owns
    SERVICES ||--o{ SERVICE_REQUESTS : classifies
    SERVICE_REQUESTS ||--o| REPAIR_DETAILS : hardware
    SERVICE_REQUESTS ||--o| SOFTWARE_INQUIRIES : software
    REPAIR_DETAILS ||--|| DEVICES : covers
    SERVICE_REQUESTS ||--o{ JOB_ASSIGNMENTS : dispatches
    SERVICE_REQUESTS ||--o{ HANDOVER_EVENTS : logs
    HANDOVER_TOKENS ||--o| HANDOVER_EVENTS : verifies
    SERVICE_REQUESTS ||--o{ QUOTATIONS : quotes
    QUOTATIONS ||--o{ QUOTATION_ITEMS : itemizes
    QUOTATIONS ||--o| QUOTE_DECISIONS : decides
```

### 2.2 Financial Ledger, Remittances, Payouts & Operations ERD

```mermaid
erDiagram
    SERVICE_REQUESTS ||--o{ PAYMENTS : collects
    PAYMENTS ||--o{ PAYMENT_ADJUSTMENTS : adjusts
    USERS ||--o{ CASH_REMITTANCES : submits_as_staff
    CASH_REMITTANCES ||--o{ CASH_REMITTANCE_ITEMS : allocates
    PAYMENTS ||--o{ CASH_REMITTANCE_ITEMS : remitted_by
    VENDORS ||--o{ VENDOR_PAYOUTS : receives
    SERVICE_REQUESTS ||--o{ EXPENSES : incurs
    SERVICE_REQUESTS ||--o{ STATUS_EVENTS : tracks
    SERVICE_REQUESTS ||--o{ NOTIFICATIONS : triggers
    USERS ||--o{ AUDIT_LOGS : performs
    USERS ||--o{ IDEMPOTENCY_KEYS : deduplicates
```

---

## 3. Data Dictionary (32 MVP Tables + 1 Post-MVP Stub)

### 3.1 Identity, Roles, Vendors & Applications

| Table | Key Columns & Types | Constraints & Rule Refs |
| :--- | :--- | :--- |
| `users` | `id UUID PK`, `name TEXT`, `email CITEXT UNIQUE`, `phone TEXT`, `password_hash TEXT`, `is_active BOOL`, `last_login_at TIMESTAMPTZ`, `created_at`, `updated_at` | Default role is `CUSTOMER` on registration. |
| `role_assignments` | `id UUID PK`, `user_id FK->users`, `role TEXT` (`CUSTOMER`/`VENDOR`/`STAFF`/`ADMIN`), `is_active BOOL`, `granted_by FK->users NULL`, `granted_at TIMESTAMPTZ` | `UNIQUE(user_id, role)`; enables multi-role workspace switcher (`BR-02`). |
| `vendors` | `id UUID PK`, `owner_user_id FK->users UNIQUE`, `slug TEXT UNIQUE`, `business_name TEXT`, `phone TEXT`, `shop_address_json JSONB`, `shop_lat NUMERIC(9,6)`, `shop_lng NUMERIC(9,6)`, `diagnostic_fee_centavos BIGINT`, `default_warranty_json JSONB`, `commission_rate_bps INT NULL`, `is_active BOOL`, `created_at`, `updated_at` | `diagnostic_fee_centavos >= 0`; `commission_rate_bps NULL` inherits `platform_settings` (`D-09`, `D-10`). |
| `vendor_applications` | `id UUID PK`, `user_id FK->users`, `business_name TEXT`, `details_json JSONB`, `documents_json JSONB`, `status TEXT` (`PENDING`/`APPROVED`/`REJECTED`/`SUSPENDED`), `reviewed_by FK->users NULL`, `review_reason TEXT NULL`, `created_at`, `updated_at` | Approving creates `vendors` row + grants `VENDOR` role in one transaction. |
| `staff_applications` | `id UUID PK`, `user_id FK->users`, `details_json JSONB`, `documents_json JSONB`, `status TEXT` (`PENDING`/`APPROVED`/`REJECTED`/`SUSPENDED`), `reviewed_by FK->users NULL`, `review_reason TEXT NULL`, `created_at`, `updated_at` | Approving grants `STAFF` role (`BR-02`); independent of all `vendors`. |
| `services` | `id UUID PK`, `vendor_id FK->vendors`, `slug TEXT`, `name TEXT`, `service_line TEXT` (`HARDWARE`/`SOFTWARE`), `description TEXT`, `pricing_note TEXT`, `is_active BOOL`, `created_at`, `updated_at` | `UNIQUE(vendor_id, slug)`; enforces `1 Vendor -> N Services` (`D-02`). |

### 3.2 Requests, Devices, Software Inquiries & Attachments

| Table | Key Columns & Types | Constraints & Rule Refs |
| :--- | :--- | :--- |
| `service_requests` | `id UUID PK`, `public_ref TEXT UNIQUE`, `customer_id FK->users`, `vendor_id FK->vendors`, `service_id FK->services`, `service_line TEXT` (`HARDWARE`/`SOFTWARE`), `approval_status TEXT`, `closure_status TEXT`, `service_address_json JSONB NULL`, `service_area_id FK->serviceable_areas NULL`, `contact_snapshot_json JSONB`, `delivery_fee_centavos BIGINT`, `commission_rate_bps_snapshot INT`, `terms_accepted_version TEXT`, `submitted_at TIMESTAMPTZ`, `closed_at TIMESTAMPTZ NULL`, `created_at`, `updated_at` | `vendor_id` NOT NULL (`BR-01`); `service_address_json` immutable for `HARDWARE` (`BR-04`); snapshots `commission_rate_bps` & delivery fee at intake (`D-09`, `D-10`). |
| `request_attachments` | `id UUID PK`, `request_id FK->service_requests`, `uploaded_by FK->users`, `storage_key TEXT`, `mime_type TEXT`, `size_bytes BIGINT`, `purpose TEXT` (`INTAKE_PHOTO`/`DIAGNOSIS`/`QA`/`PAYMENT_PROOF`/`REMITTANCE_PROOF`/`SOFTWARE_BRIEF`), `access_level TEXT` (`CUSTOMER_AND_VENDOR`/`VENDOR_ADMIN`/`ADMIN_ONLY`), `created_at` | Private storage key only; never public URL (`D-06`). |
| `repair_details` | `request_id UUID PK/FK->service_requests`, `reported_issue TEXT`, `logistics_status TEXT`, `repair_work_status TEXT`, `current_custody TEXT` (`CUSTOMER`/`STAFF`/`VENDOR`), `approved_quote_id FK->quotations NULL`, `receivable_override_by FK->users NULL`, `receivable_override_reason TEXT NULL`, `updated_at` | 1:1 with `HARDWARE` request; tracks multi-dimension statuses + Admin receivable override (`BR-03`, `BR-11`). |
| `devices` | `id UUID PK`, `request_id UUID UNIQUE FK->repair_details`, `device_type TEXT` (`PHONE_IOS`/`PHONE_ANDROID`/`LAPTOP`/`DESKTOP`), `brand TEXT`, `model TEXT`, `serial_last4 TEXT NULL`, `reported_condition TEXT`, `accessories_json JSONB` | One device per repair request in MVP (`D-04`). |
| `software_inquiries` | `request_id UUID PK/FK->service_requests`, `organization_name TEXT NULL`, `project_summary TEXT`, `requirements_json JSONB`, `budget_min_centavos BIGINT NULL`, `budget_max_centavos BIGINT NULL`, `target_date DATE NULL`, `inquiry_stage TEXT` (`NEW`/`UNDER_REVIEW`/`CONSULTATION`/`PROPOSAL_SENT`/`ACCEPTED`/`DECLINED`/`CLOSED`), `updated_at` | 1:1 with `SOFTWARE` request; isolated from hardware QR/custody tables (`D-04`). |

### 3.3 Assignments, 4-QR Handovers, Diagnosis, Quotations & Repair Work

| Table | Key Columns & Types | Constraints & Rule Refs |
| :--- | :--- | :--- |
| `job_assignments` | `id UUID PK`, `request_id FK->service_requests`, `assignment_type TEXT` (`PICKUP`/`RETURN`), `fulfillment_mode TEXT`, `assignee_id FK->users`, `meeting_location_json JSONB NULL`, `status TEXT` (`ASSIGNED`/`IN_PROGRESS`/`COMPLETED`/`FAILED`/`CANCELLED`), `window_start TIMESTAMPTZ NULL`, `window_end TIMESTAMPTZ NULL`, `assigned_by FK->users`, `created_at`, `updated_at` | Distinct rows for `PICKUP` & `RETURN` (`BR-05`); `fulfillment_mode` checked against `assignment_type` (`D-07`). `meeting_location_json` stores optional `{label, address, lat, lng}` for 3-or-4-point routing (falls back to `service_address_json` if `NULL`; no `staff_gps` table in MVP per `D-03`). Partial unique index: at most one active (`ASSIGNED`/`IN_PROGRESS`) assignment per `(request_id, assignment_type)`. |
| `handover_tokens` | `id UUID PK`, `request_id FK->service_requests`, `assignment_id FK->job_assignments`, `handover_type TEXT`, `token_digest TEXT UNIQUE`, `issued_by FK->users`, `expires_at TIMESTAMPTZ`, `used_at TIMESTAMPTZ NULL`, `revoked_at TIMESTAMPTZ NULL`, `created_at` | Stores SHA-256 digest only (`BR-07`); `handover_type` in 6 directional values (`08` Sec. 3). |
| `handover_events` | `id UUID PK`, `request_id FK->service_requests`, `assignment_id FK->job_assignments`, `handover_type TEXT`, `token_id FK->handover_tokens UNIQUE NULL`, `verification_method TEXT` (`QR`/`OTP_FALLBACK`), `from_user_id FK->users`, `to_user_id FK->users`, `verified_by FK->users`, `condition_json JSONB`, `accessories_json JSONB`, `exception_note TEXT NULL`, `otp_override_reason TEXT NULL`, `verified_at TIMESTAMPTZ` | `CHECK` requires `token_id IS NOT NULL` when `QR`, or `otp_override_reason IS NOT NULL` when `OTP_FALLBACK` (`BR-06`, `BR-07`). |
| `diagnoses` | `id UUID PK`, `request_id FK->service_requests`, `author_user_id FK->users`, `findings TEXT`, `internal_notes TEXT NULL`, `recommended_work TEXT`, `diagnosed_at TIMESTAMPTZ` | `internal_notes` redacted from customer DTOs (`03`). |
| `quotations` | `id UUID PK`, `request_id FK->service_requests`, `diagnosis_id FK->diagnoses NULL`, `version_no INT`, `status TEXT` (`DRAFT`/`SENT`/`APPROVED`/`DECLINED`/`EXPIRED`/`SUPERSEDED`), `currency TEXT DEFAULT 'PHP'`, `subtotal_centavos BIGINT`, `discount_centavos BIGINT`, `tax_centavos BIGINT`, `total_centavos BIGINT`, `deposit_required_centavos BIGINT DEFAULT 0`, `parts_lead_time_days INT NULL`, `parts_ordered_at TIMESTAMPTZ NULL`, `terms_snapshot JSONB`, `expires_at TIMESTAMPTZ`, `sent_at TIMESTAMPTZ NULL`, `created_by FK->users`, `created_at` | `UNIQUE(request_id, version_no)`; immutable once `sent_at IS NOT NULL` (`BR-09`, `BR-10`, `D-08`, `D-10`). `CHECK(deposit_required_centavos >= 0 AND deposit_required_centavos <= total_centavos)`. |
| `quotation_items` | `id UUID PK`, `quotation_id FK->quotations`, `item_type TEXT` (`PART`/`LABOR`/`FEE`/`DISCOUNT`), `description TEXT`, `quantity INT`, `unit_price_centavos BIGINT`, `line_total_centavos BIGINT` | `quantity > 0`; `line_total_centavos` computed server-side (`BR-10`). |
| `quote_decisions` | `id UUID PK`, `quotation_id FK->quotations UNIQUE`, `customer_id FK->users`, `decision TEXT` (`APPROVED`/`DECLINED`), `terms_version TEXT`, `ip_address INET NULL`, `decided_at TIMESTAMPTZ` | `UNIQUE(quotation_id)` guarantees one terminal decision per version (`BR-08`, `BR-09`). |
| `repair_work_logs` | `id UUID PK`, `request_id FK->service_requests`, `author_user_id FK->users`, `action TEXT`, `notes TEXT`, `qa_checklist_json JSONB NULL`, `occurred_at TIMESTAMPTZ` | Append-only technician progress and QA test evidence. |
| `return_schedules` | `id UUID PK`, `request_id FK->service_requests`, `proposed_by FK->users`, `proposed_start TIMESTAMPTZ`, `proposed_end TIMESTAMPTZ`, `vendor_confirmed_at TIMESTAMPTZ NULL`, `customer_confirmed_at TIMESTAMPTZ NULL`, `status TEXT` (`PROPOSED`/`COUNTERED`/`CONFIRMED`/`CANCELLED`), `reason TEXT NULL`, `created_at` | Captures mutual slot confirmation before return dispatch. |

### 3.4 Payments, Platform Remittances, Vendor Payouts & Expenses

| Table | Key Columns & Types | Constraints & Rule Refs |
| :--- | :--- | :--- |
| `payments` | `id UUID PK`, `request_id FK->service_requests`, `method TEXT` (`CASH`/`GCASH`), `source TEXT` (`MANUAL`/`WEBHOOK`), `purpose TEXT` (`DEPOSIT`/`FINAL_SETTLEMENT`/`PARTIAL`/`FEE`), `status TEXT` (`PENDING_VERIFICATION`/`CONFIRMED`/`REVERSED`), `amount_centavos BIGINT`, `currency TEXT DEFAULT 'PHP'`, `external_reference TEXT NULL`, `provider_payment_id TEXT NULL`, `collected_by FK->users`, `collector_role TEXT` (`STAFF`/`VENDOR`/`ADMIN`), `verified_by FK->users NULL`, `proof_attachment_id FK->request_attachments NULL`, `collector_note TEXT NULL`, `paid_at TIMESTAMPTZ`, `confirmed_at TIMESTAMPTZ NULL`, `idempotency_key TEXT UNIQUE`, `created_at` | `amount_centavos > 0`; `CASH` with `collector_role = STAFF` increases `staff_held_cash` (`BR-11`, `BR-12`, `BR-14`). |
| `payment_adjustments` | `id UUID PK`, `payment_id FK->payments`, `adjustment_type TEXT` (`REVERSAL`/`REFUND`/`FEE_WAIVER`), `amount_centavos BIGINT`, `reason TEXT`, `approved_by FK->users`, `created_at TIMESTAMPTZ` | Append-only; never mutates original `payments.amount_centavos` (`BR-13`). |
| `cash_remittances` | `id UUID PK`, `staff_id FK->users`, `status TEXT` (`DRAFT`/`SUBMITTED`/`CONFIRMED`/`DISPUTED`/`CANCELLED`), `submitted_amount_centavos BIGINT`, `counted_amount_centavos BIGINT NULL`, `submitted_at TIMESTAMPTZ NULL`, `received_by FK->users NULL`, `confirmed_at TIMESTAMPTZ NULL`, `dispute_reason TEXT NULL`, `notes TEXT NULL`, `idempotency_key TEXT UNIQUE NULL`, `created_at`, `updated_at` | `received_by` must hold `ADMIN` role (`D-09`); never creates a `payments` row (`BR-12`). |
| `cash_remittance_items` | `id UUID PK`, `remittance_id FK->cash_remittances`, `cash_payment_id FK->payments`, `allocated_amount_centavos BIGINT` | `allocated_amount_centavos > 0`; service transaction locks `payments` row to enforce `SUM(allocated) <= confirmed_cash` across `SUBMITTED` + `CONFIRMED` batches (`BR-12`). |
| `vendor_payouts` | `id UUID PK`, `vendor_id FK->vendors`, `status TEXT` (`DRAFT`/`CONFIRMED`/`REVERSED`), `gross_sales_centavos BIGINT`, `commission_centavos BIGINT`, `net_payout_centavos BIGINT`, `payout_method TEXT` (`GCASH`/`BANK`/`CASH`), `external_reference TEXT NULL`, `period_start TIMESTAMPTZ`, `period_end TIMESTAMPTZ`, `processed_by FK->users`, `confirmed_at TIMESTAMPTZ NULL`, `notes TEXT NULL`, `idempotency_key TEXT UNIQUE`, `created_at` | Tracks settlement from Platform Admin to Vendor (`D-09`); strictly excluded from customer revenue (`BR-12`). |
| `expenses` | `id UUID PK`, `request_id FK->service_requests NULL`, `vendor_id FK->vendors NULL`, `category TEXT` (`PARTS`/`TRANSPORT`/`CONSUMABLES`/`OVERHEAD`), `amount_centavos BIGINT`, `description TEXT`, `incurred_at TIMESTAMPTZ`, `recorded_by FK->users`, `receipt_attachment_id FK->request_attachments NULL`, `created_at` | Feeds `estimated_margin` (`05` Sec. 3). |

### 3.5 Configuration, Audit, Notifications, Idempotency & Post-MVP Stub

| Table | Key Columns & Types | Constraints & Rule Refs |
| :--- | :--- | :--- |
| `serviceable_areas` | `id UUID PK`, `province TEXT`, `city TEXT`, `barangay TEXT NULL`, `distance_tier TEXT`, `delivery_fee_centavos BIGINT`, `is_active BOOL`, `created_at`, `updated_at` | Pilot seed: Davao del Norte / Panabo areas (`D-10`). `UNIQUE(province, city, COALESCE(barangay, ''))`. |
| `platform_settings` | `key TEXT PK`, `value_json JSONB`, `updated_by FK->users NULL`, `updated_at TIMESTAMPTZ` | Stores `default_commission_rate_bps` (pilot `0`), `qr_ttl_seconds` (`600`), `otp_ttl_seconds` (`300`), `official_gcash_details` (`D-09`, `D-10`). |
| `status_events` | `id UUID PK`, `request_id FK->service_requests`, `dimension TEXT`, `old_status TEXT NULL`, `new_status TEXT`, `actor_id FK->users`, `reason TEXT NULL`, `metadata_json JSONB NULL`, `occurred_at TIMESTAMPTZ` | Append-only timeline per status dimension. |
| `notifications` | `id UUID PK`, `user_id FK->users`, `request_id FK->service_requests NULL`, `event_type TEXT`, `title TEXT`, `body TEXT`, `read_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ` | Dispatched post-commit (`04` Sec. 6). |
| `audit_logs` | `id UUID PK`, `actor_id FK->users`, `entity_type TEXT`, `entity_id UUID`, `action TEXT`, `before_json JSONB NULL`, `after_json JSONB NULL`, `reason TEXT NULL`, `ip_address INET NULL`, `created_at TIMESTAMPTZ` | Append-only; written in the same DB transaction as critical mutations (`BR-13`). |
| `idempotency_keys` | `id UUID PK`, `user_id FK->users`, `idempotency_key TEXT`, `method TEXT`, `path TEXT`, `request_hash TEXT`, `response_status INT`, `response_body JSONB`, `expires_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ` | `UNIQUE(user_id, idempotency_key, method, path)`; enforces `BR-14`. |
| `webhook_events` *(Post-MVP)* | `id UUID PK`, `provider TEXT`, `provider_event_id TEXT`, `event_type TEXT`, `signature_verified BOOL`, `payload_json JSONB`, `processed_at TIMESTAMPTZ NULL`, `processing_result TEXT NULL`, `created_at` | `UNIQUE(provider, provider_event_id)`; reserved for future GCash gateway integration (`D-04`). |

---

## 4. Critical Composite & Partial Indexes

- **Vendor & Customer Isolation Queries (`BR-01`):**
  - `service_requests(vendor_id, approval_status, submitted_at DESC)`
  - `service_requests(customer_id, submitted_at DESC)`
  - `services(vendor_id, service_line, is_active)`
- **Staff Task Scoping (`BR-02`, `BR-05`):**
  - `job_assignments(assignee_id, status, assignment_type)`
  - `UNIQUE (request_id, assignment_type) WHERE status IN ('ASSIGNED', 'IN_PROGRESS')`
- **QR & Financial Integrity (`BR-07`, `BR-12`):**
  - `handover_tokens(request_id, handover_type) WHERE used_at IS NULL AND revoked_at IS NULL`
  - `payments(request_id, status, purpose)`
  - `payments(collected_by, method, status) WHERE collector_role = 'STAFF'`
  - `cash_remittances(staff_id, status, submitted_at DESC)`
  - `cash_remittance_items(cash_payment_id)`
  - `vendor_payouts(vendor_id, status, created_at DESC)`
- **Operational Timelines:**
  - `status_events(request_id, occurred_at DESC)`
  - `notifications(user_id, read_at, created_at DESC)`
  - `audit_logs(entity_type, entity_id, created_at DESC)`

---

## 5. Derived Metric Query Guarantees

None of these metrics are stored as manually editable columns; backend services compute them from canonical tables (formulas defined in [05-business-rules.md](./05-business-rules.md#3-financial-accounting-rules-ledger-invariants)):

| Derived Metric | Authoritative Source Tables |
| :--- | :--- |
| `payment_status` (on request) | `quotations` (approved `total_centavos` & `deposit_required_centavos`) + `payments` (`CONFIRMED`) + `payment_adjustments` |
| `confirmed_collections` & `outstanding_receivables` | `payments` (`CONFIRMED`) − `payment_adjustments` (`REVERSAL`/`REFUND`) vs. approved `quotations.total_centavos` |
| `staff_held_cash` | `payments` (`method = CASH`, `collector_role = STAFF`, `status = CONFIRMED`) − `cash_remittance_items` (where parent `cash_remittances.status = CONFIRMED`) |
| `vendor_payable_balance` | Settled `service_requests` (`commission_rate_bps_snapshot`, `delivery_fee_centavos`) + `payments` − `vendor_payouts` (`CONFIRMED`) |
