import {
  EVENT_SOURCES,
  EVENT_TYPES,
  SEVERITIES,
  type EventSource,
  type EventType,
  type Severity,
} from '../../../shared/types';

const SORT_KEYS = ['timestamp', 'severity', 'type', 'xapp', 'source'] as const;
const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = (typeof SORT_DIRECTIONS)[number];

export interface EventLogFilters {
  search: string;
  type: EventType | 'all';
  severity: Severity | 'all';
  source: EventSource | 'all';
}

export const DEFAULT_FILTERS: EventLogFilters = {
  search: '',
  type: 'all',
  severity: 'all',
  source: 'all',
};

export const SEVERITY_RANK: Record<Severity, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

interface EventLogQuery extends EventLogFilters {
  sort: SortKey;
  dir: SortDir;
}

export function initialDirection(key: SortKey): SortDir {
  return key === 'timestamp' || key === 'severity' ? 'desc' : 'asc';
}

export function readEventQuery(params: URLSearchParams): EventLogQuery {
  const sort = SORT_KEYS.find((key) => key === params.get('sort')) ?? 'timestamp';
  return {
    search: params.get('search') ?? '',
    type: EVENT_TYPES.find((type) => type === params.get('type')) ?? 'all',
    severity: SEVERITIES.find((severity) => severity === params.get('severity')) ?? 'all',
    source: EVENT_SOURCES.find((source) => source === params.get('source')) ?? 'all',
    sort,
    dir: SORT_DIRECTIONS.find((dir) => dir === params.get('dir')) ?? initialDirection(sort),
  };
}

export function writeEventQuery(params: URLSearchParams, query: EventLogQuery) {
  for (const field of ['type', 'severity', 'source'] as const) {
    if (query[field] === 'all') params.delete(field);
    else params.set(field, query[field]);
  }
  if (query.sort === 'timestamp' && query.dir === 'desc') {
    params.delete('sort');
    params.delete('dir');
  } else {
    params.set('sort', query.sort);
    params.set('dir', query.dir);
  }
}
