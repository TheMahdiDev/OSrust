import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell notfound-shell">
      <main className="content">
        <div className="notfound">
          <div className="nf-code">404</div>
          <h1>این صفحه در حافظه‌ی مجازی ما map نشده است</h1>
          <p>
            Page Fault! آدرسی که خواستید وجود ندارد. از فهرست فصل‌ها یکی را انتخاب کنید یا
            به صفحه‌ی اصلی برگردید.
          </p>
          <div className="nf-actions">
            <Link href="/" className="btn btn-primary">
              صفحه‌ی اصلی
            </Link>
            <Link href="/ch/intro" className="btn btn-ghost">
              شروع از فصل اول
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
