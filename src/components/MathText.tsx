import { Fragment, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export type MathSegment = { kind: 'text'; value: string } | { kind: 'math'; value: string; display: boolean };

// \[ … \]  |  $$ … $$  |  \( … \)  |  $ … $
const MATH_PATTERN = /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$/g;

/** A $…$ pair only counts as math when it looks like math, so "$25 fee plus $15" stays as prices. */
const looksLikeMath = (s: string) => /[\\^_{}=]/.test(s) && !/^\s|\s$/.test(s);

/** Splits text into plain and math parts. Exported for tests. */
export function splitMath(text: string): MathSegment[] {
  const out: MathSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(MATH_PATTERN)) {
    const [whole, displayBracket, displayDollar, inlineParen, inlineDollar] = m;
    if (inlineDollar !== undefined && !looksLikeMath(inlineDollar)) continue;
    const start = m.index ?? 0;
    if (start > last) out.push({ kind: 'text', value: text.slice(last, start) });
    const value = displayBracket ?? displayDollar ?? inlineParen ?? inlineDollar ?? '';
    out.push({ kind: 'math', value: value.trim(), display: displayBracket !== undefined || displayDollar !== undefined });
    last = start + whole.length;
  }
  if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
  return out;
}

interface MathTextProps {
  text: string | null | undefined;
  className?: string;
}

/**
 * Renders question, choice, explanation and tutor text with its math typeset.
 * About a third of the question bank writes math as LaTeX (\( x^2 \)); without this it showed raw.
 */
export function MathText({ text, className }: MathTextProps) {
  const parts = useMemo(() => splitMath(text ?? ''), [text]);
  if (parts.every((p) => p.kind === 'text')) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.kind === 'text' ? (
          <Fragment key={i}>{p.value}</Fragment>
        ) : (
          <span
            key={i}
            // KaTeX escapes its input (trust: false), so this HTML is safe to insert
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(p.value, { displayMode: p.display, throwOnError: false, output: 'htmlAndMathml' }),
            }}
          />
        ),
      )}
    </span>
  );
}
