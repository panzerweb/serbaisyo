# 04 — Backend Workflow & Logic (FastAPI + PostgreSQL)

> **Orientation:** Defines FastAPI module boundaries, multi-dimension state machines, isolation policies, atomic QR/payment locking, and post-commit side effects. Conforms to [00-decisions.md](./00-decisions.md) (`D-02`–`D-11`), [05-business-rules.md](./05-business-rules.md) (`BR-01`–`BR-14`), [06-database-design-and-schema.md](./06-database-design-and-schema.md), and [03-api-contracts.md](./03-api-contracts.md).

## 1. FastAPI Modular Architecture (`D-06`)

Organize the backend by explicit domain modules with strict layer boundaries (`Router -> Policy -> Explicit Use-Case Service -> Repository -> PostgreSQL`). **Never expose a generic `PATCH /repairs/{id}/status` endpoint.**

```text
backend/app/
├── core/         # config, db (async/sync SQLAlchemy), security (cookies/CSRF/hashing), idempotency, exceptions
├── storage/      # StorageBackend interface -> LocalDiskStorage (dev) | S3CompatibleStorage (R2/Supabase prod)
├── policies/     # RBAC + isolation guards (CustomerPolicy, VendorPolicy, StaffTaskPolicy, AdminPolicy)
├── modules/
│   ├── auth/              # login, register, sessions, /me
│   ├── applications/      # ApplyVendor, ApplyStaff, ReviewApplication
│   ├── catalog/           # Vendors, VendorServices, ServiceableAreas
│   ├── intake/            # CreateRepairRequest, CancelRequest, ReviewRepairRequest, SoftwareInquiries
│   ├── assignments/       # AssignPickupMode, AssignReturnMode, DispatchPickup, DispatchReturn
│   ├── handovers/         # IssueHandoverToken, VerifyHandoverQR, RecordFailedAttempt, ExecuteOtpFallback
│   ├── quotations/        # RecordDiagnosis, CreateQuotation, SendQuotation, DecideQuotation, MarkPartsOrdered
│   ├── repair_work/       # StartRepair, AddWorkLog, CompleteRepairOutcome, ReturnSchedules
│   ├── payments/          # RecordManualPayment, VerifyGCashPayment, CreatePaymentAdjustment, ComputeSummary
│   ├── remittances/       # GetStaffCashPosition, Create/SubmitRemittance, Confirm/DisputeRemittance
│   ├── payouts/           # ComputeVendorPayables, Create/ConfirmVendorPayout
│   ├── admin_ops/         # Expenses, Reports, PlatformSettings, AuditLogs
│   └── notifications/     # Post-commit notification dispatcher
└── main.py
```

---

## 2. Canonical Multi-Dimension State Machines

Never collapse order state into one overloaded column. Each hardware repair tracks independent dimensions on `service_requests` and `repair_details`, plus `quotations.status` and `cash_remittances.status`.

### 2.1 Hardware Logistics Lifecycle (`repair_details.logistics_status`)

```mermaid
stateDiagram-v2
    [*] --> NOT_SCHEDULED
    NOT_SCHEDULED --> PICKUP_SCHEDULED : AssignPickupMode
    PICKUP_SCHEDULED --> RECEIVING : DispatchPickup
    PICKUP_SCHEDULED --> RECEIVED_AT_WORKSHOP : VerifyQR (CUSTOMER_DROPOFF)
    RECEIVING --> PICKUP_CONFIRMED : VerifyQR (Scan 1 Staff)
    RECEIVING --> RECEIVED_AT_WORKSHOP : VerifyQR (VENDOR_PICKUP)
    RECEIVING --> FAILED_ATTEMPT : RecordFailedAttempt
    PICKUP_CONFIRMED --> RECEIVED_AT_WORKSHOP : VerifyQR (Scan 2 Vendor)
    RECEIVED_AT_WORKSHOP --> RETURN_SCHEDULE_PENDING : RepairOutcome / Declined
    RETURN_SCHEDULE_PENDING --> RETURN_SCHEDULED : MutualSlotConfirmed
    RETURN_SCHEDULED --> RETURNING : DispatchReturn / Scan 3 Staff
    RETURN_SCHEDULED --> DELIVERED : VerifyQR (CUSTOMER_PICKUP_AT_SHOP)
    RETURNING --> DELIVERED : VerifyQR (Scan 4 / Direct)
    RETURNING --> FAILED_ATTEMPT : RecordFailedAttempt
    FAILED_ATTEMPT --> PICKUP_SCHEDULED : ReschedulePickup
    FAILED_ATTEMPT --> RETURN_SCHEDULED : RescheduleReturn
```

