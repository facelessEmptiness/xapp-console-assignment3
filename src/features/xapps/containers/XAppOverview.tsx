import { Card } from '../../../shared/ui';
import { XAppInfo } from '../components/XAppInfo';
import { useXAppDetails } from '../hooks/useXAppDetails';

export default function XAppOverview() {
  const xapp = useXAppDetails();
  if (!xapp) return null;

  return (
    <Card title="Overview">
      <XAppInfo xapp={xapp} />
    </Card>
  );
}
