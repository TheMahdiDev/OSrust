import type { Chapter } from "../types";

export const ch12: Chapter = {
  slug: "testing",
  num: 14,
  part: "مهندسی نرم‌افزار",
  title: "تست روی باره‌متال",
  subtitle: "فریم‌ورک تست سفارشی، خروج کنترل‌شده از QEMU و تست‌های یکپارچه برای کِرنل",
  minutes: 13,
  blocks: [
    {
      t: "p",
      text: "تست کِرنل چالش‌برانگیزتر از برنامه‌های معمولی است: هیچ سیستم‌عاملی زیرِ تست اجرا نمی‌شود، پس `cargo test` عادی کار نمی‌کند. راه‌حل ما سه‌لایه است: ۱) با ویژگی `custom_test_frameworks` خودمان Runner را تعریف می‌کنیم، ۲) با دستگاه `isa-debug-exit` خروج QEMU را کنترل می‌کنیم، ۳) با پرچم‌های تست QEMU، خروجی سریال را به ترمینال می‌آوریم. نتیجه: `cargo test` معمولی که روی CI هم اجرا می‌شود.",
    },
    { t: "h2", text: "ساختار پروژه: lib.rs و main.rs" },
    {
      t: "p",
      text: "برای تست دوگانه، کد کِرنل به `src/lib.rs` منتقل می‌شود و `main.rs` فقط نقطه‌ی ورود را از lib صدا می‌زند. دلیل: تست‌های یکپارچه هر کدام یک باینری جدا هستند که باید کد کِرنل را «به‌عنوان کتابخانه» ببینند.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/lib.rs — فریم‌ورک تست",
      code: `#![cfg_attr(test, no_main)]
#![feature(custom_test_frameworks)]
#![test_runner(crate::test_runner)]
#![reexport_test_harness_main = "test_main"]

use core::panic::PanicInfo;

pub trait Testable {
    fn run(&self) -> ();
}

impl<T> Testable for T
where
    T: Fn(),
{
    fn run(&self) {
        // نام تابع تست را روی سریال چاپ کن
        serial_print!("{}...\\t", core::any::type_name::<T>());
        self();
        serial_println!("[ok]");
    }
}

pub fn test_runner(tests: &[&dyn Testable]) {
    serial_println!("Running {} tests", tests.len());
    for test in tests {
        test.run();
    }
    exit_qemu(QemuExitCode::Success);
}

// نقطه‌ی ورود ویژه‌ی تست‌ها
#[cfg(test)]
#[unsafe(no_mangle)]
pub extern "C" fn _start() -> ! {
    init();
    test_main();
    hlt_loop();
}

pub fn test_panic_handler(info: &PanicInfo) -> ! {
    serial_println!("[failed]\\n");
    serial_println!("Error: {}\\n", info);
    exit_qemu(QemuExitCode::Failed);
}

#[cfg(test)]
#[panic_handler]
fn panic(info: &PanicInfo) -> ! {
    test_panic_handler(info)
}`,
    },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — نقطه‌ی ورود عادی و تست",
      code: `#![no_std]
#![no_main]

use core::panic::PanicInfo;
use os_rust::{println, QemuExitCode, exit_qemu};

#[unsafe(no_mangle)]
pub extern "C" fn _start() -> ! {
    println!("Hello World!");

    os_rust::init();

    #[cfg(test)]
    os_rust::test_main();

    println!("It did not crash!");
    os_rust::hlt_loop();
}

#[panic_handler]
fn panic(info: &PanicInfo) -> ! {
    println!("{}", info);
    os_rust::hlt_loop();
}`,
    },
    { t: "h2", text: "پیکربندی تست در Cargo.toml" },
    {
      t: "p",
      text: "بخش `[package.metadata.bootimage]` مشخص می‌کند که هنگام اجرای تست، QEMU با چه دستگاه‌هایی بوت شود: دستگاه خروج (`isa-debug-exit`)، اتصال سریال به stdio برای دیدن نتایج، و بدون نمایش گرافیک.",
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml — تنظیمات تست",
      code: `[package.metadata.bootimage]
test-args = [
    "-device", "isa-debug-exit,iobase=0xf4,iosize=0x04",
    "-serial", "stdio",
    "-display", "none",
]
test-success-exit-code = 33       # (0x10 << 1) | 1
test-timeout = 300                # پنج دقیقه برای هر تست`,
    },
    {
      t: "note",
      kind: "info",
      title: "چرا ۳۳؟",
      text: "دستگاه `isa-debug-exit` کد نوشته‌شده را با فرمول `(value << 1) | 1` به Exit Code میزبان تبدیل می‌کند، پس `Success = 0x10` می‌شود `33`. ابزار bootimage این کد را به صفر ترجمه می‌کند تا cargo موفقیت را درست تشخیص دهد؛ بدون این تنظیم، cargo هر اجرای QEMU را شکست می‌شمرد.",
    },
    { t: "h2", text: "نوشتن تست‌های یکپارچه" },
    {
      t: "p",
      text: "تست‌های یکپارچه در پوشه‌ی `tests/` قرار می‌گیرند و هر فایل یک باینری مستقل است که به‌جای کِرنل اصلی بوت می‌شود. ساده‌ترین تست: بررسی اینکه کِرنل اصلاً بوت می‌شود:",
    },
    {
      t: "code",
      lang: "rust",
      title: "tests/basic_boot.rs",
      code: `#![no_std]
#![no_main]
#![feature(custom_test_frameworks)]
#![test_runner(os_rust::test_runner)]
#![reexport_test_harness_main = "test_main"]

use core::panic::PanicInfo;
use os_rust::println;

#[unsafe(no_mangle)]
pub extern "C" fn _start() -> ! {
    test_main();
    os_rust::hlt_loop();
}

fn test_runner(tests: &[&dyn Fn()]) {
    unimplemented!(); // در بخش بعدی جایگزین می‌کنیم
}

#[panic_handler]
fn panic(info: &PanicInfo) -> ! {
    os_rust::test_panic_handler(info)
}

#[test_case]
fn test_println() {
    println!("test_println output");
}`,
    },
    {
      t: "p",
      text: "برای تست‌های ریزتر و خواناتر، یک Runner مشترک در `tests/lib.rs` بسازید و همه‌ی تست‌ها آن را import کنند. یک تست مهم‌تر: بررسی اینکه `println!` واقعاً روی صفحه نوشته است — با خواندن مستقیم بافر VGA:",
    },
    {
      t: "code",
      lang: "rust",
      title: "تست خروجی VGA — خواندن مستقیم بافر",
      code: `#[test_case]
fn test_println_output() {
    let s = "Some test string that fits on a single line";
    println!("{}", s);
    for (i, c) in s.chars().enumerate() {
        let screen_char = WRITER.lock().buffer.chars[BUFFER_HEIGHT - 2][i].read();
        assert_eq!(char::from(screen_char.ascii_character), c);
    }
}`,
    },
    { t: "h2", text: "تست Should-Panic" },
    {
      t: "p",
      text: "برای تست رفتار خطا (مثلاً اینکه Index out of bounds واقعاً panic می‌دهد)، باید یک تست بنویسیم که انتظار panic دارد و اگر panic نشد، شکست بخورد. پیاده‌سازی کاملش کمی ظریف است چون panic handler باید متن انتظار را چک کند و اگر مطابقت نداشت، به هندلر عادی برساند — کد کامل در برنچ post-05 مخزن blog_os موجود است. ایده‌ی اصلی:",
    },
    {
      t: "code",
      lang: "rust",
      title: "tests/should_panic.rs — ایده‌ی اصلی",
      code: `#[test_case]
fn test_expect_panic() {
    serial_print!("should_panic::test_expect_panic...\\t");
    ShouldPanic::with_message("Index out of bounds", || {
        // کدی که باید panic کند
        let _ = v[5];
    });
}`,
    },
    { t: "h2", text: "اجرای تست‌ها" },
    {
      t: "code",
      lang: "bash",
      title: "دستورات تست",
      code: `# همه‌ی تست‌ها (unit + integration)
cargo test

# فقط تست‌های یکپارچه‌ی basic_boot
cargo test --test basic_boot

# اجرای تست بدون باز‌کامپایل
cargo test --no-run`,
    },
    {
      t: "code",
      lang: "text",
      title: "خروجی مورد انتظار",
      code: `Running 4 tests
should_panic::test_should_panic...       [ok]
test_println...                          [ok]
test_println_output...                   [ok]
simple_allocation...                     [ok]`,
    },
    {
      t: "note",
      kind: "tip",
      title: "تست‌ها را جدی بگیرید",
      text: "بعد از هر تغییر در فصل‌های بعدی (مثلاً تغییر تخصیص‌دهنده یا فعال‌کردن وقفه‌ها) `cargo test` را اجرا کنید. تست `many_boxes` و `many_boxes_long_lived` در tests/heap_allocation.rs به‌طور عالی کیفیت تخصیص‌دهنده‌ی حافظه را می‌سننجند — هم‌اکنون می‌توانید آن فایل تست را از blog_os برنچ post-11 بگیرید.",
    },
    {
      t: "note",
      kind: "src",
      title: "منابع",
      text: "فصل‌های «Unit Testing» و «Integration Testing» از بلاگ Writing an OS in Rust؛ مستندات bootimage در crates.io/crates/bootimage برای همه‌ی گزینه‌های `test-*`.",
    },
  ],
};
