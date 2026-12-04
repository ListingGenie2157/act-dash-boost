import { GOAT_SVG } from '@/pages/landing/goat';
import { cn } from '@/lib/utils';

/**
 * Ledge outside tests (dashboard, results): he stands still on his rock and blinks,
 * and says one line. His jokes are about himself, never the student, and he
 * coaches habits only, never answers. Inside tests use LedgeLine instead.
 */
export function LedgeSays({
  children,
  tone = 'navy',
  className,
}: {
  children: React.ReactNode;
  /** 'navy' sits on a ridge-panel; 'light' sits on sky or white. */
  tone?: 'navy' | 'light';
  className?: string;
}) {
  return (
    <figure className={cn('flex items-end gap-3', className)}>
      <span
        className="ledge-mark block h-[150px] w-[128px] shrink-0"
        aria-hidden="true"
        // Static, first-party SVG (Ledge). No user content.
        dangerouslySetInnerHTML={{ __html: GOAT_SVG }}
      />
      <figcaption
        className={cn(
          'mb-[84px] max-w-[32ch] rounded-[18px_18px_18px_4px] px-4 py-3 text-[16px] leading-snug',
          tone === 'navy' ? 'bg-white text-navy' : 'bg-navy text-white',
        )}
      >
        <span className={cn('mb-0.5 block text-[13px] font-bold', tone === 'navy' ? 'text-ink-soft' : 'text-contour')}>
          Ledge
        </span>
        {children}
      </figcaption>
    </figure>
  );
}

/** One line a day, so it changes without being random on every refresh. */
const DAILY_LINES = [
  'I ate a corner of your study plan. The rest is still good.',
  'One of my horns is longer than the other. Nobody is built evenly. Start with whatever is on top.',
  'I get stuck on rocks too. The trick is hopping to the next one and coming back.',
  'A short session beats no session. I would know: I nap a lot.',
  'Flag it, move on, come back. I learned that from a very stubborn fence.',
  'Mountain goats climb in small steps. Big leaps are how you end up on a ledge. Ask me how I know.',
  'Today I chewed on a pacing chart. Tasted like finishing on time.',
];

export function ledgeLineForToday(date = new Date()) {
  const dayIndex = Math.floor(date.getTime() / 86_400_000);
  return DAILY_LINES[dayIndex % DAILY_LINES.length];
}
