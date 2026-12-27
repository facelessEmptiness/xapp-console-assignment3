import { useCallback, useMemo, useState } from 'react';
import { useUrlFilters } from '../../../shared/hooks';
import { formatNumber, getErrorMessage, humanize } from '../../../shared/lib';
import type { SecurityEvent, XApp } from '../../../shared/types';
import { Card, EmptyState, ErrorState, Spinner } from '../../../shared/ui';
import { useGetEventsQuery, useGetEventXAppsQuery } from '../api/eventsApi';
import { EventFilters } from '../components/EventFilters';
import { EventLogTable } from '../components/EventLogTable';
import { EventStats } from '../components/EventStats';
import { RelativeTime } from '../components/RelativeTime';
import {
  DEFAULT_FILTERS,
  initialDirection,
  readEventQuery,
  SEVERITY_RANK,
  writeEventQuery,
} from '../model/eventLog';
import type { SortKey } from '../model/eventLog';

const EMPTY_EVENTS: SecurityEvent[] = [];
const EMPTY_XAPPS: XApp[] = [];

export default function EventLogContainer() {
  const events = useGetEventsQuery();
  const xapps = useGetEventXAppsQuery();

  const { filters, input, setSearch, commit } = useUrlFilters(readEventQuery, writeEventQuery);
  const { search, type, severity, source, sort, dir } = filters;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const xappList = xapps.data ?? EMPTY_XAPPS;
  const all = events.data ?? EMPTY_EVENTS;

  const xappNames = useMemo(() => new Map(xappList.map((x) => [x.id, x.name])), [xappList]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return all.filter((e) => {
      if (type !== 'all' && e.type !== type) return false;
      if (severity !== 'all' && e.severity !== severity) return false;
      if (source !== 'all' && e.source !== source) return false;
      if (!term) return true;
      const name = xappNames.get(e.xappId) ?? '';
      return (
        e.message.toLowerCase().includes(term) ||
        e.ip.includes(term) ||
        e.id.toLowerCase().includes(term) ||
        e.xappId.toLowerCase().includes(term) ||
        name.toLowerCase().includes(term)
      );
    });
  }, [all, xappNames, search, type, severity, source]);

  const sorted = useMemo(() => {
    const sign = dir === 'asc' ? 1 : -1;
    let compare: (a: SecurityEvent, b: SecurityEvent) => number;
    if (sort === 'timestamp') {
      // parse each timestamp once instead of twice per comparison
      const time = new Map(filtered.map((e) => [e.id, Date.parse(e.timestamp)]));
      compare = (a, b) => time.get(a.id)! - time.get(b.id)!;
    } else if (sort === 'severity')
      compare = (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    else if (sort === 'type') compare = (a, b) => a.type.localeCompare(b.type);
    else if (sort === 'source') compare = (a, b) => a.source.localeCompare(b.source);
    else {
      const name = (e: SecurityEvent) => xappNames.get(e.xappId) ?? e.xappId;
      compare = (a, b) => name(a).localeCompare(name(b));
    }
    return [...filtered].sort((a, b) => sign * compare(a, b));
  }, [filtered, sort, dir, xappNames]);

  const selected = useMemo(
    () => (selectedId === null ? undefined : filtered.find((e) => e.id === selectedId)),
    [filtered, selectedId],
  );
  if (selectedId !== null && !selected) setSelectedId(null);
  const isFiltered = search !== '' || type !== 'all' || severity !== 'all' || source !== 'all';

  const handleSort = useCallback(
    (key: SortKey) => {
      const nextDir = sort === key ? (dir === 'asc' ? 'desc' : 'asc') : initialDirection(key);
      commit({ sort: key, dir: nextDir });
    },
    [commit, sort, dir],
  );
  const handleSelect = useCallback(
    (id: string) => setSelectedId((prev) => (prev === id ? null : id)),
    [],
  );
  const handleReset = useCallback(() => commit(DEFAULT_FILTERS), [commit]);

  const form = useMemo(
    () => ({ search: input, type, severity, source }),
    [input, type, severity, source],
  );

  let body;
  if (events.isError)
    body = (
      <ErrorState
        title="Could not load events"
        message={getErrorMessage(events.error)}
        onRetry={events.refetch}
      />
    );
  else if (events.isLoading || !events.data) body = <Spinner label="Loading events…" />;
  else if (sorted.length === 0)
    body = (
      <EmptyState
        message={isFiltered ? 'No events match the current filters.' : 'No events recorded.'}
      />
    );
  else
    body = (
      <EventLogTable
        events={sorted}
        xappNames={xappNames}
        selectedId={selectedId}
        sortKey={sort}
        sortDir={dir}
        onSort={handleSort}
        onSelect={handleSelect}
      />
    );

  return (
    <>
      <div className="page-header">
        <h1>Event log</h1>
        {events.data && (
          <span className="muted">
            {formatNumber(sorted.length)} of {formatNumber(all.length)} shown
          </span>
        )}
      </div>
      {events.data && (
        <Card title="Matching events">
          <EventStats events={filtered} xapps={xappList} />
        </Card>
      )}
      {selected && (
        <Card title="Selected event">
          <dl className="details-list">
            <dt>ID</dt>
            <dd className="mono">{selected.id}</dd>
            <dt>Type</dt>
            <dd>{humanize(selected.type)}</dd>
            <dt>xApp</dt>
            <dd>{xappNames.get(selected.xappId) ?? selected.xappId}</dd>
            <dt>Message</dt>
            <dd>{selected.message}</dd>
            <dt>Observed</dt>
            <dd>
              <RelativeTime iso={selected.timestamp} />
            </dd>
          </dl>
        </Card>
      )}
      <Card
        actions={
          <EventFilters
            filters={form}
            canReset={isFiltered || input !== ''}
            onSearch={setSearch}
            onChange={commit}
            onReset={handleReset}
          />
        }
      >
        {body}
      </Card>
    </>
  );
}
