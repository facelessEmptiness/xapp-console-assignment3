import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';

// The page is a separate chunk loaded on first visit
const SettingsContainer = lazy(() => import('./containers/SettingsContainer'));

/** Routes inside the protected layout (AppLayout provides Suspense) */
export const settingsRoutes: RouteObject[] = [{ path: 'settings', element: <SettingsContainer /> }];
