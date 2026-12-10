import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { chapters, getChapter, getNeighbors } from "@/content";
import { Blocks, extractSections } from "@/components/Blocks";
import { Toc } from "@/components/Toc";
import { Sidebar } from "@/components/Sidebar";
import { MarkRead, PrevNext } from "@/components/ChapterNav";

export function generateStaticParams() {
  return chapters.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const chapter = getChapter(slug);
  if (!chapter) return { title: "فصل پیدا نشد" };
  return {
    title: `فصل ${chapter.num}: ${chapter.title}`,
    description: chapter.subtitle,
  };
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chapter = getChapter(slug);
  if (!chapter) notFound();

  const { prev, next } = getNeighbors(slug);
  const sections = extractSections(chapter.blocks);

  return (
    <div className="shell">
      <Sidebar currentSlug={slug} />

      <main className="content">
        <article className="chapter">
          <nav className="chapter-crumb" aria-label="مسیر">
            <Link href="/">خانه</Link>
            <span aria-hidden>/</span>
            <span>{chapter.part}</span>
          </nav>

          <header className="chapter-head">
            <div className="chapter-eyebrow">فصل {chapter.num} از {chapters.length}</div>
            <h1>{chapter.title}</h1>
            <p className="chapter-subtitle">{chapter.subtitle}</p>
            <div className="chapter-meta">
              <span className="chip">⏱ {chapter.minutes} دقیقه مطالعه</span>
              <span className="chip">{chapter.part}</span>
            </div>
          </header>

          <div className="chapter-body">
            <div className="chapter-content">
              <Blocks blocks={chapter.blocks} />
            </div>
            <Toc sections={sections} />
          </div>

          <div className="chapter-end">
            <MarkRead slug={slug} />
          </div>

          <PrevNext
            prev={prev ? { slug: prev.slug, title: prev.title, num: prev.num } : undefined}
            next={next ? { slug: next.slug, title: next.title, num: next.num } : undefined}
          />
        </article>

        <footer className="site-footer">
          <p>
            نوشته‌شده برای توسعه‌دهندگان فارسی‌زبان؛ بر پایه‌ی «Writing an OS in Rust» و Wiki
            سایت OSDev، به‌روزرسانی‌شده برای نسخه‌های فعلی کِرِیت‌ها.
          </p>
        </footer>
      </main>
    </div>
  );
}
