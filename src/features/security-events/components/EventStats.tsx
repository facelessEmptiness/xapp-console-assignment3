import { memo, useMemo } from 'react';
import { capitalize, formatNumber } from '../../../shared/lib';
import { SEVERITIES } from '../../../shared/types';
import type { SecurityEvent, Severity, XApp } from '../../../shared/types';

interface Props {
  events: SecurityEvent[];
  xapps: XApp[];
}

// Memoized component, aggregates computed in a single pass only when the inputs change.
export const EventStats = memo(function EventStats({ events, xapps }: Props) {
  const { bySeverity, byXApp } = useMemo(() => {
    const bySeverity = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<
      Severity,
      number
    >;
    const perXApp = new Map<string, number>();
    for (const e of events) {
      bySeverity[e.severity] += 1;
      perXApp.set(e.xappId, (perXApp.get(e.xappId) ?? 0) + 1);
    }
    const byXApp = xapps
      .map((x) => ({ id: x.id, name: x.name, count: perXApp.get(x.id) ?? 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    return { bySeverity, byXApp };
  }, [events, xapps]);

  return (
    <div className="grid grid-2">
      <div className="event-stats">
        <h3 className="event-stats-title">By severity</h3>
        <ul className="event-stats-list">
          {SEVERITIES.map((s) => (
            <li key={s}>
              <span className={`badge badge-${s}`}>{capitalize(s)}</span>
              <strong>{formatNumber(bySeverity[s])}</strong>
            </li>
          ))}
        </ul>
      </div>
      <div className="event-stats">
        <h3 className="event-stats-title">Top xApps</h3>
        <ul className="event-stats-list">
          {byXApp.map((x) => (
            <li key={x.id}>
              <span>{x.name}</span>
              <strong>{formatNumber(x.count)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
});
