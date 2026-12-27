import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

/** Keep only unconfirmed typing local. Explicit changes commit the whole form in one history entry. */
export function useUrlFilters<T extends { search: string }>(
  read: (params: URLSearchParams) => T,
  write: (params: URLSearchParams, filters: T) => void,
) {
  const { key } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => read(params), [params, read]);

  // A draft belongs to one history entry, even if Back/Forward only changes another field.
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  if (draft && draft.key !== key) setDraft(null);
  const input = draft?.value ?? filters.search;

  const update = useCallback(
    (values: T, replace: boolean) => {
      const next = new URLSearchParams(params);
      if (values.search.trim()) next.set('search', values.search);
      else next.delete('search');
      write(next, values);
      if (next.toString() === params.toString()) return false;
      setParams(next, { replace });
      return true;
    },
    [params, setParams, write],
  );

  useEffect(() => {
    update(filters, true);
  }, [filters, update]);

  useEffect(() => {
    if (!draft) return;
    const href = window.location.href;
    const timer = setTimeout(() => {
      // A lazy route may suspend after the URL changes but before the old list unmounts.
      if (window.location.href !== href) return;
      if (!update({ ...filters, search: draft.value }, true)) setDraft(null);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, filters, update]);

  const commit = useCallback(
    (patch: Partial<T>) => {
      setDraft(null);
      update({ ...filters, search: input, ...patch }, false);
    },
    [filters, input, update],
  );
  const setSearch = useCallback((value: string) => setDraft({ key, value }), [key]);
  return { filters, input, setSearch, commit };
}
