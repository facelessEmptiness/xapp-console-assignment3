import type { User } from '../../../shared/types';
import { Card } from '../../../shared/ui';
import { ROLE_LABELS } from '../../../shared/model/access';

interface Props {
  user: User;
}

const ROLE_DESCRIPTION: Record<User['role'], string> = {
  admin: 'Can view all data, edit xApp permissions and revoke xApps.',
  manager:
    'Can review security events, authentication attempts and xApp permissions. Cannot change permissions or revoke access.',
  user: 'Can view the dashboard, search xApps and open their overviews. Can manage personal settings and notifications.',
};

export function ProfileCard({ user }: Props) {
  return (
    <Card title="Profile">
      <dl className="details-list">
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Role</dt>
        <dd>
          <span className={`badge badge-role-${user.role}`}>{ROLE_LABELS[user.role]}</span>
        </dd>
        <dt>Access</dt>
        <dd>{ROLE_DESCRIPTION[user.role]}</dd>
        <dt>User ID</dt>
        <dd>
          <code>{user.id}</code>
        </dd>
      </dl>
    </Card>
  );
}
