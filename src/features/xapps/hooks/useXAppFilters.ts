import { useUrlFilters } from '../../../shared/hooks';
import { XAPP_STATUSES, type XAppStatus } from '../../../shared/types';

export type XAppStatusFilter = 'all' | XAppStatus;

function readFilters(params: URLSearchParams) {
  const rawStatus = params.get('status');
  const status: XAppStatusFilter = XAPP_STATUSES.find((value) => value === rawStatus) ?? 'all';
  return { search: params.get('search') ?? '', status };
}

function writeStatus(params: URLSearchParams, { status }: ReturnType<typeof readFilters>) {
  if (status === 'all') params.delete('status');
  else params.set('status', status);
}

export function useXAppFilters() {
  const { filters, input, setSearch, commit } = useUrlFilters(readFilters, writeStatus);
  const { search, status } = filters;

  return {
    status,
    search: input,
    serverStatus: status === 'all' ? undefined : status,
    serverSearch: search.trim().toLowerCase(),
    canReset: status !== 'all' || input !== '' || search !== '',
    setStatus: (value: XAppStatusFilter) => commit({ status: value }),
    setSearch,
    reset: () => commit({ search: '', status: 'all' }),
  } as const;
}
