import { useEffect, useState } from 'react';
import { GOAT_SVG } from '@/pages/landing/goat';
import { lineDurationMs } from '@/lib/coach/engine';

interface LedgeLineProps {
  line: { text: string; key: number } | null;
}

/**
 * Ledge during a Coach Mode test: a still icon by the timer and one short line
 * that fades on its own. No motion, no sound, nothing to close.
 */
export function LedgeLine({ line }: LedgeLineProps) {
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    if (!line) { setVisible(false); return; }
    setText(line.text);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), lineDurationMs(line.text) - 600);
    return () => clearTimeout(t);
  }, [line]);

  return (
    <div className="flex items-center gap-2 min-h-[32px]" aria-label="Coach Mode">
      <span
        className="h-7 w-7 shrink-0 [&_svg]:h-7 [&_svg]:w-7"
        aria-hidden="true"
        // Static, first-party SVG (Ledge). No user content.
        dangerouslySetInnerHTML={{ __html: GOAT_SVG }}
      />
      <p
        role="status"
        aria-live="polite"
        className={`text-sm font-medium text-foreground transition-opacity duration-500 motion-reduce:transition-none ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {text}
      </p>
    </div>
  );
}
