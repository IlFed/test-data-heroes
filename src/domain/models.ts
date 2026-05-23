import { EvaluationDecision, DenyReason, PreferenceSource } from './types';

// ──────────────────────────────────────────────────────────────
// Database entities
// ──────────────────────────────────────────────────────────────

export interface DefaultPreference {
  id: string;
  notification_type: string;
  channel: string;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface UserPreference {
  id: string;
  user_id: string;
  notification_type: string;
  channel: string;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface QuietHours {
  id: string;
  user_id: string;
  start_time: string; // HH:mm:ss
  end_time: string;   // HH:mm:ss
  timezone: string;
  created_at: Date;
  updated_at: Date;
}

export interface GlobalPolicy {
  id: string;
  notification_type: string;
  channel: string;
  region: string;
  reason: string | null;
  created_at: Date;
  updated_at: Date;
}

// ──────────────────────────────────────────────────────────────
// API DTOs
// ──────────────────────────────────────────────────────────────

/** Single preference item in the merged view */
export interface PreferenceView {
  notificationType: string;
  channel: string;
  enabled: boolean;
  source: PreferenceSource;
}

/** Response for GET /users/:id/preferences */
export interface UserPreferencesResponse {
  userId: string;
  preferences: PreferenceView[];
  quietHours: {
    startTime: string;
    endTime: string;
    timezone: string;
  } | null;
}

/** Single preference change in a POST request */
export interface PreferenceChange {
  notificationType: string;
  channel: string;
  enabled: boolean;
}

/** Quiet hours settings in a POST request */
export interface QuietHoursInput {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  timezone: string;
}

/** Body for POST /users/:id/preferences */
export interface UpdatePreferencesRequest {
  preferences?: PreferenceChange[];
  quietHours?: QuietHoursInput | null;
}

/** Body for POST /evaluate */
export interface EvaluationRequest {
  userId: string;
  notificationType: string;
  channel: string;
  region: string;
  datetime: string; // ISO 8601
}

/** Response for POST /evaluate */
export interface EvaluationResult {
  decision: EvaluationDecision;
  reason?: DenyReason | string;
}
