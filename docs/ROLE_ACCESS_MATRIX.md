# MessHomie role and feature access matrix

Audit branch: `audit/role-feature-completion`

## Roles actually implemented

The database enum and active workspace resolver implement these roles:

- `owner`
- `first_manager`
- `second_manager`
- `member`
- `archived_member` (not an active workspace role)

There are no separate `admin`, `moderator`, or `contributor` roles in the current schema. Do not display or promise those roles until a product decision and database migration define them.

Manager authority is appointment-based and month-scoped in Asia/Dhaka. When an appointment is not effective for the current month, a non-owner active member resolves to `member`.

## Feature access

| Feature / action | Member | Manager | Owner |
|---|---|---|---|
| Overview, personal reports, notifications | Own / shared view | Yes | Yes |
| Meals, guest meal, correction request | Submit own | Manage patterns/settings; review corrections | Same as Manager |
| Bazar lists and items | Create and participate; purchase only if assigned or authorized | Assign lists and manage | Same as Manager |
| Finance accounts, expenses, deposits | Submit and view shared mess ledger | Create accounts; review other members' submissions; record settlement transfers | Same; plus period and settlement authority |
| Budget and bills | Read | Create/manage | Same |
| Feed, polls, nominations, advisory vote | Participate | Participate | Participate; final appointment remains Owner-only |
| Notices | Read and acknowledge | Publish/manage | Same |
| Leave and disputes | Submit own; see own dispute | Review others' requests and resolve disputes | Same |
| Events and RSVP | Participate; create events | Same | Same |
| Messages | Only conversations the user belongs to | Same; Manager role does not grant private conversation access | Same |
| Documents | Read documents marked for all members | Upload and read manager-visible documents | Same |
| Utilities | Read | Manage | Same |
| Maintenance | Create and view tickets | Update ticket status | Same |
| OCR receipts | Own drafts | Review/accept member drafts | Same |
| Invitations | No | Create/revoke | Create/revoke |
| Member offboarding | No | No | Yes |
| Manager dashboard | No | Yes | Yes |
| Manager handover | No | Read/accept incoming handover | Create, read and accept |
| Owner control center / appoint managers | No | No | Yes |
| Rename mess workspace | No | No | Yes |

Notes:
- A member can nominate and cast an advisory vote. It is not a binding election. The Owner retains final appointment authority.
- Maker-checker prevents a user from approving their own finance submission.
- Private messages are restricted by conversation membership, not by being a Manager or Owner.
- Personal reports, OCR drafts and notifications are scoped to the current user where appropriate.
- Manager powers are time-scoped. An expired manager is treated as a regular member.

## Implementation checks

- **Critical RBAC resolver issue fixed on this branch:** the same-mess membership SELECT policy exposes peer membership rows for the directory, so role resolution must filter `mess_memberships.user_id = auth.uid()`. `getUserMesses()` now obtains the authenticated user first and scopes its membership query to that user's own row. A regression test asserts this filter is present and applied before deriving roles.

- Workspace navigation now filters the module registry by the active role.
- The Owner, Manager, Invitations and Handover pages have server-side role guards. Hiding a link is not treated as authorization.
- Sensitive database writes use role-checking RPCs or RLS policies; do not rely on client-side visibility.
- Production catalog inspection found RLS enabled on all 48 public tables inspected, with no public application table lacking RLS.
- Inspection of SECURITY DEFINER functions found no anonymous EXECUTE grants. Authenticated EXECUTE grants are present only on the intended callable functions; trigger/helper functions remain unavailable to client roles.
- Production currently has migrations through 037. Migrations 038–041 remain branch-only and must be validated/deployed separately after CI and release gates pass.

## Remaining acceptance tests

- Test each of the three active roles against every restricted page by direct URL, not only by checking hidden navigation.
- Test RPC and direct PostgREST denial for a regular member attempting manager/owner actions.
- Test a Manager before and after the effective Dhaka month changes.
- Test cross-mess reads/writes and private conversation membership with two independent users.
- Test Owner-only member offboarding, manager appointment, accounting period freeze/reopen, settlement generation and mess rename.
- Run authenticated browser tests for member, manager and owner accounts before declaring RBAC complete.
