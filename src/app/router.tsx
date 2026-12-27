import { createBrowserRouter, Navigate } from 'react-router-dom';
import { authPublicRoutes, authRoutes, ProtectedRoute } from '../features/auth';
import { dashboardRoute, eventLogRoute } from '../features/security-events';
import { settingsRoutes } from '../features/settings';
import { xappsRoutes } from '../features/xapps';
import { ACCESS_ROLES } from '../shared/model/access';
import { AppLayout } from './layout/AppLayout';
import { Forbidden } from './pages/Forbidden';
import { NotFound } from './pages/NotFound';

export const router = createBrowserRouter([
  ...authPublicRoutes,
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          dashboardRoute,
          {
            element: <ProtectedRoute roles={ACCESS_ROLES.viewEventLog} />,
            children: [eventLogRoute],
          },
          ...xappsRoutes,
          ...settingsRoutes,
          ...authRoutes,
          { path: 'forbidden', element: <Forbidden /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);
