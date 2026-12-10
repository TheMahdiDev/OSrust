import type { Chapter } from "../types";

export const ch08: Chapter = {
  slug: "paging-impl",
  num: 9,
  part: "مدیریت حافظه",
  title: "پیاده‌سازی صفحه‌بندی",
  subtitle: "پیمایش جدول‌های فعال، ترجمه‌ی آدرس، ساخت نگاشت جدید و تخصیص‌دهنده‌ی فریم",
  minutes: 17,
  blocks: [
    {
      t: "p",
      text: "در این فصل نظریه‌ی فصل قبل را به کد تبدیل می‌کنیم: به جدول‌های صفحه‌ی فعال دسترسی پیدا می‌کنیم، یک تابع ترجمه‌ی آدرس می‌سازیم، یک نگاشت جدید در جدول‌ها ایجاد می‌کنیم و یک **تخصیص‌دهنده‌ی فریم (Frame Allocator)** می‌نویسیم که حافظه‌ی فیزیکی آزاد را مدیریت کند. تمام ابزارها را کِرِیت `x86_64` در ماژول `structures::paging` آماده کرده است.",
    },
    { t: "h2", text: "دسترسی به جدول سطح ۴ فعال" },
    {
      t: "p",
      text: "با داشتن آدرس شروع نقشه‌بندی حافظه‌ی فیزیکی (`physical_memory_offset` از BootInfo)، رسیدن به جدول سطح ۴ ساده است: آدرس فیزیکی جدول را از `CR3` بخوانید و Offset را به آن اضافه کنید:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/memory.rs",
      code: `use x86_64::{
    structures::paging::PageTable,
    VirtAddr,
};

/// Returns a mutable reference to the active level 4 table.
///
/// This function is unsafe because the caller must guarantee that the
/// complete physical memory is mapped to virtual memory at the passed
/// \`physical_memory_offset\`. Also, this function must be only called once
/// to avoid aliasing \`&mut\` references (which is undefined behavior).
pub unsafe fn active_level_4_table(physical_memory_offset: VirtAddr)
    -> &'static mut PageTable
{
    use x86_64::registers::control::Cr3;

    let (level_4_table_frame, _) = Cr3::read();
    let phys = level_4_table_frame.start_address();
    let virt = physical_memory_offset + phys.as_u64();
    let page_table_ptr: *mut PageTable = virt.as_mut_ptr();

    unsafe { &mut *page_table_ptr }
}`,
    },
    {
      t: "p",
      text: "این تابع Unsafe است چون دو شرط ناعقیده را از فراخوان‌دهنده می‌خواهد: اول اینکه واقعاً کل حافظه‌ی فیزیکی در آن Offset نقشه‌بندی شده باشد (دسترسی به آدرس اشتباه یعنی undefined behavior)، و دوم اینکه فقط **یک بار** فراخوانی شود — دو `&mut PageTable` به یک جدول یعنی Aliasing که در Rust ممنوع است. برای امن کردن این منطق، راه‌حل استاندارد استفاده از نوع `OffsetPageTable` در ادامه است که چک‌های را داخل خودش نگه می‌دارد.",
    },
    {
      t: "code",
      lang: "rust",
      title: "نمایش ورودی‌های جدول L4 در کِرنل",
      code: `use x86_64::VirtAddr;
use os_rust::memory::active_level_4_table;

fn kernel_main(boot_info: &'static BootInfo) -> ! {
    use x86_64::structures::paging::PageTable;
    let phys_mem_offset = VirtAddr::new(boot_info.physical_memory_offset);
    let l4_table = unsafe { active_level_4_table(phys_mem_offset) };

    for (i, entry) in l4_table.iter().enumerate() {
        if !entry.is_unused() {
            println!("L4 Entry {}: {:?}", i, entry);
        }
    }
    os_rust::hlt_loop();
}`,
    },
    {
      t: "p",
      text: "خروجی نشان می‌دهد که چند ورودیِ L4 پر است — هر یک از این‌ها یک ناحیه‌ی ۵۱۲ گیگابایتی از آدرس‌فضای مجازی را کنترل می‌کند. یکی از این‌ها جدول‌های کِرنل را می‌بیند و یکی نقشه‌بندی کامل حافظه‌ی فیزیکی است که `bootloader` ساخته است.",
    },
    { t: "h2", text: "ترجمه‌ی آدرس با OffsetPageTable" },
    {
      t: "p",
      text: "برای ترجمه‌ی آدرس می‌توانیم دستی جدول‌ها را پیمایش کنیم (۹ بیت اندیس + خواندن ورودی در هر سطح)، اما کِرِیت `x86_64` یک نوع آماده به نام `OffsetPageTable` دارد که دقیقاً همین کار را ایمن می‌کند. تنها تفاوتش با `active_level_4_table` این است که خودش از هر دو فرصت دسترسی به L4 استفاده می‌کند و توابع تراییت `Mapper` را پیاده‌سازی کرده است:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/memory.rs — OffsetPageTable",
      code: `use x86_64::{
    structures::paging::{PageTable, OffsetPageTable},
    VirtAddr,
};

/// Initialize a new OffsetPageTable.
///
/// This function is unsafe because the caller must guarantee that the
/// complete physical memory is mapped to virtual memory at the passed
/// \`physical_memory_offset\`. Also, this function must be only called once
/// to avoid aliasing \`&mut\` references (which is undefined behavior).
pub unsafe fn new(physical_memory_offset: VirtAddr) -> OffsetPageTable<'static> {
    unsafe {
        let level_4_table = active_level_4_table(physical_memory_offset);
        OffsetPageTable::new(level_4_table, physical_memory_offset)
    }
}`,
    },
    {
      t: "code",
      lang: "rust",
      title: "استفاده از translate_addr",
      code: `use x86_64::structures::paging::{OffsetPageTable, Translate};

let mapper = unsafe { os_rust::memory::new(phys_mem_offset) };

let addresses = [
    0xdeadbeaf000 as u64,   // ناحیه‌ی mapping مثال (فعلاً map نشده)
    0xb8000 as u64,         // بافر VGA
    4 * 1024 * 1024,        // آدرس فیزیکی ۴MiB
];

for &addr in &addresses {
    let virt = VirtAddr::new(addr);
    let phys = mapper.translate_addr(virt);
    println!("{:?} -> {:?}", virt, phys);
}`,
    },
    { t: "h2", text: "ساخت نگاشت جدید و تخصیص‌دهنده‌ی فریم" },
    {
      t: "p",
      text: "برای map کردن یک صفحه به یک فریم فیزیکی، باید مراحل زیر طی شود: چک پرچم‌های موجود، و اگر جدول‌های میانیِ مسیر هنوز وجود ندارند، ساخت آن‌ها (که هر جدول جدید به یک **فریم** فیزیکی آزاد نیاز دارد). قرارداد این کار، تراییت `Mapper` و یک **FrameAllocator** است که برای تخصیص فریم‌های جدید استفاده می‌شود. ما این تراییت را برای یک تخصیص‌دهنده‌ی ساده پیاده می‌کنیم که فریم‌ها را از `memory_map` که bootloader تحویل می‌دهد، به‌ترتیب برمی‌دارد:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/memory.rs — BootInfoFrameAllocator",
      code: `use bootloader::bootinfo::{MemoryMap, MemoryRegionType};
use x86_64::{
    PhysAddr,
    structures::paging::{FrameAllocator, PhysFrame, Size4KiB},
};

pub struct BootInfoFrameAllocator {
    memory_map: &'static MemoryMap,
    next: usize,
}

impl BootInfoFrameAllocator {
    /// Create a FrameAllocator from the passed memory map.
    ///
    /// This function is unsafe because the caller must guarantee that the
    /// passed memory map contains all physical memory in use. The main
    /// way to achieve this is to pass the map that was provided by the bootloader.
    pub unsafe fn new(memory_map: &'static MemoryMap) -> Self {
        BootInfoFrameAllocator {
            memory_map,
            next: 0,
        }
    }

    /// Returns an iterator over the usable frames specified in the memory map.
    fn usable_frames(&self) -> impl Iterator<Item = PhysFrame> {
        // get usable regions from memory map
        let regions = self.memory_map.iter();
        let usable_regions = regions
            .filter(|r| r.region_type == MemoryRegionType::Usable);
        // map each region to its address range
        let addr_ranges = usable_regions
            .map(|r| r.range.start_addr()..r.range.end_addr());
        // transform to an iterator of frame start addresses
        let frame_addresses = addr_ranges.flat_map(|r| r.step_by(4096));
        // create a PhysFrame type from the start address
        frame_addresses
            .map(|addr| PhysFrame::containing_address(PhysAddr::new(addr)))
    }
}

unsafe impl FrameAllocator<Size4KiB> for BootInfoFrameAllocator {
    fn allocate_frame(&mut self) -> Option<PhysFrame<Size4KiB>> {
        let frame = self.usable_frames().nth(self.next);
        self.next += 1;
        frame
    }
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "این تخصیص‌دهنده فریم‌های آزاد‌شده را بازیابی نمی‌کند",
      text: "پیاده‌سازی بالا فقط رو به جلو می‌رود و هیچ‌وقت فریم را به لیست بازنمی‌گرداند. برای کِرنل آموزشی این کافی است؛ برای سیستم واقعی باید Bitmap یا Free List بگنجانید — همان مسئله‌ای که در فصل تخصیص‌دهنده‌ها در سطح حافظه‌ی مجازی هم می‌بینیم.",
    },
    { t: "h2", text: "نقشه‌بندی یک صفحه‌ی جدید" },
    {
      t: "p",
      text: "حالا می‌توانیم یک صفحه‌ی مجازی دلخواه را به فریم بافر VGA (`0xb8000`) map کنیم و مستقیماً در آن بنویسیم — آزمایشی که نشان می‌دهد کل زنجیره‌ی ترجمه و ساخت جدول‌های میانی درست کار می‌کند:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/memory.rs — ساخت نگاشت و نوشتن در آن",
      code: `use x86_64::{
    structures::paging::{
        Page, PhysFrame, Mapper, FrameAllocator, Size4KiB,
        PageTableFlags, MapToError,
    },
    PhysAddr, VirtAddr,
};

pub fn create_example_mapping(
    page: Page,
    mapper: &mut OffsetPageTable,
    frame_allocator: &mut impl FrameAllocator<Size4KiB>,
) {
    let frame = PhysFrame::containing_address(PhysAddr::new(0xb8000));
    let flags = PageTableFlags::PRESENT | PageTableFlags::WRITABLE;

    match mapper.map_to(page, frame, flags, frame_allocator) {
        Ok(mapper_flush) => mapper_flush.flush(),
        Err(MapToError::FrameAlreadyMapped(_)) => {}, // قبلاً map شده؛ مشکلی نیست
        Err(err) => panic!("failed to map page {:?}: {:?}", page, err),
    }
}`,
    },
    {
      t: "code",
      lang: "rust",
      title: "استفاده در kernel_main",
      code: `let page = Page::containing_address(VirtAddr::new(0xdeadbeaf000));
create_example_mapping(page, &mut mapper, &mut frame_allocator);

let page_ptr: *mut u64 = page.start_address().as_mut_ptr();
// نوشتن "New!" دو بار با رنگ سفید روی زمینه‌ی مشکی
page_ptr.write_volatile(0x_f021_f077_f065_f04e);
page_ptr.offset(1).write_volatile(0x_f021_f077_f065_f04e);`,
    },
    {
      t: "p",
      text: "در این آزمایش، نوشتن روی آدرس `0xdeadbeaf000` که قبلاً بدون معنا بود، اکنون مستقیماً روی بافر VGA نوشته می‌شود و «New!» روی صفحه می‌چسبد. اگر این کار نجات‌بخش بود، یعنی ترجمه‌ی آدرس، تخصیص فریم، ساخت جدول‌های میانی و flush کردن TLB همگی درست کار می‌کنند.",
    },
    {
      t: "note",
      kind: "tip",
      title: "ترتیب راه‌اندازی در kernel_main",
      text: "کد نهایی kernel_main باید: ۱) `init()` را برای وقفه‌ها اجرا کند، ۲) `phys_mem_offset` را از `boot_info` بخواند، ۳) `OffsetPageTable` و `BootInfoFrameAllocator` بسازد، ۴) map آزمایشی را اجرا کند. این ترتیب را در فصل بعدی برای ساخت Heap گسترش می‌دهیم.",
    },
    {
      t: "note",
      kind: "src",
      title: "منابع",
      text: "فصل «Paging Implementation» از بلاگ Writing an OS in Rust شامل پیاده‌سازی دستی ترجمه‌ی آدرس (پیمایش دستی جدول‌ها) هم می‌شود که برای فهم کامل مکانیزم CPU بسیار آموزنده است؛ ما برای کوتاه‌ماندن راهنما فقط از نسخه‌ی آماده‌ی کِرِیت استفاده کردیم.",
    },
  ],
};
