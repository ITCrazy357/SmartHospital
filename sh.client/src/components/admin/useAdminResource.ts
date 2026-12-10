import { useCallback, useEffect, useRef, useState } from "react";
import { createAdminRequestGate } from "./admin-workflows";

export function useAdminResource<T>(
  key: string,
  load: () => Promise<T>,
  initial: T,
  enabled = true,
) {
  const loader = useRef(load);
  loader.current = load;
  const initialValue = useRef(initial);
  const [gate] = useState(createAdminRequestGate);
  const [state, setState] = useState({
    key,
    data: initial,
    loading: enabled,
    error: null as string | null,
  });
  const reload = useCallback(() => {
    if (!enabled) return;
    void gate.run(() => loader.current(), {
      start: () =>
        setState((previous) => ({
          key,
          data: previous.key === key ? previous.data : initialValue.current,
          loading: true,
          error: null,
        })),
      success: (data) => setState({ key, data, loading: false, error: null }),
      error: (error) =>
        setState((previous) => ({
          ...previous,
          key,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Không tải được dữ liệu. Vui lòng thử lại.",
        })),
      finish: () => {},
    });
  }, [enabled, gate, key]);
  useEffect(() => {
    reload();
    return () => gate.invalidate();
  }, [reload, gate]);
  return {
    data: state.key === key ? state.data : initialValue.current,
    loading: enabled && (state.key !== key || state.loading),
    error: state.key === key ? state.error : null,
    reload,
  };
}
