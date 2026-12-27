import type { User } from '../../shared/types';
import { DEMO_ACCOUNTS as accounts } from '../../shared/model/demoAccounts';

type MockAccount = (typeof accounts)[number];

export const TOKEN_PREFIX = 'mock-token-';

export const toUser = ({ password: _password, ...user }: MockAccount): User => user;

export const findByCredentials = (email: string, password: string) =>
  accounts.find(
    (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password,
  );

export function findByToken(token: string): User | undefined {
  if (!token.startsWith(TOKEN_PREFIX)) return undefined;
  const account = accounts.find((a) => a.id === token.slice(TOKEN_PREFIX.length));
  return account && toUser(account);
}
