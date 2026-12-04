import { cn } from '@/lib/utils';

/** The homepage wordmark: a ridge with the orange sun, and "preppit" in the display face. */
export function PreppitLogo({
  onNavy = false,
  showWord = true,
  className,
}: {
  onNavy?: boolean;
  showWord?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', onNavy ? 'text-white' : 'text-navy', className)}>
      <svg viewBox="0 0 26 26" aria-hidden="true" className="h-[1.4em] w-[1.4em] shrink-0">
        <path d="M2 23 L10 8 L14 14 L17 10 L24 23 Z" fill="currentColor" />
        <circle cx="18" cy="5" r="3" fill="#FF6B1A" />
      </svg>
      {showWord ? <span className="font-display font-extrabold tracking-tight">preppit</span> : <span className="sr-only">Preppit</span>}
    </span>
  );
}
