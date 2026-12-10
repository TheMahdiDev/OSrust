import Link from "next/link";
import { chapters, PARTS } from "@/content";
import { TerminalHero } from "@/components/Chrome";
import { Sidebar } from "@/components/Sidebar";

export default function Home() {
  const totalMinutes = chapters.reduce((s, c) => s + c.minutes, 0);
  const totalBlocks = chapters.reduce((s, c) => s + c.blocks.length, 0);

  return (
    <div className="shell">
      <Sidebar />

      <main className="content home">
        <section className="hero">
          <div className="hero-text">
            <div className="hero-badge">راهنمای عملی و گام‌به‌گام • {chapters.length} فصل</div>
            <h1>
              سیستم‌عامل خودت را <span className="grad">با راست</span> بساز
            </h1>
            <p>
              از یک باینری <code className="inline-code">no_std</code> خالی تا کِرنلی که بوت می‌شود (حتی
              با بارگذار <code className="inline-code">UEFI</code> خودمان)، وقفه می‌گیرد، حافظه را
              صفحه‌بندی می‌کند، Heap دارد، هسته‌های دیگر را با
              <code className="inline-code">SMP</code> بیدار می‌کند و وظیفه‌ها را با
              <code className="inline-code">async/await</code> اجرا می‌کند — همه‌چیز به فارسی، با کدِ
              واقعی و تست‌پذیر.
            </p>
            <div className="hero-actions">
              <Link href="/ch/intro" className="btn btn-primary">
                شروع از فصل اول
              </Link>
              <Link href="/ch/resources" className="btn btn-ghost">
                نقشه‌ی منابع
              </Link>
            </div>
            <div className="hero-stats">
              <div className="stat">
                <b>{chapters.length}</b>
                <span>فصل</span>
              </div>
              <div className="stat">
                <b>{totalMinutes}</b>
                <span>دقیقه مطالعه</span>
              </div>
              <div className="stat">
                <b>x86_64</b>
                <span>معماری</span>
              </div>
              <div className="stat">
                <b>{totalBlocks}+</b>
                <span>نمونه‌کد و توضیح</span>
              </div>
            </div>
            <div className="hero-credit">
              ساخته‌شده توسط{" "}
              <a href="https://t.me/TheMahdiDev" target="_blank" rel="noreferrer">
                مهدی ولایتی
              </a>
            </div>
          </div>
          <div className="hero-term">
            <TerminalHero />
          </div>
        </section>

        <section className="home-parts">
          {PARTS.map((part) => {
            const items = chapters.filter((c) => c.part === part);
            if (items.length === 0) return null;
            return (
              <div key={part} className="home-part">
                <h2>{part}</h2>
                <div className="chapter-grid">
                  {items.map((c) => (
                    <Link key={c.slug} href={`/ch/${c.slug}`} className="chapter-card">
                      <div className="cc-top">
                        <span className="cc-num">فصل {c.num}</span>
                        <span className="cc-min">{c.minutes} دقیقه</span>
                      </div>
                      <h3>{c.title}</h3>
                      <p>{c.subtitle}</p>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        <section className="home-cta">
          <div>
            <h2>آماده‌ای؟ از آماده‌سازی محیط شروع کن</h2>
            <p>
              در فصل بعد Rust Nightly و QEMU را نصب می‌کنیم و در ۱۰ دقیقه اولین پروژه‌ی
              باره‌متال را کامپایل می‌کنیم.
            </p>
          </div>
          <Link href="/ch/setup" className="btn btn-primary">
            فصل ۲: آماده‌سازی محیط ←
          </Link>
        </section>
      </main>
    </div>
  );
}
