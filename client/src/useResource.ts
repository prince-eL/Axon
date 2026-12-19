import { useCallback, useEffect, useState } from 'react';

interface ResourceState<Data> {
  data: Data | null;
  error: unknown;
  isLoading: boolean;
}

/** Loads data on mount and whenever `key` changes; ignores responses that arrive after a newer request. */
export function useResource<Data>(load: () => Promise<Data>, key: string) {
  const [state, setState] = useState<ResourceState<Data>>({
    data: null,
    error: null,
    isLoading: true,
  });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setState((previous) => ({ ...previous, isLoading: true, error: null }));
    load().then(
      (data) => isCurrent && setState({ data, error: null, isLoading: false }),
      (error: unknown) => isCurrent && setState({ data: null, error, isLoading: false }),
    );
    return () => {
      isCurrent = false;
    };
    // `load` is recreated every render; `key` is the real identity of the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  return {
    ...state,
    reload,
    setData: (data: Data) => setState((previous) => ({ ...previous, data })),
  };
}
