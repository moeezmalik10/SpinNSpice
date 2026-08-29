"use client";

import { useEffect, useState } from "react";

const COLORS = {
  green: "bg-success-soft text-success border-success/30",
  yellow: "bg-warning-soft text-warning border-warning/30",
  red: "bg-danger-soft text-danger border-danger/30",
};

/** Green under 5 min, yellow 5-10 min, red past 10 min — computed client-side from the placed-at timestamp, no server push needed. */
export function OrderTimer({ since, yellowAfterMin = 5, redAfterMin = 10 }: { since: string; yellowAfterMin?: number; redAfterMin?: number }) {
  // Starts at 0 (not Date.now() - since) so the server-rendered markup and the
  // client's first render match exactly; real elapsed time is filled in by
  // the effect below, which only runs post-hydration.
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    function tick() {
      setElapsedSec(Math.max(0, Date.now() - new Date(since).getTime()) / 1000);
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [since]);

  const minutes = Math.floor(elapsedSec / 60);
  const seconds = Math.floor(elapsedSec % 60);
  const color = minutes >= redAfterMin ? COLORS.red : minutes >= yellowAfterMin ? COLORS.yellow : COLORS.green;

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${color}`}>
      {minutes}:{seconds.toString().padStart(2, "0")}
    </span>
  );
}
