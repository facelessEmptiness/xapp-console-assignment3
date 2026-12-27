import { memo, useCallback } from 'react';
import { List } from 'react-window';
import type { RowComponentProps } from 'react-window';
import type { SecurityEvent } from '../../../shared/types';
import type { SortDir, SortKey } from '../model/eventLog';
import { EventRow } from './EventRow';

interface Props {
  events: SecurityEvent[];
  xappNames: Map<string, string>;
  selectedId: string | null;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  onSelect: (id: string) => void;
}

interface Column {
  key: SortKey | null;
  label: string;
}

const COLUMNS: Column[] = [
  { key: 'timestamp', label: 'Time' },
  { key: 'severity', label: 'Severity' },
  { key: 'type', label: 'Type' },
  { key: 'xapp', label: 'xApp' },
  { key: 'source', label: 'Interface' },
  { key: null, label: 'Message' },
  { key: null, label: 'IP' },
];

// Fixed row height in px; must match `.event-row` in styles.css.
const ROW_HEIGHT = 56;

interface RowProps {
  events: SecurityEvent[];
  xappNames: Map<string, string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

// Thin positioning wrapper rendered by react-window; the memoized EventRow does the real work.
function VirtualRow({
  index,
  style,
  events,
  xappNames,
  selectedId,
  onSelect,
}: RowComponentProps<RowProps>) {
  const event = events[index];
  return (
    <div style={style} role="presentation">
      <EventRow
        event={event}
        xappName={xappNames.get(event.xappId) ?? event.xappId}
        selected={event.id === selectedId}
        onSelect={onSelect}
      />
    </div>
  );
}

const HeaderCell = memo(function HeaderCell({
  column,
  sortKey,
  sortDir,
  onSort,
}: {
  column: Column;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
}) {
  const { key, label } = column;
  if (!key) return <div role="columnheader">{label}</div>;
  const active = sortKey === key;
  return (
    <div
      role="columnheader"
      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button type="button" className="th-sort" onClick={() => onSort(key)}>
        {label}
        {active ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
      </button>
    </div>
  );
});

/*
 * react-window renders only the visible rows (plus a small overscan)
 * inside a fixed-height scroll container. The header sits above the scrolling list,
 * so it stays in place like a sticky table header.
 */
export const EventLogTable = memo(function EventLogTable({
  events,
  xappNames,
  selectedId,
  sortKey,
  sortDir,
  onSort,
  onSelect,
}: Props) {
  const rowKey = useCallback((index: number, data: RowProps) => data.events[index].id, []);

  return (
    <div className="table-wrap">
      <div className="event-log-table table-clickable" role="table" aria-rowcount={events.length}>
        <div className="event-log-head" role="row">
          {COLUMNS.map((c) => (
            <HeaderCell
              key={c.label}
              column={c}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
            />
          ))}
        </div>
        <List
          className="event-log-body"
          role="rowgroup"
          rowComponent={VirtualRow}
          rowCount={events.length}
          rowHeight={ROW_HEIGHT}
          rowKey={rowKey}
          rowProps={{ events, xappNames, selectedId, onSelect }}
          overscanCount={5}
          defaultHeight={600}
        />
      </div>
    </div>
  );
});
