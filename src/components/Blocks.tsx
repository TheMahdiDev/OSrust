import { Inline } from "./Inline";
import { CodeBlock } from "./CodeBlock";
import type { Block } from "@/content/types";

// شناسه‌ی پایدار برای هدینگ‌ها — برای TOC و لینک‌دهی
export function headingId(blockIdx: number, text: string): string {
  const cleaned = text.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `sec-${blockIdx}-${cleaned.slice(0, 40)}`;
}

export function extractSections(blocks: Block[]) {
  const out: { id: string; text: string }[] = [];
  blocks.forEach((b, i) => {
    if (b.t === "h2") {
      out.push({ id: headingId(i, b.text), text: b.text });
    }
  });
  return out;
}

const NOTE_META: Record<string, { label: string; cls: string; icon: string }> = {
  info: { label: "نکته", cls: "note-info", icon: "ℹ" },
  warn: { label: "هشدار", cls: "note-warn", icon: "⚠" },
  tip: { label: "توصیه", cls: "note-tip", icon: "✦" },
  src: { label: "منابع", cls: "note-src", icon: "⌘" },
};

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h2":
            return (
              <h2 key={i} id={headingId(i, b.text)} className="content-h2">
                <a href={`#${headingId(i, b.text)}`} className="h2-anchor" aria-label="لینک به این بخش">
                  #
                </a>
                {b.text}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="content-h3">
                {b.text}
              </h3>
            );
          case "p":
            return (
              <p key={i} className="content-p">
                <Inline text={b.text} />
              </p>
            );
          case "code":
            return <CodeBlock key={i} lang={b.lang} title={b.title} code={b.code} />;
          case "list":
            return b.ordered ? (
              <ol key={i} className="content-list">
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inline text={it} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={i} className="content-list">
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inline text={it} />
                  </li>
                ))}
              </ul>
            );
          case "note": {
            const meta = NOTE_META[b.kind];
            return (
              <aside key={i} className={`note ${meta.cls}`}>
                <div className="note-head">
                  <span className="note-icon" aria-hidden>
                    {meta.icon}
                  </span>
                  <span className="note-label">{b.title || meta.label}</span>
                </div>
                <div className="note-body">
                  <Inline text={b.text} />
                </div>
              </aside>
            );
          }
          case "table":
            return (
              <div key={i} className="table-wrap" dir="rtl">
                <table className="content-table">
                  <thead>
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j}>
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, j) => (
                      <tr key={j}>
                        {row.map((cell, k) => (
                          <td key={k}>
                            <Inline text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
