import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TI84Calculator } from './TI84Calculator';

export type TestCalculatorModel = 'desmos-graphing' | 'desmos-scientific' | 'ti84';

const MODELS: Array<{ id: TestCalculatorModel; label: string; note: string }> = [
  { id: 'desmos-graphing', label: 'Desmos', note: 'The graphing calculator built into the online ACT.' },
  { id: 'desmos-scientific', label: 'Scientific', note: 'Desmos scientific, for plain arithmetic.' },
  { id: 'ti84', label: 'TI-84 Plus CE', note: 'The most common handheld. Same keys, same order of operations.' },
];

const STORAGE_KEY = 'preppit.testCalculator';

function readSaved(): TestCalculatorModel {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'desmos-graphing' || v === 'desmos-scientific' || v === 'ti84') return v;
  } catch { /* storage blocked */ }
  return 'desmos-graphing';
}

interface TestCalculatorProps {
  open: boolean;
  onClose: () => void;
  /** Pixels from the top of the window: the panel sits below the test header. */
  top?: number;
}

/**
 * Calculator panel for Math practice tests. Stays mounted while the test runs so
 * each calculator keeps its work when the student switches questions or closes the panel.
 */
export function TestCalculator({ open, onClose, top = 0 }: TestCalculatorProps) {
  const [model, setModel] = useState<TestCalculatorModel>(readSaved);
  const [loaded, setLoaded] = useState<Set<TestCalculatorModel>>(() => new Set([readSaved()]));

  const choose = (m: TestCalculatorModel) => {
    setModel(m);
    setLoaded((prev) => new Set(prev).add(m));
    try { localStorage.setItem(STORAGE_KEY, m); } catch { /* storage blocked */ }
  };

  const current = MODELS.find((m) => m.id === model)!;

  return (
    <aside
      aria-label="Calculator"
      hidden={!open}
      className={`fixed z-40 right-0 bottom-0 w-full sm:w-[420px] border-l bg-background shadow-xl flex-col ${open ? 'flex' : 'hidden'}`}
      style={{ top }}
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div role="tablist" aria-label="Calculator model" className="flex gap-1">
          {MODELS.map((m) => (
            <button
              key={m.id}
              role="tab"
              type="button"
              aria-selected={model === m.id}
              onClick={() => choose(m.id)}
              className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                model === m.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close calculator" className="h-8 w-8 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <p className="px-3 py-1.5 text-xs text-muted-foreground border-b">{current.note}</p>

      <div className="flex-1 min-h-0 relative">
        {loaded.has('desmos-graphing') && (
          <iframe
            title="Desmos graphing calculator"
            src="https://www.desmos.com/testing/default/graphing"
            className="absolute inset-0 h-full w-full border-0"
            hidden={model !== 'desmos-graphing'}
          />
        )}
        {loaded.has('desmos-scientific') && (
          <iframe
            title="Desmos scientific calculator"
            src="https://www.desmos.com/testing/default/scientific"
            className="absolute inset-0 h-full w-full border-0"
            hidden={model !== 'desmos-scientific'}
          />
        )}
        <div className="absolute inset-0 overflow-y-auto p-3" hidden={model !== 'ti84'}>
          {loaded.has('ti84') && <TI84Calculator compact />}
        </div>
      </div>
    </aside>
  );
}
