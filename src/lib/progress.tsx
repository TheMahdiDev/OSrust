"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

const KEY = "osrust-guide-progress-v1";

type ProgressCtx = {
  read: Record<string, boolean>;
  isRead: (slug: string) => boolean;
  toggle: (slug: string) => void;
  count: number;
  ready: boolean;
};

const Ctx = createContext<ProgressCtx>({
  read: {},
  isRead: () => false,
  toggle: () => {},
  count: 0,
  ready: false,
});

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [read, setRead] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setRead(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  const toggle = useCallback((slug: string) => {
    setRead((prev) => {
      const next = { ...prev, [slug]: !prev[slug] };
      if (!next[slug]) delete next[slug];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const isRead = useCallback((slug: string) => !!read[slug], [read]);

  return (
    <Ctx.Provider
      value={{
        read,
        isRead,
        toggle,
        count: Object.values(read).filter(Boolean).length,
        ready,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useProgress = () => useContext(Ctx);
