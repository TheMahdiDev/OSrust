// مدل داده‌ی محتوای راهنما — هر فصل آرایه‌ای از بلوک‌ها است
export type Lang = "rust" | "toml" | "bash" | "json" | "text";

export type Block =
  | { t: "p"; text: string }
  | { t: "h2"; text: string }
  | { t: "h3"; text: string }
  | { t: "code"; lang: Lang; title?: string; code: string }
  | { t: "list"; items: string[]; ordered?: boolean }
  | { t: "note"; kind: "info" | "warn" | "tip" | "src"; title?: string; text: string }
  | { t: "table"; head: string[]; rows: string[][] };

export type Chapter = {
  slug: string;
  num: number;
  part: string;
  title: string;
  subtitle: string;
  minutes: number;
  blocks: Block[];
};

// بخش‌بندی کلی راهنما
export const PARTS = [
  "بنیان‌ها",
  "ارتباط با سخت‌افزار",
  "مدیریت حافظه",
  "همزمانی",
  "مهندسی نرم‌افزار",
  "جاده‌ی پیش رو",
] as const;
