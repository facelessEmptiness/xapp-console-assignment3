import { Link } from 'react-router-dom';
import { Card } from '../../shared/ui';

export function Forbidden() {
  return (
    <Card title="Access denied">
      <div className="state">
        <p>Your role does not allow you to view this page.</p>
        <Link to="/dashboard">Back to dashboard</Link>
      </div>
    </Card>
  );
}
