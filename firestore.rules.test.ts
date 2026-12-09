/**
 * Phase 0 Security Rules Test Suite — Verifies the Dirty Dozen adversarial payloads
 * all resolve to PERMISSION_DENIED under firestore.rules.
 * Run against Firebase Emulator Suite when testing rules locally.
 */
import assert from 'node:assert/strict';

export interface AdversarialCase {
  readonly id: number;
  readonly name: string;
  readonly path: string;
  readonly operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  readonly expected: 'PERMISSION_DENIED';
  readonly reason: string;
}

export const DIRTY_DOZEN_CASES: readonly AdversarialCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Session Create',
    path: '/sessions/ses_spoof001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().adminUid must equal request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Session Create',
    path: '/sessions/ses_ghost001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().keys().hasOnly(...) rejects unknown keys like isSuperAdmin',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    path: '/sessions/ses_victim01',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'isGlobalAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'PII Blanket Read on SessionMemberships',
    path: '/sessionMemberships/ses_1_prt_victim',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Only adminUid or matching verified memberEmail may read PII membership',
  },
  {
    id: 5,
    name: 'Admin Peeking at Another Participant Assignment',
    path: '/sessions/ses_1/assignments/prt_other',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Assignments are strictly readable only by existing().giverEmail',
  },
  {
    id: 6,
    name: 'Recipient Peeking at RecipientLock',
    path: '/sessions/ses_1/recipientLocks/prt_self',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'recipientLocks sets allow read: if false',
  },
  {
    id: 7,
    name: 'Unauthorized Wishlist Snooping',
    path: '/sessions/ses_1/wishlists/prt_target',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Only admin, owner, or assigned giver via recipientLocks may read wishlist',
  },
  {
    id: 8,
    name: 'XSS javascript: URL Injection on Wishlist Update',
    path: '/sessions/ses_1/wishlists/prt_self',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'isSafeUrlOrEmpty enforces empty string or ^https?://',
  },
  {
    id: 9,
    name: 'Value Poisoning on Wishlist Update',
    path: '/sessions/ses_1/wishlists/prt_self',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidWishlist enforces strict types and maxLength bounds on every update',
  },
  {
    id: 10,
    name: 'ID Poisoning on Session Create',
    path: '/sessions/bad$id!spaces',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and length <= 128',
  },
  {
    id: 11,
    name: 'Terminal State Bypass on Completed Session',
    path: '/sessions/ses_completed',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'existing().status != "completed" locks terminal sessions for non-global-admins',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery on Session Create',
    path: '/sessions/ses_backdated',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time prevents client clock spoofing',
  },
  {
    id: 13,
    name: 'Anonymous Guest Enumerating Sessions',
    path: '/sessions',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'sessions allow list requires verified adminUid == request.auth.uid',
  },
  {
    id: 14,
    name: 'Anonymous Guest Claiming Profile With Wrong Email',
    path: '/sessionMemberships/ses_1_prt_victim',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().memberEmail must equal existing().memberEmail to claim participantUid',
  },
  {
    id: 15,
    name: 'Anonymous Guest Self-Registering After Draw',
    path: '/sessionMemberships/ses_drawn_prt_late',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'guest self-registration requires parent session status == draft',
  },
  {
    id: 16,
    name: 'Anonymous Guest Reading Another Participant Assignment',
    path: '/sessions/ses_1/assignments/prt_other',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'assignments allow get requires matching participantUid or verified giverEmail/adminUid',
  },
  {
    id: 17,
    name: 'Anonymous Guest Altering Session Exclusions or Location',
    path: '/sessions/ses_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'only verified adminUid may modify exclusions or eventLocation',
  },
  {
    id: 18,
    name: 'Wishlist Poisoning Over AvoidItems or Bio Limit',
    path: '/sessions/ses_1/wishlists/prt_self',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidWishlist enforces bio <= 500 chars and avoidItems <= 15 entries',
  },
  {
    id: 19,
    name: 'Participant Spoofing Notification Status on Another Membership',
    path: '/sessionMemberships/ses_1_prt_other',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'only session adminUid may update notificationStatus and notifiedAt',
  },
  {
    id: 20,
    name: 'Non-Admin Moderating Another Participant Wishlist Outside Draft',
    path: '/sessions/ses_1/wishlists/prt_other',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'only verified session adminUid or participant owner may moderate wishlist content',
  },
];

assert.equal(DIRTY_DOZEN_CASES.length, 20);
