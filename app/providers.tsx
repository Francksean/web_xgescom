"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { FluentRoot } from "@/components/FluentRoot";
import { ToastProvider } from "@/components/Toast";
import { AuthProvider } from "@/lib/auth/context";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } } }),
  );
  return (
    <FluentRoot>
      <QueryClientProvider client={client}>
        <AuthProvider><ToastProvider>{children}</ToastProvider></AuthProvider>
      </QueryClientProvider>
    </FluentRoot>
  );
}
