import type { Chapter } from "../types";

export const ch04: Chapter = {
  slug: "minimal-kernel",
  num: 4,
  part: "بنیان‌ها",
  title: "هسته‌ی مینیمال و اولین بوت",
  subtitle: "اتصال به کِرِیت bootloader، چاپ روی پورت سریال و خروج تمیز از QEMU",
  minutes: 15,
  blocks: [
    {
      t: "p",
      text: "باینری باره‌متالِ فصل قبل را می‌توان با `qemu-system-x86_64 -kernel` هم اجرا کرد، اما آن راه، کِرنل را در حالت ۱۶ بیتی Real Mode اجرا می‌کند و خیلی از قابلیت‌ها را از ما می‌گیرد. راه درست‌تر، استفاده از یک **بارگذار (Bootloader)** واقعی است که حالت ۶۴ بیتی Long Mode را فعال کند، صفحه‌بندی را تنظیم کند و فقط بعد از آن کِرنل ما را صدا بزند. کِرِیت `bootloader` دقیقاً همین کار را می‌کند و ما می‌توانیم کِرنل را مثل یک باینری Rust معمولی توسعه دهیم.",
    },
    { t: "h2", text: "نصب و کار با کِرِیت `bootloader` و `bootimage`" },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml — وابستگی‌های جدید",
      code: `[dependencies]
bootloader = "0.9"`,
    },
    {
      t: "p",
      text: "کِرِیت `bootloader` در نسخه ۰.۹ به یک ابزار کمکی به نام `bootimage` نیاز دارد که از سورس کِرِیت یک **تصویر بوت‌پذیر** (فایل `.bin` خام شامل bootloader + کِرنل ELF) می‌سازد. این ابزار به کامپوننت `llvm-tools-preview` نیاز دارد که در فصل دوم نصب کردیم.",
    },
    {
      t: "code",
      lang: "bash",
      title: "نصب ابزار ساخت تصویر",
      code: `cargo install bootimage
rustup component add llvm-tools-preview`,
    },
    {
      t: "note",
      kind: "warn",
      title: "نسخه‌ی ۰.۹ در برابر ۰.۱۱",
      text: "این راهنما برای شروع از API پایدار و مستندِ `bootloader v0.9` استفاده می‌کند که همراه `bootimage` کار می‌کند. نسخه‌ی ۰.۱۱ معماری جدیدی دارد: پشتیبانی UEFI، فریم‌بافر گرافیکی و ساخت خودکار توسط یک کِرِیت ثانویه (`bootloader` به‌جای `bootimage`)، اما API آن متفاوت است. در فصل بعد مستقیماً با UEFI و کِرِیت `uefi` کار می‌کنیم و در فصل «گام‌های بعدی» مسیر مهاجرت به ۰.۱۱ را هم بررسی می‌کنیم.",
    },
    { t: "h2", text: "خروج تمیز از QEMU با `isa-debug-exit`" },
    {
      t: "p",
      text: "پیش از بوت، یک مسئله‌ی عملی را حل کنیم: وقتی کِرنل ما `loop {}` می‌زند، QEMU هرگز بسته نمی‌شود و باید دستی آن را Kill کنیم. QEMU یک دستگاه شبیه‌سازی‌شده به نام `isa-debug-exit` دارد که نوشتن روی آن باعث بسته شدن Emulator با یک Exit Code مشخص می‌شود. این دستگاه دو پارامتر می‌گیرد: `iobase` (آدرس پورت I/O، معمولاً `0xf4` برای x86_64) و `iosize` (۴ بایت).",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — خروج از QEMU",
      code: `use x86_64::instructions::port::Port;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u32)]
pub enum QemuExitCode {
    Success = 0x10,
    Failed = 0x11,
}

pub fn exit_qemu(exit_code: QemuExitCode) -> ! {
    unsafe {
        let mut port = Port::new(0xf4);
        port.write(exit_code as u32);
    }
    loop {} // دستیابی به اینجا یعنی چیزی خراب است
}`,
    },
    {
      t: "p",
      text: "دستگاه `isa-debug-exit` مقدار نوشته‌شده را با فرمول `(value << 1) | 1` به Exit Code تبدیل می‌کند. پس `Success = 0x10` روی میزبان کد `33` می‌دهد و `Failed = 0x11` کد `35`. به‌خاطر همین تبدیل، هیچ‌وقت نمی‌توانید Exit Code صفر تولید کنید؛ ابزار `bootimage` در فصل تست این مشکل را با `test-success-exit-code` حل می‌کند.",
    },
    { t: "h2", text: "چاپ روی پورت سریال (UART)" },
    {
      t: "p",
      text: "چاپ متن روی صفحه‌ی VGA را در فصل‌های بعدی انجام می‌دهیم، اما سریال برای دیباگ مهم‌تر است: وقتی کِرنل کرش می‌کند یا صفحه‌ی VGA هنوز آماده نیست، **پورت سریال COM1 (آدرس `0x3F8`)** مکان امن و استاندارد ارسال متن است. QEMU می‌تواند این پورت را به stdin/stdout میزبان وصل کند و ما خروجی را مستقیم در ترمینال ببینیم. از کِرِیت آماده‌ی `uart_16550` استفاده می‌کنیم که راه‌اندازی و نوشتن UART را مدیریت می‌کند.",
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml — وابستگی سریال",
      code: `[dependencies]
bootloader = "0.9"
uart_16550 = "0.10"
spin = "0.9"
lazy_static = { version = "1.5", features = ["spin_no_std"] }`,
    },
    {
      t: "code",
      lang: "rust",
      title: "src/serial.rs",
      code: `use lazy_static::lazy_static;
use spin::Mutex;
use uart_16550::SerialPort;

lazy_static! {
    pub static ref SERIAL1: Mutex<SerialPort> = {
        let mut serial_port = unsafe { SerialPort::new(0x3F8) };
        serial_port.init();
        Mutex::new(serial_port)
    };
}

#[doc(hidden)]
pub fn _print(args: ::core::fmt::Arguments) {
    use core::fmt::Write;
    use x86_64::instructions::interrupts;

    interrupts::without_interrupts(|| {
        SERIAL1
            .lock()
            .write_fmt(args)
            .expect("Printing to serial failed");
    });
}

#[macro_export]
macro_rules! serial_print {
    ($($arg:tt)*) => {
        $crate::serial::_print(format_args!($($arg)*))
    };
}

#[macro_export]
macro_rules! serial_println {
    () => ($crate::serial_print!("\\n"));
    ($fmt:expr) => ($crate::serial_print!(concat!($fmt, "\\n")));
    ($fmt:expr, $($arg:tt)*) => {
        $crate::serial_print!(concat!($fmt, "\\n"), $($arg)*)
    };
}`,
    },
    {
      t: "p",
      text: "چند نکته‌ی مهم در این کد: `SerialPort::new` فقط آدرس را ذخیره می‌کند؛ متد `init` است که نرخ باود (معمولاً ۳۸۴۰۰)، طول داده (۸ بیت) و FIFO را پیکربندی می‌کند. `lazy_static` به‌همراه `spin_no_std` اجازه می‌دهد یک آبجکت Static با مقدارِ به‌مرور ساخته‌شونده داشته باشیم، و `spin::Mutex` یک قفلِ Spinlock است که برای `no_std` طراحی شده. فراخوانی `write_fmt` داخل `without_interrupts` اتفاق می‌افتد تا اگر وسط چاپ، وقفه‌ای اتفاق بیفتد و آن وقفه هم بخواهد چاپ کند، به Deadlock نرسیم (در فصل وقفه‌ها کامل توضیح می‌دهیم).",
    },
    { t: "h2", text: "بوت کردن و اجرا" },
    {
      t: "p",
      text: "حالا نقطه‌ی ورود را به کِرِیت `bootloader` تحویل می‌دهیم. ماکروی `entry_point!` یک تابع Rust معمولی را به نقطه‌ی ورود واقعی (`_start`) تبدیل می‌کند و **امضای تابع** را در زمان کامپایل تایید می‌کند — وقتی بعداً از BootInfo استفاده کنیم، این بررسی جلوی باگ‌های سکوت‌گونه را می‌گیرد.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — نهایی این فصل",
      code: `#![no_std]
#![no_main]

use core::panic::PanicInfo;
use os_rust::{QemuExitCode, exit_qemu, serial_println};
// اگر نام crate شما متفاوت است، خودش را جایگزین os_rust کنید

#[panic_handler]
fn panic(_info: &PanicInfo) -> ! {
    serial_println!("[kernel] PANIC!");
    exit_qemu(QemuExitCode::Failed);
}

bootloader::entry_point!(kernel_start);
fn kernel_start() -> ! {
    serial_println!("[kernel] hello from bare metal!");
    exit_qemu(QemuExitCode::Success);
}`,
    },
    {
      t: "note",
      kind: "info",
      title: "ساختار پروژه: lib.rs یا فقط main.rs؟",
      text: "از این فصل به بعد منطقی است کد را در `src/lib.rs` نگه دارید و `main.rs` فقط نقطه‌ی ورود باشد؛ این تفکیک در فصل تست ضروری می‌شود. اگر فعلاً همه‌چیز در `main.rs` است مشکلی نیست؛ فقط مطمئن شوید ماکروی `serial_println!` در همان کِرِیت تعریف و استفاده می‌شود.",
    },
    {
      t: "p",
      text: "برای راحت‌تر شدن اجرا، یک runner تعریف می‌کنیم تا `cargo run` مستقیماً QEMU را اجرا کند:",
    },
    {
      t: "code",
      lang: "toml",
      title: ".cargo/config.toml — افزودن runner",
      code: `# این بلوک را به .cargo/config.toml اضافه کنید
[target.'cfg(target_os = "none")']
runner = "bootimage run"`,
    },
    {
      t: "code",
      lang: "bash",
      title: "اجرای کِرنل",
      code: `cargo run

# خروجی مورد انتظار در ترمینال:
# [kernel] hello from bare metal!
# و QEMU با کد ۳۳ بسته می‌شود (exit code 33)`,
    },
    {
      t: "p",
      text: "اگر می‌خواهید خروجی QEMU را رؤیت کنید، به‌جای runner می‌توانید تصویر را دستی بسازید و اجرا کنید:",
    },
    {
      t: "code",
      lang: "bash",
      title: "اجرای دستی با دیدن خروجی سریال",
      code: `bootimage --bin os_rust   # ساخت تصویر بوت‌پذیر
qemu-system-x86_64 \\
  -drive format=raw,file=target/x86_64-os_rust/debug/bootimage-os_rust.bin \\
  -serial stdio -display none`,
    },
    {
      t: "note",
      kind: "tip",
      title: "تبریک!",
      text: "درست همین لحظه، کد Rust شما مستقیماً روی پردازنده‌ی مجازی اجرا شده است — بدون سیستم‌عامل، بدون Runtime، فقط شما و CPU. این معماری پایه‌ای است که بقیه‌ی راهنما روی آن بنا می‌شود.",
    },
  ],
};
