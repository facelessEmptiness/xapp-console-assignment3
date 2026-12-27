import { useAppSelector } from '../../../shared/hooks';
import { getErrorMessage } from '../../../shared/lib';
import { can } from '../../../shared/model/access';
import { Card, EmptyState } from '../../../shared/ui';
import { useRevokeXAppMutation, useUpdatePermissionsMutation } from '../api/xappsApi';
import { PermissionEditor } from '../components/PermissionEditor';
import { RevokePanel } from '../components/RevokePanel';
import { useXAppDetails } from '../hooks/useXAppDetails';

export default function XAppPermissions() {
  const xapp = useXAppDetails();
  const role = useAppSelector((state) => state.auth.role);
  const [updatePermissions, updateState] = useUpdatePermissionsMutation();
  const [revokeXApp, revokeState] = useRevokeXAppMutation();

  if (!xapp) return null;
  if (!xapp.permissions) return <EmptyState message="Permissions unavailable." />;

  const canEdit = can(role, 'editPermissions');
  const isRevoked = xapp.status === 'revoked';
  const readOnlyReason = !canEdit
    ? 'Only administrators can change permissions.'
    : isRevoked
      ? 'This xApp is revoked; its permissions cannot be changed.'
      : undefined;

  return (
    <>
      <Card title={`Permissions (${xapp.permissions.length})`}>
        <PermissionEditor
          key={xapp.permissions.join(',')}
          permissions={xapp.permissions}
          readOnly={!canEdit || isRevoked}
          readOnlyReason={readOnlyReason}
          isSaving={updateState.isLoading}
          error={updateState.isError ? getErrorMessage(updateState.error) : undefined}
          onSave={(permissions) => void updatePermissions({ id: xapp.id, permissions })}
        />
      </Card>
      {can(role, 'revokeAccess') && !isRevoked && (
        <Card title="Revoke access">
          <RevokePanel
            xappName={xapp.name}
            isRevoking={revokeState.isLoading}
            error={revokeState.isError ? getErrorMessage(revokeState.error) : undefined}
            onRevoke={() => void revokeXApp(xapp.id)}
          />
        </Card>
      )}
    </>
  );
}
