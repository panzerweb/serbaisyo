# 05 — Business Rules & System Invariants

> **Orientation:** Authoritative policy, invariant, financial ledger, and exception reference for Serbaisyo. Conforms to [00-decisions.md](./00-decisions.md) (`D-01`–`D-11`). Backend services (`04`), PostgreSQL constraints (`06`), and API guards (`03`) must enforce every rule below.

## 1. Non-Negotiable System Invariants

| ID | Invariant | Enforcement Point |
| :--- | :--- | :--- |
| **BR-01** | **Vendor Isolation:** A customer submits each request to **one specific vendor**. Unassigned requests are never broadcasted; Vendor A can never read or mutate Vendor B's orders. | Backend policy (`04`) + `vendor_id` query scope (`06`) |
| **BR-02** | **Task-Scoped Staff Access:** Independent staff have zero access to any Vendor Dashboard and see only active pickup/return tasks explicitly assigned to them. | Backend RBAC + `job_assignments` check (`04`) |
| **BR-03** | **Approval Gate:** Only `approval_status = APPROVED` repair requests may proceed to pickup assignment, dispatch, or repair. Customers cannot self-approve. | `ReviewRepairRequest` & assignment services (`04`) |
| **BR-04** | **Single Shared Customer Address (MVP):** Each hardware repair request stores **one immutable `service_address_json` snapshot** used for customer doorstep pickup and return. Clients cannot submit separate pickup and return addresses. *(Vendor shop coordinates live on `vendors`, and an optional agreed `meeting_location_json` handover pin may be configured on `job_assignments` for 3-point/4-point routing per `D-03` & `D-07`.)* | API schema (`03`) + DB schema (`06`) |
| **BR-05** | **Separate Pickup & Return Assignments:** Pickup and return are stored as distinct `job_assignments` rows with independent `fulfillment_mode` choices (`D-07`). A vendor may assign different staff or self-handle each leg independently. | DB schema `job_assignments` (`06`) |
| **BR-06** | **QR Custody Verification:** Physical custody never changes from a plain status button alone. Every physical handover requires an authenticated, server-verified, short-lived, single-use QR token—or an admin-audited OTP fallback. | `handover_tokens` + `handover_events` (`04`, `06`) |
| **BR-07** | **Atomic Single-Use Tokens:** A QR token SHA-256 digest can be redeemed **at most once** inside a PostgreSQL transaction with row-level lock (`SELECT ... FOR UPDATE`). Expired, revoked, unauthorized, or already-used tokens return `HTTP 409`. | DB unique index + transaction lock (`04`, `06`) |
| **BR-08** | **Quote & Deposit Approval Gate:** Chargeable repair (`repair_work_status = REPAIRING`) is strictly blocked (`HTTP 409`) unless the request has an **explicitly customer-approved, unrevoked current quotation** AND—when `deposit_required_centavos > 0` (`D-08`)—a `CONFIRMED` deposit payment covering the required amount. Phone calls or silence never imply approval. | `StartRepair` use-case service (`04`) |
| **BR-09** | **Immutable Versioned Quotations:** Once a quotation is `SENT`, it cannot be edited. Any newly discovered issue or price change requires issuing a new version (`v2`, `v3`...), superseding the prior version, and pausing new paid work until the customer approves the new version. | `quotations` + `quote_decisions` (`04`, `06`) |
| **BR-10** | **Server-Calculated Totals:** Quotation totals, balances, receivables, commissions, and payouts are always computed server-side in integer `*_centavos`. Staff/vendors cannot override totals without explicit itemized discount/adjustment lines. | Quotation & payment services (`04`) |
| **BR-11** | **Delivery != Payment (with Pay-Before-Release Gate):** Confirming Return QR handover marks `logistics_status = DELIVERED` and custody `CUSTOMER`, but **never** automatically marks `payment_status = PAID`. Per `D-08`, issuing Return QR requires `outstanding_balance_centavos = 0` by default unless Platform Admin records an audited `receivable_override` exception. | `IssueHandoverToken` + `VerifyHandover` services (`04`) |
| **BR-12** | **No Double-Counting Remittances or Payouts:** Confirmed customer `payments` create collections/revenue. Staff `cash_remittances` transfer custody of *already-collected* cash from Staff to Platform Admin (`D-09`), and `vendor_payouts` settle net vendor earnings from Platform to Vendor—**neither** ever creates a new payment record or inflates sales. | Payments vs. Remittances vs. Payouts ledgers (`04`, `06`) |
| **BR-13** | **Append-Only Financial Corrections:** Confirmed payments, remittances, and payouts are never hard-deleted or silently edited. Errors are fixed via admin-approved reversal/adjustment entries with a mandatory reason and `audit_logs` record. | `payment_adjustments` + `audit_logs` (`04`, `06`) |
| **BR-14** | **Idempotent Mutations:** Order creation, QR redemption, payment recording, remittance submission, and payout creation require `Idempotency-Key` and enforce server-side deduplication. | API middleware + `idempotency_keys` (`03`, `04`, `06`) |

