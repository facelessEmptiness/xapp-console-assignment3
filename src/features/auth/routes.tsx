import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Spinner } from '../../shared/ui';

// Each page is a separate chunk loaded on first visit
const LoginPageContainer = lazy(() => import('./containers/LoginPageContainer'));
const ProfileContainer = lazy(() => import('./containers/ProfileContainer'));

/** Routes outside the protected layout (no AppLayout here, so they need their own Suspense) */
export const authPublicRoutes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <Suspense fallback={<Spinner />}>
        <LoginPageContainer />
      </Suspense>
    ),
  },
];

/** Routes inside the protected layout (AppLayout provides Suspense) */
export const authRoutes: RouteObject[] = [{ path: 'profile', element: <ProfileContainer /> }];
