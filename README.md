# راهنمای جامع ساخت سیستم‌عامل با راست (Rust)

راهنمای فارسی و گام‌به‌گام، ۱۶ فصل، برای ساختن کِرنل باره‌متال x86_64 با زبان Rust.

**ساخته‌شده توسط مهدی ولایتی** — [t.me/TheMahdiDev](https://t.me/TheMahdiDev)

## ساختار پروژه

```
osguide/
├── app/                    # صفحات Next.js (App Router)
│   ├── page.tsx            # صفحه‌ی اصلی
│   ├── layout.tsx          # چیدمان کلی + متادیتا (نویسنده: مهدی ولایتی)
│   ├── ch/[slug]/page.tsx  # صفحه‌ی هر فصل
│   ├── search/page.tsx     # جست‌وجوی متنی
│   └── globals.css         # استایل کامل (RTL، دارک تم)
├── src/
│   ├── content/
│   │   ├── types.ts        # مدل داده: Chapter و Block
│   │   ├── index.ts        # ثبت ترتیب ۱۶ فصل
│   │   └── chapters/       # محتوای فصل‌ها
│   │       ├── ch01-intro.ts            # فصل ۱  — آشنایی با OS Dev و چرایی Rust
│   │       ├── ch02-setup.ts            # فصل ۲  — آماده‌سازی محیط
│   │       ├── ch03-freestanding.ts     # فصل ۳  — باینری no_std و تارگت سفارشی
│   │       ├── ch04-minimal-kernel.ts   # فصل ۴  — هسته‌ی مینیمال با bootloader
│   │       ├── ch-uefi.ts               # فصل ۵  — بوت با UEFI (جدید) ★
│   │       ├── ch05-vga.ts              # فصل ۶  — بافر متن VGA
│   │       ├── ch06-interrupts.ts       # فصل ۷  — وقفه‌ها و استثناها
│   │       ├── ch07-paging.ts           # فصل ۸  — حافظه‌ی مجازی
│   │       ├── ch08-paging-impl.ts      # فصل ۹  — پیاده‌سازی صفحه‌بندی
│   │       ├── ch09-heap.ts             # فصل ۱۰ — حافظه‌ی پویا
│   │       ├── ch10-allocators.ts       # فصل ۱۱ — طراحی تخصیص‌دهنده
│   │       ├── ch11-multitasking.ts     # فصل ۱۲ — async/await
│   │       ├── ch-smp.ts                # فصل ۱۳ — چند‌هسته‌ای و SMP (جدید) ★
│   │       ├── ch12-testing.ts          # فصل ۱۴ — تست روی باره‌متال
│   │       ├── ch13-beyond.ts           # فصل ۱۵ — گام‌های بعدی
│   │       └── ch14-resources.ts        # فصل ۱۶ — منابع
│   ├── components/         # Sidebar، CodeBlock، Header/Footer، TOC و …
│   └── lib/progress.tsx    # ذخیره‌ی پیشرفت مطالعه (localStorage)
└── public/fonts/           # Vazirmatn (فارسی) + JetBrains Mono (کد)
```

## اجرا

```bash
cd osguide
npm install      # فقط بار اول
npm run dev      # اجرا روی http://localhost:3000
```

برای نسخه‌ی تولیدی:

```bash
npm run build && npm start
```

## فصل‌های جدید

- **فصل ۵ — بوت با UEFI:** ساخت اپلیکیشن UEFI با کِرِیت `uefi` نسخه 0.41، فریم‌بافر GOP، خواندن کِرنل از دیسک، ExitBootServices و هنداف به کِرنل.
- **فصل ۱۳ — چند‌هسته‌ای و SMP:** کشف هسته‌ها با CPUID، نگاشت LAPIC، ترامپولین Real Mode، توالی INIT–SIPI–SIPI، Per-CPU، قفل‌ها و تایمر LAPIC.

## اعتبار

طراحی، نگارش و توسعه‌ی این وب‌سایت توسط **مهدی ولایتی** انجام شده است.

- تلگرام: [@TheMahdiDev](https://t.me/TheMahdiDev)

مرجع فنی محتوا: بلاگ [Writing an OS in Rust](https://os.phil-opp.com) و [OSDev Wiki](https://wiki.osdev.org).
