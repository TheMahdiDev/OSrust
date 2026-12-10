import type { ReactNode } from "react";

// پارسر علامت‌گذاری درون‌متنی: `code` و **بولد**
const TOKEN_RE = /(`[^`]+`)|(\*\*[^*]+\*\*)/g;

export function Inline({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) {
      parts.push(
        <code key={m.index} className="inline-code">
          {m[1].slice(1, -1)}
        </code>
      );
    } else if (m[2]) {
      parts.push(
        <strong key={m.index} className="inline-bold">
          {m[2].slice(2, -2)}
        </strong>
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
