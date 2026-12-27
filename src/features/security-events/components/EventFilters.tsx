import { memo } from 'react';
import { capitalize, humanize } from '../../../shared/lib';
import { EVENT_SOURCES, EVENT_TYPES, SEVERITIES } from '../../../shared/types';
import { Button } from '../../../shared/ui';
import type { EventLogFilters } from '../model/eventLog';

interface Props {
  filters: EventLogFilters;
  canReset: boolean;
  onSearch: (value: string) => void;
  onChange: (patch: Partial<Omit<EventLogFilters, 'search'>>) => void;
  onReset: () => void;
}

export const EventFilters = memo(function EventFilters({
  filters,
  canReset,
  onSearch,
  onChange,
  onReset,
}: Props) {
  return (
    <div className="toolbar">
      <input
        className="input toolbar-search"
        type="search"
        placeholder="Search message, IP, xApp or ID…"
        aria-label="Search events"
        value={filters.search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <select
        className="select"
        aria-label="Filter by type"
        value={filters.type}
        onChange={(e) => onChange({ type: e.target.value as EventLogFilters['type'] })}
      >
        <option value="all">All types</option>
        {EVENT_TYPES.map((t) => (
          <option key={t} value={t}>
            {humanize(t)}
          </option>
        ))}
      </select>
      <select
        className="select"
        aria-label="Filter by severity"
        value={filters.severity}
        onChange={(e) => onChange({ severity: e.target.value as EventLogFilters['severity'] })}
      >
        <option value="all">All severities</option>
        {SEVERITIES.map((s) => (
          <option key={s} value={s}>
            {capitalize(s)}
          </option>
        ))}
      </select>
      <select
        className="select"
        aria-label="Filter by interface"
        value={filters.source}
        onChange={(e) => onChange({ source: e.target.value as EventLogFilters['source'] })}
      >
        <option value="all">All interfaces</option>
        {EVENT_SOURCES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {canReset && (
        <Button variant="ghost" onClick={onReset}>
          Reset
        </Button>
      )}
    </div>
  );
});
