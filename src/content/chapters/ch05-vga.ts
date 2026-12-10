import type { Chapter } from "../types";

export const ch05: Chapter = {
  slug: "vga",
  num: 6,
  part: "ارتباط با سخت‌افزار",
  title: "بافر متن VGA و ماکروی print!",
  subtitle: "نوشتن مستقیم در حافظه‌ی گرافیک، ایمن‌سازی با Volatile و طراحی ماکروی println! به سبک std",
  minutes: 14,
  blocks: [
    {
      t: "p",
      text: "حالا وقت آن است که کِرنل بتواند روی **صفحه‌ی نمایش** حرف بزند. در حالت متن VGA (که BIOS به‌طور پیش‌فرض فعال می‌کند)، صفحه ۲۵ سطر × ۸۰ ستون است و محتوای آن در یک آدرس ثابت از حافظه به نام `0xb8000` نگه‌داری می‌شود — یعنی برای چاپ کردن، فقط کافی است در حافظه بنویسیم! این یک نمونه‌ی کلاسیک از **Memory-Mapped I/O** است.",
    },
    { t: "h2", text: "فرمت بافر متن" },
    {
      t: "p",
      text: "هر خانه‌ی صفحه ۲ بایت مصرف می‌کند: بایت اول **کد کاراکتر** (در واقع Code Page 437، که برای ASCII سازگار است) و بایت دوم **رنگ** است. رنگ، یک بایت با این ساختار است: ۴ بیت پایین رنگ متن، ۳ بیت بالا رنگ زمینه و آخرین بیت اجازه‌ی چشمک‌زدن. یعنی ۱۶ رنگ متن و ۸ رنگ زمینه (یا زمینه‌ی با چشمک) داریم.",
    },
    {
      t: "table",
      head: ["بیت‌ها", "معنا"],
      rows: [
        ["۰–۷", "کد کاراکتر (ASCII / CP437)"],
        ["۸–۱۱", "رنگ متن (Foreground)"],
        ["۱۲–۱۴", "رنگ زمینه (Background)"],
        ["۱۵", "فعال‌بودن چشمک (Blink)"],
      ],
    },
    {
      t: "note",
      kind: "warn",
      title: "خطر Cache شدن نوشته‌ها",
      text: "نوشتن در این حافظه یک عارضه‌ی جانبی دارد (روشن‌کردن پیکسل روی مانیتور). کامپایلر می‌تواند نوشته‌ی تکراری را حذف کند چون از دیدrust هیچ‌کس آن بایت را نمی‌خواند! برای جلوگیری از بهینه‌سازی اشتباه، از کِرِیت `volatile` استفاده می‌کنیم که خواندن/نوشتن را غیرقابل بهینه‌سازی می‌کند.",
    },
    { t: "h2", text: "مدل داده: Color، ColorCode و ScreenChar" },
    {
      t: "code",
      lang: "rust",
      title: "src/vga_buffer.rs — تعریف انواع",
      code: `use volatile::Volatile;

#[allow(dead_code)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum Color {
    Black = 0,
    Blue = 1,
    Green = 2,
    Cyan = 3,
    Red = 4,
    Magenta = 5,
    Brown = 6,
    LightGray = 7,
    DarkGray = 8,
    LightBlue = 9,
    LightGreen = 10,
    LightCyan = 11,
    LightRed = 12,
    Pink = 13,
    Yellow = 14,
    White = 15,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(transparent)]
struct ColorCode(u8);

impl ColorCode {
    fn new(foreground: Color, background: Color) -> ColorCode {
        ColorCode((background as u8) << 4 | (foreground as u8))
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(C)]
struct ScreenChar {
    ascii_character: u8,
    color_code: ColorCode,
}

const BUFFER_HEIGHT: usize = 25;
const BUFFER_WIDTH: usize = 80;

#[repr(transparent)]
struct Buffer {
    chars: [[Volatile<ScreenChar>; BUFFER_WIDTH]; BUFFER_HEIGHT],
}`,
    },
    { t: "h2", text: "کلاس Writer: نوشتن کاراکتر، سطر جدید و پاک کردن" },
    {
      t: "code",
      lang: "rust",
      title: "src/vga_buffer.rs — Writer",
      code: `pub struct Writer {
    column_position: usize,
    color_code: ColorCode,
    buffer: &'static mut Buffer,
}

impl Writer {
    pub fn write_byte(&mut self, byte: u8) {
        match byte {
            b'\\n' => self.new_line(),
            byte => {
                if self.column_position >= BUFFER_WIDTH {
                    self.new_line();
                }
                let row = BUFFER_HEIGHT - 1;          // همیشه آخرین سطر
                let col = self.column_position;
                let color_code = self.color_code;
                self.buffer.chars[row][col].write(ScreenChar {
                    ascii_character: byte,
                    color_code,
                });
                self.column_position += 1;
            }
        }
    }

    pub fn write_string(&mut self, s: &str) {
        for byte in s.bytes() {
            match byte {
                // فقط کاراکترهای ASCII چاپ‌پذیر یا newline
                0x20..=0x7e | b'\\n' => self.write_byte(byte),
                // هر چیز دیگر □ (مربع) چاپ می‌شود
                _ => self.write_byte(0xfe),
            }
        }
    }

    fn new_line(&mut self) {
        // همه‌ی سطرها را یکی بالا ببرید (اسکرول)
        for row in 1..BUFFER_HEIGHT {
            for col in 0..BUFFER_WIDTH {
                let character = self.buffer.chars[row][col].read();
                self.buffer.chars[row - 1][col].write(character);
            }
        }
        self.clear_row(BUFFER_HEIGHT - 1);
        self.column_position = 0;
    }

    fn clear_row(&mut self, row: usize) {
        let blank = ScreenChar {
            ascii_character: b' ',
            color_code: self.color_code,
        };
        for col in 0..BUFFER_WIDTH {
            self.buffer.chars[row][col].write(blank);
        }
    }
}`,
    },
    {
      t: "p",
      text: "دقت کنید که `write_string` هر کاراکتر غیر ASCII را با کاراکتر «■» (کد `0xfe` در CP437) جایگزین می‌کند — چون حالت متن VGA یونیکد پشتیبانی نمی‌کند. برای پشتیبانی کامل یونیکد باید حروف را به تایپ‌فیس تبدیل کرد که پایه‌اش فریم‌بافر گرافیکی پیکسلی است — همان چیزی که در فصل UEFI با GOP مستقیماً با آن کار کردیم.",
    },
    { t: "h2", text: "پیاده‌سازی fmt::Write و ماکروی print!" },
    {
      t: "p",
      text: "برای داشتن فرمت‌بندی مثل `{}` و `{:x}`، کافی است ترایت `core::fmt::Write` را پیاده‌سازی کنیم؛ بعد از آن همه‌ی ابزار فرمت‌بندی ماکروها در دسترس است.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/vga_buffer.rs — fmt::Write و ماکروها",
      code: `use core::fmt;

impl fmt::Write for Writer {
    fn write_str(&mut self, s: &str) -> fmt::Result {
        self.write_string(s);
        Ok(())
    }
}

#[macro_export]
macro_rules! print {
    ($($arg:tt)*) => ($crate::vga_buffer::_print(format_args!($($arg)*)));
}

#[macro_export]
macro_rules! println {
    () => ($crate::print!("\\n"));
    ($($arg:tt)*) => ($crate::print!("{}\\n", format_args!($($arg)*)));
}

#[doc(hidden)]
pub fn _print(args: fmt::Arguments) {
    use core::fmt::Write;
    use x86_64::instructions::interrupts;

    interrupts::without_interrupts(|| {
        WRITER.lock().write_fmt(args).unwrap();
    });
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "چرا without_interrupts؟",
      text: "دقت کنید `_print` داخل `without_interrupts` اجرا می‌شود. دلیلش این است که اگر وسط چاپ (در حال نگه‌داشتن قفل WRITER) یک وقفه بیاید که خودش بخواهد چاپ کند، آن وقفه روی همان قفل گیر می‌کند و سیستم قفل می‌شود — **Deadlock**. در فصل وقفه‌ها این سناریو را دقیق تحلیل می‌کنیم.",
    },
    { t: "h2", text: "خروجی سراسری (Static) با lazy_static" },
    {
      t: "p",
      text: "برای اینکه همه‌جا بتوانیم با `println!` چاپ کنیم، Writer باید یک Static سراسری باشد. اما در راست، `static`ها در زمان کامپایل باید کاملاً تعریف‌شده باشند، در حالی که ما به یک Reference به آدرس حافظه‌ی `0xb8000` و یک Mutex نیاز داریم. راه‌حل استاندارد، کِرِیت `lazy_static` است که مقدار را در اولین دسترسی می‌سازد (و چون `&mut` به بافر می‌گیرد، Unsafe است که خودمان مدیریت می‌کنیم).",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/vga_buffer.rs — آبجکت سراسری WRITER",
      code: `use lazy_static::lazy_static;
use spin::Mutex;

lazy_static! {
    pub static ref WRITER: Mutex<Writer> = Mutex::new(Writer {
        column_position: 0,
        color_code: ColorCode::new(Color::Yellow, Color::Black),
        buffer: unsafe { &mut *(0xb8000 as *mut Buffer) },
    });
}`,
    },
    { t: "h2", text: "استفاده نهایی در کِرنل" },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — نمونه‌ی استفاده",
      code: `use os_rust::println;   // ماکروها با #[macro_export] از crate root صادر می‌شوند

bootloader::entry_point!(kernel_start);
fn kernel_start() -> ! {
    println!("Hello World{}", "!");
    println!("عدد {} در هگز: {:x}", 26, 26);
    // توجه: کاراکترهای فارسی در حالت متن VGA نمایش داده نمی‌شوند!
    println!("VGA text mode is 80x25 with colors");
    os_rust::hlt_loop();
}`,
    },
    {
      t: "note",
      kind: "tip",
      title: "کِرِیت‌های این فصل",
      text: "به Cargo.toml اضافه کنید: `volatile = \"0.6\"` (فقط برای x86_64)، `spin = \"0.9\"`، `lazy_static = { version = \"1.5\", features = [\"spin_no_std\"] }` و `x86_64 = \"0.15\"`. کِرِیت `x86_64` از این فصل به بعد همه‌جا با ماست: آن را «ابزار جیب جادویی کِرنل‌نویس Rust» بخوانید — انواع آدرس‌ها، دستورات CPU، ساختارهای IDT/GDT و خیلی چیز دیگر دارد.",
    },
    {
      t: "note",
      kind: "src",
      title: "چالش‌های اضافه",
      text: "اگر می‌خواهید خودتان را بسنجید: ۱) مکان‌نمای VGA را مدیریت کنید (پورت‌های ۰x3D4 و ۰x3D5)، ۲) از `spin::Lazy` به‌جای `lazy_static` استفاده کنید، ۳) یک ماکروی `set_color!` بسازید. پاسخ همه‌ی این‌ها در سورس پروژه‌ی blog_os، برنچ post-03 موجود است.",
    },
  ],
};
