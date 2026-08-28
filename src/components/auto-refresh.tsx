"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Polls the server by re-fetching the current route's RSC payload. Good enough for a kitchen queue — no websockets needed. */
export function AutoRefresh({ intervalMs = 3000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const id = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
