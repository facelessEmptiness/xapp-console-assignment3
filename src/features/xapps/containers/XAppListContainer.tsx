import { useEffect, useReducer } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../shared/hooks';
import { can } from '../../../shared/model/access';
import { Card, EmptyState, ErrorState, Spinner } from '../../../shared/ui';
import { XAppTable } from '../components/XAppTable';
import { XAppToolbar } from '../components/XAppToolbar';
import { useXAppFilters } from '../hooks/useXAppFilters';
import { fetchXApps, xAppQueryKey } from '../model/fetchXApps';
import { listClosed, selectXAppList } from '../model/xappsSlice';

export default function XAppListContainer() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const filters = useXAppFilters();
  const { serverStatus: status, serverSearch: search } = filters;
  const role = useAppSelector((state) => state.auth.role);
  const list = useAppSelector(selectXAppList);
  const [attempt, retry] = useReducer((n) => n + 1, 0);

  useEffect(() => {
    const request = dispatch(fetchXApps({ status, search }));
    return () => {
      request.abort();
      // The detail page can change permissions and status before we return.
      dispatch(listClosed());
    };
  }, [dispatch, status, search, attempt]);

  const queryKey = xAppQueryKey({ status, search });
  const current = list.queryKey === queryKey;
  let body;
  if (!current || list.status === 'idle' || list.status === 'loading')
    body = <Spinner label="Loading xApps…" />;
  else if (list.status === 'failed')
    body = (
      <ErrorState title="Could not load xApps" message={list.error ?? undefined} onRetry={retry} />
    );
  else if (list.items.length === 0)
    body = (
      <EmptyState
        message={queryKey ? 'No xApps match the current filters.' : 'No xApps registered.'}
      />
    );
  else
    body = (
      <XAppTable
        xapps={list.items}
        showPermissions={can(role, 'viewPermissions')}
        onOpen={(id) => navigate({ pathname: `/xapps/${id}`, search: location.search })}
      />
    );

  return (
    <>
      <div className="page-header">
        <h1>xApps</h1>
        {current && list.status === 'succeeded' && (
          <span className="muted">{list.items.length} shown</span>
        )}
      </div>
      <Card
        actions={
          <XAppToolbar
            status={filters.status}
            search={filters.search}
            canReset={filters.canReset}
            onStatusChange={filters.setStatus}
            onSearchChange={filters.setSearch}
            onReset={filters.reset}
          />
        }
      >
        {body}
      </Card>
    </>
  );
}