---

## 2. Commercial & Operational Policies (`D-07`–`D-11`)

| Policy Area | Locked Rule | Decision Ref |
| :--- | :--- | :---: |
| **3-Mode Pickup & Return** | Pickup supports `STAFF_PICKUP` (4-QR / 4-point map; rider meets customer at `meeting_location` or `service_address` and delivers to vendor), `VENDOR_PICKUP` (2-QR / 3-point map; vendor travels to `service_address` or agreed meeting location), and `CUSTOMER_DROPOFF` (2-QR / 3-point map; customer drops off at vendor shop coordinates). Return independently supports `STAFF_RETURN` (4-point; Staff collects from vendor and returns to customer/meeting place), `VENDOR_DELIVERY` (3-point), and `CUSTOMER_PICKUP_AT_SHOP` (3-point). | `D-03`, `D-07` |
| **Parts Down Payment & Cancellation** | Vendors may optionally configure `deposit_required_centavos` and `parts_lead_time_days` on a quotation when replacement parts must be ordered online. Paid deposits are **refundable** if the customer cancels before the vendor marks `parts_ordered_at`; once parts are ordered, the deposit is **non-refundable** (disclosed in `terms_snapshot`). | `D-08` |
| **Hidden Issues (`v2` Re-Quote)** | Technician inspects the device before work starts. If hidden faults increase cost, paid repair pauses and a revised quotation (`v2`) is sent (`BR-09`). If the customer declines `v2`, only pre-disclosed diagnostic/transport fees plus already-approved completed work may be billed, and the device returns via the standard return QR flow. | `D-10` |
| **Payment Methods & Release** | **Cash** (physically counted) and **manual GCash** (verified against the official receiving account, never by screenshot alone). Full settlement is required before presenting Return QR by default; unpaid/partial release requires an Admin-logged receivable exception (`BR-11`). | `D-08` |
| **Platform Cash Custody & Commission** | Confirmed `CASH` collected by Independent Staff increases `staff_held_cash`. Staff submits remittance batches allocated to specific confirmed cash payments to **Platform Admin** (`/admin/finance/remittances`); cumulative allocations cannot exceed confirmed cash. Discrepancies trigger `DISPUTED`. Platform applies DB-configurable delivery fee + optional `commission_rate_bps` (may start at `0` bps during pilot) and settles net earnings to vendors via `vendor_payouts`. | `D-09` |
| **Coverage Area & Fee Settings** | Serviceable cities/barangays (initial pilot: Davao del Norte / Panabo area) and distance-fee tiers live in `serviceable_areas` (never hardcoded). Each vendor sets `diagnostic_fee_centavos` (waived when repair quote is approved; billed if declined/unrepaired). All fees are disclosed before submission and pickup. | `D-10` |
| **Repair Warranty** | Each vendor sets default warranty coverage (parts days, labor days, exclusions), snapshotted immutably into `quotations.terms_snapshot` on send. | `D-10` |
| **Customer Reviews** | Deferred to Phase 2 (no review tables or moderation UI in MVP). | `D-11` |

---

## 3. Financial Accounting Rules (Ledger Invariants)

All metrics are derived strictly from immutable records (never manually overwritten):

