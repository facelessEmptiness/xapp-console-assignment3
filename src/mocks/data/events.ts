import {
  EVENT_SOURCES,
  type EventSource,
  type EventType,
  type SecurityEvent,
  type Severity,
} from '../../shared/types';
import { HOUR, mulberry32, pick } from './prng';
import { xapps } from './xapps';

export type MockSecurityEvent = SecurityEvent;

const rand = mulberry32(7);
const now = Date.now();

/** Seed window: 7 days, about 5000 events */
const WINDOW_HOURS = 7 * 24;

// Events per hour for each type: enough to make the charts interesting
const RATES: Record<EventType, number> = {
  auth_failure: 13,
  unauthorized_call: 9,
  anomaly: 4,
  access_revoked: 0.4,
};
const SEVERITY_BY_TYPE: Record<EventType, Severity[]> = {
  auth_failure: ['low', 'medium', 'medium', 'high'],
  unauthorized_call: ['medium', 'high', 'high'],
  anomaly: ['low', 'medium', 'high', 'critical'],
  access_revoked: ['critical'],
};

const MESSAGES: Record<EventType, string[]> = {
  auth_failure: [
    'mTLS handshake failed: certificate expired',
    'mTLS handshake failed: unknown client certificate',
    'OAuth2 token rejected: invalid signature',
    'OAuth2 token rejected: token expired',
    'OAuth2 token rejected: scope not granted',
  ],
  unauthorized_call: [
    'Call denied: missing permission',
    'Subscription request outside granted RAN functions',
    'Write attempt with a read-only grant',
    'Request to a resource owned by another xApp',
  ],
  anomaly: [
    'Request rate 5x above baseline',
    'Unusual payload size',
    'Calls outside the usual time window',
    'Burst of failed requests after a successful login',
  ],
  access_revoked: ['Access revoked by administrator', 'Access revoked by policy engine'],
};

let seq = 0;
const nextId = () => `evt-${++seq}`;

const randomIp = (r: () => number) =>
  `10.${Math.floor(r() * 4)}.${Math.floor(r() * 256)}.${1 + Math.floor(r() * 254)}`;

function makeEvent(
  r: () => number,
  type: EventType,
  xappId: string,
  severity: Severity,
  timestamp: string,
): MockSecurityEvent {
  const source: EventSource = pick(r, EVENT_SOURCES);
  return {
    id: nextId(),
    type,
    severity,
    xappId,
    source,
    message: `${source}: ${pick(r, MESSAGES[type])}`,
    ip: randomIp(r),
    timestamp,
  };
}

function generate(): MockSecurityEvent[] {
  const list: MockSecurityEvent[] = [];
  for (let h = 0; h < WINDOW_HOURS; h++) {
    // A daily afternoon burst makes the timeline less flat
    const hourOfDay = h % 24;
    const burst = hourOfDay >= 14 && hourOfDay <= 16 ? 2.5 : 1;
    for (const type of Object.keys(RATES) as EventType[]) {
      const count = Math.floor(RATES[type] * burst * (0.5 + rand()));
      for (let i = 0; i < count; i++) {
        const timestamp = new Date(
          now - (WINDOW_HOURS - h) * HOUR + Math.floor(rand() * HOUR),
        ).toISOString();
        list.push(
          makeEvent(
            rand,
            type,
            pick(rand, xapps).id,
            pick(rand, SEVERITY_BY_TYPE[type]),
            timestamp,
          ),
        );
      }
    }
  }
  return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/** Mutable in-memory store, newest first */
export const events: MockSecurityEvent[] = generate();

export function addEvent(
  type: EventType,
  xappId: string,
  severity: Severity = pick(Math.random, SEVERITY_BY_TYPE[type]),
) {
  const event = makeEvent(Math.random, type, xappId, severity, new Date().toISOString());
  events.unshift(event);
  return event;
}

export const eventsSince = (from: number) => events.filter((e) => Date.parse(e.timestamp) >= from);
