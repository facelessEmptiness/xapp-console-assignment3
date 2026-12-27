import type { Role } from '../types';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrator',
  manager: 'Manager',
  user: 'Regular User',
};

// Console access is independent of the O-RAN permissions assigned to an xApp.
export const ACCESS_ROLES = {
  viewEventLog: ['admin', 'manager'],
  viewAuthAttempts: ['admin', 'manager'],
  viewPermissions: ['admin', 'manager'],
  editPermissions: ['admin'],
  revokeAccess: ['admin'],
} as const satisfies Record<string, readonly Role[]>;

export type AccessAction = keyof typeof ACCESS_ROLES;

export function can(role: Role | null | undefined, action: AccessAction): boolean {
  const allowed: readonly Role[] = ACCESS_ROLES[action];
  return role != null && allowed.includes(role);
}
