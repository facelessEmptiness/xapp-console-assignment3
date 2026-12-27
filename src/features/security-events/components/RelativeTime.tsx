import { memo } from 'react';
import { useTimeAgo } from '../model/clock';

/** Isolated ticker: only this text re-renders as time passes, not the row or the page. */
export const RelativeTime = memo(function RelativeTime({ iso }: { iso: string }) {
  return <>{useTimeAgo(iso)}</>;
});
