'use client';

import { createContext, useContext, useEffect, useState } from 'react';

const ClockContext = createContext(0);

// The server supplies the first timestamp so hydration uses the same ranking
// and date boundaries. Subsequent updates come from actual browser clock ticks.
export function ClockProvider({ initialNow, children }: { initialNow: number; children: React.ReactNode }) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => { window.clearTimeout(initialTick); window.clearInterval(interval); };
  }, []);
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

export const useCurrentTime = () => useContext(ClockContext);
