import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Clock, Play, Sparkles, PenLine, Calculator, BookOpen, FlaskConical, ClipboardList, type LucideIcon } from 'lucide-react';
import { EXAM_PACKAGES, isCoachExamForm } from '@/lib/exams';
import { START_PLAN, fadeAllows } from '@/lib/coach/prompts';
import { toCoachSection } from '@/lib/coach/pace';
import { fetchCoachTestNumber } from '@/hooks/useCoach';
import { getTimeMultiplier, saveTimeMultiplier, type TimeMultiplier } from '@/utils/accommodations';
import { toast } from 'sonner';

const TIME_OPTIONS: Array<{ value: TimeMultiplier; label: string }> = [
  { value: 1, label: 'Standard' },
  { value: 1.5, label: '1.5×' },
  { value: 2, label: '2×' },
];

interface SimulationStartDialogProps {
  formId: string;
  section: string;
  questionCount?: number;
  onStart: (coached: boolean, guessLetter: string | null) => void;
  onBack: () => void;
}

const SECTION_CONFIG: Record<string, { name: string; timeMinutes: number; icon: LucideIcon }> = {
  'EN': { name: 'English', timeMinutes: 35, icon: PenLine },
  'MATH': { name: 'Math', timeMinutes: 50, icon: Calculator },
  'RD': { name: 'Reading', timeMinutes: 40, icon: BookOpen },
  'SCI': { name: 'Science', timeMinutes: 40, icon: FlaskConical },
};

export function SimulationStartDialog({ 
  formId, 
  section, 
  onStart, 
  onBack 
}: SimulationStartDialogProps) {
  // Coach exams (C1–C5) always run in Coach Mode; the 3 full simulations run timed
  const coachMode = isCoachExamForm(formId);

  const coachSection = toCoachSection(section);
  const [testNumber, setTestNumber] = useState(1);
  const [letter, setLetter] = useState<string | null>(null);
  useEffect(() => {
    if (!coachMode) return;
    let cancelled = false;
    fetchCoachTestNumber(section).then((n) => { if (!cancelled) setTestNumber(n); });
    return () => { cancelled = true; };
  }, [coachMode, section]);
  const [multiplier, setMultiplier] = useState<TimeMultiplier>(1);
  const [savingTime, setSavingTime] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getTimeMultiplier().then((m) => { if (!cancelled) setMultiplier(m as TimeMultiplier); });
    return () => { cancelled = true; };
  }, []);
  const chooseTime = async (m: TimeMultiplier) => {
    if (m === multiplier || savingTime) return;
    const previous = multiplier;
    setMultiplier(m);
    setSavingTime(true);
    try {
      await saveTimeMultiplier(m);
    } catch {
      setMultiplier(previous);
      toast.error("Couldn't save your extended time. Try again.");
    } finally {
      setSavingTime(false);
    }
  };

  const plan = coachSection
    ? [...START_PLAN.all, ...START_PLAN[coachSection]].filter((l) => fadeAllows(l.priority, testNumber))
    : [];

  const config = SECTION_CONFIG[section] || { name: section, timeMinutes: 45, icon: ClipboardList };
  const pkg = EXAM_PACKAGES.find(p => formId.startsWith(`${p.prefix}_`));
  const formLabel = pkg ? pkg.label : formId;

  return (
    <div className="container mx-auto p-6 max-w-2xl">
      <Button 
        variant="ghost" 
        onClick={onBack}
        className="mb-6"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Forms
      </Button>

      <Card className="w-full">
        <CardHeader className="text-center pb-4">
          <config.icon className="mx-auto mb-2 h-9 w-9 text-navy" aria-hidden="true" />
          <CardTitle className="text-2xl">ACT {config.name}</CardTitle>
          <CardDescription className="text-base">
            {formLabel}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Test Details */}
          <div className="flex items-center justify-center gap-2 p-4 bg-muted/50 rounded-lg">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Time Limit</p>
              <p className="font-semibold">
                {Math.round(config.timeMinutes * multiplier)} minutes
                {multiplier !== 1 && <span className="font-normal text-muted-foreground"> ({multiplier}× extended time)</span>}
              </p>
            </div>
          </div>

          {/* Extended time */}
          <div className="space-y-2">
            <p className="text-sm font-medium" id="extended-time-label">Extended time</p>
            <p className="text-xs text-muted-foreground">
              If the ACT approved extra time, practice on that clock. Saved for every practice test.
            </p>
            <div role="radiogroup" aria-labelledby="extended-time-label" className="flex gap-2">
              {TIME_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={multiplier === o.value}
                  disabled={savingTime}
                  onClick={() => chooseTime(o.value)}
                  className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                    multiplier === o.value ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode */}
          <div className="border rounded-lg p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold">{coachMode ? 'Coach Mode' : 'Timed Simulation'}</span>
            </div>

            {coachMode ? (
              <div className="space-y-4 pl-7">
                <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-4">
                  {plan.map((l) => <li key={l.id}>{l.text}</li>)}
                </ul>
                <fieldset>
                  <legend className="text-sm font-medium">
                    Pick your guess letter for today
                  </legend>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Any time you're stuck or out of time, that's your answer.
                    {coachSection === 'EN' && ' On even questions it becomes F, G, H or J.'}
                  </p>
                  <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Guess letter">
                    {['A', 'B', 'C', 'D'].map((L) => (
                      <button
                        key={L}
                        type="button"
                        role="radio"
                        aria-checked={letter === L}
                        onClick={() => setLetter(L)}
                        className={`h-10 w-10 rounded-md border text-sm font-semibold transition-colors ${
                          letter === L ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted'
                        }`}
                      >
                        {L}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground pl-7">
                Test-day conditions: no hints, just the clock.
              </p>
            )}
          </div>

          {/* Start Button */}
          <Button 
            size="lg" 
            className="w-full"
            onClick={() => onStart(coachMode, coachMode ? letter : null)}
          >
            <Play className="h-5 w-5 mr-2" />
            {coachMode ? 'Start Coached Test' : 'Start Timed Test'}
          </Button>

          <p className="text-xs text-center text-muted-foreground">
            Your progress will be saved automatically. You can resume if you leave.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
