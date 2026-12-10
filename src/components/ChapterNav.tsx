"use client";

import Link from "next/link";
import { useProgress } from "@/lib/progress";

export function MarkRead({ slug }: { slug: string }) {
  const { isRead, toggle, ready } = useProgress();
  if (!ready) return null;
  return (
    <button
      type="button"
      className={`mark-read ${isRead(slug) ? "read" : ""}`}
      onClick={() => toggle(slug)}
    >
      {isRead(slug) ? "✓ این فصل را خوانده‌ام" : "علامت‌زدن به‌عنوان خوانده‌شده"}
    </button>
  );
}

export function PrevNext({
  prev,
  next,
}: {
  prev?: { slug: string; title: string; num: number };
  next?: { slug: string; title: string; num: number };
}) {
  return (
    <div className="prevnext">
      {prev ? (
        <Link href={`/ch/${prev.slug}`} className="pn pn-prev">
          <span className="pn-dir">فصل قبلی</span>
          <span className="pn-title">{prev.num}. {prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={`/ch/${next.slug}`} className="pn pn-next">
          <span className="pn-dir">فصل بعدی</span>
          <span className="pn-title">{next.num}. {next.title}</span>
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
