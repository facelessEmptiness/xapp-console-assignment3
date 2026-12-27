export type Role = 'admin' | 'manager' | 'user';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export const SEVERITIES: Severity[] = ['low', 'medium', 'high', 'critical'];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type XAppStatus = 'active' | 'suspended' | 'revoked';
export const XAPP_STATUSES: XAppStatus[] = ['active', 'suspended', 'revoked'];

/** Permission names follow O-RAN Near-RT RIC interfaces */
export const ALL_PERMISSIONS = [
  'E2:subscribe',
  'E2:control',
  'E2:indication',
  'A1:policy-read',
  'A1:policy-write',
  'SDL:read',
  'SDL:write',
  'O1:config',
] as const;
export type Permission = (typeof ALL_PERMISSIONS)[number];

export interface XApp {
  id: string;
  name: string;
  vendor: string;
  version: string;
  status: XAppStatus;
  /** Omitted without permission to view. An empty array means no grants. */
  permissions?: Permission[];
  lastAuthAt: string;
}

export interface AuthAttempt {
  id: string;
  timestamp: string;
  success: boolean;
  method: 'mTLS' | 'OAuth2';
  reason?: string;
}

export interface XAppDetails extends XApp {
  /** Omitted when the caller cannot view authentication history. */
  authAttempts?: AuthAttempt[];
}

export type EventType = 'auth_failure' | 'unauthorized_call' | 'anomaly' | 'access_revoked';
export const EVENT_TYPES: EventType[] = [
  'auth_failure',
  'unauthorized_call',
  'anomaly',
  'access_revoked',
];

/** Near-RT RIC interface the event was observed on */
export type EventSource = 'E2' | 'A1' | 'O1' | 'SDL';
export const EVENT_SOURCES: EventSource[] = ['E2', 'A1', 'O1', 'SDL'];

/** One row of the security event log */
export interface SecurityEvent {
  id: string;
  type: EventType;
  severity: Severity;
  xappId: string;
  source: EventSource;
  message: string;
  ip: string;
  timestamp: string;
}

export interface SecuritySummary {
  failedAuth24h: number;
  blockedCalls24h: number;
  anomalies24h: number;
  activeAlerts: number;
  revokedXApps: number;
}

export const TIMELINE_RANGES = ['6h', '24h'] as const;
export type TimelineRange = (typeof TIMELINE_RANGES)[number];

/** One time bucket with a count per event type */
export type TimelinePoint = { bucket: string } & Record<EventType, number>;

export interface AppNotification {
  id: string;
  severity: Severity;
  message: string;
  createdAt: string;
  read: boolean;
}
