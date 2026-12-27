import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';

// Each page is a separate chunk; recharts is loaded only with the dashboard charts
const DashboardContainer = lazy(() => import('./containers/DashboardContainer'));
const EventLogContainer = lazy(() => import('./containers/EventLogContainer'));

/** Routes inside the protected layout (AppLayout provides Suspense) */
export const dashboardRoute: RouteObject = { path: 'dashboard', element: <DashboardContainer /> };

export const eventLogRoute: RouteObject = { path: 'events', element: <EventLogContainer /> };
