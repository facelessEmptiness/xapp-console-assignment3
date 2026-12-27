import { baseApi } from '../../../shared/api/baseApi';
import type { Permission, XApp, XAppDetails } from '../../../shared/types';

export interface UpdatePermissionsRequest {
  id: string;
  permissions: Permission[];
}

export const xappsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getXApp: build.query<XAppDetails, string>({
      query: (id) => `/xapps/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'XApp', id }],
    }),
    updatePermissions: build.mutation<XApp, UpdatePermissionsRequest>({
      query: ({ id, permissions }) => ({
        url: `/xapps/${encodeURIComponent(id)}/permissions`,
        method: 'PATCH',
        body: { permissions },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'XApp', id },
        { type: 'XApp', id: 'LIST' },
      ],
    }),
    // Revoking creates a security event and a notification on the server,
    // so the dashboard and the bell refetch as well
    revokeXApp: build.mutation<XApp, string>({
      query: (id) => ({ url: `/xapps/${encodeURIComponent(id)}/revoke`, method: 'POST' }),
      invalidatesTags: ['XApp', 'SecurityEvent', 'Notification'],
    }),
  }),
});

export const { useGetXAppQuery, useUpdatePermissionsMutation, useRevokeXAppMutation } = xappsApi;
