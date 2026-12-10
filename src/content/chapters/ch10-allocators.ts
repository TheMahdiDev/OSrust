import type { Chapter } from "../types";

export const ch10: Chapter = {
  slug: "allocators",
  num: 11,
  part: "مدیریت حافظه",
  title: "طراحی تخصیص‌دهنده‌ها",
  subtitle: "سه طراحی کلاسیک: Bump، Linked List و Fixed-Size Block — پیاده‌سازی، مزیت‌ها و محدودیت‌ها",
  minutes: 16,
  blocks: [
    {
      t: "p",
      text: "حالا که `GlobalAlloc` و زیرساخت Heap داریم، وقت آن است که خودمان تخصیص‌دهنده بسازیم. سه طراحی کلاسیک را پیاده و مقایسه می‌کنیم: **Bump** (ساده‌ترین و سریع‌ترین)، **Linked List** (استاندارد در کِرنل‌های واقعی) و **Fixed-Size Block** (ترکیب بهترین هر دو). این تحلیل در سطح عملکرد واقعی است، نه فقط تئوری — با تست‌های واقعی می‌بینیم هر طراحی کجا می‌شکند.",
    },
    { t: "h2", text: "نوع کمکی Locked" },
    {
      t: "p",
      text: "همان‌طور که در فصل Heap دیدیم، متدهای `GlobalAlloc` فقط با `&self` کار می‌کنند اما تخصیص‌دهنده باید وضعیتش را تغییر دهد. راه‌حل، پیچیدن تخصیص‌دهنده در `spin::Mutex` است؛ ولی چون Rust اجازه‌ی پیاده‌سازی تراییت خارجی روی نوع خارجی را نمی‌دهد، خودمان یک Wrapper می‌سازیم:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/allocator.rs — Locked و align_up",
      code: `/// A wrapper around spin::Mutex to permit trait implementations.
pub struct Locked<A> {
    inner: spin::Mutex<A>,
}

impl<A> Locked<A> {
    pub const fn new(inner: A) -> Self {
        Locked {
            inner: spin::Mutex::new(inner),
        }
    }

    pub fn lock(&self) -> spin::MutexGuard<A> {
        self.inner.lock()
    }
}

/// Align the given address \`addr\` upwards to alignment \`align\`.
/// Requires that \`align\` is a power of two.
fn align_up(addr: usize, align: usize) -> usize {
    (addr + align - 1) & !(align - 1)
}`,
    },
    {
      t: "p",
      text: "پیاده‌سازی بهینه‌ی `align_up` با یک ترفند بیتی کار می‌کند: اگر `align` توانی از ۲ باشد، `align - 1` فقط بیت‌های پایین را روشن دارد؛ متمم کردن و AND کردن آدرس، همه‌ی بیت‌های زیر را پاک می‌کند و نتیجه آدرسِ هم‌تراز است. برای دیدن نسخه‌ی ساده‌تر (با `%` و جمع) به سورس blog_os مراجعه کنید.",
    },
    { t: "h2", text: "طراحی ۱: Bump Allocator" },
    {
      t: "p",
      text: "ساده‌ترین ایده: یک اشاره‌گر `next` که همیشه به اولین بایتِ آزادِ Heap اشاره می‌کند. هر تخصیص، `next` را به جلو می‌پاشد (bump). سریعِ سر — فقط چند دستور — اما محدودیت بزرگ دارد: حافظه‌ی آزاد‌شده تا وقتی **همه‌ی** تخصیص‌ها free شوند قابل استفاده نیست.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/allocator/bump.rs",
      code: `use super::{align_up, Locked};
use alloc::alloc::{GlobalAlloc, Layout};
use core::ptr;

pub struct BumpAllocator {
    heap_start: usize,
    heap_end: usize,
    next: usize,          // اولین بایتِ آزاد
    allocations: usize,   // تعداد تخصیص‌های فعال
}

impl BumpAllocator {
    /// Creates a new empty bump allocator.
    pub const fn new() -> Self {
        BumpAllocator {
            heap_start: 0,
            heap_end: 0,
            next: 0,
            allocations: 0,
        }
    }

    /// Initialize the bump allocator with the given heap bounds.
    ///
    /// Unsafe because the caller must ensure that the given memory range
    /// is unused and this method must be called only once.
    pub unsafe fn init(&mut self, heap_start: usize, heap_size: usize) {
        self.heap_start = heap_start;
        self.heap_end = heap_start + heap_size;
        self.next = heap_start;
    }
}

unsafe impl GlobalAlloc for Locked<BumpAllocator> {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let mut bump = self.lock(); // مرجع &mut از طریق Mutex

        let alloc_start = align_up(bump.next, layout.align());
        let alloc_end = match alloc_start.checked_add(layout.size()) {
            Some(end) => end,
            None => return ptr::null_mut(), // سرریز آدرس = حافظه تمام
        };
        if alloc_end > bump.heap_end {
            ptr::null_mut() // out of memory
        } else {
            bump.next = alloc_end;
            bump.allocations += 1;
            alloc_start as *mut u8
        }
    }

    unsafe fn dealloc(&self, _ptr: *mut u8, _layout: Layout) {
        let mut bump = self.lock();
        bump.allocations -= 1;
        if bump.allocations == 0 {
            bump.next = bump.heap_start; // همه‌ی تخصیص‌ها آزاد شد؛ Heap از نو
        }
    }
}`,
    },
    {
      t: "note",
      kind: "info",
      title: "آزمون محدودیت: تست many_boxes_long_lived",
      text: "اگر یک تخصیص طولانی‌عمر داشته باشید و در حلقه تعداد زیادی تخصیص کوتاه‌عمر بزنید، Bump Allocator با «out of memory» شکست می‌خورد چون `next` همیشه رو به جلو می‌رود و فقط وقتی همه‌ی تخصیص‌ها صفر شدند reset می‌شود. این دقیقاً محدودیت واقعی است — نه باگ پیاده‌سازی.",
    },
    { t: "h2", text: "طراحی ۲: Linked List Allocator" },
    {
      t: "p",
      text: "برای استفاده‌ی مجدد از حافظه‌ی آزاد‌شده، باید رد همه‌ی ناحیه‌های آزاد را نگه داریم — حتی وقتی پراکنده‌اند و تعدادشان نامعین. ترفند هوشمندانه: **در خود ناحیه‌ی آزاد** یک گره از لیست پیوسته ذخیره کنیم (آنجا حافظه‌ی آزاد است، پس بنویسیم!). فقط یک اشاره‌گر `head` کافی است تا کل لیستِ ناحیه‌های آزاد را نگه دارد.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/allocator/linked_list.rs — ساختارها و یافتن ناحیه",
      code: `use alloc::alloc::{GlobalAlloc, Layout};
use core::{mem, ptr};
use super::Locked;

/// گره‌ی لیست پیوسته‌ی ناحیه‌های آزاد — داخل خود ناحیه ذخیره می‌شود
struct ListNode {
    size: usize,
    next: Option<&'static mut ListNode>,
}

impl ListNode {
    const fn new(size: usize) -> Self {
        ListNode { size, next: None }
    }

    fn start_addr(&self) -> usize {
        self as *const Self as usize
    }
    fn end_addr(&self) -> usize {
        self.start_addr() + self.size
    }
}

pub struct LinkedListAllocator {
    head: ListNode,
}

impl LinkedListAllocator {
    pub const fn new() -> Self {
        Self { head: ListNode::new(0) } // اندازه‌ی head صفر است؛ فقط next مهم است
    }

    /// Unsafe: caller must guarantee that the given heap bounds
    /// are valid and that the heap is unused. Called only once.
    pub unsafe fn init(&mut self, heap_start: usize, heap_size: usize) {
        unsafe { self.add_free_region(heap_start, heap_size) }
    }

    /// ناحیه‌ی آزاد را در ابتدای لیست می‌گذارد
    unsafe fn add_free_region(&mut self, addr: usize, size: usize) {
        assert_eq!(align_up(addr, mem::align_of::<ListNode>()), addr);
        assert!(size >= mem::size_of::<ListNode>());

        let mut node = ListNode::new(size);
        node.next = self.head.next.take();
        let node_ptr = addr as *mut ListNode;
        unsafe {
            node_ptr.write(node);
            self.head.next = Some(&mut *node_ptr);
        }
    }

    /// اولین ناحیه‌ی مناسب را پیدا و از لیست حذف می‌کند (First-Fit)
    fn find_region(&mut self, size: usize, align: usize)
        -> Option<(&'static mut ListNode, usize)>
    {
        let mut current = &mut self.head;
        while let Some(ref mut region) = current.next {
            if let Ok(alloc_start) = alloc_from_region(region, size, align) {
                // ناحیه‌ی مناسب پیدا شد؛ از لیست حذفش کن
                let next = current.next.take();
                current.next = next.as_mut().unwrap().next.take();
                return Some((next.unwrap(), alloc_start));
            } else {
                // ناحیه‌ی مناسب نبود؛ ادامه بده
                current = current.next.as_mut().unwrap();
            }
        }
        None
    }
}

/// چک می‌کند آیا ناحیه می‌تواند تخصیص داده شود؛ اگر بله، آدرس شروع را برمی‌گرداند
fn alloc_from_region(region: &ListNode, size: usize, align: usize) -> Result<usize, ()> {
    let alloc_start = align_up(region.start_addr(), align);
    let alloc_end = alloc_start.checked_add(size).ok_or(())?;
    let end_of_region = region.end_addr();
    if alloc_end > end_of_region {
        return Err(()); // ناحیه کوتاه‌تر از درخواست است
    }
    // اگر بعد از تخصیص یک «باقیمانده‌ی کوچک‌تر از ListNode» بماند،
    // نمی‌توانیم آن را در لیست نگه داریم، پس این ناحیه هم مناسب نیست
    let excess_size = end_of_region - alloc_end;
    if excess_size > 0 && excess_size < mem::size_of::<ListNode>() {
        return Err(());
    }
    Ok(alloc_start)
}`,
    },
    {
      t: "code",
      lang: "rust",
      title: "پیاده‌سازی GlobalAlloc برای Linked List",
      code: `impl LinkedListAllocator {
    /// Adjust the given layout so that the resulting allocated memory
    /// region is capable of holding a ListNode.
    fn size_align(layout: Layout) -> (usize, usize) {
        let layout = layout
            .align_to(mem::align_of::<ListNode>())
            .map_err(|_| ())
            .unwrap();
        let layout = layout.pad_to_align();
        let size = layout.size().max(mem::size_of::<ListNode>());
        (size, layout.align())
    }

    unsafe fn deallocate_region(&mut self, ptr: usize, layout: Layout) {
        unsafe { self.add_free_region(ptr, layout.size()) }
    }
}

unsafe impl GlobalAlloc for Locked<LinkedListAllocator> {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let (size, align) = LinkedListAllocator::size_align(layout);
        let mut allocator = self.lock();

        if let Some((_, alloc_start)) = allocator.find_region(size, align) {
            let alloc_ptr = alloc_start as *mut u8;
            return alloc_ptr;
        }
        ptr::null_mut() // حافظه تمام شد
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        let mut allocator = self.lock();
        unsafe { allocator.deallocate_region(ptr as usize, layout) };
    }
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "سادگی این پیاده‌سازی",
      text: "این نسخه آموزشی، حافظه‌ی باقیمانده‌ی بعد از تخصیص را «Split» نمی‌کند و ناحیه‌های همسایه را ادغام (Merge) نمی‌کند — یعنی Fragmentation پیش می‌آید. کِرِیت `linked_list_allocator` که در فصل Heap استفاده کردیم، این بهینه‌سازی‌ها را دارد. هدف اینجا فهم مکانیزم است، نه رکورد عملکرد.",
    },
    { t: "h2", text: "طراحی ۳: Fixed-Size Block Allocator" },
    {
      t: "p",
      text: "ایده‌ی ترکیبی: تخصیص‌های **معمول** (که اکثراً کوچک‌اند و اندازه‌های معین دارند) را با لیست‌های از پیش‌تعریف‌شده‌ی اندازه‌های ۸، ۱۶، ۳۲، … تا ۲۰۴۸ بایت سرویس کنیم — یعنی برای هر اندازه یک لیست پیوسته‌ی جدا. تخصیص و آزادسازی در این حالت فقط یک push/pop است: فوق سریع و بدون Fragmentation داخلی. تخصیص‌های **بزرگ‌تر** به یک تخصیص‌دهنده‌ی fallback (همان Linked List) سپرده می‌شوند.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/allocator/fixed_size_block.rs — نسخه‌ی خلاصه",
      code: `use alloc::alloc::{GlobalAlloc, Layout};
use core::{mem, ptr};
use super::Locked;

pub struct FixedSizeBlockAllocator {
    list_heads: [Option<&'static mut FreeList>; NUM_BLOCK_SIZES],
    fallback_allocator: linked_list_allocator::Heap,
}

/// اندازه‌های بلوک‌های پشتیبانی‌شده
const BLOCK_SIZES: &[usize] = &[8, 16, 32, 64, 128, 256, 512, 1024, 2048];
const NUM_BLOCK_SIZES: usize = BLOCK_SIZES.len();

/// اندیس لیستی که درخواست‌های نامناسب به آن می‌روند
const FALLBACK_LIST_INDEX: usize = 0; // اندازه‌ی ۸ بایت = نشانه‌ی fallback

struct FreeList {
    next: Option<&'static mut FreeList>,
}

/// اندیس مناسب در BLOCK_SIZES برای این Layout، یا None برای تخصیص بزرگ
fn list_index(layout: &Layout) -> Option<usize> {
    let required_size = layout.size().max(layout.align());
    BLOCK_SIZES.iter().position(|&s| s >= required_size)
}

impl FixedSizeBlockAllocator {
    pub const fn new() -> Self {
        const EMPTY: Option<&'static mut FreeList> = None;
        FixedSizeBlockAllocator {
            list_heads: [EMPTY; NUM_BLOCK_SIZES],
            fallback_allocator: linked_list_allocator::Heap::empty(),
        }
    }

    pub unsafe fn init(&mut self, heap_start: usize, heap_size: usize) {
        unsafe { self.fallback_allocator.init(heap_start, heap_size) };
    }

    fn fallback_alloc(&mut self, layout: Layout) -> *mut u8 {
        unsafe { self.fallback_allocator.alloc(layout) }
    }
}

unsafe impl GlobalAlloc for Locked<FixedSizeBlockAllocator> {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let &mut Self { list_heads, fallback_allocator } = self.lock();
        match list_index(&layout) {
            Some(index) => match list_heads[index].take() {
                Some(node) => {
                    // بلوک آزاد در لیست موجود است؛ همان را بده
                    list_heads[index] = node.next.take();
                    node as *mut FreeList as *mut u8
                }
                None => {
                    // لیست خالی؛ از fallback یک بلوک کامل بگیر
                    let block_size = BLOCK_SIZES[index];
                    let block_align = block_size;
                    let layout = Layout::from_size_align(block_size, block_align)
                        .unwrap();
                    fallback_allocator.alloc(layout)
                }
            },
            None => fallback_allocator.alloc(layout), // درخواست بزرگ
        }
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        let &mut Self { list_heads, _fallback_allocator } = self.lock();
        match list_index(&layout) {
            Some(index) => {
                // بلوک را به لیست آزادِ اندیس مربوطه برگردان
                let new_node = FreeList { next: list_heads[index].take() };
                assert_eq!(BLOCK_SIZES[index], layout.size());
                let node_ptr = ptr as *mut FreeList;
                unsafe {
                    node_ptr.write(new_node);
                    list_heads[index] = Some(&mut *node_ptr);
                }
            }
            None => unsafe { fallback_allocator.dealloc(ptr, layout) },
        }
    }
}`,
    },
    {
      t: "note",
      kind: "info",
      title: "ترفند اندیس صفر",
      text: "دقت کنید که کوچک‌ترین بلوک (۸ بایت) هرگز به‌عنوان اندیس ۰ استفاده نمی‌شود؛ چون `FALLBACK_LIST_INDEX = 0` است و هر Layout که به آن می‌رسد یعنی درخواستی بزرگ‌تر از ۲۰۴۸ بوده و به fallback می‌رود. این ترفند، کد را از یک شرط اضافه خلاص می‌کند.",
    },
    { t: "h2", text: "مقایسه‌ی سه طراحی" },
    {
      t: "table",
      head: ["معیار", "Bump", "Linked List", "Fixed-Size Block"],
      rows: [
        ["سرعت تخصیص", "بسیار سریع (چند دستور)", "متوسط (پیمایش لیست)", "سریع (O(1) برای بلوک‌های کوچک)"],
        ["استفاده‌ی مجدد از حافظه", "تا همه‌ی تخصیص‌ها آزاد نشوند، نه", "کامل", "کامل برای بلوک‌های کوچک"],
        ["Fragmentation", "هیچ (اما حافظه بازیابی نمی‌شود)", "بیرونی؛ نیاز به Merge دارد", "داخلی در بلوک‌های آخر هر کلاس"],
        ["پیچیدگی پیاده‌سازی", "بسیار کم", "متوسط", "متوسط–زیاد"],
        ["کاربرد واقعی", "Arena و تخصیص‌های موقت", "کِرنل‌های آموزشی و واقعی", "کِرنل‌های بهینه و سیستم‌های embedded"],
      ],
    },
    {
      t: "p",
      text: "برای سوییچ کردن بین تخصیص‌دهنده‌ها فقط کافی است تعریف `#[global_allocator]` را عوض کنید؛ چون همه‌ی آن‌ها همان امضای `init(HEAP_START, HEAP_SIZE)` را دارند، بقیه‌ی کد کِرنل تغییری نمی‌کند. این دقیقاً مزیت قرارداد `GlobalAlloc` است.",
    },
    {
      t: "note",
      kind: "src",
      title: "منابع و ادامه‌ی مسیر",
      text: "فصل «Allocator Designs» از بلاگ Writing an OS in Rust پیاده‌سازی کامل هر سه تخصیص‌دهنده را دارد (نسخه‌ی ما خلاصه‌شده است). برای مطالعه‌ی عمیق‌تر، کتاب «Patterns for using Rust in Embedded Systems» و کِرِیت‌های `talc` و `buddy_system_allocator` (برای کِرنل‌های real-world) را ببینید.",
    },
  ],
};
