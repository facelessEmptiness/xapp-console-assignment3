import { formatHour, formatNumber, humanize } from '../../../shared/lib';
import { EVENT_TYPES, type TimelinePoint } from '../../../shared/types';

/**
 * Table view of the same data: the accessible alternative to the chart.
 * Kept out of EventsTimelineChart.tsx so it does not pull recharts into the dashboard chunk.
 */
export function EventsTimelineTable({ points }: { points: TimelinePoint[] }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Hour</th>
            {EVENT_TYPES.map((t) => (
              <th key={t} className="num">
                {humanize(t)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.bucket}>
              <td>{formatHour(p.bucket)}</td>
              {EVENT_TYPES.map((t) => (
                <td key={t} className="num">
                  {formatNumber(p[t])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
