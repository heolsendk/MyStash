import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, setUnauthenticatedHandler } from "@/lib/api";
import type {
  CreateTaskInput,
  Currency,
  Dashboard,
  SessionInfo,
  UpdateTaskInput,
} from "../../../server/src/types";

export type { Dashboard, Task, Payout, Role, Currency, SessionInfo } from "../../../server/src/types";

const DASHBOARD = ["dashboard"] as const;
const SESSION = ["session"] as const;

// ---------- session ----------

export function useSession() {
  const qc = useQueryClient();
  useEffect(() => {
    setUnauthenticatedHandler(() => {
      qc.setQueryData<SessionInfo>(SESSION, (s) => ({ authenticated: false, role: null, authRequired: s?.authRequired ?? true }));
      qc.removeQueries({ queryKey: DASHBOARD });
    });
  }, [qc]);
  return useQuery({ queryKey: SESSION, queryFn: () => api.get<SessionInfo>("/api/session"), staleTime: Infinity });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (password: string) => api.post<SessionInfo>("/api/login", { password }),
    onSuccess: (s) => qc.setQueryData(SESSION, s),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<SessionInfo>("/api/logout"),
    onSuccess: (s) => {
      qc.removeQueries({ queryKey: DASHBOARD });
      qc.setQueryData(SESSION, s);
    },
  });
}

// ---------- dashboard ----------

export function useDashboard(enabled = true) {
  return useQuery({
    queryKey: DASHBOARD,
    queryFn: () => api.get<Dashboard>("/api/dashboard"),
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

function useDashboardMutation<V>(fn: (v: V) => Promise<Dashboard>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: (data) => qc.setQueryData(DASHBOARD, data) });
}

export const useCreateTask = () => useDashboardMutation((v: CreateTaskInput) => api.post<Dashboard>("/api/tasks", v));

export const useUpdateTask = () =>
  useDashboardMutation(({ id, ...v }: UpdateTaskInput & { id: string }) => api.patch<Dashboard>(`/api/tasks/${id}`, v));

export const useDeleteTask = () => useDashboardMutation((id: string) => api.delete<Dashboard>(`/api/tasks/${id}`));

export const useDeletePayout = () =>
  useDashboardMutation((id: string) => api.delete<Dashboard>(`/api/payouts/${encodeURIComponent(id)}`));

export const usePayout = () => useDashboardMutation((_: void) => api.post<Dashboard>("/api/payout"));

/** Currency is saved on the server so every device shows the same one. */
export function useSetCurrency() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (currency: Currency) => api.put<Dashboard>("/api/settings", { currency }),
    onMutate: (currency) => {
      const prev = qc.getQueryData<Dashboard>(DASHBOARD);
      if (prev) qc.setQueryData<Dashboard>(DASHBOARD, { ...prev, currency });
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(DASHBOARD, ctx.prev),
    onSuccess: (data) => qc.setQueryData(DASHBOARD, data),
  });
}

/** Tap / undo with an optimistic update so the tile responds instantly. */
export function useTally() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dir }: { id: string; dir: 1 | -1 }) =>
      api.post<Dashboard>(`/api/tasks/${id}/${dir === 1 ? "complete" : "undo"}`),
    onMutate: async ({ id, dir }) => {
      await qc.cancelQueries({ queryKey: DASHBOARD });
      const prev = qc.getQueryData<Dashboard>(DASHBOARD);
      const task = prev?.tasks.find((t) => t.id === id);
      if (prev && task && !(dir === -1 && task.count === 0)) {
        const delta = task.reward * dir;
        qc.setQueryData<Dashboard>(DASHBOARD, {
          ...prev,
          balance: prev.balance + delta,
          doneCount: prev.doneCount + dir,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? { ...t, count: t.count + dir, earned: t.earned + delta, lastDoneAt: dir === 1 ? new Date().toISOString() : t.lastDoneAt }
              : t,
          ),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(DASHBOARD, ctx.prev),
    onSettled: () => {
      // Only refetch when the last of several quick taps has finished.
      if (qc.isMutating({ mutationKey: undefined }) <= 1) qc.invalidateQueries({ queryKey: DASHBOARD });
    },
  });
}
