import { lazy } from 'react';
import { Navigate, useLocation, type RouteObject } from 'react-router-dom';
import { ProtectedRoute } from '../auth';
import { ACCESS_ROLES } from '../../shared/model/access';

const XAppListContainer = lazy(() => import('./containers/XAppListContainer'));
const XAppDetailsContainer = lazy(() => import('./containers/XAppDetailsContainer'));
const XAppOverview = lazy(() => import('./containers/XAppOverview'));
const XAppPermissions = lazy(() => import('./containers/XAppPermissions'));
const XAppAuthAttempts = lazy(() => import('./containers/XAppAuthAttempts'));

function OverviewRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: 'overview', search }} replace />;
}

/** Routes inside the protected layout (AppLayout provides Suspense) */
export const xappsRoutes: RouteObject[] = [
  { path: 'xapps', element: <XAppListContainer /> },
  {
    path: 'xapps/:id',
    element: <XAppDetailsContainer />,
    children: [
      { index: true, element: <OverviewRedirect /> },
      { path: 'overview', element: <XAppOverview /> },
      {
        path: 'permissions',
        element: (
          <ProtectedRoute roles={ACCESS_ROLES.viewPermissions}>
            <XAppPermissions />
          </ProtectedRoute>
        ),
      },
      {
        path: 'auth-attempts',
        element: (
          <ProtectedRoute roles={ACCESS_ROLES.viewAuthAttempts}>
            <XAppAuthAttempts />
          </ProtectedRoute>
        ),
      },
    ],
  },
];
