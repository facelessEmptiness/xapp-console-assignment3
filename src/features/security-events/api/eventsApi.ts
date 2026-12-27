import { baseApi } from '../../../shared/api/baseApi';
import type {
  SecurityEvent,
  SecuritySummary,
  TimelinePoint,
  TimelineRange,
  XApp,
} from '../../../shared/types';

export const eventsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getEvents: build.query<SecurityEvent[], void>({
      query: () => '/events',
      providesTags: ['SecurityEvent'],
    }),
    getSummary: build.query<SecuritySummary, void>({
      query: () => '/events/summary',
      providesTags: ['SecurityEvent'],
    }),
    getTimeline: build.query<TimelinePoint[], TimelineRange>({
      query: (range) => ({ url: '/events/timeline', params: { range } }),
      providesTags: ['SecurityEvent'],
    }),
    // The event log shows xApp names. Features do not import each other,
    // so this feature fetches the xApp list through its own endpoint.
    getEventXApps: build.query<XApp[], void>({
      query: () => '/xapps',
      providesTags: [{ type: 'XApp', id: 'LIST' }],
    }),
  }),
});

export const { useGetEventsQuery, useGetSummaryQuery, useGetTimelineQuery, useGetEventXAppsQuery } =
  eventsApi;
