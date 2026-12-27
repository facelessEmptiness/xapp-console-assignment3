import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { sessionEnded } from '../../../shared/model/sessionEnded';
import type { XApp } from '../../../shared/types';
import { fetchXApps, xAppQueryKey } from './fetchXApps';

export interface XAppsState {
  selectedId: string | null;
  list: {
    items: XApp[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    queryKey: string | null;
    currentRequestId: string | null;
  };
}

const initialState: XAppsState = {
  selectedId: null,
  list: { items: [], status: 'idle', error: null, queryKey: null, currentRequestId: null },
};

const xappsSlice = createSlice({
  name: 'xapps',
  initialState,
  reducers: {
    listClosed(state) {
      state.list = initialState.list;
    },
    xappSelected(state, action: PayloadAction<string | null>) {
      state.selectedId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sessionEnded, () => initialState)
      .addCase(fetchXApps.pending, (state, { meta }) => {
        state.list = {
          ...initialState.list,
          status: 'loading',
          queryKey: xAppQueryKey(meta.arg),
          currentRequestId: meta.requestId,
        };
      })
      .addCase(fetchXApps.fulfilled, ({ list }, { meta, payload }) => {
        if (list.currentRequestId !== meta.requestId) return;
        list.currentRequestId = null;
        list.status = 'succeeded';
        list.items = payload;
      })
      .addCase(fetchXApps.rejected, (state, { meta, payload, error }) => {
        if (state.list.currentRequestId !== meta.requestId) return;
        if (meta.aborted) {
          state.list = initialState.list;
          return;
        }
        state.list.currentRequestId = null;
        state.list.status = 'failed';
        state.list.error = payload ?? error.message ?? 'Could not load xApps.';
      });
  },
  selectors: {
    selectXAppList: (state) => state.list,
    selectSelectedXAppId: (state) => state.selectedId,
  },
});

export const { listClosed, xappSelected } = xappsSlice.actions;
export const { selectXAppList, selectSelectedXAppId } = xappsSlice.selectors;
export const xappsReducer = xappsSlice.reducer;
