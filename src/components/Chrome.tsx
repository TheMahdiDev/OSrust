"use client";

import Link from "next/link";

const TERMINAL_LINES = [
  { prompt: "$", cmd: "cargo run --target x86_64-os_rust.json", out: ["   Compiling os_rust v0.1.0", "    Finished dev target(s)"] },
  { prompt: "$", cmd: "cargo build --target x86_64-unknown-uefi", out: ["   Building boot_uefi (UEFI loader)", "    Finished .efi in 2.8s"] },
  { prompt: "$", cmd: "bootimage --bin os_rust", out: ["   Building bootloader (BIOS)", "    Finished bootimage in 3.2s"] },
  {
    prompt: "$",
    cmd: "qemu-system-x86_64 -smp 4 -serial stdio -drive format=raw,file=bootimage-os_rust.bin",
    out: [
      "[kernel] hello from bare metal!",
      "EXCEPTION: BREAKPOINT — int3 handled ✓",
      "[uefi] GOP framebuffer 1024x768 ready",
      "[kernel] interrupts enabled: timer tick...",
      "[kernel] heap initialized (6.25 MiB)",
      "[smp] all 4 cores online ✓",
      "[kernel] async executor running…",
    ],
  },
];

export function TerminalHero() {
  return (
    <div className="terminal" dir="ltr">
      <div className="terminal-bar">
        <span className="terminal-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="terminal-title">bare-metal — zsh</span>
      </div>
      <div className="terminal-body">
        {TERMINAL_LINES.map((l, li) => (
          <div key={li} className="terminal-group">
            <div className="terminal-cmd">
              <span className="terminal-prompt">{l.prompt}</span> {l.cmd}
            </div>
            {l.out.map((o, oi) => (
              <div key={oi} className={`terminal-out ${o.includes("✓") ? "ok" : ""}`}>{o}</div>
            ))}
          </div>
        ))}
        <div className="terminal-cmd">
          <span className="terminal-prompt">$</span> <span className="terminal-caret" />
        </div>
      </div>
    </div>
  );
}

export function Header() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="صفحه‌ی اصلی">
        <svg className="brand-gear" width="26" height="26" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <g stroke="currentColor" strokeWidth="1.6">
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
          </g>
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </svg>
        <span className="brand-text">
          ساخت سیستم‌عامل <b>با راست</b>
        </span>
      </Link>

      <nav className="header-nav" aria-label="ناوبری اصلی">
        <Link href="/">خانه</Link>
        <Link href="/ch/intro">شروع مطالعه</Link>
        <Link href="/search">جست‌وجو</Link>
        <a href="https://t.me/TheMahdiDev" target="_blank" rel="noreferrer">
          تماس با نویسنده ↗
        </a>
        <a href="https://os.phil-opp.com" target="_blank" rel="noreferrer">
          منبع اصلی ↗
        </a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <b>راهنمای جامع ساخت سیستم‌عامل با راست</b>
          <span>۱۶ فصل عملی؛ از no_std تا SMP — همه‌چیز به فارسی</span>
        </div>
        <div className="footer-credit">
          <span>ساخته‌شده توسط</span>
          <a
            href="https://t.me/TheMahdiDev"
            target="_blank"
            rel="noreferrer"
            aria-label="ارتباط با مهدی ولایتی در تلگرام"
          >
            مهدی ولایتی
          </a>
          <a className="footer-tg" href="https://t.me/TheMahdiDev" target="_blank" rel="noreferrer">
            t.me/TheMahdiDev ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
