import { createAsyncThunk } from '@reduxjs/toolkit';
import { getErrorMessage } from '../../../shared/lib';
import { sessionEnded } from '../../../shared/model/sessionEnded';
import type { XApp, XAppStatus } from '../../../shared/types';

interface XAppQuery {
  status?: XAppStatus;
  search: string;
}

interface RequestState {
  auth: { token: string | null };
  xapps: { list: { currentRequestId: string | null } };
}

export function xAppQueryKey({ status, search }: XAppQuery) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return params.toString();
}

export const fetchXApps = createAsyncThunk<
  XApp[],
  XAppQuery,
  { state: RequestState; rejectValue: string }
>(
  'xapps/fetchXApps',
  async (filters, { getState, dispatch, requestId, signal, rejectWithValue }) => {
    const { token } = getState().auth;
    const query = xAppQueryKey(filters);
    const response = await fetch(query ? `/api/xapps?${query}` : '/api/xapps', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal,
    });

    if (!response.ok) {
      const state = getState();
      if (
        response.status === 401 &&
        !signal.aborted &&
        state.auth.token === token &&
        state.xapps.list.currentRequestId === requestId
      ) {
        dispatch(sessionEnded());
      }
      const data = await response.json().catch(() => undefined);
      return rejectWithValue(getErrorMessage({ status: response.status, data }));
    }
    return response.json();
  },
);
