import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { getAuthToken, setAuthToken } from "@/lib/api/client";
import { authApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

/**
 * Session state, derived from the `/auth/me` query rather than kept in a
 * separate store. A stale or revoked token therefore resolves itself on the
 * next fetch instead of leaving a phantom "logged in" UI.
 */
export function useAuth() {
  const queryClient = useQueryClient();
  const hasToken = typeof window !== "undefined" && Boolean(getAuthToken());

  const { data: user, isPending } = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: authApi.me,
    enabled: hasToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const logout = useCallback(() => {
    setAuthToken(null);
    queryClient.setQueryData(queryKeys.auth.me, null);
    queryClient.removeQueries({ queryKey: queryKeys.auth.me });
    // Order and address caches belong to the previous session.
    queryClient.removeQueries({ queryKey: queryKeys.orders.all });
    queryClient.removeQueries({ queryKey: queryKeys.addresses.all });
  }, [queryClient]);

  return {
    user: user ?? null,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === "admin",
    // Only "loading" while a token exists and we're checking it — a signed-out
    // visitor should never see a spinner.
    isLoading: hasToken && isPending,
    logout,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuthToken(data.token);
      queryClient.setQueryData(queryKeys.auth.me, data.user);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: (data) => {
      setAuthToken(data.token);
      queryClient.setQueryData(queryKeys.auth.me, data.user);
    },
  });
}
