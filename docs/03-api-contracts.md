# 03 — REST API Contracts (`/api/v1`)

> **Orientation:** Canonical FastAPI REST endpoint matrix, envelopes, error codes, and non-obvious JSON contracts for Serbaisyo. Conforms to [00-decisions.md](./00-decisions.md) (`D-02`–`D-11`), [05-business-rules.md](./05-business-rules.md) (`BR-01`–`BR-14`), and [06-database-design-and-schema.md](./06-database-design-and-schema.md); internal state-machine & locking logic lives in [04-backend-workflow-and-logic.md](./04-backend-workflow-and-logic.md).

## 1. Base Conventions

- **Base Path & Docs:** `/api/v1`; auto-generated FastAPI OpenAPI docs at `/api/docs` (disabled or admin-gated in production).
- **Auth & Security:** HTTPS only. Browser clients use `HttpOnly; Secure; SameSite=Lax` session cookies + `X-CSRF-Token` header on all non-GET requests. Every endpoint enforces server-side RBAC and resource ownership (`BR-01`, `BR-02`).
- **Types:** `UUID` resource IDs; `public_ref` is display-only. Monetary amounts are integer `*_centavos` (`PHP`). Timestamps are ISO-8601 UTC (`...Z`).
- **Pagination & Sorting:** `?page=1&per_page=20&sort=-submitted_at` (`per_page <= 100`; `sort` restricted to an explicit per-endpoint whitelist).
- **Idempotency (`BR-14`):** All endpoints marked **Idem = Yes** require an `Idempotency-Key` header (UUIDv4). Replaying the same key with the same payload returns the cached response; reusing a key with a different payload returns `HTTP 409 IDEMPOTENCY_CONFLICT`.
- **Media Uploads:** Private `multipart/form-data` via `POST /api/v1/repairs/{id}/attachments` (MIME & size validated; `<= 10 MB`). Reads return short-lived signed or permission-checked download URLs (`D-06`).

### Standard Envelopes

```json
// Success (200 OK / 201 Created)
{
  "data": { "id": "0194...", "public_ref": "RPR-2026-0001" },
  "meta": { "request_id": "req_01...", "pagination": null }
}
```

```json
// Error (4xx / 5xx)
{
  "error": {
    "code": "QUOTE_APPROVAL_REQUIRED",
    "message": "Repair cannot start without an approved current quotation.",
    "fields": {},
    "request_id": "req_01..."
  }
}
```

---

## 2. Endpoint Matrix

### 2.1 Auth, Profile & Role Applications

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Guest / Auth | No | Account lifecycle; issues/revokes HTTP-only cookie + CSRF token. |
| `POST /auth/forgot-password`, `POST /auth/reset-password` | Guest | No | Password reset flow. |
| `GET /me`, `PATCH /me` | Authenticated | No | Current user profile, active roles (`CUSTOMER`/`VENDOR`/`STAFF`/`ADMIN`), and phone/name edits. |
| `POST /applications/vendor`, `GET /applications/vendor/me` | Customer | Yes | Submit/view Vendor application (`D-02`). |
| `POST /applications/staff`, `GET /applications/staff/me` | Customer | Yes | Submit/view Independent Staff application (`BR-02`). |
| `GET /notifications`, `POST /notifications/{id}/read` | Authenticated | No | In-app notification inbox & read receipts. |

### 2.2 Public Marketplace Catalog & Coverage

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `GET /vendors`, `GET /vendors/{slug}` | Public | No | List active vendors and shop profile, diagnostic fee, warranty summary, and `1 -> N` services (`D-02`, `D-10`). |
| `GET /services`, `GET /services/{slug}` | Public | No | Browse active services filtered by `service_line` (`HARDWARE`/`SOFTWARE`) and `vendor_id`. |
| `GET /coverage/areas` | Public | No | List active `serviceable_areas` & disclosed distance-fee tiers (`D-10`). |

