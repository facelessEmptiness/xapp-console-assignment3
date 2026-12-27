import { delay, HttpResponse } from 'msw';
import { can, type AccessAction } from '../../shared/model/access';
import type { User } from '../../shared/types';
import { findByToken } from '../data/users';

export const API = '/api';

export const errorResponse = (status: number, message: string) =>
  HttpResponse.json({ message }, { status });

// Keep test timing local to this tab. Redux request IDs also depend on Math.random.
const deterministic =
  typeof sessionStorage !== 'undefined' && sessionStorage.getItem('mockDeterministic') === '1';

/** Artificial latency of 300–800 ms so loading states are visible */
export const withDelay = () => delay(deterministic ? 350 : 300 + Math.floor(Math.random() * 500));

/**
 * Resolves the user from the Bearer token.
 * Returns an error response instead: 401 without a valid token, 403 for a denied action.
 */
export function requireUser(request: Request, action?: AccessAction): User | Response {
  const header = request.headers.get('Authorization') ?? '';
  const user = header.startsWith('Bearer ') ? findByToken(header.slice(7)) : undefined;
  if (!user) return errorResponse(401, 'Not authenticated');
  if (action && !can(user.role, action)) return errorResponse(403, 'Access denied');
  return user;
}

const failToggleOn = () => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem('mockFail') === '1';
  } catch {
    return false;
  }
};

/** HTTP 500 on `?fail=1`, when `localStorage.mockFail === '1'`, or randomly with the given probability */
export function maybeFail(request: Request, randomRate = 0): Response | null {
  const forced = new URL(request.url).searchParams.get('fail') === '1';
  if (forced || failToggleOn() || (!deterministic && Math.random() < randomRate)) {
    return errorResponse(500, 'Simulated server error');
  }
  return null;
}
