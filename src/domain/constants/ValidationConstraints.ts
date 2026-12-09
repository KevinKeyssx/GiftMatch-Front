export const VALIDATION_LIMITS = {
  ID_MIN: 4,
  ID_MAX: 64,
  MEMBERSHIP_ID_MIN: 6,
  MEMBERSHIP_ID_MAX: 128,
  UID_MAX: 128,
  SESSION_TITLE_MIN: 2,
  SESSION_TITLE_MAX: 100,
  SESSION_DESCRIPTION_MAX: 500,
  EVENT_DATE_LEN: 10,
  NAME_MIN: 1,
  NAME_MAX: 100,
  EMAIL_MIN: 5,
  EMAIL_MAX: 160,
  GIFT_TITLE_MAX: 140,
  GIFT_DESCRIPTION_MAX: 600,
  PURCHASE_URL_MAX: 500,
  SIZE_OR_NOTES_MAX: 240,
  REMINDER_SUBJECT_MIN: 2,
  REMINDER_SUBJECT_MAX: 160,
  REMINDER_MESSAGE_MIN: 5,
  REMINDER_MESSAGE_MAX: 1200,
  MAX_BUDGET_MIN: 1,
  MAX_BUDGET_MAX: 10_000_000,
  MAX_PARTICIPANTS: 50,
  MIN_PARTICIPANTS_FOR_DRAW: 3,
  MAX_GIFT_IDEAS: 10,
  MAX_GIFT_IMAGES_PER_IDEA: 3,
  GIFT_IMAGE_URL_MAX: 160,
  REMINDER_DAYS_MIN: 1,
  REMINDER_DAYS_MAX: 30,
  JOIN_CODE_LENGTH: 6,
  CLAIM_PIN_LENGTH: 4,
  BIO_MAX: 500,
  AVOID_ITEMS_MAX: 15,
  AVOID_ITEM_MAX: 80,
  EVENT_TIME_LEN: 5,
  EVENT_LOCATION_MAX: 300,
  MAX_EXCLUSIONS: 100,
} as const;

export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const VALIDATION_PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE: /^\d{4}-\d{2}-\d{2}$/,
  TIME_24H: /^([01]\d|2[0-3]):[0-5]\d$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  GIFT_IMAGE_URL: /^\/api\/uploads\/gift-image\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/,
  JOIN_CODE: /^[A-HJ-NP-Z2-9]{6}$/,
  CLAIM_PIN: /^[0-9]{4}$/,
} as const;

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'MXN', 'COP', 'ARS', 'CLP', 'PEN'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const BUDGET_MODES = ['auto', 'custom'] as const;
export type BudgetMode = (typeof BUDGET_MODES)[number];

export const BUDGET_TIERS = ['casual', 'standard', 'premium'] as const;
export type BudgetTier = (typeof BUDGET_TIERS)[number];

export const SESSION_STATUSES = ['draft', 'drawn', 'completed'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const MEMBER_ROLES = ['admin', 'participant'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const REMINDER_TYPES = ['draw_ready', 'wishlist_nudge', 'event_countdown', 'custom'] as const;
export type ReminderType = (typeof REMINDER_TYPES)[number];

export const REMINDER_STATUSES = ['scheduled', 'sent', 'failed'] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

export const REMINDER_SCOPES = ['all_participants', 'missing_wishlist'] as const;
export type ReminderScope = (typeof REMINDER_SCOPES)[number];

export const DELIVERY_MODES = ['pending', 'resend', 'smtp', 'preview_only'] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

export const NOTIFICATION_STATUSES = [ 'pending', 'sent', 'preview_only' ] as const;
export type NotificationStatus = ( typeof NOTIFICATION_STATUSES )[ number ];
