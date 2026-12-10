import type { Chapter } from "../types";

export const ch02: Chapter = {
  slug: "setup",
  num: 2,
  part: "بنیان‌ها",
  title: "آماده‌سازی محیط توسعه",
  subtitle: "نصب Rust Nightly و اجزای لازم، QEMU برای اجرا، و ساخت اسکلت پروژه",
  minutes: 10,
  blocks: [
    {
      t: "p",
      text: "در این فصل محیط توسعه را از صفر می‌چینیم. چند ابزار کلیدی لازم داریم: **Rust Nightly** (چون برخی ویژگی‌های لازم برای کِرنل‌نویسی هنوز فقط در نسخه‌ی شبانه فعال‌اند)، **QEMU** برای اجرا و تستِ کِرنل روی یک ماشین مجازی، و کامپوننت‌هایی از `rustup` مثل `rust-src` و `llvm-tools-preview`. در پایان این فصل یک پروژه‌ی Cargo آماده دارید که یک «Hello World» معمولی را کامپایل می‌کند — آماده برای تبدیل شدن به کِرنل در فصل بعد.",
    },
    { t: "h2", text: "نصب Rust و انتخاب کانال Nightly" },
    {
      t: "p",
      text: "اگر Rust را ندارید، با `rustup` نصب کنید. `rustup` ابزار رسمی مدیریت نسخه‌های Rust است و اجازه می‌دهد چند Toolchain مختلف (Stable، Beta، Nightly) کنار هم داشته باشید.",
    },
    {
      t: "code",
      lang: "bash",
      title: "نصب rustup",
      code: `# Linux / macOS
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Windows: فایل rustup-init.exe را از https://rustup.rs دانلود و اجرا کنید`,
    },
    {
      t: "p",
      text: "چرا Nightly؟ سه دلیل اصلی: ۱) ویژگی `build-std` که اجازه می‌دهد `core` و `compiler_builtins` را همراه پروژه‌ی خودتان کامپایل کنید، ۲) قابلیت تعریف **تارگت سفارشی** به‌صورت فایل JSON، و ۳) برخی `feature`های ناپایدار مثل `custom_test_frameworks` که در فصل تست استفاده می‌کنیم. برای پروژه‌ی سیستم‌عاملی معمولاً نسخه‌ی Nightly را داخل خود پروژه قفل می‌کنیم تا همه‌ی توسعه‌دهنده‌ها یک نسخه داشته باشند.",
    },
    {
      t: "code",
      lang: "bash",
      title: "ساخت پروژه و قفل کردن Nightly",
      code: `# ساخت پروژه‌ی باینری با ویرایش ۲۰۲۴
cargo new os_rust --bin --edition 2024
cd os_rust`,
    },
    {
      t: "code",
      lang: "toml",
      title: "rust-toolchain.toml (داخل ریشه‌ی پروژه)",
      code: `[toolchain]
channel = "nightly"`,
    },
    {
      t: "p",
      text: "از این لحظه هر دستور `cargo` که داخل این پوشه اجرا شود، خودکار از Nightly استفاده می‌کند. می‌توانید با `rustup component add` اجزای اضافه‌ی لازم را نصب کنید:",
    },
    {
      t: "code",
      lang: "bash",
      title: "کامپوننت‌های ضروری",
      code: `rustup component add rust-src        # سورس core و alloc برای build-std
rustup component add llvm-tools-preview   # ابزارهای LLVM که bootimage از آن‌ها استفاده می‌کند
rustup component add rust-analyzer        # برای ادیتور (اختیاری اما بسیار توصیه‌شده)`,
    },
    {
      t: "note",
      kind: "tip",
      title: "rust-analyzer",
      text: "اگر از VS Code یا ادیتور مشابه استفاده می‌کنید، پسوند rust-analyzer را نصب کنید و مطمئن شوید Toolchain فعال روی Nightly است. افزونه‌ی CodeLLDB یا «Rust Debug» هم برای اشکال‌زدایی گام‌به‌گام در فصل‌های بعدی مفید خواهد بود.",
    },
    { t: "h2", text: "نصب QEMU" },
    {
      t: "p",
      text: "QEMU یک Emulator/VM بسیار کامل است که می‌تواند یک فایل دیسک خام را مستقیماً Boot کند — دقیقاً همان رفتاری که کِرنل ما انتظار دارد. قابلیت‌های دیباگی QEMU (مثل دستگاه‌های شبیه‌سازی‌شده‌ی `isa-debug-exit` برای تست) در ادامه‌ی راهنما نقش کلیدی دارند.",
    },
    {
      t: "table",
      head: ["سامانه", "دستور نصب"],
      rows: [
        ["Debian / Ubuntu / WSL2", "`sudo apt install qemu-system-x86`"],
        ["Fedora", "`sudo dnf install qemu-system-x86`"],
        ["Arch", "`sudo pacman -S qemu`"],
        ["macOS (Homebrew)", "`brew install qemu`"],
        ["Windows (بدون WSL)", "از qemu.org نسخه‌ی ویندوزی نصب کنید و به PATH اضافه کنید"],
      ],
    },
    {
      t: "code",
      lang: "bash",
      title: "بررسی نصب",
      code: `qemu-system-x86_64 --version   # باید نسخه‌ی بالای ۵ نمایش داده شود`,
    },
    { t: "h2", text: "اسکلت پروژه و تنظیم Cargo" },
    {
      t: "p",
      text: "فایل `Cargo.toml` اولیه‌ی ما ساده است. دو نکته‌ی مهم الان اضافه می‌کنیم: رفتار `panic = \"abort\"` (در کِرنل نمی‌خواهیم Unwinding کنیم و Stack را باز‌بازگشت کنیم) و مارکر `[[bin]]` که می‌گوید این باینری در تست‌ها ساخته نشود (در فصل‌های بعدی معنی واقعی‌اش را می‌بینیم).",
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml اولیه",
      code: `[package]
name = "os_rust"
version = "0.1.0"
edition = "2024"

[dependencies]

[profile.dev]
panic = "abort"

[profile.release]
panic = "abort"

[[bin]]
name = "os_rust"
test = false
bench = false`,
    },
    {
      t: "p",
      text: "حالا اولین اجرای سالم: `cargo run` را بزنید؛ باید `Hello, world!` معمولی را ببینید. این اجرا مهم است چون نشان می‌دهد کامپایلر، Cargo و لینکر روی سیستم شما سالم‌اند؛ در فصل بعد به‌تدریج همه‌چیز را با `no_std` و تارگت سفارشی جایگزین می‌کنیم.",
    },
    {
      t: "note",
      kind: "warn",
      title: "درباره‌ی نسخه‌ی کامپایلر",
      text: "ویژگی‌های ناپایدار بین نسخه‌های Nightly ممکن است تغییر کنند. اگر کدی از این راهنما خطای \"feature has been stable\" یا \"removed\" داد، پیام خطا را بخوانید — معمولاً یا خودِ feature را بدون `#![feature(...)]` می‌توانید استفاده کنید، یا یک `feature` جدید جایگزین شده است. تاریخ آخرین به‌روزرسانی این راهنما: دی‌ماه ۱۴۰۵.",
    },
    { t: "h2", text: "چک‌لیست پیش‌رفت" },
    {
      t: "list",
      items: [
        "`rustup` نصب شده و `cargo --version` روی Nightly پاسخ می‌دهد",
        "`rust-toolchain.toml` در ریشه‌ی پروژه قرار دارد",
        "کامپوننت‌های `rust-src` و `llvm-tools-preview` نصب شده‌اند",
        "`qemu-system-x86_64` در PATH است",
        "`cargo run` خروجی Hello World می‌دهد",
      ],
    },
  ],
};
