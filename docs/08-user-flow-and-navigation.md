# 08 — User Flow & Navigation

> **Orientation:** Defines end-to-end actor journeys, the 4-QR / 2-QR handover matrix, and role-based web navigation routes for Serbaisyo. Conforms to [00-decisions.md](./00-decisions.md) (`D-01`–`D-11`) and [05-business-rules.md](./05-business-rules.md) (`BR-01`–`BR-14`); UI component specs belong in `02-frontend-layout-and-workflow.md`.

## 1. End-to-End Hardware Repair Flow

```mermaid
flowchart TD
    A["Customer selects Vendor & Service"] --> B["Submit Repair Request (1 shared address)"]
    B --> C{"Vendor Reviews Request"}
    C -->|"Reject"| R1["REJECTED (Notify Customer)"]
    C -->|"Approve"| D{"Pickup Mode (D-07)"}

    D -->|"STAFF_PICKUP"| S1["Staff scans Customer QR (Scan 1: Picked Up)"]
    S1 --> S2["Vendor scans Staff QR (Scan 2: Received at Workshop)"]
    D -->|"VENDOR_PICKUP / CUSTOMER_DROPOFF"| V1["Vendor scans Customer QR (Direct Pickup / Drop-off)"]

    S2 --> E["Diagnosis & Versioned Quote v1 (+ Optional Deposit)"]
    V1 --> E
    E --> F{"Customer Quote Decision"}
    F -->|"Decline"| RET["Schedule Return (Unrepaired)"]
    F -->|"Approve (+ Deposit if > 0)"| G["Repair & QA Checklist"]
    G -->|"Hidden Issue"| E2["Issue Quote v2 (Pause Paid Work)"]
    E2 --> F
    G -->|"Repaired / Unrepairable"| RET

    RET --> PAY["Record Cash / Verified GCash (Pay-Before-Release Default)"]
    PAY --> H{"Return Mode (D-07)"}
    H -->|"STAFF_RETURN"| S3["Staff scans Vendor QR (Scan 3: Out for Return)"]
    S3 --> S4["Customer scans Staff QR (Scan 4: Delivered)"]
    H -->|"VENDOR_DELIVERY / CUSTOMER_PICKUP_AT_SHOP"| V2["Customer scans Vendor QR (Direct Return)"]

    S4 -->|"Staff Cash Collected"| REM["Staff Remits Cash to Platform Admin -> Admin Confirms"]
    S4 -->|"GCash"| DONE["COMPLETED + Vendor Payout Ledger"]
    V2 --> DONE
    REM --> DONE
```

