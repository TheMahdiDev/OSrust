"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { chapters } from "@/content";
import { useProgress } from "@/lib/progress";

export function Sidebar({ currentSlug }: { currentSlug?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const { isRead, count, ready } = useProgress();

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return chapters;
    return chapters.filter(
      (c) =>
        c.title.includes(q) ||
        c.subtitle.includes(q) ||
        c.blocks.some((b) => b.t === "p" && b.text.includes(q))
    );
  }, [query]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const c of filtered) {
      const arr = map.get(c.part) || [];
      arr.push(c);
      map.set(c.part, arr);
    }
    return map;
  }, [filtered]);

  const total = chapters.length;
  const pct = total ? Math.round((count / total) * 100) : 0;

  const nav = (
    <nav className="sidebar-nav" aria-label="فهرست فصل‌ها">
      <div className="sidebar-search">
        <input
          type="search"
          placeholder="جست‌وجوی فصل‌ها…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="جست‌وجو در فصل‌ها"
        />
      </div>

      <div className="sidebar-progress" aria-label={`پیشرفت: ${pct} درصد`}>
        <div className="sidebar-progress-text">
          <span>پیشرفت شما</span>
          <b>{count} از {total} فصل</b>
        </div>
        <div className="sidebar-progress-bar">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>

      {[...groups.entries()].map(([part, items]) => (
        <div key={part} className="sidebar-part">
          <div className="sidebar-part-title">{part}</div>
          <ul>
            {items.map((c) => {
              const active = c.slug === currentSlug;
              return (
                <li key={c.slug}>
                  <Link
                    href={`/ch/${c.slug}`}
                    className={`sidebar-link ${active ? "active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <span className="sidebar-num">{c.num}</span>
                    <span className="sidebar-title">{c.title}</span>
                    {ready && isRead(c.slug) && (
                      <span className="sidebar-check" title="خوانده شده">
                        ✓
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {filtered.length === 0 && (
        <p className="sidebar-empty">چیزی برای «{query}» پیدا نشد.</p>
      )}
    </nav>
  );

  return (
    <>
      <button
        type="button"
        className="sidebar-toggle"
        onClick={() => setOpen(true)}
        aria-label="باز کردن فهرست فصل‌ها"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>فهرست</span>
      </button>

      <div className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-inner">{nav}</div>
      </div>
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} aria-hidden />}
    </>
  );
}
