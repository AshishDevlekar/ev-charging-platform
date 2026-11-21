import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

interface Result<T> {
  key: string;
  path: string;
  data?: T;
  error?: string;
}

export function useFetch<T>(path: string) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${path}|${version}`;

  useEffect(() => {
    let cancelled = false;
    api<T>(path)
      .then((data) => {
        if (!cancelled) setResult({ key, path, data });
      })
      .catch((err: Error) => {
        if (!cancelled) setResult({ key, path, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    // keep showing the previous data while reloading the same path (no flicker)
    data: result?.path === path ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    loading: result?.key !== key,
    reload,
  };
}