### 2.3 Customer Requests (Hardware & Software)

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `POST /repairs` | Customer | Yes | Submit hardware repair to one `vendor_id` + `service_id` with single `service_address` (`BR-01`, `BR-04`). Returns `201`. |
| `GET /repairs`, `GET /repairs/{id}` | Customer / Owner Vendor / Assigned Staff / Admin | No | Role-redacted repair list/detail + derived progress, permitted next actions & privacy-scoped `map_context` (`BR-01`, `BR-02`, `D-03`). |
| `POST /repairs/{id}/cancel` | Customer / Admin | Yes | Cancel pending/eligible request with mandatory `reason`; triggers deposit refund eligibility check (`D-08`). |
| `GET /repairs/{id}/timeline` | Authorized | No | Role-filtered `status_events` history. |
| `POST /repairs/{id}/attachments`, `GET /attachments/{id}/url` | Authorized | No | Upload private evidence photo; fetch short-lived permission-checked download URL (`D-06`). |
| `POST /software-inquiries`, `GET /software-inquiries`, `GET /software-inquiries/{id}` | Customer / Owner Vendor / Admin | Yes | Submit and track lightweight software inquiries (`D-04`). |

### 2.4 Vendor Workspace, Assignments (3 Modes) & Software Pipeline

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `GET /vendor/overview`, `GET /vendor/repairs` | Owner Vendor | No | Vendor KPIs and tab-filtered queue (`tab=incoming\|awaiting_pickup\|...` per `04` Sec. 2.2; `BR-01`). |
| `POST /vendor/repairs/{id}/review` | Owner Vendor | Yes | `APPROVE` or `REJECT` with customer-safe `reason` (`BR-03`). |
| `POST /vendor/repairs/{id}/pickup-assignment` | Owner Vendor | Yes | Set pickup mode (`STAFF_PICKUP` / `VENDOR_PICKUP` / `CUSTOMER_DROPOFF`), optional `staff_id`, window & `meeting_location` (`BR-05`, `D-07`). |
| `POST /vendor/repairs/{id}/return-assignment` | Owner Vendor | Yes | Set return mode (`STAFF_RETURN` / `VENDOR_DELIVERY` / `CUSTOMER_PICKUP_AT_SHOP`) independently (`BR-05`, `D-07`). |
| `GET /vendor/staff/available` | Owner Vendor | No | Minimal directory of active `STAFF` (ID, name, area) for assignment selection only. |
| `GET/POST /vendor/services`, `PATCH /vendor/services/{id}` | Owner Vendor | No | Manage vendor's own `1 -> N` service listings. |
| `PATCH /vendor/settings` | Owner Vendor | No | Update shop coordinates, diagnostic fee, default warranty, and contact phone (`D-10`). |
| `PATCH /vendor/software-inquiries/{id}/stage` | Owner Vendor | No | Advance software inquiry stage (`NEW -> ... -> ACCEPTED/DECLINED/CLOSED`). |
| `GET /vendor/transactions` | Owner Vendor | No | Vendor collections summary, platform commission breakdown, and `vendor_payouts` history (`D-09`). |

### 2.5 Handover QR Tokens, Verification & OTP Fallback (`BR-06`, `BR-07`)

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `POST /repairs/{id}/dispatch-pickup`, `POST /repairs/{id}/dispatch-return` | Assigned Staff / Owner Vendor | Yes | Transition logistics to `RECEIVING` or `RETURNING` before QR scan. |
| `POST /repairs/{id}/handover-tokens` | Presenter role for `handover_type` | No | Issue short-lived plaintext QR token (digest stored); Return token enforces `outstanding_balance = 0` unless Admin override exists (`BR-11`, `D-08`). |
| `POST /repairs/{id}/handovers/verify` | Scanner role for `handover_type` | Yes | Atomically verify & consume token, record condition/accessories checklist, and update custody + `logistics_status` (`BR-06`, `BR-07`). |
| `POST /repairs/{id}/handovers/failed-attempt` | Assigned Staff / Owner Vendor | Yes | Log failed pickup/return (`logistics_status = FAILED_ATTEMPT`), revoke active QR, preserve custody. |
| `POST /admin/repairs/{id}/handovers/otp-fallback` | Platform Admin | Yes | Supervised OTP fallback with mandatory `otp_override_reason` + condition checklist (`BR-06`). |