### 2.2 Legal Transitions & Use-Case Guards

| Dimension | Allowed Transition | Explicit Use-Case Service | Mandatory Guard (`BR-XX`) | Same-Tx Side Effects |
| :--- | :--- | :--- | :--- | :--- |
| `approval_status` | `PENDING -> APPROVED \| REJECTED` | `ReviewRepairRequest` | Caller is owning Vendor (`BR-01`, `BR-03`); `reason` required on `REJECTED`. | `status_events`, `audit_logs`, post-commit notification. |
| `approval_status` | `PENDING \| APPROVED -> CANCELLED` | `CancelRepairRequest` | Caller is Customer (before dispatch) or Admin; mandatory `reason`. | Revoke active `handover_tokens`; set `closure_status = CANCELLED`; check deposit refund eligibility (`D-08`). |
| `logistics_status` | `NOT_SCHEDULED -> PICKUP_SCHEDULED` | `AssignPickupMode` | `approval_status = APPROVED` (`BR-03`); valid `fulfillment_mode` (`D-07`). | Create `job_assignments(PICKUP)` row (`BR-05`). |
| `logistics_status` | `RECEIVING -> PICKUP_CONFIRMED` | `VerifyHandoverQR` | `PICKUP_CUSTOMER_TO_STAFF`, assigned Staff scans Customer QR (`BR-06`, `BR-07`). | Consume token; insert `handover_events`; `current_custody = STAFF`. |
| `logistics_status` | `PICKUP_CONFIRMED \| RECEIVING \| PICKUP_SCHEDULED -> RECEIVED_AT_WORKSHOP` | `VerifyHandoverQR` | `PICKUP_STAFF_TO_VENDOR` (Scan 2) or `PICKUP_CUSTOMER_TO_VENDOR` (`VENDOR_PICKUP`/`CUSTOMER_DROPOFF`). | Consume token; `current_custody = VENDOR`; complete `job_assignments(PICKUP)`. |
| `repair_work_status` | `NOT_STARTED -> DIAGNOSING -> AWAITING_QUOTE_APPROVAL` | `RecordDiagnosis` / `SendQuotation` | `logistics_status = RECEIVED_AT_WORKSHOP`; Vendor owner (`BR-01`). | Freeze `quotations` (`SENT`), supersede older `SENT` quote (`BR-09`). |
| `repair_work_status` | `AWAITING_QUOTE_APPROVAL -> AWAITING_DEPOSIT \| NOT_STARTED` | `DecideQuotation` | Customer owner decides exact `SENT`, unexpired quote (`BR-08`, `BR-09`). | Insert `quote_decisions`; set `approved_quote_id`; if `deposit_required_centavos > 0`, set `AWAITING_DEPOSIT`. |
| `repair_work_status` | `NOT_STARTED \| AWAITING_DEPOSIT -> REPAIRING` | `StartRepair` | Current quote `APPROVED` AND (`deposit_required_centavos = 0` OR confirmed deposit payments >= deposit) (`BR-08`, `D-08`). Else `409`. | `status_events`, `audit_logs`. |
| `repair_work_status` | `REPAIRING -> REPAIRED \| UNREPAIRABLE \| REPAIR_FAILED` | `CompleteRepairOutcome` | QA checklist required for `REPAIRED`; diagnostic note required for failures. | Set `logistics_status = RETURN_SCHEDULE_PENDING`. |
| `logistics_status` | `RETURN_SCHEDULED -> RETURNING` | `VerifyHandoverQR` / `DispatchReturn` | `STAFF_RETURN`: Scan 3 (`RETURN_VENDOR_TO_STAFF`) sets `custody = STAFF`. `VENDOR_DELIVERY`: Vendor dispatches (`custody = VENDOR`). | Update `job_assignments(RETURN)` to `IN_PROGRESS`. |
| `logistics_status` | `RETURNING \| RETURN_SCHEDULED -> DELIVERED` | `VerifyHandoverQR` | Customer scans Staff/Vendor Return QR (`RETURN_STAFF_TO_CUSTOMER` or `RETURN_VENDOR_TO_CUSTOMER`). Never mutates `payments` (`BR-11`). | `current_custody = CUSTOMER`; complete `job_assignments(RETURN)`; if balance = `0` (or Admin override), close `COMPLETED`/`CLOSED_EXCEPTION`. |

