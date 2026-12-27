import { http, HttpResponse } from 'msw';
import { can } from '../../shared/model/access';
import {
  ALL_PERMISSIONS,
  XAPP_STATUSES,
  type Permission,
  type Role,
  type XApp,
  type XAppDetails,
  type XAppStatus,
} from '../../shared/types';
import { addEvent } from '../data/events';
import { addNotification } from '../data/notifications';
import { findXApp, xapps } from '../data/xapps';
import { API, errorResponse, maybeFail, requireUser, withDelay } from './utils';

type IdParams = { id: string };

const isPermission = (p: unknown): p is Permission =>
  typeof p === 'string' && (ALL_PERMISSIONS as readonly string[]).includes(p);

function toListItem(xapp: Required<XAppDetails>, role: Role): XApp {
  const { id, name, vendor, version, status, lastAuthAt, permissions } = xapp;
  return {
    id,
    name,
    vendor,
    version,
    status,
    lastAuthAt,
    ...(can(role, 'viewPermissions') && { permissions }),
  };
}

export const xappsHandlers = [
  http.get(`${API}/xapps`, async ({ request }) => {
    await withDelay();
    const user = requireUser(request);
    if (user instanceof Response) return user;
    const failed = maybeFail(request);
    if (failed) return failed;

    const params = new URL(request.url).searchParams;
    const status = params.get('status');
    const search = params.get('search')?.trim().toLowerCase();
    if (status && status !== 'all' && !XAPP_STATUSES.includes(status as XAppStatus)) {
      return errorResponse(400, `Unknown status "${status}"`);
    }
    const list = xapps.filter((x) => {
      if (status && status !== 'all' && x.status !== status) return false;
      return (
        !search || [x.name, x.vendor, x.id].some((field) => field.toLowerCase().includes(search))
      );
    });
    return HttpResponse.json(list.map((xapp) => toListItem(xapp, user.role)));
  }),

  http.get<IdParams>(`${API}/xapps/:id`, async ({ request, params }) => {
    await withDelay();
    const user = requireUser(request);
    if (user instanceof Response) return user;
    const failed = maybeFail(request);
    if (failed) return failed;

    const xapp = findXApp(params.id);
    if (!xapp) return errorResponse(404, `xApp ${params.id} not found`);
    const details: XAppDetails = {
      ...toListItem(xapp, user.role),
      ...(can(user.role, 'viewAuthAttempts') && { authAttempts: xapp.authAttempts }),
    };
    return HttpResponse.json(details);
  }),

  http.patch<IdParams>(`${API}/xapps/:id/permissions`, async ({ request, params }) => {
    await withDelay();
    const user = requireUser(request, 'editPermissions');
    if (user instanceof Response) return user;
    const failed = maybeFail(request);
    if (failed) return failed;

    const xapp = findXApp(params.id);
    if (!xapp) return errorResponse(404, `xApp ${params.id} not found`);
    if (xapp.status === 'revoked')
      return errorResponse(409, 'Permissions of a revoked xApp cannot be changed');

    const body = (await request.json().catch(() => null)) as { permissions?: unknown } | null;
    if (!body || !Array.isArray(body.permissions))
      return errorResponse(400, 'Body must be { permissions: string[] }');
    const invalid = body.permissions.filter((p) => !isPermission(p));
    if (invalid.length) return errorResponse(400, `Unknown permissions: ${invalid.join(', ')}`);

    // Deduplicate and keep the canonical order
    xapp.permissions = ALL_PERMISSIONS.filter((p) => (body.permissions as unknown[]).includes(p));
    return HttpResponse.json(toListItem(xapp, user.role));
  }),

  http.post<IdParams>(`${API}/xapps/:id/revoke`, async ({ request, params }) => {
    await withDelay();
    const user = requireUser(request, 'revokeAccess');
    if (user instanceof Response) return user;
    const failed = maybeFail(request);
    if (failed) return failed;

    const xapp = findXApp(params.id);
    if (!xapp) return errorResponse(404, `xApp ${params.id} not found`);
    if (xapp.status === 'revoked') return errorResponse(409, `${xapp.name} is already revoked`);

    xapp.status = 'revoked';
    xapp.permissions = [];
    // Side effects that make the dashboard and the bell change after a revoke
    addEvent('access_revoked', xapp.id, 'critical');
    addNotification('critical', `Access revoked for ${xapp.name} by ${user.name}`);
    return HttpResponse.json(toListItem(xapp, user.role));
  }),
];
