import type { User } from '../types';

// Public demo data shared by the sign-in shortcuts and the MSW handlers.
export const DEMO_ACCOUNTS: (User & { password: string })[] = [
  { id: 'u-1', name: 'Alice Admin', email: 'admin@ran.lab', role: 'admin', password: 'admin123' },
  {
    id: 'u-3',
    name: 'Andrew Morgan',
    email: 'manager@ran.lab',
    role: 'manager',
    password: 'manager123',
  },
  { id: 'u-4', name: 'Sam Lee', email: 'user@ran.lab', role: 'user', password: 'user123' },
];
