import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../shared/hooks';
import { getErrorMessage } from '../../../shared/lib';
import { can } from '../../../shared/model/access';
import { EmptyState, ErrorState, Spinner } from '../../../shared/ui';
import { useGetXAppQuery } from '../api/xappsApi';
import { xappSelected } from '../model/xappsSlice';

export default function XAppDetailsContainer() {
  const { id = '' } = useParams<{ id: string }>();
  const { search } = useLocation();
  const dispatch = useAppDispatch();
  const role = useAppSelector((state) => state.auth.role);
  const { currentData, isError, error, refetch } = useGetXAppQuery(id, { skip: !id });

  useEffect(() => {
    dispatch(xappSelected(id));
    return () => {
      dispatch(xappSelected(null));
    };
  }, [dispatch, id]);

  let header;
  if (isError) {
    header =
      'status' in error && error.status === 404 ? (
        <EmptyState message="xApp not found." />
      ) : (
        <ErrorState
          title="Could not load xApp"
          message={getErrorMessage(error)}
          onRetry={refetch}
        />
      );
  } else if (!currentData) {
    header = <Spinner label="Loading xApp…" />;
  } else {
    header = (
      <>
        <div className="page-header">
          <h1>{currentData.name}</h1>
        </div>
        <nav className="xapp-tabs" aria-label="xApp details">
          <NavLink to={{ pathname: 'overview', search }}>Overview</NavLink>
          {can(role, 'viewPermissions') && (
            <NavLink to={{ pathname: 'permissions', search }}>Permissions</NavLink>
          )}
          {can(role, 'viewAuthAttempts') && (
            <NavLink to={{ pathname: 'auth-attempts', search }}>Authentication attempts</NavLink>
          )}
        </nav>
      </>
    );
  }

  return (
    <>
      <Link to={{ pathname: '/xapps', search }} className="back-link">
        ← All xApps
      </Link>
      {header}
      <Outlet key={id} context={isError ? undefined : currentData} />
    </>
  );
}
