"use client";

import { useEffect, useState } from "react";

/** Renders nothing until mounted so the server-rendered markup (no clock yet) matches the client's first pass, then ticks every second. */
export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    function tick() {
      setNow(new Date());
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="text-right leading-tight">
      <p className="text-sm font-semibold tabular-nums text-text">
        {now ? now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--"}
      </p>
      <p className="text-[11px] text-faint">
        {now ? now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : ""}
      </p>
    </div>
  );
}
