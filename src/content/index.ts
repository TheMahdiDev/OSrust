import type { Chapter } from "./types";
import { ch01 } from "./chapters/ch01-intro";
import { ch02 } from "./chapters/ch02-setup";
import { ch03 } from "./chapters/ch03-freestanding";
import { ch04 } from "./chapters/ch04-minimal-kernel";
import { chUEFI } from "./chapters/ch-uefi";
import { ch05 } from "./chapters/ch05-vga";
import { ch06 } from "./chapters/ch06-interrupts";
import { ch07 } from "./chapters/ch07-paging";
import { ch08 } from "./chapters/ch08-paging-impl";
import { ch09 } from "./chapters/ch09-heap";
import { ch10 } from "./chapters/ch10-allocators";
import { ch11 } from "./chapters/ch11-multitasking";
import { chSMP } from "./chapters/ch-smp";
import { ch12 } from "./chapters/ch12-testing";
import { ch13 } from "./chapters/ch13-beyond";
import { ch14 } from "./chapters/ch14-resources";

export const chapters: Chapter[] = [
  ch01, ch02, ch03, ch04, chUEFI, ch05, ch06, ch07, ch08, ch09, ch10, ch11, chSMP, ch12, ch13, ch14,
];

export { PARTS } from "./types";

export function getChapter(slug: string): Chapter | undefined {
  return chapters.find((c) => c.slug === slug);
}

export function getNeighbors(slug: string) {
  const idx = chapters.findIndex((c) => c.slug === slug);
  return {
    prev: idx > 0 ? chapters[idx - 1] : undefined,
    next: idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : undefined,
    index: idx,
  };
}
