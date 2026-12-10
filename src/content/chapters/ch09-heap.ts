import type { Chapter } from "../types";

export const ch09: Chapter = {
  slug: "heap",
  num: 10,
  part: "مدیریت حافظه",
  title: "حافظه‌ی پویا و فعال‌سازی alloc",
  subtitle: "ساخت ناحیه‌ی Heap روی جدول‌های صفحه، پیاده‌سازی تراییت GlobalAlloc و به‌کارگیری Box و Vec",
  minutes: 13,
  blocks: [
    {
      t: "p",
      text: "تا اینجا همه‌ی داده‌های ما یا روی Stack بودند یا طولشان در زمان کامپایل معلوم بود. برای ساختارهای داینامیک — متن‌های بلند، لیست‌ها، درخت‌ها — به **حافظه‌ی پویا (Heap)** نیاز داریم. در `no_std`، کِرِیت `alloc` انواعی مثل `Box`، `Vec`، `String` و `Arc` را فراهم می‌کند، اما صادقانه از ما می‌خواهد که **خودمان تخصیص‌دهنده‌ی حافظه** بنویسیم. این فصل زیرساخت Heap را می‌چیند و فصل بعدی طراحی تخصیص‌دهنده را عمیق‌تر می‌کند.",
    },
    { t: "h2", text: "چرا Heap کاری جدی است؟" },
    {
      t: "p",
      text: "Heap یعنی یک قرارداد بسیار حساس: هر تخصیص باید در آدرسی برگردانده شود که حتماً آزاد است و حتماً اندازه‌ی کافی دارد؛ دو تخصیص نباید همان حافظه را بگیرند (که یعنی undefined behavior)، و آزادسازی باید حافظه را برای استفاده‌ی بعدی نگه دارد. در کِرنل، خطای تخصیص‌دهنده یعنی خرابی خامِ داده‌ها یا کرش — و هیچ `try/catch`ی برای نجات نیست.",
    },
    { t: "h2", text: "چیدن ناحیه‌ی Heap در حافظه‌ی مجازی" },
    {
      t: "p",
      text: "گام اول، رزرو کردن یک ناحیه از **آدرس‌های مجازی** برای Heap است. این ناحیه را در یک آدرس مشخص (مثلاً `0x_4444_4444_0000` که به آسانی در خروجی دیباگ شناسایی می‌شود) قرار می‌دهیم و همه‌ی صفحات آن را به فریم‌های فیزیکی با کِرِیت `WRITABLE` و `PRESENT` map می‌کنیم. مزیت این طراحی: آدرس‌های مجازی Heap پیوسته‌اند حتی اگر فریم‌های فیزیکی پراکنده باشند.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/allocator.rs — راه‌اندازی ناحیه‌ی Heap",
      code: `use x86_64::{
    structures::paging::{
        Mapper, Page, Size4KiB, FrameAllocator, PageTableFlags, MapToError,
    },
    VirtAddr,
};

pub const HEAP_START: usize = 0x_4444_4444_0000;
pub const HEAP_SIZE: usize = 100 * 64 * 1024; // 100 × 64 KiB = 6.25 MiB

pub fn init_heap(
    mapper: &mut impl Mapper<Size4KiB>,
    frame_allocator: &mut impl FrameAllocator<Size4KiB>,
) -> Result<(), MapToError<Size4KiB>> {
    let page_range = {
        let heap_start = VirtAddr::new(HEAP_START as u64);
        let heap_end = heap_start + HEAP_SIZE as u64 - 1u64;
        let heap_start_page = Page::containing_address(heap_start);
        let heap_end_page = Page::containing_address(heap_end);
        Page::range_inclusive(heap_start_page, heap_end_page)
    };

    for page in page_range {
        let frame = frame_allocator
            .allocate_frame()
            .ok_or(MapToError::FrameAllocationFailed)?;
        let flags = PageTableFlags::PRESENT | PageTableFlags::WRITABLE;
        unsafe { mapper.map_to(page, frame, flags, frame_allocator)?.flush() };
    }

    unsafe {
        ALLOCATOR.lock().init(HEAP_START, HEAP_SIZE);
    }
    Ok(())
}`,
    },
    { t: "h2", text: "قرارداد GlobalAlloc" },
    {
      t: "p",
      text: "همه‌ی تخصیص‌دهنده‌های سراسری در Rust باید تراییت `GlobalAlloc` را پیاده‌سازی کنند. این تراییت دو متد اجباری دارد: `alloc` که یا اشاره‌گر به حافظه‌ی آزاد برمی‌گرداند یا `null` (اگر حافظه تمام شده) و `dealloc` که حافظه‌ی آزاد‌شده را نگه می‌دارد. هر دو فقط با `&self` تعریف شده‌اند چون تخصیص‌دهنده روی یک Static سراسری قرار می‌گیرد و Staticها تغییرپذیر نیستند — پس همه‌ی تغییر حالت باید از **قفل‌زدن ایمن داخلی** رد شود.",
    },
    {
      t: "code",
      lang: "rust",
      title: "تعریف تراییت GlobalAlloc (کِرِیت alloc)",
      code: `pub unsafe trait GlobalAlloc {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8;
    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout);
    // alloc_zeroed و realloc پیاده‌سازی پیش‌فرض دارند
}`,
    },
    {
      t: "p",
      text: "پارامتر `Layout` اندازه و Alignment درخواستی را می‌گفت؛ تخصیص‌دهنده باید **حداقل** به اندازه‌ی درخواستی حافظه بدهد و آدرسِ برگشتی هم‌ترازِ درخواستی باشد. برای حل مسئله‌ی `&self`، یک نوع کمکی به نام `Locked<A>` می‌سازیم که تخصیص‌دهنده را داخل `spin::Mutex` می‌پیچد — پیاده‌سازی کامل آن در فصل بعدی است.",
    },
    { t: "h2", text: "به‌کارگیری کِرِیت alloc" },
    {
      t: "p",
      text: "برای فعال کردن `alloc` در پروژه، دو کار لازم است: افزودن `alloc` به لیست `build-std` در `.cargo/config.toml` و اعلام `extern crate alloc;` در سورس. سپس تخصیص‌دهنده را با صفت `#[global_allocator]` به compiler معرفی می‌کنیم. فعلاً از کِرِیت آماده‌ی `linked_list_allocator` استفاده می‌کنیم تا زیرساخت کار کند؛ در فصل بعدی خودمان می‌سازیم.",
    },
    {
      t: "code",
      lang: "toml",
      title: ".cargo/config.toml — افزودن alloc",
      code: `[unstable]
json-target-spec = true
build-std-features = ["compiler-builtins-mem"]
build-std = ["core", "compiler_builtins", "alloc"]   # alloc اضافه شد`,
    },
    {
      t: "code",
      lang: "rust",
      title: "src/lib.rs — فعال‌سازی تخصیص‌دهنده‌ی آماده",
      code: `extern crate alloc;

use linked_list_allocator::LockedHeap;

#[global_allocator]
static ALLOCATOR: LockedHeap = LockedHeap::empty();`,
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml",
      code: `[dependencies]
linked_list_allocator = "0.10"`,
    },
    {
      t: "note",
      kind: "info",
      title: "چرا init جدا از new؟",
      text: "دقت کنید که `LockedHeap::empty()` یک تخصیص‌دهنده‌ی خالی می‌سازد؛ بعد از map کردن صفحات Heap، باید با `ALLOCATOR.lock().init(HEAP_START, HEAP_SIZE)` محدوده‌ی واقعی حافظه را به آن بدهیم. این دو مرحله‌ای‌بودن، امضای API تخصیص‌دهنده‌های مختلف را یکسان نگه می‌دارد و بعداً سوییچ بین‌شان بی‌دردسر است.",
    },
    { t: "h2", text: "استفاده از Box و Vec در کِرنل" },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — نمونه‌ی کار با Heap",
      code: `use alloc::{boxed::Box, vec::Vec, rc::Rc};

fn kernel_main(boot_info: &'static BootInfo) -> ! {
    // ... init و ساخت mapper و frame_allocator و init_heap ...

    // تخصیص یک عدد روی Heap
    let heap_value = Box::new(41);
    println!("heap_value at {:p}", heap_value);

    // وکتور با اندازه‌ی داینامیک
    let mut vec = Vec::new();
    for i in 0..500 {
        vec.push(i);
    }
    println!("vec len = {}", vec.len());

    // شمارش مرجع
    let reference_counted = Rc::new(vec![1, 2, 3]);
    let cloned_reference = reference_counted.clone();
    println!("current reference count is {}", Rc::strong_count(&cloned_reference));
    core::mem::drop(reference_counted);
    println!("reference count is {} now", Rc::strong_count(&cloned_reference));

    os_rust::hlt_loop();
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "ترتیب فراخوانی مهم است",
      text: "`init_heap` را حتماً **بعد از** `init()` وقفه‌ها فراخوانی کنید و مطمئن شوید قبل از هر تخصیص حافظه اجرا شده است؛ در غیر این صورت، اولین `Box::new` یک panic «allocation error» می‌دهد چون تخصیص‌دهنده هنوز init نشده است. می‌توانید در فصل تست، یک تست بنویسید که از این رفتار مطمئن شود.",
    },
    { t: "h2", text: "خلاصه‌ی فصل" },
    {
      t: "list",
      items: [
        "Heap یک ناحیه‌ی مجازی رزرو‌شده است که همه‌ی صفحاتش به فریم‌های فیزیکی map شده‌اند",
        "تراییت `GlobalAlloc` قرارداد رسمی تخصیص‌دهنده است و با `#[global_allocator]` روی یک Static معرفی می‌شود",
        "کِرِیت `alloc` انواع داینامیک را می‌دهد اما بدون تخصیص‌دهنده بی‌فایده است",
        "فعال‌سازی alloc: افزودن به `build-std` + `extern crate alloc;` + پیاده‌سازی GlobalAlloc",
        "این فصل زیرساخت را ساخت؛ فصل بعدی طراحی تخصیص‌دهنده‌ی خودمان را",
      ],
    },
  ],
};
