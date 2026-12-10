"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/content/types";

type Tok = { text: string; cls?: string };

const RUST_KEYWORDS =
  "pub|fn|let|mut|struct|impl|for|while|if|else|match|loop|unsafe|extern|crate|use|const|static|trait|enum|type|return|break|continue|where|async|await|as|in|ref|move|dyn|mod|self|Self|super|true|false";

const RUST_RE = new RegExp(
  [
    "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)", // 1 comment
    '("(?:\\\\.|[^"\\\\])*")', // 2 string
    "(#\\[[^\\]]*\\]|#!\\[[^\\]]*\\])", // 3 attribute
    `\\b(${RUST_KEYWORDS})\\b`, // 4 keyword
    "\\b([A-Z][A-Za-z0-9_]*)\\b", // 5 type
    "\\b(\\d[\\d_]*(?:\\.\\d+)?(?:[uif](?:8|16|32|64|size))?)\\b", // 6 number
    "\\b([a-z_][a-zA-Z0-9_]*!)\\b", // 7 macro
    "('[a-z_][a-zA-Z0-9_]*)\\b", // 8 lifetime
  ].join("|"),
  "g"
);

const TOML_RE = new RegExp(
  [
    "(#[^\\n]*)", // 1 comment
    '("(?:\\\\.|[^"\\\\])*")', // 2 string
    "(\\[[^\\]\\n]*\\])", // 3 section
    "^(\\s*[A-Za-z0-9_.\\-]+)(\\s*=)", // 4,5 key
  ].join("|"),
  "gm"
);

const BASH_RE = new RegExp(
  [
    "(#[^\\n]*)", // 1 comment
    '("(?:\\\\.|[^"\\\\])*"|\'[^\']*\')', // 2 string
    "(\\$[\\w{}]+)", // 3 variable
    "(^\\s*[a-z][\\w\\-.]*)(?=\\s)", // 4 command
    "(--?[\\w][\\w\\-=]*)", // 5 flag
  ].join("|"),
  "gm"
);

const JSON_RE = new RegExp(
  [
    '("(?:\\\\.|[^"\\\\])*")(\\s*:)', // 1 key (+2)
    '("(?:\\\\.|[^"\\\\])*")', // 3 string
    "\\b(true|false|null)\\b", // 4 bool
    "(-?\\d[\\d.eE+]*)", // 5 number
  ].join("|"),
  "g"
);

function tokenizeRust(code: string): Tok[] {
  return collect(code, RUST_RE, (m) => {
    if (m[1]) return "tok-comment";
    if (m[2]) return "tok-string";
    if (m[3]) return "tok-attr";
    if (m[4]) return "tok-keyword";
    if (m[5]) return "tok-type";
    if (m[6]) return "tok-number";
    if (m[7]) return "tok-macro";
    if (m[8]) return "tok-lifetime";
    return undefined;
  });
}

function tokenizeToml(code: string): Tok[] {
  return collect(code, TOML_RE, (m) => {
    if (m[1]) return "tok-comment";
    if (m[2]) return "tok-string";
    if (m[3]) return "tok-section";
    if (m[4]) return "tok-key";
    return undefined;
  });
}

function tokenizeBash(code: string): Tok[] {
  return collect(code, BASH_RE, (m) => {
    if (m[1]) return "tok-comment";
    if (m[2]) return "tok-string";
    if (m[3]) return "tok-number";
    if (m[4]) return "tok-type";
    if (m[5]) return "tok-macro";
    return undefined;
  });
}

function tokenizeJson(code: string): Tok[] {
  return collect(code, JSON_RE, (m) => {
    if (m[1]) return "tok-key";
    if (m[3]) return "tok-string";
    if (m[4]) return "tok-keyword";
    if (m[5]) return "tok-number";
    return undefined;
  });
}

function collect(code: string, re: RegExp, classify: (m: RegExpExecArray) => string | undefined): Tok[] {
  const toks: Tok[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) toks.push({ text: code.slice(last, m.index) });
    toks.push({ text: m[0], cls: classify(m) });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < code.length) toks.push({ text: code.slice(last) });
  return toks;
}

const LANG_LABEL: Record<Lang, string> = {
  rust: "Rust",
  toml: "TOML",
  bash: "Shell",
  json: "JSON",
  text: "Text",
};

export function CodeBlock({ lang, title, code }: { lang: Lang; title?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const toks = useMemo<Tok[]>(() => {
    switch (lang) {
      case "rust":
        return tokenizeRust(code);
      case "toml":
        return tokenizeToml(code);
      case "bash":
        return tokenizeBash(code);
      case "json":
        return tokenizeJson(code);
      default:
        return [{ text: code }];
    }
  }, [lang, code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div className={`codeblock codeblock-${lang}`}>
      <div className="codeblock-bar">
        <span className="codeblock-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="codeblock-title">{title || LANG_LABEL[lang]}</span>
        <span className="codeblock-lang">{LANG_LABEL[lang]}</span>
        <button
          type="button"
          className="codeblock-copy"
          onClick={copy}
          aria-label="کپی کد"
        >
          {copied ? "کپی شد ✓" : "کپی"}
        </button>
      </div>
      <pre dir="ltr">
        <code>
          {toks.map((t, i) =>
            t.cls ? (
              <span key={i} className={t.cls}>
                {t.text}
              </span>
            ) : (
              t.text
            )
          )}
        </code>
      </pre>
    </div>
  );
}
