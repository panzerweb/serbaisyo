# 00 - Architecture & Scope Decision Log
- Clarify the `D-08 Parts Deposit & Release section`.
- Clarify the `D-09 Cash Remittance & Fees`. 
- What is a diagnostic fee and how does it relate especially to integration of the application? What is its flow?
# 01 - Project Breakdown
- What is the customer portal, what are its components, layout, and expected business rules.
- Clarify ***- Vendor-isolated order queues with independent Pickup and Return assignments across 3 fulfillment modes (`D-07`, `BR-05`).***
- Clarify ***- Technician/vendor diagnosis, server-calculated **versioned quotations** with optional parts deposit & snapshotted warranty terms, and explicit customer approval gate (`BR-08`, `BR-09`, `D-08`, `D-10`).***
- Clarify ***- Platform-Centralized Cash Remittance (Staff -> Platform Admin), configurable delivery fees & optional platform commission %, tracked **Vendor Payouts**, expense logging, and non-double-counted financial reporting (`BR-12`, `D-09`).***
- In-app real-time chat is part of the scope as well as live GPS driver tracking or nth-points map routing tracking.
- Customer reviews and landing page reviews and its moderation must be part of the scope as well.
- Database should be Supabase, and Object Media Storage should be Cloudinary and not Cloudfare R2 or Supabase Storage.
# O2 - API Contract

![[Pasted image 20261201214824.png]]

We'll align the following responses to the convention of our capstone response for data with pagination, data without pagination, and error responses data.