### 2.3 Vendor Queue Tab -> Multi-Dimension Filter Mapping

| Vendor UI Tab (`08`) | Authoritative PostgreSQL Filter Predicate |
| :--- | :--- |
| **Incoming** | `approval_status = 'PENDING'` |
| **Awaiting Pickup** | `approval_status = 'APPROVED'` AND `logistics_status IN ('NOT_SCHEDULED', 'PICKUP_SCHEDULED', 'RECEIVING', 'FAILED_ATTEMPT')` AND `current_custody = 'CUSTOMER'` |
| **Awaiting Receipt** | `logistics_status = 'PICKUP_CONFIRMED'` AND `current_custody = 'STAFF'` |
| **In Repair** | `logistics_status = 'RECEIVED_AT_WORKSHOP'` AND `repair_work_status IN ('NOT_STARTED', 'DIAGNOSING', 'AWAITING_QUOTE_APPROVAL', 'AWAITING_DEPOSIT', 'REPAIRING')` |
| **Ready for Return** | `logistics_status IN ('RETURN_SCHEDULE_PENDING', 'RETURN_SCHEDULED')` |
| **Returning** | `logistics_status = 'RETURNING'` OR (`logistics_status = 'FAILED_ATTEMPT'` AND `current_custody IN ('STAFF', 'VENDOR')`) |
| **Completed** | `closure_status IN ('COMPLETED', 'CLOSED_EXCEPTION')` |
| **Rejected / Cancelled** | `approval_status IN ('REJECTED', 'CANCELLED')` OR `closure_status = 'CANCELLED'` |

---

## 3. Authorization & Isolation Policies (`BR-01`, `BR-02`)

Every FastAPI route resolves the current user via session cookie dependency and runs a resource policy **before** executing any service:

| Role | Scoping Rule | On Violation |
| :--- | :--- | :--- |
| **Customer** | `service_requests.customer_id == current_user.id` | `404 RESOURCE_NOT_FOUND` (no existence leak) |
| **Vendor** | Active `vendors.owner_user_id == current_user.id` AND `service_requests.vendor_id == vendor.id` (`BR-01`) | `404 RESOURCE_NOT_FOUND` |
| **Staff** | Active `STAFF` role AND exists active `job_assignments` row with `assignee_id == current_user.id` (`BR-02`). All `/vendor/*` routes hard-return `403 FORBIDDEN_ROLE`. | `404` on unassigned request; `403` on `/vendor/*` |
| **Admin** | Active `ADMIN` role. Destructive/override actions require non-empty `reason` and write `audit_logs`. | `403 FORBIDDEN_ROLE` |

*DTO Separation & Map Privacy (`D-03`, `BR-01`, `BR-02`):* Customer serializers strip `diagnoses.internal_notes`, `payments.collector_note`, staff remittance data, and vendor commission/payout data; `map_context` returns only `customer` + `meeting_place` pins (including `vendor` shop pin **only** when `CUSTOMER_DROPOFF` or `CUSTOMER_PICKUP_AT_SHOP` is active). Vendor serializers return 3 saved pins (`customer`, `meeting_place`, `vendor`) on own active orders. Staff task serializers expose only order ref, device summary, contact `tel:`, `service_address`, and 4-point `map_context` (3 saved pins from API + `client_gps_pin: "STAFF"` plotted client-side via `navigator.geolocation`—backend never stores or broadcasts Staff personal GPS).

---

## 4. Atomic QR, Concurrency & Idempotency Protocol (`BR-06`, `BR-07`, `BR-14`)

### 4.1 Token Issuance (`IssueHandoverToken`)
1. Verify caller matches the authorized **QR Presenter** for `handover_type` (`08` Sec. 3) and active `job_assignments`.
2. **Pay-Before-Release Gate (`D-08`, `BR-11`):** For `RETURN_STAFF_TO_CUSTOMER` and `RETURN_VENDOR_TO_CUSTOMER`, compute `outstanding_balance_centavos`. If `> 0` and `repair_details.receivable_override_by IS NULL`, reject with `409 PAYMENT_REQUIRED_BEFORE_RETURN`.
3. Revoke any prior unused active token for `(request_id, handover_type)`.
4. Generate 32-byte cryptographically random token (`secrets.token_urlsafe(32)`), compute `token_digest = sha256(token)`, persist digest + `expires_at` (`now() + qr_ttl_seconds`), and return plaintext token **once** in the HTTP response.

