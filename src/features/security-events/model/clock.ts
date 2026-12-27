import { useSyncExternalStore } from 'react';
import { timeAgo } from '../../../shared/lib';

/*
 * One shared 1-second clock for all relative timestamps on the page.
 * The interval only runs while at least one component is subscribed.
 */
let now = Date.now();
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === null) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/**
 * "N min ago" for a timestamp. The snapshot is the formatted string, so a
 * subscriber re-renders only when its visible text actually changes.
 */
export function useTimeAgo(iso: string): string {
  return useSyncExternalStore(subscribe, () => timeAgo(iso, now));
}
