import type { Chapter } from "../types";

export const chSMP: Chapter = {
  slug: "smp",
  num: 13,
  part: "همزمانی",
  title: "چند‌هسته‌ای‌سازی: بوت APها با SMP",
  subtitle: "کشف هسته‌ها، LAPIC، ترامپولین Real Mode، توالی INIT–SIPI–SIPI و قفل‌ها در دنیای چند‌هسته‌ای",
  minutes: 25,
  blocks: [
    {
      t: "p",
      text: "تا اینجا همه‌ی کد کِرنل ما فقط روی **یک** هسته اجرا می‌شد، در حالی که رایانه‌های امروزی چند هسته‌ای هستند. راز اینجا است: وقتی Firmware کارش تمام می‌شود، فقط هسته‌ی اول (BSP) کد کِرنل را ادامه می‌دهد و بقیه‌ی هسته‌ها (AP) به‌صورت عمدی در حالت توقف نگه داشته شده‌اند تا سیستم در وضعیت بثبات شروع شود. بیدار کردن آن‌ها وظیفه‌ی خود کِرنل است — این همان **SMP** (Symmetric Multiprocessing) است: چند هسته‌ی هم‌ارز که هم‌زمان کِرنل و وظیفه‌هایش را اجرا می‌کنند. در این فصل می‌بینیم چطور هسته‌ها را کشف کنیم، Local APIC را راه بیندازیم، با توالی معروف INIT–SIPI–SIPI هر هسته را از خواب بیدار کنیم و بعد قفل‌ها را برای دنیای واقعاً موازی بازطراحی کنیم.",
    },
    { t: "h2", text: "BSP و APها — قرارداد بوت چند‌هسته‌ای" },
    {
      t: "p",
      text: "پروتکل بوت چند‌پردازنده‌ای اینتل (Intel SDM جلد ۳، فصل ۹) وضعیت را دقیق تعریف می‌کند: پس از هر Reset، یک هسته به‌عنوان **Bootstrap Processor (BSP)** انتخاب می‌شود و برنامه‌ی Firmware را اجرا می‌کند. بقیه‌ی هسته‌ها به‌عنوان **Application Processor (AP)** در حالت Real Mode متوقف‌اند و منتظر یک سیگنال مشخص به نام SIPI هستند. نکته‌ی کلیدی برای ما: **APها وقتی بیدار شوند، از صفر شروع می‌کنند** — یعنی در Real Mode ۱۶ بیتی، نه Long Mode؛ پس ما باید خودمان مسیر «Real Mode → Protected Mode → Long Mode» را برایشان فراهم کنیم. کِرنل‌های واقعی دقیقاً همین کار را با یک قطعه‌ی کد کوچک به نام ترامپولین انجام می‌دهند.",
    },
    { t: "h2", text: "کشف هسته‌ها" },
    {
      t: "p",
      text: "قبل از بیدار کردن هر چیز، باید بدانیم چند هسته داریم. راه سریع، **CPUID** است: در LEAF شماره ۱، بیت‌های ۱۶ تا ۲۳ از EBX حداکثر تعداد هسته‌های منطقی هر پکیج را می‌دهد. در QEMU با `-smp 4` همین عدد ۴ را می‌بینید. کِرِیت `raw-cpuid` این کار را امن و خوانا می‌کند:",
    },
    {
      t: "code",
      lang: "toml",
      title: "Cargo.toml — کشف هسته‌ها",
      code: `[dependencies]
raw-cpuid = "11"`,
    },
    {
      t: "code",
      lang: "rust",
      title: "شمارش هسته‌ها با CPUID",
      code: `use raw_cpuid::CpuId;

pub fn logical_cpu_count() -> usize {
    let cpuid = CpuId::new();
    let info = cpuid.get_feature_info().expect("CPUID not available");
    info.logical_cpu_count() as usize
}`,
    },
    {
      t: "p",
      text: "روی سخت‌افزار واقعی CPUID فقط «حداکثر» را می‌گوید و هسته‌های غیرفعال یا Hyper-Threading را از هسته‌ی فیزیکی تفکیک نمی‌کند؛ مرجع دقیق، جدول **MADT** در ACPI است که فهرست کامل APIC IDها را دارد — کِرِیت `acpi` از rust-osdev دقیقاً همین را با تایپ‌های امن در اختیار می‌گذارد. برای کِرنل آموزشی روی QEMU، CPUID کافی است.",
    },
    { t: "h2", text: "LAPIC — Local APIC هر هسته" },
    {
      t: "p",
      text: "هر هسته یک **Local APIC** دارد: واحد کنترل وقفه‌ی خودش که ارسال/دریافت وقفه بین هسته‌ها، تایمر اختصاصی و EOI را مدیریت می‌کند. در حالت کلاسیک xAPIC، LAPIC در آدرس فیزیکی ثابت `0xFEE00000` نقشه‌بندی شده و رجیسترهایش با فاصله‌ی ۱۶ بایت کنار هم‌اند (در حالت مدرن x2APIC همان رجیسترها با MSR خوانده می‌شوند — کِرِیت `x2apic` از rust-osdev). رجیسترهایی که این فصل لازم داریم:",
    },
    {
      t: "table",
      head: ["آفست", "رجیستر", "نقش"],
      rows: [
        ["0x20", "ID", "شناسه‌ی APIC این هسته (در xAPIC در بایت بالایی)"],
        ["0xB0", "EOI", "پایان‌دادن به سرویس وقفه — بعد از هر وقفه‌ی LAPIC الزامی"],
        ["0xF0", "SVR", "فعال‌سازی LAPIC و وکتور Spurious"],
        ["0x300", "ICR (پایین)", "ثبات دستور وقفه: ارسال IPI به هسته‌ی دیگر"],
        ["0x310", "ICR (بالا)", "نیمه‌ی بالای ICR: APIC ID مقصد"],
        ["0x320", "LVT Timer", "پیکربندی وکتور و حالت تایمر"],
        ["0x380", "Initial Count", "شمارش اولیه‌ی تایمر"],
        ["0x3E0", "Divide Config", "نسبت تقسیم فرکانس تایمر"],
      ],
    },
    {
      t: "p",
      text: "چون MMIO است، اول باید صفحه‌ی فیزیکی LAPIC را با ابزارهای فصل صفحه‌بندی به فضای مجازی نگاشت کنیم — دقت کنید که پرچم `NO_CACHE` حیاتی است، وگرنه CPU نتیجه‌ی نوشتن‌ها را کش می‌کند و رجیسترها را هرگز به‌روز نمی‌بینید:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/smp.rs — نگاشت و دسترسی به LAPIC",
      code: `use core::ptr;
use x86_64::structures::paging::{
    FrameAllocator, Mapper, Page, PageTableFlags, PhysFrame, Size4KiB,
};
use x86_64::{PhysAddr, VirtAddr};

pub const LAPIC_PHYS: PhysAddr = PhysAddr::new(0xFEE0_0000);
static mut LAPIC_VIRT: Option<VirtAddr> = None;

pub unsafe fn map_lapic<M, F>(mapper: &mut M, frames: &mut F) -> VirtAddr
where
    M: Mapper<Size4KiB>,
    F: FrameAllocator<Size4KiB>,
{
    // یک ناحیه‌ی مجازی بالایی که با حافظه‌ی معمولی تداخل ندارد
    let virt = VirtAddr::new(0xFFFF_FFFF_0000_0000);
    let page = Page::containing_address(virt);
    let frame = PhysFrame::containing_address(LAPIC_PHYS);
    let flags = PageTableFlags::PRESENT
        | PageTableFlags::WRITABLE
        | PageTableFlags::NO_CACHE
        | PageTableFlags::NO_EXECUTE;
    mapper.map_to(page, frame, flags, frames).unwrap().flush();
    LAPIC_VIRT = Some(virt);
    virt
}

unsafe fn lapic_read(offset: u32) -> u32 {
    let base = LAPIC_VIRT.unwrap().as_u64();
    ptr::read_volatile((base + offset as u64) as *const u32)
}

unsafe fn lapic_write(offset: u32, value: u32) {
    let base = LAPIC_VIRT.unwrap().as_u64();
    ptr::write_volatile((base + offset as u64) as *mut u32, value)
}

pub unsafe fn enable_lapic() {
    // SVR: بیت ۸ = Enable، وکتور Spurious = 0xFF
    lapic_write(0xF0, 0x1FF);
}

pub fn lapic_id() -> u32 {
    unsafe { lapic_read(0x20) >> 24 }
}`,
    },
    { t: "h2", text: "ترامپولین — آونگ Real Mode تا Long Mode" },
    {
      t: "p",
      text: "وقتی AP با SIPI بیدار می‌شود، در Real Mode با `CS = وکتور << 8` و `IP = 0` شروع می‌کند؛ یعنی اولین دستورش در آدرس فیزیکی `وکتور × 0x1000` است. پس باید کدی ۱۶ بیتی در **حافظه‌ی کم** (زیر ۱MiB) بگذاریم که هسته را از Real Mode به Protected Mode و بعد Long Mode برساند و به نقطه‌ی ورود Rust ما پرش کند. این کد «ترامپولین» نام دارد. نکته‌ی هوشمندانه‌ی ما: ترامپولین همان جدول صفحه‌های BSP را در CR3 می‌گذارد — یعنی AP با ورود به ۶۴ بیتی، هم‌زمان همه‌ی نگاشت‌های کِرنل ما را هم دارد و می‌توانیم مستقیماً به تابع Rust پرش کنیم:",
    },
    {
      t: "code",
      lang: "text",
      title: "trampoline.asm — کامپایل: nasm -f bin trampoline.asm -o trampoline.bin",
      code: `BITS 16
ORG 0x8000                 ; آدرسی که BSP این کد را کپی می‌کند

    jmp start              ; ۲ بایت
    times 14 db 0          ; پدینگ تا آفست دقیق 0x10

pml4:         dq 0         ; آفست 0x10 — BSP می‌نویسد
ap_stack:     dq 0         ; آفست 0x18 — استک اختصاصی این AP
ap_main_addr: dq 0         ; آفست 0x20 — آدرس ap_main در راست

start:
    cli
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00         ; استک موقت Real Mode

    lgdt [gdt_desc]        ; GDT موقت سه‌قطعه‌ای

    mov eax, cr0
    or eax, 1              ; PE — ورود به Protected Mode
    mov cr0, eax
    jmp 0x08:pm_entry

BITS 32
pm_entry:
    mov ax, 0x10           ; انتخاب‌گر داده
    mov ds, ax
    mov es, ax
    mov ss, ax

    mov eax, [pml4]        ; PML4 مشترک با BSP (آدرس فیزیکی < 4GiB)
    mov cr3, eax

    mov eax, cr4
    or eax, 1 << 5         ; PAE — پیش‌نیاز Long Mode
    mov cr4, eax

    mov ecx, 0xC0000080    ; MSR EFER
    rdmsr
    or eax, 1 << 8         ; LME — فعال‌سازی Long Mode Enable
    wrmsr

    mov eax, cr0
    or eax, 1 << 31        ; PG — با فعال‌شدن صفحه‌بندی، Long Mode آماده است
    mov cr0, eax
    jmp 0x08:lm_entry

BITS 64
lm_entry:
    xor ax, ax             ; صفر کردن سگمنت‌ها در ۶۴ بیتی
    mov ds, ax
    mov es, ax
    mov ss, ax

    mov rsp, [ap_stack]    ; استک اختصاصی این هسته
    mov rax, [ap_main_addr]
    call rax               ; ورود به Rust: ap_main()

.halt:
    cli
    hlt
    jmp .halt

align 16
gdt:
    dq 0                   ; Null descriptor
    dq 0x00209A0000000000  ; کد ۶۴ بیتی (L=1)
    dq 0x0000920000000000  ; داده (Writable)
gdt_desc:
    dw gdt_desc - gdt - 1
    dd gdt`,
    },
    {
      t: "p",
      text: "سه مقدار `pml4`، `ap_stack` و `ap_main_addr` را BSP بعد از کپی می‌نویسد — پدینگ اول فایل عمدی است تا آفست‌ها ثابت و معلوم باشند. کپی و پچ به این سادگی است:",
    },
    {
      t: "code",
      lang: "rust",
      title: "نصب و پچ ترامپولین",
      code: `use x86_64::registers::control::Cr3;

// بایت‌های trampoline.bin را داخل باینری کِرنل بیاورید
static TRAMPOLINE: &[u8] = include_bytes!("../trampoline.bin");

const TRAMP_ADDR: u64 = 0x8000;   // زیر ۱MiB و به‌طور معمول آزاد در QEMU
const SIPI_VECTOR: u32 = 0x8;     // 0x8000 >> 12

unsafe fn put_u64(offset: u64, value: u64) {
    let p = (TRAMP_ADDR + offset) as *mut u64;
    ptr::write_volatile(p, value);
}

unsafe fn install_trampoline(stack_top: VirtAddr, ap_main: extern "C" fn() -> !) {
    let dst = TRAMP_ADDR as *mut u8;
    ptr::copy_nonoverlapping(TRAMPOLINE.as_ptr(), dst, TRAMPOLINE.len());

    // PML4 فعلی BSP — همان جدول‌های کِرنل
    let pml4_phys = Cr3::read().0.start_address().as_u64();
    put_u64(0x10, pml4_phys);
    put_u64(0x18, stack_top.as_u64());
    put_u64(0x20, ap_main as *const () as u64);
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "چرا حتماً زیر ۱MiB؟",
      text: "وکتور SIPI فقط یک بایت است (۰ تا ۲۵۵) و AP آن را به‌صورت `وکتور × 0x1000` تفسیر می‌کند، پس آدرس شروع حداکثر در حدود ۱MiB است. آدرس `0x8000` در QEMU معمولاً آزاد است، اما چک کنید که کِرِیت bootloader شما آن ناحیه را اشغال نکرده باشد — اگر تریپل فالث گرفتید، اول همین را با دیباگر بررسی کنید.",
    },
    { t: "h2", text: "بیدار کردن APها با INIT–SIPI–SIPI" },
    {
      t: "p",
      text: "ابزار بیدارسازی، **IPI** (Inter-Processor Interrupt) است که از رجیستر ICR ارسال می‌شود. توالی استاندارد Intel: اول یک INIT (ریست منطقی هسته بدون از دست رفتن APIC ID)، بعد یک SIPI (Startup) که وکتور صفحه‌ی شروع را می‌برد، و طبق توصیه‌ی مستند، SIPI دوم برای اطمینان. بیت‌های مهم ICR پایین:",
    },
    {
      t: "table",
      head: ["بیت‌ها", "معنا", "مقدار مورد استفاده‌ی ما"],
      rows: [
        ["0–7", "Vector", "۰ برای INIT؛ شماره‌ی صفحه برای SIPI"],
        ["8–10", "Delivery Mode", "101 = INIT، 110 = Startup (SIPI)، 000 = Fixed"],
        ["11", "Destination Mode", "۰ = فیزیکی (مقصد = APIC ID)"],
        ["14", "Level", "۱ = Assert"],
        ["15", "Trigger Mode", "۰ = Edge"],
        ["18–19", "Shorthand", "11 = همه‌ی هسته‌ها به‌جز خودم"],
      ],
    },
    {
      t: "code",
      lang: "rust",
      title: "ارسال INIT و SIPI",
      code: `const ICR_LOW: u32 = 0x300;
const ICR_HIGH: u32 = 0x310; // فقط وقتی مقصدِ صریح می‌دهیم لازم است

const INIT_IPI: u32 = 0x0000_4500;           // وکتور ۰ | delivery=101 | assert
const SIPI_IPI: u32 = 0x0000_4600;           // delivery=110؛ وکتور با OR اضافه می‌شود
const ALL_EX_SELF: u32 = 0x000C_0000;        // shorthand: همه به‌جز خودم

pub unsafe fn boot_aps() {
    // ۱) INIT: ریست منطقی همه‌ی APها
    lapic_write(ICR_LOW, ALL_EX_SELF | INIT_IPI);
    delay_ms(10);                       // حداقل ۱۰ms طبق مستندات

    // ۲) SIPI: وکتور = شماره‌ی صفحه‌ی ترامپولین (0x8000 >> 12 = 0x8)
    lapic_write(ICR_LOW, ALL_EX_SELF | SIPI_IPI | SIPI_VECTOR);
    delay_us(200);

    // ۳) SIPI دوم — برای APهایی که اولی را از دست داده‌اند
    lapic_write(ICR_LOW, ALL_EX_SELF | SIPI_IPI | SIPI_VECTOR);
}

// تأخیر تقریبی؛ در QEMU کافی است.
// روی سخت‌افزار واقعی از PIT یا تایمر کالیبره‌شده استفاده کنید.
pub fn delay_ms(ms: u32) {
    for _ in 0..(ms as u64 * 10_000) {
        core::hint::spin_loop();
    }
}
pub fn delay_us(us: u32) {
    for _ in 0..(us as u64 * 10) {
        core::hint::spin_loop();
    }
}`,
    },
    {
      t: "p",
      text: "اگر به‌جای Shorthand می‌خواهید مقصد را صریح بدهید، اول `lapic_write(ICR_HIGH, apic_id << 24)` را بنویسید و بعد ICR پایین را — ارسال با نوشتن نیمه‌ی پایین شروع می‌شود. از Shorthand هم استفاده نکنید اگر می‌خواهید هسته‌ها را یکی‌یکی و کنترل‌شده بوت کنید؛ با `ALL_EX_SELF` همه‌ی APها هم‌زمان ترامپولین را اجرا می‌کنند و هر کدام از استک خودشان وارد `ap_main` می‌شوند.",
    },
    { t: "h2", text: "ap_main — آماده‌سازی هر هسته در Rust" },
    {
      t: "p",
      text: "هر AP بعد از گذر از ترامپولین، با استک اختصاصی و جدول صفحه‌های مشترک وارد تابع زیر می‌شود. وظایفش: روشن کردن LAPIC خودش، لود IDT (چون `lidt` یک وضعیت per-CPU است حتی اگر جدول مشترک باشد)، ثبت ورود با شمارنده‌ی Atomic و سپس حلقه‌ی انتظار. دقت کنید ترتیب حافظه‌ای `Release/Acquire` را چرا گذاشته‌ایم: BSP فقط بعد از دیدن مقدار جدید باید فرض کند هسته آماده است.",
    },
    {
      t: "code",
      lang: "rust",
      title: "ورود APها و انتظار BSP",
      code: `use core::sync::atomic::{AtomicUsize, Ordering};
use core::alloc::Layout;
use x86_64::VirtAddr;

// BSP از اول آنلاین است
pub static AP_ONLINE: AtomicUsize = AtomicUsize::new(1);

const STACK_SIZE: usize = 64 * 1024;

fn alloc_ap_stack() -> VirtAddr {
    // روی Heap مشترک فصل ۹؛ never freed — استک‌ها باید بمانند
    let layout = Layout::from_size_align(STACK_SIZE, 16).unwrap();
    unsafe {
        let ptr = alloc::alloc::alloc(layout);
        VirtAddr::from_ptr(ptr.add(STACK_SIZE)) // بالای استک
    }
}

pub extern "C" fn ap_main() -> ! {
    unsafe { enable_lapic(); }
    // IDT مشترک را در این هسته هم لود کنید (lidt per-CPU است)
    crate::init::load_idt_this_cpu();

    AP_ONLINE.fetch_add(1, Ordering::Release);
    serial_println!("[ap{}] online, lapic id={}", AP_ONLINE.load(Ordering::Acquire), lapic_id());

    // فعلاً فقط می‌خوابیم؛ بعداً همینجا Executor هر هسته اجرا می‌شود
    loop {
        x86_64::instructions::hlt();
    }
}

pub fn smp_init(mapper: &mut OffsetPageTable, frames: &mut BootInfoFrameAllocator) {
    let expected = logical_cpu_count();
    unsafe {
        map_lapic(mapper, frames);
        enable_lapic();
        let stack = alloc_ap_stack();
        install_trampoline(stack, ap_main);
        boot_aps();
    }
    while AP_ONLINE.load(Ordering::Acquire) < expected {
        core::hint::spin_loop();
    }
    serial_println!("[smp] all {} cores online", expected);
}`,
    },
    {
      t: "note",
      kind: "info",
      title: "چرا هر AP استک خودش را دارد؟",
      text: "هیچ هسته‌ای حق ندارد با استک مشترک کد اجرا کند — اگر دو هسته هم‌زمان push کنند، داده‌ها فوراً خراب می‌شوند. چون استک‌ها را روی Heap می‌گیریم، Heap باید قبل از `smp_init` مقداردهی شده باشد (فصل ۹). Red Zone را هم یادتان نکنید: در تارگت کِرنل ما از فصل ۳ غیرفعال است، وگرنه دو هسته می‌توانستند ناحیه‌ی ۱۲۸ بایتی زیر RSP همدیگر را خراب کنند.",
    },
    { t: "h2", text: "GDT و TSS برای هر هسته" },
    {
      t: "p",
      text: "GDT و TSS ما در فصل وقفه‌ها فقط برای BSP ساخته شده بود. در SMP، **هر هسته باید TSS خودش را داشته باشد** چون فیلدهای آن (استک‌های IST و Ring 3) وضعیتی per-CPU هستند — وقتی هسته‌ی ۱ Double Fault می‌گیرد باید به استک امن «خودش» پرش کند، نه استک هسته‌ی ۰. الگوی رایج، یک Struct `PerCpu` است که با `Box::leak` به حافظه‌ی دائمی می‌رود:",
    },
    {
      t: "code",
      lang: "rust",
      title: "PerCpu — GDT/TSS اختصاصی هر هسته",
      code: `use x86_64::structures::gdt::{Descriptor, GlobalDescriptorTable, SegmentSelector};
use x86_64::structures::tss::TaskStateSegment;

pub struct PerCpu {
    gdt: GlobalDescriptorTable,
    tss_selector: SegmentSelector,
}

impl PerCpu {
    pub fn new() -> Self {
        // 'static لازم است چون CPU تا پایان زمان از این TSS استفاده می‌کند
        let tss = Box::leak(Box::new(TaskStateSegment::new()));
        tss.interrupt_stack_table[7] = alloc_ap_stack(); // IST7: استک امن این هسته

        let mut gdt = GlobalDescriptorTable::new();
        let tss_selector = gdt.add_entry(Descriptor::tss_segment(tss));
        gdt.add_entry(Descriptor::kernel_code_segment());
        gdt.add_entry(Descriptor::kernel_data_segment());
        Self { gdt, tss_selector }
    }

    pub fn load(&'static self) {
        self.gdt.load(); // lgdt روی این هسته
        unsafe { x86_64::instructions::tables::load_tss(self.tss_selector); }
    }
}`,
    },
    { t: "h2", text: "قفل‌ها در دنیای واقعاً موازی" },
    {
      t: "p",
      text: "خبر خوب: `spin::Mutex` که از فصل VGA همراه ماست، روی SMP هم درست کار می‌کند — زیرش عملیات اتمیک CAS است و مالکیت قفل روی همه‌ی هسته‌ها یکسان دیده می‌شود. خبر بد: دسته‌ی جدیدی از خطاها فقط اینجا پیدا می‌شوند. دو هسته می‌توانند هر کدام یک قفل را بگیرند و برای قفل طرف مقابل منتظر بمانند (Deadlock واقعی، بدون دخالت وقفه). یا وقفه‌ای روی هسته‌ی دیگر بیاید و قفلی را بخواهد که کد برنامه‌ی همان هسته گرفته است. و مهم‌تر از همه، **ترتیب حافظه‌ای**: نوشتن‌های یک هسته باید پیش از آزادشدن قفل برای هسته‌ی دیگر قابل رؤیت شوند. یک Spinlock مینیمال اما درست، همان قوانین را شفاف می‌کند:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/spinlock.rs — اسپین‌لاک با ترتیب حافظه‌ای درست",
      code: `use core::sync::atomic::{AtomicBool, Ordering};

pub struct RawSpinlock {
    locked: AtomicBool,
}

impl RawSpinlock {
    pub const fn new() -> Self {
        Self { locked: AtomicBool::new(false) }
    }

    pub fn lock(&self) {
        // swap با Acquire: نوشته‌های دارنده‌ی قبلی قفل، برای ما معتبرند
        while self.locked.swap(true, Ordering::Acquire) {
            core::hint::spin_loop(); // به CPU بگو داری می‌چرخی (کاهش مصرف/باث‌ینگ)
        }
    }

    pub fn unlock(&self) {
        // Release: همه‌ی نوشته‌های ما قبل از آزادشدن قفل قابل رؤیت می‌شوند
        self.locked.store(false, Ordering::Release);
    }
}`,
    },
    {
      t: "list",
      items: [
        "**قانون ۱ — ترتیب ثابت قفل‌ها:** اگر چند قفل لازم است، همه‌جا به یک ترتیب بگیرید؛ این ساده‌ترین دفاع در برابر Deadlock است",
        "**قانون ۲ — بخش بحرانی کوتاه:** هیچ `loop`، تخصیص حافظه یا چاپ طولانی داخل قفل نه",
        "**قانون ۳ — قفلِ هندلرِ جدا:** هندلر وقفه یا قفل مخصوص خودش را بگیرد یا کل بخش حساس با `without_interrupts` بپوشانید",
        "**قانون ۴ — Per-CPU بهتر از قفل:** اگر داده فقط از یک هسته استفاده می‌شود، قفل نگیرید؛ آرایه‌ی per-CPU با اندیس `lapic_id()` هم امن است هم سریع‌تر",
        "**مکمل‌ها:** برای اشکال‌زدایی، نسخه‌ی Debug قفل با Timeout و گزارش «کدام هسته، کدام خط» بنویسید؛ مفاهیم RCU و قفل‌های Fine-grained موضوع تحقیق بعدی‌اند",
      ],
    },
    { t: "h2", text: "تایمر LAPIC و IPIهای کاربردی" },
    {
      t: "p",
      text: "تایمر PIT که در فصل وقفه‌ها استفاده کردیم یک دستگاه مشترک است؛ در SMP هر هسته تایمر خودش را دارد. پیکربندی آن سه نوشتن روی رجیسترهای LAPIC است و از این به بعد EOI هم باید به LAPIC بدهیم نه PIC. دستور وقفه‌ی بین‌هسته‌ای (IPI از نوع Fixed) همان مکانیزم SIPI است با وکتور دلخواه — دقیقاً چیزی که بعداً برای بیدار کردن Executor وظیفه‌ها روی هسته‌ی دیگر لازم می‌شود:",
    },
    {
      t: "code",
      lang: "rust",
      title: "تایمر دوره‌ای و ارسال IPI",
      code: `const TIMER_VECTOR: u8 = 0x22; // وکتور ۳۴ — مثل فصل وقفه‌ها

pub unsafe fn enable_lapic_timer() {
    lapic_write(0x3E0, 0x3);            // تقسیم فرکانس بر ۱۶
    lapic_write(0x380, 1_000_000);      // شمارش اولیه (روی سخت‌افزار واقعی کالیبره کنید)
    // LVT تایمر: وکتور | بیت ۱۷ = Periodic
    lapic_write(0x320, TIMER_VECTOR as u32 | 0x2_0000);
}

// در هندلر وکتور ۳۴ لازم است:
pub unsafe fn lapic_eoi() {
    lapic_write(0xB0, 0);
}

// بیدار کردن یک هسته‌ی مشخص با وقفه‌ی Fixed
pub unsafe fn send_ipi(apic_id: u32, vector: u8) {
    lapic_write(ICR_HIGH, apic_id << 24);   // مقصد صریح
    lapic_write(ICR_LOW, vector as u32);    // delivery پیش‌فرض = Fixed
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "PIC در SMP",
      text: "دستگاه IO APIC (نه LAPIC) جای PIC 8259 می‌نشیند تا وقفه‌های دستگاه‌ها به هر هسته‌ای قابل مسیریابی باشند؛ کِرِیت `ioapic` از rust-osdev این کار را می‌کند. تا وقتی IO APIC را ست نکرده‌اید، تایمر LAPIC و IPIها کار می‌کنند اما وقفه‌های دستگاه‌ها همچنان به BSP می‌روند.",
    },
    { t: "h2", text: "اجرا و تست" },
    {
      t: "code",
      lang: "bash",
      title: "اجرای کِرنل با ۴ هسته در QEMU",
      code: `qemu-system-x86_64 \\
  -drive format=raw,file=target/x86_64-os_rust/debug/bootimage-os_rust.bin \\
  -serial stdio -display none \\
  -smp 4

# خروجی مورد انتظار روی سریال:
# [smp] 4 cores online
# [ap2] online, lapic id=2
# [ap3] online, lapic id=3
# ...`,
    },
    {
      t: "list",
      items: [
        "**اگر تریپل فالث گرفتید:** `qemu-system-x86_64 ... -d cpu_reset,int` لاگ علت Reset را نشان می‌دهد؛ ۹۰٪ موارد، آدرس ترامپولین یا فراموشی `NO_CACHE` است",
        "**دیباگ چند‌هسته‌ای با GDB:** با `-s -S` وصل شوید و با `info threads` بین هسته‌ها جابه‌جا شوید — Breakpoint روی `ap_main` دقیقاً لحظه‌ی ورود هر AP را نشان می‌دهد",
        "**تست پیشنهادی:** در فصل تست، یک Integration Test بنویسید که بعد از `smp_init` روی BSP منتظر بماند و بعد `AP_ONLINE` را چاپ کند",
      ],
    },
    { t: "h2", text: "خلاصه‌ی فصل" },
    {
      t: "list",
      ordered: true,
      items: [
        "بعد از بوت فقط BSP فعال است؛ APها در Real Mode خوابیده‌اند و کِرنل باید بیدارشان کند",
        "تعداد هسته‌ها با CPUID (سریع) یا MADT در ACPI (دقیق) کشف می‌شود",
        "LAPIC در MMIO آدرس `0xFEE00000` است؛ فعال‌سازی با SVR، شناسه از رجیستر ID",
        "ترامپولین ۱۶→۳۲→۶۴ بیتی باید زیر ۱MiB کپی شود و با PML4 مشترک وارد `ap_main` شود",
        "توالی INIT–SIPI–SIPI از ICR ارسال می‌شود؛ Delivery Modeها 101 و 110 را به خاطر بسپارید",
        "هر هسته: استک، GDT/TSS و `lidt` اختصاصی؛ همه‌چیز دیگر (Heap، IDT، داده) مشترک با قفل",
        "قفل‌ها همان Spinlockهای اتمیک‌اند؛ ترتیب حافظه‌ای Acquire/Release و قواعد چهارگانه را رعایت کنید",
        "تایمر LAPIC per-CPU است و IPIها ابزار ارتباط مستقیم بین هسته‌ها",
      ],
    },
    {
      t: "note",
      kind: "src",
      title: "منابع این فصل",
      text: "Intel Software Developer Manual جلد ۳، فصل‌های ۸ و ۹ (Multiple-Processor Management و APIC) مرجع رسمی توالی بوت و بیت‌های ICR؛ صفحات SMP، Multiprocessor Boot Protocol و APIC در Wiki سایت OSDev؛ کِرِیت‌های `x2apic`، `apic` و `ioapic` از rust-osdev برای پیاده‌سازی‌های آماده؛ و سورس SMP در پروژه‌های ArceOS و RustyHermit برای دیدن پیاده‌سازی کامل و واقعی همین مفاهیم با Rust.",
    },
  ],
};