### 4.2 Atomic QR Redemption (`VerifyHandoverQR`)
Execute inside a single PostgreSQL transaction:
1. Lock `repair_details` (`SELECT ... FOR UPDATE`) and locate `handover_tokens` by `sha256(scanned_token)` with `FOR UPDATE`.
2. Validate: token exists, `request_id` & `handover_type` match, `used_at IS NULL` (else `409 TOKEN_ALREADY_USED`), `revoked_at IS NULL` (`409 TOKEN_REVOKED`), `expires_at > now()` (`409 TOKEN_EXPIRED`), and caller matches authorized **Scanner** for `handover_type`.
3. Set `handover_tokens.used_at = now()`, insert `handover_events`, update `repair_details.logistics_status` & `current_custody`, update `job_assignments`, and append `status_events` + `audit_logs`.
4. Commit; dispatch post-commit notifications.

### 4.3 Idempotency Middleware (`BR-14`)
For mutating endpoints requiring `Idempotency-Key`: hash the canonical JSON body (`sha256`). Inside a transaction, check `idempotency_keys(user_id, key, method, path)`: if found with identical `request_hash`, replay stored `(response_status, response_body)`; if `request_hash` differs, return `409 IDEMPOTENCY_CONFLICT`.

---

## 5. Quotations, Payments, Remittances & Payouts (`BR-08`–`BR-13`)

- **Quotation Versioning (`BR-09`, `BR-10`):** `SendQuotation` locks `service_requests`, recalculates `line_total_centavos = quantity * unit_price_centavos` and `total_centavos`, marks any prior `SENT` quote `SUPERSEDED`, freezes `terms_snapshot` (vendor warranty + deposit refund policy), and sets `sent_at = now()`. When a hidden issue arises during `REPAIRING`, issuing `v2` transitions `repair_work_status` back to `AWAITING_QUOTE_APPROVAL` until decided.
- **Manual Payment Recording (`BR-11`, `D-08`):** `RecordManualPayment` derives `collected_by` & `collector_role` from session (never client input). `CASH` payments are immediately `CONFIRMED`; `GCASH` starts `PENDING_VERIFICATION` until verified against the official receiving account (`VerifyGCashPayment`), or `CONFIRMED` directly if an authorized account verifier records it with `external_reference` + verification acknowledgment. If a `DEPOSIT` payment brings confirmed deposits `>= deposit_required_centavos`, `repair_work_status` advances from `AWAITING_DEPOSIT` to `NOT_STARTED` (ready for `StartRepair`).
- **Platform Cash Remittance Allocation Lock (`BR-12`, `D-09`):** `CreateRemittance` & `SubmitRemittance` lock each referenced `payments` row (`SELECT ... FOR UPDATE`), verify `method = CASH`, `collector_role = STAFF`, `collected_by = current_user.id`, `status = CONFIRMED`, and assert `SUM(existing active/confirmed allocations) + new_allocation <= payment.amount_centavos` (else `409 REMITTANCE_OVER_ALLOCATION`). `ConfirmRemittance` (Admin only) requires `counted_amount_centavos == submitted_amount_centavos`; mismatches must call `DisputeRemittance`. **Never inserts a `payments` row.**
- **Vendor Payout Calculation (`D-09`, `BR-12`):** For each settled order, `platform_commission = round(service_subtotal * commission_rate_bps_snapshot / 10000)`. `vendor_payable_balance` credits the vendor's net share (minus any direct cash already collected and retained by the vendor) and debits `CONFIRMED` `vendor_payouts`.

---

## 6. Audit Logging & Post-Commit Notifications

- **Same-Transaction Audit (`BR-13`):** Every approval/rejection, cancellation, QR/OTP handover, quote send/decision, parts-ordered timestamp, payment/adjustment, remittance confirm/dispute, vendor payout, and Admin override writes an `audit_logs` row inside the **same DB transaction**.
- **Post-Commit Notifications:** Enqueue in-app `notifications` (and optional email) via FastAPI `BackgroundTasks` **only after** `session.commit()` succeeds so notification errors never roll back a valid business state change.
