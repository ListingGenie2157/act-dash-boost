import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CalculatorScreen } from './CalculatorScreen';
import { TI84_TOP, TI84_LEFT, TI84_ARROWS, TI84_MAIN, BUTTON_COLORS, type CalculatorButton } from './ti84Layout';

export type CalculatorMode = 'guided' | 'free';

interface VirtualCalculatorProps {
  mode?: CalculatorMode;
  highlightButtonId?: string; // For guided mode
  onButtonPress?: (buttonId: string) => void;
  display?: string;
  /** Replaces the simple display (the working calculator draws its own screen). */
  screen?: ReactNode;
  /** Shows which shift key is active. */
  modifier?: 'none' | '2nd' | 'alpha';
  compact?: boolean;
  className?: string;
}

export const VirtualCalculator = ({
  mode = 'free',
  highlightButtonId,
  onButtonPress,
  display = '',
  screen,
  modifier = 'none',
  compact = false,
  className,
}: VirtualCalculatorProps) => {
  const [pressedButton, setPressedButton] = useState<string | null>(null);

  const handleButtonClick = (buttonId: string) => {
    setPressedButton(buttonId);
    setTimeout(() => setPressedButton(null), 150);
    onButtonPress?.(buttonId);
  };

  const renderButton = (button: CalculatorButton, extra?: string) => {
    const isHighlighted = mode === 'guided' && highlightButtonId?.toLowerCase() === button.id.toLowerCase();
    const isPressed = pressedButton === button.id;
    const isActiveMod = (button.id === '2nd' && modifier === '2nd') || (button.id === 'alpha' && modifier === 'alpha');
    const colors = BUTTON_COLORS[button.color];

    return (
      <button
        key={button.id}
        type="button"
        onClick={() => handleButtonClick(button.id)}
        aria-label={button.label}
        className={cn(
          'rounded-md font-semibold transition-transform duration-100',
          'flex flex-col items-center justify-center',
          'shadow-md active:shadow-sm active:translate-y-0.5',
          compact ? 'min-h-[2.1rem] px-1 py-0.5' : 'min-h-[2.5rem] px-2 py-1',
          isPressed && 'scale-95',
          isActiveMod && 'ring-2 ring-white ring-offset-1 ring-offset-transparent',
          isHighlighted && 'animate-pulse ring-4 ring-success ring-offset-2',
          extra,
        )}
        style={{ backgroundColor: isPressed ? colors.hover : colors.bg, color: colors.text }}
      >
        {(button.secondaryLabel || button.alphaLabel) && (
          <span className="flex w-full justify-between gap-1 text-[0.5rem] leading-none">
            <span className="text-[hsl(199_80%_70%)] truncate">{button.secondaryLabel ?? ''}</span>
            <span className="text-[hsl(140_50%_60%)]">{button.alphaLabel ?? ''}</span>
          </span>
        )}
        <span className={cn('font-bold leading-tight', compact ? 'text-[0.7rem]' : 'text-xs')}>{button.label}</span>
      </button>
    );
  };

  return (
    <div
      className={cn(
        'bg-gradient-to-b from-[hsl(215_25%_20%)] to-[hsl(215_25%_15%)]',
        'rounded-2xl shadow-2xl border-4 border-[hsl(215_25%_10%)]',
        compact ? 'p-3' : 'p-6',
        'max-w-sm mx-auto',
        className,
      )}
    >
      <div className={cn('text-center', compact ? 'mb-2' : 'mb-4')}>
        <div className={cn('text-white font-bold tracking-wider', compact ? 'text-sm' : 'text-lg')}>TI-84 Plus CE</div>
        {!compact && <div className="text-white/60 text-xs">Texas Instruments</div>}
      </div>

      <div className={compact ? 'mb-2' : 'mb-4'}>{screen ?? <CalculatorScreen display={display} />}</div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-5 gap-1.5">{TI84_TOP.map((b) => renderButton(b))}</div>

        <div className="grid grid-cols-5 gap-1.5">
          <div className="col-span-3 grid grid-cols-3 gap-1.5">{TI84_LEFT.flat().map((b) => renderButton(b))}</div>
          <div className="col-span-2 grid grid-cols-3 grid-rows-3 gap-0.5">
            <span />
            {renderButton(TI84_ARROWS.up, '!min-h-0')}
            <span />
            {renderButton(TI84_ARROWS.left, '!min-h-0')}
            <span />
            {renderButton(TI84_ARROWS.right, '!min-h-0')}
            <span />
            {renderButton(TI84_ARROWS.down, '!min-h-0')}
            <span />
          </div>
        </div>

        {TI84_MAIN.map((row, i) => (
          <div key={i} className="grid grid-cols-5 gap-1.5">{row.map((b) => renderButton(b))}</div>
        ))}
      </div>

      {mode === 'guided' && highlightButtonId && (
        <div className="mt-4 text-center">
          <div className="inline-flex items-center gap-2 bg-success/20 text-success px-3 py-1.5 rounded-full text-xs font-medium">
            <div className="w-2 h-2 bg-success rounded-full animate-pulse" />
            Guided Mode: Press the highlighted button
          </div>
        </div>
      )}
    </div>
  );
};
