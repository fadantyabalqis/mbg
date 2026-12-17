# Security Specification: SiMBG Firestore Rules

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined collection/document path is denied.
2. **SPPG & Menu Integrity**: Only verified `isAdmin()` users can create, edit, or delete `sppg_units`, `menus`, and `admins`.
3. **Reaction Anti-Spam & Atomicity**: Students can create at most 1 `menu_reactions/{menuId}_{deviceId}` document per menu and increment only the single chosen `reactionCounts` key by `+1` on the matching `menus/{menuId}`.
4. **Comment Moderation & Safe Flagging**: Public users can create `comments` only with `status == 'visible'`, `flagCount == 0`, `flaggedByDevices == []`, and no `adminReplyText`. Public users can only update `flagCount`, `flaggedByDevices`, `status`, and `updatedAt` (auto-hide when `flagCount >= 3`). Only `isAdmin()` can post `adminReplyText`, toggle visibility freely, or delete comments.
5. **Private Incident Reports**: `incident_reports` cannot be listed (`allow list: if isAdmin()`). A public `get` is permitted only by exact high-entropy ticket ID (`^MBG-[A-Z0-9]{6,12}$`) so reporters can check their ticket status without exposing other reports. Creating a report forces `status == 'Menunggu Dicek'` and forbids `adminNote`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`, and `createdAt` is immutable on updates.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated user creating a document in `sppg_units` or `menus`.
2. Unverified-email user (`email_verified: false`) attempting admin actions on `menus`.
3. Student injecting a shadow field (`isAdmin: true`) into `comments` creation.
4. Student creating a comment with pre-filled `adminReplyText` or `status: 'hidden'`.
5. Student manipulating `reactionCounts` by `+999` in a single `menus` update.
6. Student updating `title` or `photoUrls` on `menus` during a reaction update.
7. Anonymous user executing `list` query on `incident_reports` to scrape student complaints.
8. Reporter creating an `incident_reports` doc with `status: 'Selesai Ditindaklanjuti'` or forged `adminNote`.
9. Reporter creating an `incident_reports` doc with a 10KB string in `ticketCode` or `reportId` (ID poisoning).
10. Public user modifying `adminReplyText` or editing `content` of an existing comment.
11. Unauthenticated user writing to `admins/{uid}` to elevate privileges.
12. Student submitting a `menu_reactions` doc referencing a non-existent `menuId` (orphaned record).
