import { Card, EmptyState } from '../../../shared/ui';
import { AuthAttemptsTable } from '../components/AuthAttemptsTable';
import { useXAppDetails } from '../hooks/useXAppDetails';

export default function XAppAuthAttempts() {
  const xapp = useXAppDetails();
  if (!xapp) return null;
  if (!xapp.authAttempts) return <EmptyState message="Authentication attempts unavailable." />;

  return (
    <Card title="Authentication attempts">
      <AuthAttemptsTable attempts={xapp.authAttempts} />
    </Card>
  );
}
