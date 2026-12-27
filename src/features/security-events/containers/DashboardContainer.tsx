import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getErrorMessage } from '../../../shared/lib';
import { TIMELINE_RANGES, type TimelineRange } from '../../../shared/types';
import { Button, Card, EmptyState, ErrorState, Spinner } from '../../../shared/ui';
import { EventsTimelineTable } from '../components/EventsTimelineTable';
import { KpiTile } from '../components/KpiTile';

// recharts is the heaviest dependency: both charts share one lazy chunk, fetched only on the dashboard
const EventsTimelineChart = lazy(() =>
  import('../components/EventsTimelineChart').then((m) => ({ default: m.EventsTimelineChart })),
);
const EventsByTypeChart = lazy(() =>
  import('../components/EventsByTypeChart').then((m) => ({ default: m.EventsByTypeChart })),
);
import { RangeSwitch } from '../components/RangeSwitch';
import { useSecuritySummary } from '../hooks/useSecuritySummary';

export default function DashboardContainer() {
  const [params, setParams] = useSearchParams();
  const rawRange = params.get('range');
  const range = TIMELINE_RANGES.find((value) => value === rawRange) ?? '24h';
  const [showTable, setShowTable] = useState(false);
  const { summary, timeline, byType, isFetching, refetchAll } = useSecuritySummary(range);

  useEffect(() => {
    if (rawRange === null || rawRange === range) return;
    const next = new URLSearchParams(params);
    next.delete('range');
    setParams(next, { replace: true });
  }, [params, rawRange, range, setParams]);

  function setRange(value: TimelineRange) {
    if (range === value) return;
    const next = new URLSearchParams(params);
    next.set('range', value);
    setParams(next);
  }

  let kpis;
  if (summary.isError)
    kpis = (
      <Card>
        <ErrorState
          title="Could not load the summary"
          message={getErrorMessage(summary.error)}
          onRetry={summary.refetch}
        />
      </Card>
    );
  else if (summary.isLoading || !summary.data)
    kpis = (
      <Card>
        <Spinner label="Loading summary…" />
      </Card>
    );
  else {
    const s = summary.data;
    kpis = (
      <div className="grid grid-kpi">
        <KpiTile label="Failed auth" value={s.failedAuth24h} hint="last 24 h" />
        <KpiTile label="Blocked calls" value={s.blockedCalls24h} hint="last 24 h" />
        <KpiTile label="Anomalies" value={s.anomalies24h} hint="last 24 h" />
        <KpiTile label="Active alerts" value={s.activeAlerts} hint="unread high & critical" alert />
        <KpiTile label="Revoked xApps" value={s.revokedXApps} hint="total" />
      </div>
    );
  }

  const isEmpty = timeline.data?.every(
    (p) => p.auth_failure + p.unauthorized_call + p.anomaly + p.access_revoked === 0,
  );

  let timelineBody;
  let byTypeBody;
  if (timeline.isError) {
    const err = (
      <ErrorState
        title="Could not load the timeline"
        message={getErrorMessage(timeline.error)}
        onRetry={timeline.refetch}
      />
    );
    timelineBody = err;
    byTypeBody = err;
  } else if (timeline.isLoading || !timeline.data || !byType) {
    timelineBody = <Spinner label="Loading timeline…" />;
    byTypeBody = <Spinner label="Loading…" />;
  } else if (isEmpty) {
    timelineBody = <EmptyState message={`No security events in the last ${range}.`} />;
    byTypeBody = <EmptyState message="Nothing to break down." />;
  } else {
    timelineBody = showTable ? (
      <EventsTimelineTable points={timeline.data} />
    ) : (
      <Suspense fallback={<Spinner label="Loading chart…" />}>
        <EventsTimelineChart points={timeline.data} />
      </Suspense>
    );
    byTypeBody = (
      <Suspense fallback={<Spinner label="Loading chart…" />}>
        <EventsByTypeChart rows={byType} />
      </Suspense>
    );
  }

  return (
    <>
      <div className="page-header">
        <h1>Security dashboard</h1>
        <div className="toolbar">
          <RangeSwitch value={range} onChange={setRange} />
          <Button variant="secondary" onClick={refetchAll} disabled={isFetching}>
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </div>
      {kpis}
      <div className="grid grid-2">
        <Card
          title={`Events per hour, last ${range}`}
          actions={
            <Button
              variant="ghost"
              onClick={() => setShowTable((v) => !v)}
              disabled={!timeline.data}
            >
              {showTable ? 'Show chart' : 'Show table'}
            </Button>
          }
        >
          {timelineBody}
        </Card>
        <Card title={`Events by type, last ${range}`}>{byTypeBody}</Card>
      </div>
    </>
  );
}
