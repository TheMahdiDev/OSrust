import type { Chapter } from "../types";

export const ch11: Chapter = {
  slug: "multitasking",
  num: 12,
  part: "همزمانی",
  title: "چندوظیفگی با async/await",
  subtitle: "Futures، Waker و ساخت یک Executor هم‌یاری‌شده برای کِرنل — و چرا این سبک برای کِرنل ایده‌آل است",
  minutes: 18,
  blocks: [
    {
      t: "p",
      text: "اکنون که Heap داریم، می‌توانیم **چندوظیفگی (Multitasking)** را به کِرنل اضافه کنیم: اجرای هم‌زمان چند وظیفه (مثل «خواندن کلیدها» و «پاسخ‌گویی به تایمر») روی یک پردازنده. دو سبک کلی وجود دارد: **Preemptive** که کِرنل با وقفه، وظیفه را در هر لحظه‌ای متوقف می‌کند، و **Cooperative** که وظیفه‌ها خودشان در نقاط مناسب کنترل را پس می‌دهند. راست به‌واسطه‌ی `async/await` هم‌یاری‌شده را به شکلی بی‌نظیر امن و سبک ممکن می‌کند.",
    },
    {
      t: "table",
      head: ["ویژگی", "Preemptive", "Cooperative (async/await)"],
      rows: [
        ["چه کسی سوییچ می‌کند؟", "کِرنل با وقفه در هر نقطه", "خود وظیفه در نقاط await"],
        ["هزینه‌ی ذخیره‌ی وضعیت", "کل Context (رجیسترها + Stack جدا)", "فقط مقدارهای لازم در بین awaitها"],
        ["حافظه‌ی هر وظیفه", "Stack کامل برای هر Thread", "اشتراک Stack؛ فقط چند بایت به ازای هر Future"],
        ["تعداد وظیفه‌های ممکن", "محدود به حافظه‌ی Stack", "میلیون‌ها وظیفه‌ی ممکن"],
        ["عدم اعتماد به وظیفه‌ها", "مناسب؛ کِرنل کنترل دارد", "وظیفه‌ی خودخواه می‌تواند همه را بلاک کند"],
        ["کاربرد در کِرنل", "برای پروسه‌های کاربر", "برای وظیفه‌های داخلی کِرنل"],
      ],
    },
    {
      t: "note",
      kind: "info",
      title: "چرا async برای کِرنل طلایی است؟",
      text: "وظیفه‌های داخلی کِرنل معمولاً کوچک و متمایزند (مدیریت کیبورد، پردازش صف بسته‌های شبکه، فعالیت‌های تایمری) و همه‌شان «کِرنل را می‌شناسند» و هم‌یاری می‌کنند. async/await این‌ها را با هزینه‌ی حافظه‌ی ناچیز و بدون Context Switch سنگین اجرا می‌کند — و چون کامپایلر وضعیت Future را در زمان کامپایل می‌سازد، هیچ تخصیص پنهانی روی Stack انجام نمی‌شود.",
    },
    { t: "h2", text: "فوتور، Poll و Waker در یک نگاه" },
    {
      t: "p",
      text: "تراییت `Future` در Rust فقط یک متد دارد: `poll(&mut self, cx: &mut Context) -> Poll<T>`. اگر کار تمام است، `Poll::Ready(value)` برمی‌گردد؛ اگر باید منتظر بماند (مثلاً هیچ اسکن‌کدی در صف نیست)، `Poll::Pending` می‌دهد — اما قبل از آن، باید `Waker` را از Context ذخیره کند تا بعداً بتواند Executor را بیدار کند و دوباره poll شود. قواعد این مدل: یک Future فقط با Wakerِ خودش دوباره poll می‌شود و این یعنی هیچ Busy-Waiting و هیچ تخصیص پنهانی.",
    },
    {
      t: "note",
      kind: "warn",
      title: "درباره‌ی Pinning",
      text: "چون یک Future ممکن است بین دو poll جابه‌جا شود (مثلاً در Box)، آدرس‌های داخلی‌اش می‌توانند بی‌اعتبار شوند. برای همین، poll روی `Pin<&mut Self>` تعریف شده که تضمین می‌کند آدرس داده‌ها جابه‌جا نمی‌شود. ما با `Box::pin` این تضمین را Heap میدانیم؛ برای فهم عمیق، فصل Pinning از Async Book را بخوانید.",
    },
    { t: "h2", text: "نوع Task و شناسه‌ی وظیفه" },
    {
      t: "code",
      lang: "rust",
      title: "src/task/mod.rs",
      code: `use alloc::boxed::Box;
use core::{
    future::Future,
    pin::Pin,
    sync::atomic::{AtomicU64, Ordering},
    task::{Context, Poll},
};

pub mod executor;
pub mod keyboard;

pub struct Task {
    id: TaskId,
    future: Pin<Box<dyn Future<Output = ()>>>,
}

impl Task {
    pub fn new(future: impl Future<Output = ()> + 'static) -> Task {
        Task {
            id: TaskId::new(),
            future: Box::pin(future),
        }
    }

    fn poll(&mut self, context: &mut Context) -> Poll<()> {
        self.future.as_mut().poll(context)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
struct TaskId(u64);

impl TaskId {
    fn new() -> Self {
        static NEXT_ID: AtomicU64 = AtomicU64::new(0);
        TaskId(NEXT_ID.fetch_add(1, Ordering::Relaxed))
    }
}`,
    },
    { t: "h2", text: "اجرکننده‌ی هم‌یاری‌شده (Executor)" },
    {
      t: "p",
      text: "Executor حلقه‌ای است که وظیفه‌های آماده را poll می‌کند و وقتی هیچ وظیفه‌ای آماده نیست، پردازنده را با `hlt` می‌خواباند تا وقفه‌ی بعدی. پیاده‌سازی زیر از کِرِیت‌های `crossbeam-queue` (برای صف thread-safe با اندازه‌ی ثابت) و `conquer-once` (برای Static مقدماتی) استفاده می‌کند. Waker هم با تراییت `alloc::task::Wake` ساخته می‌شود که پیاده‌سازی `RawWaker` خام را حذف می‌کند:",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/task/executor.rs",
      code: `use super::{Task, TaskId};
use alloc::{collections::BTreeMap, sync::Arc, task::Wake};
use core::task::{Context, Poll, Waker};
use crossbeam_queue::ArrayQueue;

pub struct Executor {
    tasks: BTreeMap<TaskId, Task>,
    task_queue: Arc<ArrayQueue<TaskId>>,
    waker_cache: BTreeMap<TaskId, Waker>,
}

impl Executor {
    pub fn new() -> Self {
        Executor {
            tasks: BTreeMap::new(),
            task_queue: Arc::new(ArrayQueue::new(100)),
            waker_cache: BTreeMap::new(),
        }
    }

    pub fn spawn(&mut self, task: Task) {
        let task_id = task.id;
        if self.tasks.insert(task.id, task).is_some() {
            panic!("task with same ID already in tasks");
        }
        self.task_queue.push(task_id).expect("queue full");
    }

    pub fn run(&mut self) -> ! {
        loop {
            self.run_ready_tasks();
            self.sleep_if_idle();
        }
    }

    fn run_ready_tasks(&mut self) {
        // destructure \`self\` to avoid borrow checker errors
        let Self { tasks, task_queue, waker_cache } = self;

        while let Some(task_id) = task_queue.pop() {
            let task = match tasks.get_mut(&task_id) {
                Some(task) => task,
                None => continue, // task no longer exists
            };
            let waker = waker_cache
                .entry(task_id)
                .or_insert_with(|| TaskWaker::new(task_id, task_queue.clone()));
            let mut context = Context::from_waker(waker);
            match task.poll(&mut context) {
                Poll::Ready(()) => {
                    // task done -> remove it and its cached waker
                    tasks.remove(&task_id);
                    waker_cache.remove(&task_id);
                }
                Poll::Pending => {}
            }
        }
    }

    fn sleep_if_idle(&self) {
        use x86_64::instructions::interrupts::{self, enable_and_hlt};

        interrupts::disable();
        if self.task_queue.is_empty() {
            enable_and_hlt(); // هیچ وظیفه‌ی آماده نیست؛ تا وقفه بخواب
        } else {
            interrupts::enable(); // در همین فاصله وظیفه‌ای بیدار شد؛ ادامه بده
        }
    }
}

struct TaskWaker {
    task_id: TaskId,
    task_queue: Arc<ArrayQueue<TaskId>>,
}

impl TaskWaker {
    fn new(task_id: TaskId, task_queue: Arc<ArrayQueue<TaskId>>) -> Waker {
        Waker::from(Arc::new(TaskWaker { task_id, task_queue }))
    }

    fn wake_task(&self) {
        self.task_queue.push(self.task_id).expect("task_queue full");
    }
}

impl Wake for TaskWaker {
    fn wake(self: Arc<Self>) {
        self.wake_task();
    }

    fn wake_by_ref(self: &Arc<Self>) {
        self.wake_task();
    }
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "چرا sleep_if_idle این‌قدر ظریف است؟",
      text: "اگر ساده‌سازی کنیم و فقط `hlt` بزنیم، ممکن است وظیفه‌ای بین چک `is_empty` و `hlt` بیدار شود و ما از آن جا بمانیم (وقفه‌ی کِشنده). الگوی درست: اول وقفه‌ها را خاموش کن، حالت را چک کن، اگر خالی بود با `enable_and_hlt` **هم‌زمان** خاموشی و خواب را در یک دستور انجام بده. این الگو در همه‌ی کِرنل‌های real-world دیده می‌شود.",
    },
    { t: "h2", text: "وظیفه‌ی کیبورد با ScancodeStream" },
    {
      t: "p",
      text: "حالا یک وظیفه‌ی واقعی بنویسیم: مدیریت کلیدها از طریق یک Stream. الگوی کلاسیک: **هندلر وقفه** فقط اسکن‌کد را در یک صف می‌گذارد (کوتاه و سریع) و **وظیفه‌ی async** با `await` صف را می‌خواند و کلید را Decode می‌کند. به این ترتیب منطق سنگین از درون وقفه بیرون می‌آید.",
    },
    {
      t: "code",
      lang: "rust",
      title: "src/task/keyboard.rs",
      code: `use crate::{print, println};
use conquer_once::spin::OnceCell;
use core::{pin::Pin, task::{Context, Poll}};
use crossbeam_queue::ArrayQueue;
use futures_util::{
    stream::{Stream, StreamExt},
    task::AtomicWaker,
};
use pc_keyboard::{DecodedKey, HandleControl, Keyboard, ScancodeSet1, layouts};

static SCANCODE_QUEUE: OnceCell<ArrayQueue<u8>> = OnceCell::uninit();
static WAKER: AtomicWaker = AtomicWaker::new();

/// Called by the keyboard interrupt handler
///
/// Must not block or allocate.
pub(crate) fn add_scancode(scancode: u8) {
    if let Ok(queue) = SCANCODE_QUEUE.try_get() {
        if let Err(_) = queue.push(scancode) {
            println!("WARNING: scancode queue full; dropping keyboard input");
        } else {
            WAKER.wake(); // Executor را بیدار کن تا وظیفه‌ی خواندن ادامه بدهد
        }
    } else {
        println!("WARNING: scancode queue uninitialized");
    }
}

pub struct ScancodeStream {
    _private: (),
}

impl ScancodeStream {
    pub fn new() -> Self {
        SCANCODE_QUEUE
            .try_init_once(|| ArrayQueue::new(100))
            .expect("ScancodeStream::new should only be called once");
        ScancodeStream { _private: () }
    }
}

impl Stream for ScancodeStream {
    type Item = u8;

    fn poll_next(self: Pin<&mut Self>, cx: &mut Context) -> Poll<Option<u8>> {
        let queue = SCANCODE_QUEUE
            .try_get()
            .expect("scancode queue not initialized");

        // مسیر سریع: اگر صف پر است بدون ذخیره‌ی Waker بخوان
        if let Some(scancode) = queue.pop() {
            return Poll::Ready(Some(scancode));
        }

        WAKER.register(&cx.waker());
        match queue.pop() {
            Some(scancode) => {
                WAKER.take(); // در همین لحظه آیتمی رسید؛ Waker را تمیز کن
                Poll::Ready(Some(scancode))
            }
            None => Poll::Pending,
        }
    }
}

pub async fn print_keypresses() {
    let mut scancodes = ScancodeStream::new();
    let mut keyboard = Keyboard::new(
        ScancodeSet1::new(),
        layouts::Us104Key,
        HandleControl::Ignore,
    );

    while let Some(scancode) = scancodes.next().await {
        if let Ok(Some(key_event)) = keyboard.add_byte(scancode) {
            if let Some(key) = keyboard.process_keyevent(key_event) {
                match key {
                    DecodedKey::Unicode(character) => print!("{}", character),
                    DecodedKey::RawKey(key) => print!("{:?}", key),
                }
            }
        }
    }
}`,
    },
    {
      t: "note",
      kind: "warn",
      title: "دو نکته‌ی حیاتی در این کد",
      text: "۱) هندلر وقفه فقط `add_scancode` را صدا می‌زند که هیچ تخصیص و قفل سنگینی ندارد — مطابق قانون هندلر وقفه‌ها. ۲) الگوی `register + pop دوباره` در `poll_next` برای جلوگیری از بیدار شدن موفقیت‌آمیز است: اگر بین `register` و چکِ دوباره، آیتمی برسد، ممکن است Waker هرگز صدا زده نشود؛ پس قبل از بازگشت `Pending` یک بار دیگر pop می‌کنیم.",
    },
    { t: "h2", text: "اتصال همه‌چیز: کِرنل async" },
    {
      t: "code",
      lang: "rust",
      title: "src/main.rs — کِرنل با چندوظیفگی",
      code: `// در interrupt handler کیبورد، به‌جای Decode مستقیم:
// crate::task::keyboard::add_scancode(scancode);

fn kernel_main(boot_info: &'static BootInfo) -> ! {
    // ... init، mapper، frame_allocator، init_heap ...
    let mut executor = Executor::new();
    executor.spawn(Task::new(example_task()));
    executor.spawn(Task::new(task::keyboard::print_keypresses()));
    executor.run();
}

async fn example_task() {
    let n = async_number().await;
    println!("async number: {}", n);
}

async fn async_number() -> u32 {
    42
}`,
    },
    {
      t: "note",
      kind: "tip",
      title: "وابستگی‌های این فصل",
      text: "به Cargo.toml اضافه کنید: `crossbeam-queue = { version = \"0.3\", default-features = false, features = [\"alloc\"] }`، `conquer-once = { version = \"0.4\", default-features = false, features = [\"spin\"] }` و `futures-util = { version = \"0.3\", default-features = false, features = [\"alloc\"] }`. همه با `default-features = false` چون نسخه‌ی پیش‌فرضشان به `std` وابسته است.",
    },
    {
      t: "note",
      kind: "src",
      title: "منابع",
      text: "فصل «Async/Await» از بلاگ Writing an OS in Rust پیاده‌سازی کامل Executor (از جمله نسخه‌ی ساده‌تر با RawWaker خام و یک Sleep Future با وقفه‌ی تایمر) را دارد. برای فهم Async در سطح زبان، کتاب Rust Async Book (rust-lang.github.io/async-book) مرجع رسمی است.",
    },
  ],
};
