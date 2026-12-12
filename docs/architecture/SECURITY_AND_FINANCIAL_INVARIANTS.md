# Security and Financial Invariants

These are non-negotiable invariants. Tests must prove them at database and application layers.

## Tenant isolation
1. Every tenant-owned table has a non-null `mess_id`.
2. Every read/write policy verifies membership in the exact tenant.
3. Never trust a tenant ID supplied by a browser; resolve membership and role on the server.
4. Test two independent tenants and assert zero cross-tenant visibility, mutation or storage access.

## Invitation security
- Generate cryptographically random tokens; store only a secure hash.
- Bind token to one mess, intended role and expiry.
- Redeem atomically exactly once; revoked, expired and redeemed tokens fail.
- Do not reveal whether an email is already registered.

## Roles
- Owner is the only final authority for manager appointment and critical governance.
- Manager voting is advisory.
- Archived members cannot create new operational or financial records.
- Every membership/role change emits an immutable audit event.

## Maker-checker
- A transaction creator cannot approve, reject or settle their own transaction.
- Enforce this in database functions/policies and server code, not only by hiding a button.
- Approval records capture actor, timestamp and decision.

## Money and meals
- Currency: integer paisa (BIGINT); no floating-point arithmetic.
- Meal quantities: integer milli-units.
- Allocation uses deterministic Largest Remainder method; sum(allocations) must equal the source amount.
- Ledger is append-only. Corrections use linked reversals and replacement entries.
- Reconciliation tests cover rounding, zero denominators, refunds, partial payments and month close.

## Period lifecycle
- Closed months are immutable to normal operations.
- Reopen requires Owner/authorized policy, reason, and audit record.
- Settlement outputs are reproducible from the same approved inputs.

## Privacy and PWA
- Do not cache financial data, private messages, documents or Wi-Fi passwords.
- Offline drafts are clearly marked and require online validation before submission.
- OCR output is always a draft requiring human review.
