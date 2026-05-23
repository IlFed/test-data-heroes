// ──────────────────────────────────────────────────────────────
// Domain Types — strongly typed string literals for core concepts
// ──────────────────────────────────────────────────────────────

/**
 * Notification type categories.
 * Types starting with 'transactional' bypass quiet hours.
 */
export type NotificationType =
  | 'transactional'
  | 'marketing'
  | 'system'
  | 'social';

/** Delivery channels */
export type Channel =
  | 'email'
  | 'sms'
  | 'push'
  | 'messenger';

/** Geographic regions for global policy enforcement */
export type Region =
  | 'EU'
  | 'US'
  | 'RU'
  | 'APAC';

/** Evaluation outcome */
export type EvaluationDecision = 'allow' | 'deny';

/** Possible deny reasons, ordered by evaluation priority */
export type DenyReason =
  | 'blocked_by_global_policy'
  | 'blocked_by_quiet_hours'
  | 'disabled_by_user_preference'
  | 'disabled_by_default';

/** Source of a preference value in the merged view */
export type PreferenceSource = 'default' | 'user';

// ──────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────

export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  'transactional',
  'marketing',
  'system',
  'social',
] as const;

export const CHANNELS: readonly Channel[] = [
  'email',
  'sms',
  'push',
  'messenger',
] as const;

export const REGIONS: readonly Region[] = [
  'EU',
  'US',
  'RU',
  'APAC',
] as const;

/**
 * Checks whether a notification type is transactional.
 * Transactional notifications bypass quiet hours.
 */
export function isTransactional(notificationType: string): boolean {
  return notificationType === 'transactional' || notificationType.startsWith('transactional_');
}
