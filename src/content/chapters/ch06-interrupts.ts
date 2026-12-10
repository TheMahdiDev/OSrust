import type { Chapter } from "../types";

export const ch06: Chapter = {
  slug: "interrupts",
  num: 7,
  part: "ارتباط با سخت‌افزار",
  title: "وقفه‌ها و استثناها",
  subtitle: "جدول IDT، کنترل‌گر PIC، تایمر PIT، ورودی کیبورد و جلوگیری از Deadlock",
  minutes: 18,
  blocks: [
    {
      t: "p",
      text: "تا اینجا کِرنل ما یک برنامه‌ی هم‌گرا بود: فقط کاری که ما گفته بودیم را می‌کرد و همه‌چیز را به‌ترتیب اجرا می‌کرد. برای تعامل با دنیای واقعی — پاسخ به کیبورد، اندازه‌گیری زمان، مدیریت خطاها — به **وقفه‌ها (Interrupts)** نیاز داریم: مکانیزمی که پردازنده هر لحظه می‌تواند جریان برنامه را قطع کند و به یک تابع خاص (Handler) پرش کند. وقفه‌ها دو دسته دارند: **استثناها** که توسط خود CPU در برابر خطا تولید می‌شوند (مثل دسترسی به حافظه‌ی نامعتبر) و **وقفه‌های سخت‌افزاری** که از دستگاه‌ها می‌آیند (تایمر، کیبورد، دیسک…).",
    },
    { t: "h2", text: "پایه‌ها: GDT و TSS" },
    {
      t: "p",
      text: "برای مدیریت امن وقفه‌ها (به‌ویژه خطای Stack Overflow که به استثنای Double Fault می‌رسد)، باید یک **GDT** با یک **TSS** بسازیم. TSS جدولی است که مکان Stackهای جایگزین برای وقفه‌ها را تعریف می‌کند — وقتی Stack فعلی خراب شده، CPU می‌تواند روی یک Stack سالم و جدا ادامه دهد. در Mode ۶۴ بیتی GDT دیگر Segmentها را تعریف نمی‌کند اما هنوز برای تعریف TSS ضروری است.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/gdt.rs",
      code: `use lazy_static::lazy_static;
use x86_64::VirtAddr;
use x86_64::structures::tss::TaskStateSegment;
use x86_64::structures::gdt::{GlobalDescriptorTable, Descriptor, Selector};

/// اندیس ورودی‌های جدول Stackهای وقفه در TSS
pub const DOUBLE_FAULT_IST_INDEX: u16 = 0;

lazy_static! {
    static ref TSS: TaskStateSegment = {
        let mut tss = TaskStateSegment::new();
        tss.interrupt_stack_table[DOUBLE_FAULT_IST_INDEX] = {
            const STACK_SIZE: usize = 4096 * 5; // ۵ صفحه = ۲۰ کیلوبایت
            static mut STACK: [u8; STACK_SIZE] = [0; STACK_SIZE];
            // استفاده از addr_of! چون گرفتن & از mutable static ناپایدار است
            let stack_start = VirtAddr::from_ptr(core::ptr::addr_of!(STACK));
            let stack_end = stack_start + STACK_SIZE as u64;
            stack_end // Stackها در TSS به‌صورت از بالا به پایین رشد می‌کنند
        };
        tss
    };
}

struct Selectors {
    code_selector: Selector,
    tss_selector: Selector,
}

lazy_static! {
    static ref GDT: (GlobalDescriptorTable, Selectors) = {
        let mut gdt = GlobalDescriptorTable::new();
        let code_selector = gdt.add_entry(Descriptor::kernel_code_segment());
        let tss_selector = gdt.add_entry(Descriptor::tss_segment(&TSS));
        (gdt, Selectors { code_selector, tss_selector })
    };
}

pub fn init() {
    use x86_64::instructions::tables::load_tss;
    use x86_64::instructions::segmentation::{CS, Segment};

    GDT.0.load();
    unsafe {
        CS::set_reg(GDT.1.code_selector);
        load_tss(GDT.1.tss_selector);
    }
}`,
    },
    { t: "h2", text: "جدول توصیف‌گر وقفه (IDT)" },
    {
      t: "p",
      text: "CPU برای اینکه بداند وقفه‌ی شماره‌ی n را به کجا ببرد، به **IDT** نگاه می‌کند: جدولی از ۲۵۶ ورودی که هر یک آدرس یک Handler است. کِرِیت `x86_64` یک ساختار ایمن به نام `InterruptDescriptorTable` دارد. ترفند مهم: قرارداد فراخوانی ویژه‌ی `x86-interrupt` باعث می‌شود کامپایلر تمام رجیسترها و Stack Frame را برای ما مدیریت کند — بدون آن باید خودمان دقیقاً مثل دستور `interrupt` رجیسترها را ذخیره کنیم.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/interrupts.rs — IDT و هندلر استثناها",
      code: `use x86_64::structures::idt::{InterruptDescriptorTable, InterruptStackFrame, PageFaultErrorCode};
use lazy_static::lazy_static;
use crate::println;

lazy_static! {
    static ref IDT: InterruptDescriptorTable = {
        let mut idt = InterruptDescriptorTable::new();
        idt.breakpoint.set_handler_fn(breakpoint_handler);
        unsafe {
            idt.double_fault
                .set_handler_fn(double_fault_handler)
                .set_stack_index(crate::gdt::DOUBLE_FAULT_IST_INDEX);
        }
        idt.page_fault.set_handler_fn(page_fault_handler);
        idt[InterruptIndex::Timer.as_u8()]
            .set_handler_fn(timer_interrupt_handler);
        idt[InterruptIndex::Keyboard.as_u8()]
            .set_handler_fn(keyboard_interrupt_handler);
        idt
    };
}

pub fn init_idt() {
    IDT.load();
}

// نقطه‌ی توقف آزمایشی: int3 در دستورالعمل آن فعال می‌شود
extern "x86-interrupt" fn breakpoint_handler(stack_frame: InterruptStackFrame) {
    println!("EXCEPTION: BREAKPOINT\\n{:#?}", stack_frame);
}

extern "x86-interrupt" fn double_fault_handler(
    stack_frame: InterruptStackFrame,
    _error_code: u64,
) -> ! {
    panic!("EXCEPTION: DOUBLE FAULT\\n{:#?}", stack_frame);
}

extern "x86-interrupt" fn page_fault_handler(
    stack_frame: InterruptStackFrame,
    error_code: PageFaultErrorCode,
) -> ! {
    use x86_64::registers::control::Cr2;
    println!("EXCEPTION: PAGE FAULT");
    println!("Accessed Address: {:?}", Cr2::read());
    println!("Error Code: {:?}", error_code);
    println!("{:#?}", stack_frame);
    os_rust::hlt_loop(); // هنوز سیستم را نمی‌بندیم؛ فقط می‌ایستیم
}`,
    },
    {
      t: "list",
      items: [
        "**Breakpoint (استثنای ۳):** با دستور `int3` فعال می‌شود؛ ابزار دیباگ‌پذیری که برای تست Handlerها عالی است و به‌طور عادی به برنامه برمی‌گردد.",
        "**Double Fault (استثنای ۸):** وقتی در حین رسیدگی به یک استثنا استثنای دیگری رخ دهد. به دلیل احتمال خرابی Stack، با **IST** روی Stack مجزا اجرا می‌شود و باید هیچ‌چیزی برنمی‌گرداند (`-> !`).",
        "**Page Fault (استثنای ۱۴):** دسترسی به صفحه‌ی نامعتبر یا بی‌اجازه. آدرس مورد نظر در رجیستر `CR2` و جزئیات خطا در `PageFaultErrorCode` موجود است — مهم‌ترین استثنای فصل‌های حافظه.",
        "برخی استثناها کد خطا (Error Code) روی Stack می‌گذارند و برخی نمی‌گذارند؛ قرارداد `x86-interrupt` امضای تابع را بر اساس نوع Handler انتخاب می‌کند.",
      ],
    },
    { t: "h2", text: "وقفه‌های سخت‌افزاری و کنترل‌گر PIC" },
    {
      t: "p",
      text: "دستگاه‌های سخت‌افزاری وقفه‌هایشان را به کنترل‌گر PIC (کنترل‌گر Programmable Interrupt Controller) مدل ۸۲۵۹ می‌دهند. مشکل این کنترل‌گر این است که پیش‌فرض‌هایش (که برای سیستم‌عامل DOS طراحی شده) با استثناهای CPU هم‌پوشانی دارند: وقفه‌ی کیبورد یعنی ۹، استثنای CPU یعنی ۹! راه‌حل، **بازنومبر کردن (Remap)** وقفه‌ها به محدوده‌ی ۳۲ تا ۴۷ است که با استثناها تداخل ندارد. کِرِیت `pic8259` این کار را می‌کند.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/interrupts.rs — تنظیم PIC و شماره وقفه‌ها",
      code: `use pic8259::ChainedPics;
use spin::Mutex;

pub const PIC_1_OFFSET: u8 = 32;          // اولین شماره وقفه‌ی خارجی
pub const PIC_2_OFFSET: u8 = PIC_1_OFFSET + 8;

pub static PICS: Mutex<ChainedPics> =
    Mutex::new(unsafe { ChainedPics::new(PIC_1_OFFSET, PIC_2_OFFSET) });

#[derive(Debug, Clone, Copy)]
#[repr(u8)]
pub enum InterruptIndex {
    Timer = PIC_1_OFFSET,   // شماره ۳۲
    Keyboard,               // شماره ۳۳
}

impl InterruptIndex {
    fn as_u8(self) -> u8 {
        self as u8
    }
}`,
    },
    {
      t: "p",
      text: "یک قانون طلایی در پایان هر وقفه‌ی سخت‌افزاری: باید به PIC خبر دهید تا اجازه‌ی وقفه‌های بعدی را بدهد، وگرنه آن خط وقفه برای همیشه بی‌صدا می‌شود:",
    },
    {
      t: "code",
      lang: "rust",
      title: "هندلرهای تایمر و کیبورد",
      code: `use x86_64::instructions::port::Port;
use pc_keyboard::{layouts, DecodedKey, HandleControl, Keyboard, ScancodeSet1};

extern "x86-interrupt" fn timer_interrupt_handler(_stack_frame: InterruptStackFrame) {
    print!(".");
    unsafe {
        PICS.lock()
            .notify_end_of_interrupt(InterruptIndex::Timer.as_u8());
    }
}

static KEYBOARD: Mutex<Keyboard<layouts::Us104Key, ScancodeSet1>> =
    Mutex::new(Keyboard::new(
        ScancodeSet1::new(),
        layouts::Us104Key,
        HandleControl::Ignore,
    ));

extern "x86-interrupt" fn keyboard_interrupt_handler(_stack_frame: InterruptStackFrame) {
    let mut keyboard = KEYBOARD.lock();
    let mut port = Port::new(0x60);          // پورت اسکن‌کد PS/2
    let scancode: u8 = unsafe { port.read() };

    if let Ok(Some(key_event)) = keyboard.add_byte(scancode) {
        if let Some(key) = keyboard.process_keyevent(key_event) {
            match key {
                DecodedKey::Unicode(character) => print!("{}", character),
                DecodedKey::RawKey(key) => print!("{:?}", key),
            }
        }
    }

    unsafe {
        PICS.lock()
            .notify_end_of_interrupt(InterruptIndex::Keyboard.as_u8());
    }
}`,
    },
    {
      t: "note",
      kind: "info",
      title: "تایمر PIT به‌صورت پیش‌فرض فعال است",
      text: "تراشه‌ی تایمر ۸۲۵۳/۸۲۵۴ (PIT) پس از بوت، با نرخ حدود ۱۸.۲ هرتز وقفه‌ی شماره ۳۲ را می‌فرستد؛ به همین دلیل هندلر بالا بدون هیچ تنظیمی شروع به گرفتن وقفه می‌کند. اگر می‌خواهید نرخ را تغییر دهید: پورت‌های `0x40–0x43`، فرکانس پایه ۱۱۹۳۱۸۲ هرتز و دستور `0x36` روی پورت ۰x۴۳ (شکل موج مربعی، کانال ۰). در فصل async از همین وقفه برای تعیین زمان استفاده می‌کنیم.",
    },
    { t: "h2", text: "فعال‌کردن وقفه‌ها و Deadlock" },
    {
      t: "code",
      lang: "rust",
      title: "src/lib.rs — راه‌اندازی کامل",
      code: `pub fn init() {
    gdt::init();
    interrupts::init_idt();
    unsafe { interrupts::PICS.lock().initialize() };
    x86_64::instructions::interrupts::enable();  // اگر (IF) را روشن می‌کند
}

pub fn hlt_loop() -> ! {
    loop {
        x86_64::instructions::hlt();   // CPU تا وقفه‌ی بعدی مصرف انرژی می‌کند
    }
}`,
    },
    {
      t: "p",
      text: "پس از فعال شدن وقفه‌ها، یک خطر ظریف ظاهر می‌شود: تایمر هر ۵۵ میلی‌ثانیه وقفه می‌فرستد و هندلر آن با `print!` می‌نویسد، در حالی که خودِ `println!` هم قفل WRITER را می‌گیرد. اگر برنامه‌ی اصلی در حال نگه‌داشتن قفل باشد و وقفه بیاید، وقفه برای همیشه روی همان قفل گیر می‌کند و هیچ‌کدام به پایان نمی‌رسند — **Deadlock**. راه‌حل، اجرای بخش‌های حساس داخل `interrupts::without_interrupts(|| ...)` است که ما آن را در `_print` فصل قبل گذاشتیم.",
    },
    {
      t: "note",
      kind: "warn",
      title: "قوانین درون هندلر وقفه",
      text: "کد داخل هندلر وقفه نباید: ۱) حافظه تخصیص دهد (اگر هنوز Heap ندارید قطعاً نه)، ۲) طولانی باشد، ۳) با قفلی کار کند که ممکن است در برنامه‌ی اصلی گرفته شده باشد مگر آن را در `without_interrupts` بپوشانید. بهترین رویه، کار حداقلی و سپس واگذاری کار به یک صف برای پردازش بعدی است — همان الگویی که در فصل async با `ScancodeStream` می‌بینیم.",
    },
    {
      t: "note",
      kind: "src",
      title: "وابستگی‌های این فصل",
      text: "`pic8259 = \"0.11\"` و `pc-keyboard = \"0.9\"` را به Cargo.toml اضافه کنید. تست کنید: با `cargo run` پس از چند ثانیه نقاط دنباله‌دار (`.`) از تایمر چاپ می‌شوند و با زدن کلیدها، حروف روی صفحه می‌آیند. برای تست هندلر breakpoint، دستور `crate::interrupts::int3()` یا نوشتن `x86_64::instructions::interrupts::int3()` را فراخوانی کنید.",
    },
  ],
};
