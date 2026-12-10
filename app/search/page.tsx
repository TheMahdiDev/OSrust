"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { chapters } from "@/content";

type Hit = {
  slug: string;
  num: number;
  title: string;
  snippet: string;
  where: string;
};

function search(query: string): Hit[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const hits: Hit[] = [];

  for (const c of chapters) {
    if (c.title.includes(q) || c.subtitle.includes(q)) {
      hits.push({
        slug: c.slug,
        num: c.num,
        title: c.title,
        snippet: c.subtitle,
        where: "عنوان فصل",
      });
    }
    c.blocks.forEach((b) => {
      if (b.t === "p" || b.t === "note") {
        const idx = b.text.indexOf(q);
        if (idx >= 0) {
          const start = Math.max(0, idx - 60);
          const end = Math.min(b.text.length, idx + q.length + 90);
          hits.push({
            slug: c.slug,
            num: c.num,
            title: c.title,
            snippet:
              (start > 0 ? "… " : "") + b.text.slice(start, end) + (end < b.text.length ? " …" : ""),
            where: "متن فصل",
          });
        }
      } else if (b.t === "h2") {
        if (b.text.includes(q)) {
          hits.push({
            slug: c.slug,
            num: c.num,
            title: c.title,
            snippet: `بخش «${b.text}»`,
            where: "سرتیتر",
          });
        }
      } else if (b.t === "code") {
        if (b.code.includes(q)) {
          const idx = b.code.indexOf(q);
          const lineStart = b.code.lastIndexOf("\n", idx) + 1;
          const lineEnd = b.code.indexOf("\n", idx + q.length);
          hits.push({
            slug: c.slug,
            num: c.num,
            title: c.title,
            snippet: b.code.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim(),
            where: b.title || "نمونه‌کد",
          });
        }
      }
    });
  }
  return hits.slice(0, 60);
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const hits = useMemo(() => search(query), [query]);

  return (
    <div className="shell search-shell">
      <main className="content">
        <h1 className="search-h1">جست‌وجو در راهنما</h1>
        <p className="search-lead">
          عنوان فصل‌ها، متن، سرتیترها و حتی نمونه‌کدها جست‌وجو می‌شوند.
        </p>
        <input
          className="search-input"
          type="search"
          autoFocus
          placeholder="مثلاً: panic، صفحه‌بندی، isa-debug-exit، GlobalAlloc…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="عبارت جست‌وجو"
        />

        <div className="search-results">
          {query.trim().length < 2 ? (
            <p className="search-hint">حداقل دو حرف بنویسید.</p>
          ) : hits.length === 0 ? (
            <p className="search-hint">
              نتیجه‌ای برای «{query}» پیدا نشد. شاید اصطلاح انگلیسی‌اش را امتحان کنید؟
            </p>
          ) : (
            <>
              <p className="search-count">{hits.length} نتیجه</p>
              {hits.map((h, i) => (
                <Link key={i} href={`/ch/${h.slug}`} className="search-hit">
                  <span className="sh-chip">فصل {h.num} · {h.where}</span>
                  <span className="sh-title">{h.title}</span>
                  <span className="sh-snippet" dir="auto">{h.snippet}</span>
                </Link>
              ))}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
