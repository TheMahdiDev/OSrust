import type { Chapter } from "../types";

export const chUEFI: Chapter = {
  slug: "uefi",
  num: 5,
  part: "بنیان‌ها",
  title: "بوت با UEFI — بارگذار خودمان را می‌سازیم",
  subtitle: "اپلیکیشن UEFI با کِرِیت uefi، فریم‌بافر گرافیکی GOP، خواندن کِرنل از دیسک و خروج از Boot Services",
  minutes: 20,
  blocks: [
    {
      t: "p",
      text: "در فصل قبل از کِرِیت `bootloader` استفاده کردیم تا بی‌درنگ به منطق کِرنل برسیم. اما برای یک سیستم‌عامل‌نویس، لحظه‌ی روشن‌شدن دستگاه یک دنیای جذاب است: Firmware چه می‌کند؟ کد ما از کجا لود می‌شود و چه چیزهایی به کِرنل تحویل داده می‌شود؟ در این فصل زیر پناه را می‌رویم و خودمان یک **بارگذار UEFI** با Rust می‌سازیم — دقیقاً همان اولین قطعه‌ای که بعد از روشن‌شدن رایانه اجرا می‌شود. در کنارش معروف‌ترین ابزار UEFI در اکوسیستم راست، یعنی کِرِیت `uefi` (پروژه‌ی uefi-rs)، را یاد می‌گیریم و با **فریم‌بافر گرافیکی GOP** اولین پیکسل‌هایمان را روی صفحه می‌کشیم.",
    },
    { t: "h2", text: "UEFI چیست و چه فرقی با BIOS دارد؟" },
    {
      t: "p",
      text: "UEFI (مخفف Unified Extensible Firmware Interface) فریم‌ورک مدرنی است که جایگزین BIOS شده است. BIOS چیزی جز کد ۱۶ بیتیِ موروثی از دهه‌ی ۸۰ نبود: پردازنده در Real Mode روشن می‌شد، انتزاع دیسک ضعیف بود و گرافیک فقط از طریق حالت‌های دست‌وپاگیر VGA در دسترس بود. UEFI در عوض خودش مثل یک «سیستم‌عامل کوچک» رفتار می‌کند: یک محیط اجرای ۶۴ بیتی با سرویس‌های استاندارد برای دیسک (می‌داند چطور FAT را بخواند)، گرافیک، شبکه و مدیریت حافظه. Firmware فقط یک «لودر بوت» نیست؛ یک API کامل است که ما می‌توانیم با Rust صدا بزنیم.",
    },
    {
      t: "list",
      items: [
        "**ESP (EFI System Partition):** پارتیشن FAT با ساختار استاندارد؛ فایل اجرایی `.efi` ما همان‌جا می‌نشیند و Firmware مستقیماً آن را اجرا می‌کند — دیگر نیازی به اسمبلی ۱۶ بیتی نیست.",
        "**Boot Services:** سرویس‌هایی که تا لحظه‌ی بوت در دسترس‌اند: خواندن دیسک، تخصیص حافظه، کنسول متنی و گرافیکی. کِرنل در نهایت باید `ExitBootServices` را صدا بزند و این سرویس‌ها خاموش شوند.",
        "**GOP (Graphics Output Protocol):** دسترسی خطی و مستقیم به یک **فریم‌بافر پیکسلی** — همان چیزی که حالت متن VGA ما نداشت و در فصل‌های «گام‌های بعدی» به آن اشاره شد.",
        "**پروتکل‌ها:** UEFI با مفهوم «پروتکل» کار می‌کند؛ هر پروتکل یک GUID و یک جدول از توابع است — از نظر ذهنی، شبیه یک Trait در راست است که Firmware پیاده‌سازی کرده.",
      ],
    },
    {
      t: "note",
      kind: "info",
      title: "رابطه با کِرِیت bootloader",
      text: "کِرِیت `bootloader` نسخه ۰.۱۱ به بعد دقیقاً همین کار را در پس‌زمینه انجام می‌دهد: یک اپلیکیشن UEFI می‌سازد، کِرنل ELF را لود می‌کند و `ExitBootServices` را صدا می‌زند. ما در این فصل این مکانیزم را دستی بازسازی می‌کنیم تا برای همیشه بدانید «پشت صحنه» چه اتفاقی می‌افتد — بعد از این فصل، مستندات کِرِیت‌های bootloader و Limine برایتان کاملاً شفاف خواهد بود.",
    },
    { t: "h2", text: "آماده‌سازی ابزارها" },
    {
      t: "p",
      text: "برای ساخت اپلیکیشن UEFI به دو چیز نیاز داریم: **تارگت `x86_64-unknown-uefi`** (یک تارگت رسمی راست که باینری PE/COFF با پسوند `.efi` تولید می‌کند و برخلاف کِرنل‌های `no_std` با نسخه‌ی پایدار Rust هم کار می‌کند) و **OVMF**، نسخه‌ی متن‌باز Firmware UEFI که QEMU با آن بوت می‌کند.",
    },
    {
      t: "code",
      lang: "bash",
      title: "نصب تارگت و Firmware",
      code: `rustup target add x86_64-unknown-uefi
sudo apt install qemu-system-x86 ovmf   # Ubuntu/Debian
# مسیر فایل‌های OVMF معمولاً /usr/share/OVMF/ است`,
    },
    { t: "h2", text: "اولین اپلیکیشن UEFI با Rust" },
    {
      t: "p",
      text: "بارگذار را در یک کِرِیت جدا می‌سازیم تا تارگت آن با تارگت کِرنل قاطی نشود. ساختار پیشنهادی:",
    },
    {
      t: "code",
      lang: "text",
      title: "ساختار Workspace",
      code: `os/
├── Cargo.toml        # ریشه‌ی Workspace
├── kernel/           # کِرنل فصل‌های قبل
└── boot_uefi/        # بارگذار UEFI ما`,
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml ها",
      code: `# Cargo.toml (ریشه)
[workspace]
members = ["kernel", "boot_uefi"]
resolver = "2"

# boot_uefi/Cargo.toml
[package]
name = "boot_uefi"
version = "0.1.0"
edition = "2021"

[dependencies]
uefi = { version = "0.41", features = ["panic_handler", "logger"] }
log = "0.4"`,
    },
    {
      t: "p",
      text: "دو feature مهم را می‌بینید: `panic_handler` باعث می‌شود کِرِیت خودش `#[panic_handler]` را فراهم کند (در فصل ۳ این را دستی نوشتیم) و `logger` یک Logger آماده روی کنسول UEFI اضافه می‌کند که با ماکروهای کِرِیت `log` (`info!`, `warn!`, …) کار می‌کند. حالا اولین برنامه:",
    },
    {
      t: "code",
      lang: "rust",
      title: "boot_uefi/src/main.rs — اولین نسخه",
      code: `#![no_std]
#![no_main]

use core::time::Duration;
use log::info;
use uefi::prelude::*;

#[entry]
fn main() -> Status {
    // نصب logger و سرویس‌های کمکی uefi-rs
    uefi::helpers::init().unwrap();

    info!("Hello from the Rust bootloader!");
    println!("This text goes to the UEFI console");

    boot::stall(Duration::from_secs(2)); // توقف ۲ ثانیه

    Status::SUCCESS
}`,
    },
    {
      t: "p",
      text: "چند نکته: ماکروی `#[entry]` جایگزین نقطه‌ی ورود `efi_main` است و امضای تابع را در زمان کامپایل بررسی می‌کند — دقیقاً همان کاری که `entry_point!` در فصل ۴ برای کِرنل کرد. چون UEFI خودش نقطه‌ی ورود را مشخص می‌کند، `#![no_main]` لازم است. مقدار برگشتی از نوع `Status` است که کدهای خطای استاندارد UEFI را می‌پیچد. ماکروی `println!` هم به کنسول متن Firmware می‌نویسد — در QEMU همان پنجره‌ی گرافیکی است.",
    },
    { t: "h2", text: "ساخت و اجرا در QEMU" },
    {
      t: "code",
      lang: "bash",
      title: "ساخت",
      code: `cd boot_uefi
cargo build --target x86_64-unknown-uefi
# خروجی: target/x86_64-unknown-uefi/debug/boot_uefi.efi`,
    },
    {
      t: "p",
      text: "حالا باید فایل `.efi` را در ساختار استاندارد ESP بگذاریم. Firmware در معماری x86_64 به‌طور پیش‌فرض مسیر `\\EFI\\BOOT\\BOOTX64.EFI` را اجرا می‌کند، پس فایل را با همین نام کپی می‌کنیم:",
    },
    {
      t: "code",
      lang: "bash",
      title: "ساخت پوشه‌ی ESP",
      code: `mkdir -p esp/EFI/BOOT
cp target/x86_64-unknown-uefi/debug/boot_uefi.efi \\
   esp/EFI/BOOT/BOOTX64.EFI`,
    },
    {
      t: "p",
      text: "و اجرا با OVMF. ترفند `fat:rw:` در QEMU یک پوشه‌ی محلی را به‌صورت درایو FAT مجازی (قابل خواندن برای Firmware) ارائه می‌کند و برای توسعه عالی است — هر بار `cargo build` کنید، نسخه‌ی جدید بلافاصله در دسترس است:",
    },
    {
      t: "code",
      lang: "bash",
      title: "اجرای QEMU با Firmware UEFI",
      code: `qemu-system-x86_64 \\
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE.fd \\
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_VARS.fd \\
  -drive format=raw,file=fat:rw:esp \\
  -net none`,
    },
    {
      t: "p",
      text: "OVMF بالا می‌آید، ESP مجازی را می‌بیند، `BOOTX64.EFI` را اجرا می‌کند و پیام‌های ما روی کنسول گرافیکی ظاهر می‌شوند. برای پروسه‌ی تکرارشونده‌ی «بیلد + کپی + اجرا» یک اسکریپت کوچک بنویسید یا از Task Runner مثل just استفاده کنید.",
    },
    { t: "h2", text: "فریم‌بافر گرافیکی با GOP" },
    {
      t: "p",
      text: "حالا جذاب‌ترین بخش: به‌جای کاراکترهای ۸×۸ در حالت متن VGA، مستقیم **پیکسل** می‌کشیم. کافی است پروتکل `GraphicsOutput` را پیدا و باز کنیم؛ سپس سه اطلاعات کلیدی از حالت فعلی به دست می‌آید: `resolution` (ابعاد)، `stride` (طول یک ردیف کامل بر حسب بایت — ممکن است بزرگ‌تر از `width×4` باشد) و `pixel_format` (ترتیب بایت‌های رنگ).",
    },
    {
      t: "code",
      lang: "rust",
      title: "boot_uefi/src/main.rs — رسم گرادیان",
      code: `use uefi::prelude::*;
use uefi::proto::console::gop::{GraphicsOutput, PixelFormat};

fn draw_gradient() -> uefi::Result {
    // پیدا کردن هندلِ پروتکل GOP از Firmware
    let gop_handle = boot::get_handle_for_protocol::<GraphicsOutput>()?;
    // باز کردن انحصاری؛ ScopedProtocol هنگام Drop خودش پروتکل را آزاد می‌کند
    let mut gop = boot::open_protocol_exclusive::<GraphicsOutput>(gop_handle)?;

    let info = gop.current_mode_info();
    let (width, height) = info.resolution();
    let stride = info.stride();
    info!("GOP: {}x{}, stride={}, fmt={:?}", width, height, stride, info.pixel_format());

    // در QEMU فرمت پیش‌فرض معمولاً Bgr است
    if info.pixel_format() != PixelFormat::Bgr {
        info!("pixel format is not Bgr; see blt() for drawing");
    }

    let mut fb = gop.frame_buffer();
    for y in 0..height {
        for x in 0..width {
            let r = ((x * 255) / width) as u8;
            let b = ((y * 255) / height) as u8;
            // هر پیکسل ۴ بایت؛ ترتیب BGR در QEMU
            let idx = y * stride + x * 4;
            unsafe {
                fb.write_byte(idx + 0, b);    // آبی
                fb.write_byte(idx + 1, 0x40); // سبز ثابت
                fb.write_byte(idx + 2, r);    // قرمز
                fb.write_byte(idx + 3, 0x00); // padding
            }
        }
    }
    Ok(())
}`,
    },
    {
      t: "p",
      text: "مفهوم `stride` را جدی بگیرید: Firmware ممکن است هر ردیف را برای تراز به تعدادی بایت padding مزین کند، پس آدرس پیکسل `(x, y)` برابر `y * stride + x * 4` است نه `y * width * 4 + x * 4`. اشتباه رایجی است که تصویر کج و شکسته نشان می‌دهد. `write_byte` عملیات را Volatile انجام می‌دهد تا کامپایلر نوشتن‌ها را حذف یا جابه‌جا نکند — همان درسی که با `Volatile<...>` در فصل VGA گرفتیم.",
    },
    {
      t: "note",
      kind: "warn",
      title: "فرمت‌های پیکسل",
      text: "`PixelFormat` چهار مقدار دارد: `Rgb`، `Bgr`، `Bitmask` و `BltOnly`. در دو مورد اول ترتیب بایت‌ها ثابت است؛ در `Bitmask` باید ماسک‌های رنگ از `ModeInfo` را بخوانید و در `BltOnly` اصلاً دسترسی خطی به فریم‌بافر مجاز نیست و باید از متد `blt()` پروتکل استفاده کنید (کپی از طریق Firmware). در QEMU عملاً همیشه `Bgr` می‌گیرید، اما روی سخت‌افزار واقعی همه‌ی حالت‌ها ممکن‌اند.",
    },
    { t: "h2", text: "خواندن کِرنل از دیسک" },
    {
      t: "p",
      text: "بارگذار واقعی سه کار دیگر دارد: پیدا کردن فایل کِرنل روی دیسک، لود کردن آن در حافظه و پرش به نقطه‌ی ورودش. خواندن فایل با ماژول `uefi::fs` ساده شده است — سیست‌فایلی که تصویر خودمان از روی آن بوت شده را با پروتکل `SimpleFileSystem` می‌گیریم:",
    },
    {
      t: "code",
      lang: "rust",
      title: "خواندن فایل کِرنل از ESP",
      code: `use uefi::CString16;
use uefi::boot::{self, ScopedProtocol};
use uefi::fs::FileSystem;
use uefi::proto::media::fs::SimpleFileSystem;

fn read_kernel() -> Vec<u8> {
    let path = CString16::try_from("\\\\KERNEL.ELF").unwrap();
    // سیست‌فایلِ حجمِ تصویر بوت‌شده (ESP مجازی QEMU)
    let sfs: ScopedProtocol<SimpleFileSystem> =
        boot::get_image_file_system(boot::image_handle()).unwrap();
    let mut fs = FileSystem::new(sfs);
    fs.read(path.as_ref()).expect("failed to read KERNEL.ELF")
}`,
    },
    {
      t: "p",
      text: "قدم‌های بعدی بارگذار واقعی این‌هاست: ۱) فایل، یک **ELF** است — با کِرِیت `xmas-elf` هدرها را باز می‌کنیم؛ ۲) برای هر Segment از نوع `PT_LOAD` با `boot::allocate_pages` حافظه می‌گیریم و محتوا را کپی می‌کنیم؛ ۳) آدرس نقطه‌ی ورود (`e_entry`) را ذخیره می‌کنیم؛ ۴) نقشه‌ی حافظه و اطلاعات فریم‌بافر را در یک Struct مشخص (مثلاً یک Pointer ثابت که کِرنل با یک Magic Number تأییدش می‌کند) برای کِرنل می‌گذاریم. خود کِرنل هم باید به‌صورت ELF بیلد شود؛ مثلاً با تارگت `x86_64-unknown-none` به‌علاوه‌ی یک اسکریپت لینکر که آدرس بارگذاری را ثابت کند.",
    },
    { t: "h2", text: "خروج از Boot Services" },
    {
      t: "p",
      text: "تا اینجای کار مهمان Firmware بودیم: کنسول، تخصیص حافظه و دیسک را او مدیریت می‌کرد. کِرنل مالک کامل سخت‌افزار می‌خواهد؛ پس آخرین کاری که بارگذار می‌کند فراخوانی `exit_boot_services` است. از این نقطه به بعد همه‌ی سرویس‌های Firmware خاموش می‌شوند و نقشه‌ی نهایی حافظه به دست ما می‌رسد — همان چیزی که کِرنل برای ساخت Frame Allocator خودش (فصل ۸) لازم دارد.",
    },
    {
      t: "code",
      lang: "rust",
      title: "آخرین گام بارگذار",
      code: `// این باید آخرین کاری باشد که بارگذار انجام می‌دهد
let memory_map = unsafe { boot::exit_boot_services(None) };

// از اینجا به بعد: هیچ println/info/تخصیص UEFI مجاز نیست!

// نقشه‌ی حافظه را برای کِرنل یادداشت می‌کنیم
for desc in memory_map.entries() {
    if desc.ty == uefi::table::boot::MemoryType::CONVENTIONAL {
        // حافظه‌ی آزاد: پایه‌ی Frame Allocator کِرنل
        // desc.phys_start و desc.page_count آدرس و اندازه را می‌گویند
    }
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "بعد از ExitBootServices چه چیزهایی می‌سوزد؟",
      text: "کنسول متن (println)، logger کِرِیت uefi، تخصیص‌دهنده و Disk I/O همه مبتنی بر Boot Services بودند و دیگر کار نمی‌کنند. اگر کِرنل به فریم‌بافر GOP نیاز دارد، آدرس فیزیکی آن را قبل از خروج ذخیره کنید و بعداً با صفحه‌بندی خودتان نگاشت کنید. حتی Flush کردن Cache و خاموش‌کردن وقفه‌ها پیش از این فراخوانی، جزو وظایف بارگذارِ محتاط است.",
    },
    { t: "h2", text: "هنداف به کِرنل" },
    {
      t: "p",
      text: "حالا فقط یک پرش باقی مانده است: آدرس نقطه‌ی ورود کِرنل را به یک تابع تبدیل می‌کنیم و با پاس‌دادن اطلاعات بوت، کنترل را می‌دهیم. قرارداد فراخوانی را خودتان و کِرنلتان تعریف می‌کنید (اینجا ساده‌ترین حالت: یک آرگومان Pointer به Struct اطلاعات بوت):",
    },
    {
      t: "code",
      lang: "rust",
      title: "پرش نهایی",
      code: `// BootInfo شامل: آدرس فریم‌بافر + ابعاد/stride + Pointer نقشه‌ی حافظه + Magic
let boot_info_addr: u64 = /* آدرس Struct اطلاعاتی که ساختیم */;
let entry_addr: u64 = /* e_entry از ELF کِرنل */;

// تابع ورود کِرنل قرارداد خودش را دارد؛ اینجا extern "C" را انتخاب کرده‌ایم
let kernel_entry: extern "C" fn(u64) -> ! =
    unsafe { core::mem::transmute(entry_addr) };

kernel_entry(boot_info_addr); // از این لحظه، کِرنلِ ما مالک سیستم است`,
    },
    {
      t: "note",
      kind: "tip",
      title: "تبریک دوباره!",
      text: "همین‌جا بزرگ‌ترین راز سیستم‌عامل‌نویسی را کشف کرده‌اید: هیچ جادویی در کار نیست. GRUB، Limine و کِرِیت bootloader هم دقیقاً همین کارها را می‌کنند — با کمی بهینه‌سازی و پشتیبانی از چند پروتکل. حالا وقتی مستندات آن‌ها را می‌خوانید، همه‌چیز آشناست.",
    },
    { t: "h2", text: "خلاصه‌ی فصل" },
    {
      t: "list",
      ordered: true,
      items: [
        "UEFI جایگزین BIOS است: محیط اجرای ۶۴ بیتی با سرویس‌های دیسک، گرافیک و حافظه",
        "تارگت `x86_64-unknown-uefi` + کِرِیت `uefi` = اپلیکیشن `.efi` با Rust پایدار",
        "مسیر استاندارد بوت `\\EFI\\BOOT\\BOOTX64.EFI` روی پارتیشن ESP است و در QEMU با OVMF اجرا می‌شود",
        "GOP فریم‌بافر پیکسلی می‌دهد؛ resolution، stride و pixel_format سه کلید رسم درست‌اند",
        "ماژول `uefi::fs` خواندن فایل را ساده می‌کند؛ لود ELF با `xmas-elf` گام بعدی بارگذار واقعی است",
        "`ExitBootServices` مرز Firmware و کِرنل است؛ بعد از آن نقشه‌ی حافظه نهایی و همه‌چیز مال ماست",
      ],
    },
    {
      t: "note",
      kind: "src",
      title: "منابع این فصل",
      text: "کتاب Rust UEFI (rust-osdev.github.io/uefi-rs) شامل آموزش گام‌به‌گام و مثال رسمی رسم گرافیک؛ مستندات کامل کِرِیت uefi در docs.rs/uefi؛ مخزن rust-osdev/uefi-rs با مثال‌های قابل اجرا؛ مشخصات رسمی UEFI Specification (uefi.org) برای عمق مفاهیم Boot Services و GOP؛ و مستندات OVMF برای اجرای UEFI در QEMU.",
    },
  ],
};
