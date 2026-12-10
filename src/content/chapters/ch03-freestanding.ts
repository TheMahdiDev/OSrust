import type { Chapter } from "../types";

export const ch03: Chapter = {
  slug: "freestanding",
  num: 3,
  part: "بنیان‌ها",
  title: "باینری مستقل و تارگت سفارشی",
  subtitle: "کنار گذاشتن کتابخانه‌ی استاندارد، تعریف نقطه‌ی ورود دستی و ساخت تارگت x86_64 اختصاصی",
  minutes: 14,
  blocks: [
    {
      t: "p",
      text: "در این فصل اولین قدم واقعی کِرنل‌نویسی را برمی‌داریم: تولید یک **باینری مستقل (Freestanding Binary)** که بدون سیستم‌عامل و بدون کتابخانه‌ی استاندارد کامپایل و لینک می‌شود. پس از آن یک **تارگت سفارشی** برای x86_64 تعریف می‌کنیم که ویژگی‌های خاص کِرنل‌نویسی (مثل نبود SSE و Red Zone) را اعمال کند.",
    },
    { t: "h2", text: "بدون کتابخانه‌ی استاندارد: `no_std`" },
    {
      t: "p",
      text: "کتابخانه‌ی استاندارد (`std`) فرض می‌کند زیر آن یک سیستم‌عامل فعال است: برای I/O از `syscall` استفاده می‌کند، Threadها را با کمک OS می‌سازد و حافظه را از همان می‌گیرد. برای کِرنل این فرض غلط است، پس با صفت `#![no_std]` آن را خاموش می‌کنیم. در عوض کِرِیت `core` در دسترس می‌ماند — نسخه‌ای از `std` که به هیچ محیط اجرایی وابسته نیست: انواع پایه (`Result`، `Option`، `slice`ها)، `fmt`، `iterators` و ترایت‌های پایه در آن هستند.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — نخستین نسخه",
      code: `#![no_std]                 // بدون کتابخانه‌ی استاندارد
#![no_main]                // بدون نقطه‌ی ورود معمولِ Rust (main)

use core::panic::PanicInfo;

// این تابع هنگام panic فراخوانی می‌شود
#[panic_handler]
fn panic(_info: &PanicInfo) -> ! {
    loop {}
}

// نقطه‌ی ورود واقعی؛ لینکر به‌طور پیش‌فرض دنبال نام _start می‌گردد
#[unsafe(no_mangle)]
pub extern "C" fn _start() -> ! {
    loop {}
}`,
    },
    {
      t: "list",
      items: [
        "`#![no_main]` یعنی همان `main` معمولی که «لایه‌ی Runtime زبان» آن را صدا می‌زد حذف می‌شود؛ Runtime راست به‌دلیل وابستگی به سیستم‌عامل مفقود است و باید خودمان نقطه‌ی ورود تعریف کنیم.",
        "`#[unsafe(no_mangle)]` مانع تغییر نام (Name Mangling) تابع توسط کامپایلر می‌شود تا لینکر بتواند نام دقیق `_start` را پیدا کند.",
        "`extern \"C\"` یعنی ABI تابع مطابق قرارداد C باشد (که نقطه‌ی ورود معمولِ آن است).",
        "`-> !` یعنی تابع هرگز برنمی‌گردد؛ این نقطه‌ی ورود نهایی کِرنل است و به هیچ‌جا بازگشتی وجود ندارد.",
        "`#[panic_handler]` اجباری است: چون `std` رفتار panic را تعریف می‌کرد، حالا باید خودمان تعریف کنیم. فعلاً بی‌نهایت لوپ می‌زنیم؛ در فصل‌های بعدی می‌بینیم چطور پیام panic را روی سریال/صفحه چاپ کنیم.",
      ],
    },
    {
      t: "note",
      kind: "info",
      title: "درباره‌ی `unsafe(no_mangle)`",
      text: "از ویرایش ۲۰۲۴ به بعد، صفتی که رفتار تعریف‌نشده می‌تواند ایجاد کند باید داخل `unsafe(...)` نوشته شود — در نسخه‌های قدیمی‌تر فقط `#[no_mangle]` می‌بینید. هر دو معنای یکسانی دارند.",
    },
    { t: "h2", text: "مشکل لینک‌کردن در هر سیستم‌عامل" },
    {
      t: "p",
      text: "پس از کامپایل، لینکرِ سیستم‌عامل میزبان تلاش می‌کند با فرض وجود C Runtime فایل اجرایی بسازد و فراخوانی‌های `printf` یا `runtime_start` پیدا می‌کند که وجود ندارند. در فاز آزمایشی `no_std` (قبل از تارگت سفارشی) می‌توانیم با پرچم‌های لینکر این وابستگی‌ها را خاموش کنیم:",
    },
    {
      t: "code",
      lang: "toml",
      title: ".cargo/config.toml — پرچم‌های لینکر برای هر میزبان",
      code: `# در .cargo/config.toml
[target.'cfg(target_os = "linux")']
rustflags = ["-C", "link-arg=-nostartfiles"]

[target.'cfg(target_os = "windows")']
rustflags = ["-C", "link-args=/ENTRY:_start /SUBSYSTEM:console"]

[target.'cfg(target_os = "macos")']
rustflags = ["-C", "link-args=-e __start -static -nostartfiles"]`,
    },
    {
      t: "note",
      kind: "warn",
      title: "این فقط یک آزمایش موقت است",
      text: "این تنظیمات برای تست `no_std` روی میزبان است و برای کِرنل واقعی کاربردی ندارند: کِرنل ما برای میزبانِ هیچ سیستم‌عاملی بیلد نمی‌شود؛ برای «بدون سیستم‌عامل» بیلد می‌شود. راه حل درست، تارگت سفارشی است که همین پایین می‌سازیم.",
    },
    { t: "h2", text: "تارگت سفارشی برای x86_64" },
    {
      t: "p",
      text: "Rust اجازه می‌دهد تارگت‌های جدید را به‌صورت فایل JSON تعریف کنیم. برای کِرنل چند تنظیم اختصاصی لازم است: استفاده از لینکر LLVM بدون وابستگی به toolchain سیستم، بی‌اعتبار کردن **Red Zone** (ناحیه‌ای ۱۲۸ بایتی زیر Stack Pointer که در کِرنل خطرناک است چون وقفه‌ها آن را بدون اطلاع ما بازنویسی می‌کنند)، خاموش کردن MMX/SSE (رجیسترهای Vector که Kernel از آن‌ها استفاده نمی‌کند و باز‌ذخیره‌شان در وقفه‌ها هزینه‌بر است) و استراتژی panic از نوع abort.",
    },
    {
      t: "code",
      lang: "json",
      title: "x86_64-os_rust.json (در ریشه‌ی پروژه)",
      code: `{
  "llvm-target": "x86_64-unknown-none",
  "data-layout": "e-m:e-p270:32:32-p271:32:32-p272:64:64-i64:64-i128:128-f80:128-n8:16:32:64-S128",
  "arch": "x86_64",
  "target-endian": "little",
  "target-pointer-width": 64,
  "target-c-int-width": 32,
  "os": "none",
  "executables": true,
  "linker-flavor": "ld.lld",
  "linker": "rust-lld",
  "panic-strategy": "abort",
  "disable-redzone": true,
  "features": "-mmx,-sse,+soft-float"
}`,
    },
    {
      t: "p",
      text: "حالا این تارگت را در تنظیمات Cargo معرفی می‌کنیم و ویژگی `build-std` را فعال می‌کنیم تا کامپایلر، `core` و `compiler_builtins` را با همین تارگت از سورس باز‌کامپایل کند (کتابخانه‌های پیش‌کامپایل‌شده فقط برای تارگت‌های رسمی موجودند):",
    },
    {
      t: "code",
      lang: "toml",
      title: ".cargo/config.toml — تنظیمات نهایی این فصل",
      code: `# در .cargo/config.toml
[unstable]
json-target-spec = true
build-std-features = ["compiler-builtins-mem"]
build-std = ["core", "compiler_builtins"]

[build]
target = "x86_64-os_rust.json"`,
    },
    {
      t: "note",
      kind: "tip",
      title: "جایگزین: تارگت رسمی `x86_64-unknown-none`",
      text: "از Rust 1.71 به بعد تارگت باره‌متالِ `x86_64-unknown-none` به‌صورت رسمی موجود است و برای شروع کار می‌توانید از آن هم استفاده کنید (`rustup target add x86_64-unknown-none`). تارگت سفارشی JSON این مزیت را دارد که هر جزئیات (مثل disable-redzone و features) را دقیق کنترل می‌کنید و برای آموزش بهتر است. کِرِیت `bootloader` در ادامه از `os = \"none\"` استفاده می‌کند که هر دو تارگت دارند.",
    },
    { t: "h2", text: "بیلد و بررسی خروجی" },
    {
      t: "code",
      lang: "bash",
      title: "کامپایل برای تارگت سفارشی",
      code: `cargo build
# خروجی: target/x86_64-os_rust/debug/os_rust

# بررسی نوع فایل: باید یک ELF executable x86-64 باشد
file target/x86_64-os_rust/debug/os_rust`,
    },
    {
      t: "p",
      text: "خروجی یک فایل ELF استاندارد است — دقیقاً همان فرمتی که Loaderهای سخت‌افزاری و کِرِیت‌های بارگذاری انتظار دارند. نمی‌توانید آن را روی سیستم‌عامل اجرا کنید (نقطه‌ی ورودش `main` ندارد و از هیچ API میزبانی استفاده نمی‌کند)، اما می‌توانید محتوایش را با ابزارهایی مثل `objdump -d` ببینید: اسمبلی x86_64 واقعی که آدرس‌های فیزیکی برمی‌گرداند.",
    },
    {
      t: "note",
      kind: "warn",
      title: "خطای `rust-src`",
      text: "اگر بیلد با خطای \"can't find crate for core\" متوقف شد، مطمئن شوید `rustup component add rust-src` را در Toolchain فعال (Nightly) اجرا کرده‌اید و `rust-toolchain.toml` در ریشه‌ی پروژه است.",
    },
    { t: "h2", text: "خلاصه‌ی فصل" },
    {
      t: "list",
      items: [
        "`#![no_std]` کتابخانه‌ی استاندارد را کنار می‌گذارد و `core` می‌ماند",
        "`#![no_main]` + تابع `_start` با `extern \"C\"` و `no_mangle` نقطه‌ی ورود دستی می‌سازد",
        "`#[panic_handler]` اجباری است و باید `-> !` باشد",
        "تارگت JSON سفارشی مشخص می‌کند کِرنل چگونه تولید شود: بدون SSE و Red Zone، با لینکر LLVM و panic=abort",
        "`build-std` اجازه می‌دهد `core` برای تارگت سفارشی از سورس کامپایل شود",
      ],
    },
    {
      t: "note",
      kind: "src",
      title: "بیشتر بخوانید",
      text: "فصل «A Freestanding Rust Binary» و «Minimal Rust Kernel» از بلاگ Writing an OS in Rust (os.phil-opp.com)، و صفحه‌ی «Custom Targets» در book.rust-lang.org مستند رسمی تعریف تارگت JSON است.",
    },
  ],
};
