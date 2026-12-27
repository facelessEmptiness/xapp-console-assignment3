import { authHandlers } from './auth';
import { eventsHandlers } from './events';
import { notificationsHandlers } from './notifications';
import { xappsHandlers } from './xapps';

/** All eleven mock endpoints under /api */
export const handlers = [
  ...authHandlers,
  ...xappsHandlers,
  ...eventsHandlers,
  ...notificationsHandlers,
];