### 2.6 Diagnosis, Versioned Quotations, Repair Work & Return Scheduling

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `POST /repairs/{id}/diagnoses`, `GET /repairs/{id}/diagnoses` | Owner Vendor / Authorized | No | Store diagnostic findings (`internal_notes` stripped for Customer). |
| `POST /repairs/{id}/quotations`, `POST /quotations/{quoteId}/send` | Owner Vendor | Yes | Build itemized draft (server computes totals & snapshots warranty/deposit terms); freeze & notify customer (`BR-09`, `BR-10`, `D-08`, `D-10`). |
| `GET /repairs/{id}/quotations`, `GET /quotations/{quoteId}` | Authorized | No | List/view quotation versions and full itemized breakdown. |
| `POST /quotations/{quoteId}/decision` | Request Owner (Customer) | Yes | Immutable `APPROVE` or `DECLINE` decision for exact version (`BR-08`, `BR-09`). |
| `POST /repairs/{id}/parts-ordered` | Owner Vendor | Yes | Set `quotations.parts_ordered_at` once replacement parts are ordered (locks deposit non-refundability per `D-08`). |
| `POST /repairs/{id}/repair-start` | Owner Vendor | Yes | Transition to `REPAIRING`; blocked (`409`) unless current quote approved AND required deposit confirmed (`BR-08`). |
| `POST /repairs/{id}/work-logs`, `POST /repairs/{id}/repair-outcome` | Owner Vendor | Yes | Log repair work + QA checklist; set `REPAIRED` / `UNREPAIRABLE` / `REPAIR_FAILED`. |
| `POST /repairs/{id}/return-schedules`, `POST /return-schedules/{id}/vendor-confirm`, `POST /return-schedules/{id}/customer-confirm` | Customer / Owner Vendor | Yes | Mutually confirm return window before return dispatch. |

### 2.7 Independent Staff Tasks, 4-Point Route Map & Cash Remittances (`BR-02`, `D-03`, `D-09`)

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `GET /staff/tasks`, `GET /staff/tasks/{taskId}` | Assigned Staff only | No | Return active assigned task details + `map_context` (`mode: "4_POINT"`, saved `customer`/`meeting_place`/`vendor` pins, `client_gps_pin: "STAFF"` for Leaflet browser geolocation, `google_maps_directions_url` — `D-03`). |
| `GET /staff/cash-position` | Staff | No | Unremitted confirmed `CASH` collections, pending batches, and `staff_held_cash`. |
| `GET /cash-remittances`, `POST /cash-remittances`, `POST /cash-remittances/{id}/submit` | Staff (own) / Admin (all) | Yes | Create/submit cash remittance batch allocated to confirmed cash payments (`BR-12`, `D-09`). |

### 2.8 Payments, Adjustments & Platform Admin Finance / Governance

