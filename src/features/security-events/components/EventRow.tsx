import { memo } from 'react';
import { capitalize, humanize } from '../../../shared/lib';
import type { SecurityEvent } from '../../../shared/types';
import { RelativeTime } from './RelativeTime';

interface Props {
  event: SecurityEvent;
  xappName: string;
  selected: boolean;
  onSelect: (id: string) => void;
}

// Shared formatter instead of a new Intl.DateTimeFormat per row per render.
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/*
 * Memoized row: props are primitives, the event object (stable in the RTK Query cache)
 * and the stable onSelect callback, so a click re-renders only the old and the new selected row.
 */
export const EventRow = memo(function EventRow({ event, xappName, selected, onSelect }: Props) {
  return (
    <div
      role="row"
      tabIndex={0}
      aria-selected={selected}
      className={selected ? 'event-row row-selected' : 'event-row'}
      onClick={() => onSelect(event.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(event.id);
      }}
    >
      <div role="cell">
        {dateFormatter.format(new Date(event.timestamp))}
        <div className="muted small">
          <RelativeTime iso={event.timestamp} />
        </div>
      </div>
      <div role="cell">
        <span className={`badge badge-${event.severity}`}>{capitalize(event.severity)}</span>
      </div>
      <div role="cell">{humanize(event.type)}</div>
      <div role="cell">
        {xappName}
        <div className="muted small">{event.xappId}</div>
      </div>
      <div role="cell">{event.source}</div>
      <div role="cell" className="event-message" title={event.message}>
        {event.message}
      </div>
      <div role="cell" className="mono">
        {event.ip}
      </div>
    </div>
  );
});
