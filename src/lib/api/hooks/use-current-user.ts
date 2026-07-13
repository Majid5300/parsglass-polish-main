import { useQuery } from "@tanstack/react-query";
import { authApi } from "../endpoints";
import { getAuthToken } from "../client";

export const currentUserQueryKey = ["auth", "me"] as const;

export function useCurrentUser() {
  const query = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: authApi.me,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 min
    // Only run when a JWT exists. This prevents caching a 401 "error" state on
    // public pages — that stale error made the admin guard redirect prematurely
    // (isLoading is false during a background refetch of an errored query).
    enabled: typeof window !== "undefined" && !!getAuthToken(),
  });
  return { ...query, user: query.data };
}