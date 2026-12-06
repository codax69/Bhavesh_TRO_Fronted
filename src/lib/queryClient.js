import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,       // 30s fresh window — instant tab switches
      gcTime: 5 * 60 * 1000,   // 5m garbage collection
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