| Method & Path | Access Guard | Idem | Purpose & Rule Refs |
| :--- | :--- | :---: | :--- |
| `GET /repairs/{id}/payment-summary`, `GET /repairs/{id}/payments` | Authorized | No | Server-computed totals, deposit status, confirmed payments, adjustments, and remaining balance (`BR-10`). |
| `POST /repairs/{id}/payments` | Assigned Staff / Owner Vendor / Admin | Yes | Record `CASH` or manual `GCASH` payment (`DEPOSIT`/`FINAL_SETTLEMENT`/`PARTIAL`/`FEE`); server sets `collected_by` from session (`BR-11`, `BR-14`). |
| `POST /payments/{paymentId}/verify` | Owner Vendor / Admin | Yes | Confirm `PENDING_VERIFICATION` manual GCash after recipient-account verification. |
| `POST /payments/{paymentId}/adjustments` | Platform Admin | Yes | Append `REVERSAL` / `REFUND` / `FEE_WAIVER` with mandatory `reason` (`BR-13`). |
| `POST /admin/repairs/{id}/receivable-override` | Platform Admin | Yes | Record audited exception allowing Return QR issuance with unpaid/partial balance (`BR-11`, `D-08`). |
| `POST /admin/cash-remittances/{id}/confirm`, `POST /admin/cash-remittances/{id}/dispute` | Platform Admin | Yes | Count & confirm or dispute Staff cash remittance batch; never creates a `payments` row (`BR-12`, `D-09`). |
| `GET/POST /admin/vendor-payouts`, `POST /admin/vendor-payouts/{id}/confirm` | Platform Admin | Yes | Create/confirm Vendor Payout settlement batches (`D-09`, `BR-12`). |
| `GET/POST /admin/expenses`, `GET /admin/reports/finance`, `GET /admin/reports/repairs` | Platform Admin | No | Expense tracking and non-double-counted financial/operational reports. |
| `GET /admin/applications`, `POST /admin/applications/{type}/{id}/review` | Platform Admin | Yes | Approve/reject/suspend Vendor (`vendor`) or Staff (`staff`) applications. |
| `GET/POST/PATCH /admin/coverage-areas`, `GET/PATCH /admin/settings`, `GET /admin/audit-logs`, `GET/PATCH /admin/users/{id}/roles` | Platform Admin | No | Manage serviceable areas, distance fees, commission bps, audit timeline, and user roles (`D-10`). |
| `POST /integrations/payments/{provider}/webhook` *(Post-MVP)* | Signed Provider | Yes | Reserved stub: verify raw-body signature, deduplicate via `webhook_events`, post through shared payment ledger. |

---

## 3. Non-Obvious Request / Response Payloads

### Create Hardware Repair — `POST /api/v1/repairs` (`Idempotency-Key` required)
```json
{
  "vendor_id": "0194-vendor-uuid",
  "service_id": "0194-service-uuid",
  "device": { "device_type": "PHONE_ANDROID", "brand": "Samsung", "model": "Galaxy A54", "serial_last4": "4821", "reported_condition": "Back glass cracked", "accessories": ["case"] },
  "reported_issue": "Charging works only at certain angles.",
  "service_area_id": "0194-area-uuid",
  "service_address": { "street": "Purok 2", "barangay": "San Francisco", "city": "Panabo City", "province": "Davao del Norte", "postal_code": "8105", "landmark": "Near public market", "lat": 7.3081, "lng": 125.6842 },
  "terms_accepted_version": "repair-terms-v1"
}
```
*Rejects any separate `pickup_address` / `return_address` fields with `422` (`BR-04`). Server derives `customer_id` from session and snapshots `delivery_fee_centavos` + `commission_rate_bps`.*

### Configure 3-Mode Pickup Assignment — `POST /api/v1/vendor/repairs/{id}/pickup-assignment`
```json
{
  "fulfillment_mode": "STAFF_PICKUP",
  "staff_id": "0194-staff-uuid",
  "window_start": "2026-12-05T01:00:00Z",
  "window_end": "2026-12-05T03:00:00Z",
  "meeting_location": {
    "label": "Panabo Public Market Gate",
    "address": "National Hwy, Panabo City",
    "lat": 7.3094,
    "lng": 125.6851
  }
}
```
*`meeting_location` is optional (falls back to Customer `service_address` if `null`) and powers the `Meeting Place` pin on 3-or-4-point maps (`D-03`, `D-07`). When `fulfillment_mode` is `VENDOR_PICKUP` or `CUSTOMER_DROPOFF`, `staff_id` must be `null` (server assigns `assignee_id = vendor.owner_user_id`).*

### Role-Scoped `map_context` Response Snippet (`GET /repairs/{id}` & `GET /staff/tasks/{taskId}`)
```json
{
  "mode": "4_POINT",
  "pins": {
    "customer": { "label": "Customer Address", "lat": 7.3081, "lng": 125.6842 },
    "meeting_place": { "label": "Panabo Public Market Gate", "lat": 7.3094, "lng": 125.6851 },
    "vendor": { "label": "Vendor Workshop", "lat": 7.3120, "lng": 125.6810 }
  },
  "client_gps_pin": "STAFF",
  "google_maps_directions_url": "https://www.google.com/maps/dir/?api=1&..."
}
```
*Privacy scoping (`04` Sec. 3): Staff receives all 3 saved pins + `client_gps_pin: "STAFF"` (4th pin plotted client-side via `navigator.geolocation`). Vendor receives `mode: "3_POINT"` or `"4_POINT"` with `customer`, `meeting_place`, `vendor` (`client_gps_pin: null`). Customer receives `customer` + `meeting_place`, with `vendor` included **only** when `CUSTOMER_DROPOFF` or `CUSTOMER_PICKUP_AT_SHOP` is active.*

