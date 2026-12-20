'use client';
import { useEffect, useState } from 'react';

/** Reads a query param after mount. Static export friendly: no useSearchParams/Suspense needed. */
export function useQueryParam(key: string) {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setValue(params.get(key));
  }, [key]);
  return value;
}

export function setQueryParam(key: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  window.history.replaceState({}, '', url.toString());
}