- **`confirmed_collections`** = Sum of `CONFIRMED` customer `payments` (Cash + GCash) minus approved `REFUND` / `REVERSAL` entries in `payment_adjustments`.
- **`outstanding_receivables`** = Final approved billable amount (approved quote total + authorized adjustments) minus `confirmed_collections`.
- **`staff_held_cash`** = Confirmed `CASH` payments where `collector_role = STAFF` minus `CONFIRMED` `cash_remittance_items` allocations (adjusted for reversals). `SUBMITTED` batches remain outstanding and are labeled **Pending Verification**.
- **`confirmed_remittances`** = Cash physically counted and confirmed by **Platform Admin / Finance**. Displayed strictly as custody transfer, never added to sales (`BR-12`).
- **`vendor_payable_balance`** = Sum of vendor net share on `COMPLETED` / settled orders (`billable_service_amount - platform_commission - delivery_fee_platform_share - direct_vendor_cash_already_held`) minus `CONFIRMED` `vendor_payouts`. Displayed strictly as settlement, never new revenue (`BR-12`).
- **`estimated_margin`** = Completed billable services minus attributed direct `expenses` (parts, transport, consumables); always labeled as an estimate.

### Illustrative Custody & Settlement Example (`₱1,500` Cash Collected by Staff, `0%` Pilot Commission)

| Event | Customer Collections | Staff-Held Cash | Platform Cash Confirmed | Vendor Payable | Vendor Payout Confirmed |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Customer pays `₱1,500` cash to Staff | `+₱1,500` | `+₱1,500` | `₱0` | `+₱1,500` | `₱0` |
| Staff submits `₱1,500` remittance (`SUBMITTED`) | No change | `₱1,500` *(Pending)* | `₱0` | `₱1,500` | `₱0` |
| Platform Admin confirms `₱1,500` (`CONFIRMED`) | No change | `−₱1,500` (`₱0`) | `+₱1,500` | `₱1,500` | `₱0` |
| Platform Admin settles `₱1,500` to Vendor (`vendor_payouts`) | No change | `₱0` | `−₱1,500` (`₱0`) | `−₱1,500` (`₱0`) | `+₱1,500` |

---

## 4. Cross-Cutting Exception Rules

| Exception Scenario | Required System Behavior |
| :--- | :--- |
| **Customer cancels pending request** | Allowed before pickup dispatch; record reason, set `approval_status = CANCELLED` & `closure_status = CANCELLED`, revoke active tokens, log `audit_logs`. |
| **Customer cancels after deposit paid** | If `parts_ordered_at IS NULL`, mark deposit eligible for admin-processed `REFUND` adjustment; if `parts_ordered_at IS NOT NULL`, deposit is non-refundable per `terms_snapshot` (`D-08`). |
| **Vendor rejects request** | Record customer-safe reason, set `approval_status = REJECTED` & `closure_status = CANCELLED`, notify customer, block dispatch. |
| **Pickup fails (no-show / wrong device)** | Log failed attempt with reason; set `logistics_status = FAILED_ATTEMPT`; preserve custody `CUSTOMER`; revoke active QR; reschedule or cancel. |
| **QR camera/network failure** | Use supervised fallback (`POST /api/v1/admin/repairs/{id}/handovers/otp-fallback`): fresh short-lived OTP + identity/condition checklist + mandatory admin-reviewed reason. Never allow an unlogged "Force Received" button. |
| **Customer declines quotation (`v1` or `v2`)** | Block chargeable repair; permit unrepaired return through standard return QR flow; bill only pre-disclosed diagnostic/transport fees (plus already-approved work for `v2`). |
| **Device unrepairable / repair failed** | Set `repair_work_status = UNREPAIRABLE` or `REPAIR_FAILED` with diagnostic notes; schedule safe return; apply only pre-agreed fees. |
| **Return delivery fails** | Log failed attempt; retain `STAFF` (or `VENDOR`) custody; revoke/expire QR; reschedule return. |
| **Customer disputes returned condition** | Record `exception_note` on `handover_events`, escalate incident to Platform Admin, and never force an unqualified "perfect condition" checkbox. |
| **Remittance cash shortage/mismatch** | Set `cash_remittances.status = DISPUTED` with `counted_amount_centavos` and reconciliation notes; never auto-confirm full submitted amount. |
| **Erroneous GCash/Cash entry** | Create an admin-approved reversal/adjustment entry in `payment_adjustments` with proof and reason; preserve original `payments` row (`BR-13`). |