### Issue & Verify Handover QR — `POST /api/v1/repairs/{id}/handover-tokens` & `/handovers/verify`
```json
// Issue Request -> 201 returns { "token": "<plaintext-once>", "handover_type": "PICKUP_CUSTOMER_TO_STAFF", "expires_at": "..." }
{ "handover_type": "PICKUP_CUSTOMER_TO_STAFF" }

// Verify Request (Idempotency-Key required) -> 200 returns updated logistics_status & current_custody
{
  "handover_type": "PICKUP_CUSTOMER_TO_STAFF",
  "token": "<scanned-plaintext>",
  "condition": { "screen_intact": true, "notes": "Minor back scratches" },
  "accessories": ["case"],
  "exception_note": null
}
```

### Create Quotation with Optional Parts Deposit — `POST /api/v1/repairs/{id}/quotations`
```json
{
  "diagnosis_id": "0194-diag-uuid",
  "items": [
    { "item_type": "PART", "description": "USB-C Charging Port", "quantity": 1, "unit_price_centavos": 55000 },
    { "item_type": "LABOR", "description": "Port replacement labor", "quantity": 1, "unit_price_centavos": 35000 }
  ],
  "deposit_required_centavos": 55000,
  "parts_lead_time_days": 5,
  "expires_at": "2026-12-08T16:00:00Z"
}
```
*Server calculates `subtotal_centavos`, `total_centavos`, and snapshots the vendor's warranty + deposit cancellation policy into `terms_snapshot` (`BR-10`, `D-08`, `D-10`).*

---

## 4. Canonical Domain Error Codes

| HTTP | Error `code` | Trigger Condition |
| :---: | :--- | :--- |
| `401` | `UNAUTHENTICATED` | Missing, expired, or revoked session cookie. |
| `403` | `FORBIDDEN_ROLE` / `CSRF_INVALID` | User lacks required role (`VENDOR`/`STAFF`/`ADMIN`) or failed CSRF verification. |
| `404` | `RESOURCE_NOT_FOUND` | Record does not exist OR caller fails ownership/vendor/task isolation (`BR-01`, `BR-02`) — prevents ID enumeration. |
| `409` | `INVALID_STATUS_TRANSITION` | Requested action is illegal from current state dimensions (`04` Sec. 2). |
| `409` | `QUOTE_APPROVAL_REQUIRED` | `repair-start` attempted without an explicitly approved current quotation (`BR-08`). |
| `409` | `DEPOSIT_REQUIRED` | `repair-start` attempted while `deposit_required_centavos > 0` is not yet confirmed (`D-08`). |
| `409` | `PAYMENT_REQUIRED_BEFORE_RETURN` | Return QR issuance attempted with `outstanding_balance_centavos > 0` and no Admin receivable override (`BR-11`, `D-08`). |
| `409` | `TOKEN_ALREADY_USED` / `TOKEN_EXPIRED` / `TOKEN_REVOKED` | QR token replay, expiry, or revocation (`BR-07`). |
| `409` | `REMITTANCE_OVER_ALLOCATION` | Sum of `cash_remittance_items` exceeds original confirmed cash payment (`BR-12`). |
| `409` | `IDEMPOTENCY_CONFLICT` | Same `Idempotency-Key` reused with a different request payload (`BR-14`). |
| `422` | `VALIDATION_ERROR` | Pydantic schema failure (e.g., separate pickup/return address fields, invalid `fulfillment_mode`, negative centavos). |
| `429` | `RATE_LIMITED` | Excessive auth, QR verification, or write attempts. |