*Exception & Fallback Paths: Customer cancellations, failed pickup/return attempts, supervised OTP fallback when QR scanning fails, condition disputes, and Admin-approved unpaid receivable overrides follow [05-business-rules.md](./05-business-rules.md#4-cross-cutting-exception-rules).*

---

## 2. Software Service Flow (Lightweight Pipeline)

1. **Discovery:** Guest/Customer browses Software Services and selects one Vendor.
2. **Submission:** Authenticated customer submits project goals, desired features, optional budget range, target timeline, and attachments.
3. **Pipeline Stages:** `NEW -> UNDER_REVIEW -> CONSULTATION -> PROPOSAL_SENT -> ACCEPTED / DECLINED / CLOSED`.
4. **Boundary:** Software inquiries never trigger pickup addresses, QR handovers, device checklists, or staff cash remittances.

---

## 3. Complete QR Verification Matrix (`D-02`, `D-07`)

### Path A — Independent Staff Assigned (`STAFF_PICKUP` / `STAFF_RETURN` — 4 Scans)

| Step | Handover Type (`06`) | Scanner (Authenticated) | QR Presenter | Verified Transition (`logistics_status`) | Custody Change |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `PICKUP_CUSTOMER_TO_STAFF` | Assigned Staff | Customer | `PICKUP_CONFIRMED` | `CUSTOMER -> STAFF` |
| **2** | `PICKUP_STAFF_TO_VENDOR` | Owner Vendor | Assigned Staff | `RECEIVED_AT_WORKSHOP` | `STAFF -> VENDOR` |
| **3** | `RETURN_VENDOR_TO_STAFF` | Assigned Staff | Owner Vendor | `RETURNING` | `VENDOR -> STAFF` |
| **4** | `RETURN_STAFF_TO_CUSTOMER` | Request Owner (Customer) | Assigned Staff | `DELIVERED` | `STAFF -> CUSTOMER` |

### Path B — Vendor Self-Handled (`VENDOR_PICKUP` / `CUSTOMER_DROPOFF` / `VENDOR_DELIVERY` / `CUSTOMER_PICKUP_AT_SHOP` — 2 Scans)

| Step | Handover Type (`06`) | Scanner (Authenticated) | QR Presenter | Verified Transition (`logistics_status`) | Custody Change |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `PICKUP_CUSTOMER_TO_VENDOR` | Owner Vendor | Customer | `RECEIVED_AT_WORKSHOP` | `CUSTOMER -> VENDOR` |
| **2** | `RETURN_VENDOR_TO_CUSTOMER` | Request Owner (Customer) | Owner Vendor | `DELIVERED` | `VENDOR -> CUSTOMER` |

*Note: Pickup and Return assignments are independent (`BR-05`). A single order may use `STAFF_PICKUP` (Scans 1–2) and `CUSTOMER_PICKUP_AT_SHOP` (Path B Scan 2), or any other combination. Return QR issuance checks `outstanding_balance_centavos = 0` unless Platform Admin logs a receivable exception (`BR-11`, `D-08`).*

---

## 4. Role-Based Navigation Architecture

All authenticated users land in the **Customer Portal** by default. Approved **Vendors**, **Staff**, and **Platform Admins** receive an additional workspace switcher in the main navigation.

### Guest / Public
- `/` — Landing page, value proposition, featured services, how-it-works *(reviews deferred to Phase 2 per `D-11`)*
- `/vendors` & `/vendors/:slug` — Browse approved vendors, shop coverage, diagnostic fee notes, and listed services (`1 -> N`)
- `/services` & `/services/:slug` — Browse by category (`Hardware Repair` / `Software Services`)
- `/how-it-works`, `/about`, `/contact`, `/policies/privacy`, `/policies/service-terms`
- `/auth/login`, `/auth/register`, `/auth/forgot-password`

### Customer Portal (Default Authenticated Workspace)
- `/app` — Overview (active orders, pending quote/deposit actions, upcoming pickups/returns)
- `/app/requests` — All hardware & software requests with status filters
- `/app/repairs/new` — Multi-step repair intake (Select Vendor/Service -> Device -> Issue/Photos -> Single Address -> Review/Consent)
- `/app/repairs/:id` — Order detail hub with tabs:
  - `/pickup` (display Customer Pickup QR + privacy-scoped Leaflet map: `Customer` & `Meeting Place`, plus `Vendor` shop pin only if `CUSTOMER_DROPOFF` per `D-03`)
  - `/quotation` (view diagnosis, itemized versioned quote, optional deposit terms, warranty snapshot, `tel:` call CTA, Approve/Decline)
  - `/return` (propose & confirm return slot + return mode details & privacy-scoped map pins)
  - `/verify-return` (scan Staff/Vendor Return QR + condition acknowledgment)
  - `/payments` (payment summary, deposit/final receipts, remaining balance)
- `/app/software/new` & `/app/software/:id` — Software inquiry form & stage tracker
- `/app/notifications`, `/app/profile`
- `/applications/vendor` & `/applications/staff` — Apply for Vendor or Independent Staff role

### Vendor Dashboard (Approved Vendors Only — `BR-01`)
- `/vendor` — Overview KPIs (incoming requests, awaiting receipt, in repair, ready for return, net earnings & payable balance)
- `/vendor/requests` — Status-tabbed queue (`Incoming`, `Awaiting Pickup`, `Awaiting Receipt`, `In Repair`, `Ready for Return`, `Returning`, `Completed`, `Rejected/Cancelled` — exact filter mapping in [04-backend-workflow-and-logic.md](./04-backend-workflow-and-logic.md))
- `/vendor/repairs/:id` — Dedicated hardware order workspace:
  - Accept/Reject -> Configure Pickup/Return mode (`STAFF_PICKUP` / `VENDOR_PICKUP` / `CUSTOMER_DROPOFF` & return equivalents), set optional `Meeting Place` pin, and view 3-point Leaflet route map (`Vendor`, `Meeting Place`, `Customer` + Google Maps directions link per `D-03`)
  - Record diagnosis, build/send versioned quotations (+ optional parts deposit), mark `parts_ordered_at`, log repair work & QA checklist
  - Record direct Cash/GCash payments & inspect QR handover history
- `/vendor/scanner` — Scan Staff QR (workshop receipt) or Customer QR (`VENDOR_PICKUP`/`CUSTOMER_DROPOFF`), and display Vendor Return QR
- `/vendor/services` — Manage vendor's own service listings (`1 -> N`) & pricing guidance
- `/vendor/software-inquiries` & `/vendor/software-inquiries/:id` — Manage software project inquiries
- `/vendor/transactions` — Order collections, commission breakdown, and **Vendor Payout** settlement history (`D-09`)
- `/vendor/settings` — Store profile, shop/drop-off coordinates, diagnostic fee, default warranty terms, business phone (`tel:`)

### Independent Staff Workspace (Approved Staff Only — Task-Scoped `BR-02`)
- `/staff` — Active pickup & return assignments summary
- `/staff/tasks` & `/staff/tasks/:taskId` — Task details only (order ref, customer `service_address`, `Meeting Place` & vendor shop pins, `tel:` contacts, device summary, **4-point Leaflet/OpenStreetMap map** with client-side browser GPS `Staff` pin + *"Refresh My Pin"* + Google Maps multi-stop directions link per `D-03`)
- `/staff/scanner` — Task-validated QR scanner (Customer QR on pickup; Vendor QR on return) + display Staff QR
- `/staff/cash` & `/staff/remittances` — `staff_held_cash` balance & remittance batch submission to **Platform Admin** (`D-09`)
- `/staff/history` & `/staff/notifications`

### Platform Admin & Finance Workspace
- `/admin` — Platform KPIs (pending applications, active orders, confirmed collections, receivables, staff-held cash, pending remittances, pending vendor payouts)
- `/admin/applications` — Review, approve, reject, or suspend Vendor & Staff applications
- `/admin/requests` & `/admin/repairs/:id` — System-wide supervision, condition dispute escalation, audited overrides (OTP fallback, receivable exceptions)
- `/admin/finance/payments` — All customer payments, GCash verification, and admin reversals (`BR-13`)
- `/admin/finance/remittances` — Verify/dispute Staff cash remittance batches (`D-09`)
- `/admin/finance/payouts` — Compute and confirm **Vendor Payout** settlements (`D-09`)
- `/admin/finance/expenses` & `/admin/reports` — Direct expenses & non-double-counted operational/financial reports
- `/admin/audit-logs`, `/admin/users`, `/admin/settings` (serviceable areas, distance-fee tiers, default commission bps, QR/OTP TTLs per `D-10`)
