import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Clock, Play, Sparkles } from 'lucide-react';
import { EXAM_PACKAGES, isCoachExamForm } from '@/lib/exams';
import { START_PLAN, fadeAllows } from '@/lib/coach/prompts';
import { toCoachSection } from '@/lib/coach/pace';
import { fetchCoachTestNumber } from '@/hooks/useCoach';

interface SimulationStartDialogProps {
  formId: string;
  section: string;
  questionCount?: number;
  onStart: (coached: boolean, guessLetter: string | null) => void;
  onBack: () => void;
}

const SECTION_CONFIG: Record<string, { name: string; timeMinutes: number; icon: string }> = {
  'EN': { name: 'English', timeMinutes: 35, icon: '📝' },
  'MATH': { name: 'Math', timeMinutes: 50, icon: '🔢' },
  'RD': { name: 'Reading', timeMinutes: 40, icon: '📖' },
  'SCI': { name: 'Science', timeMinutes: 40, icon: '🔬' },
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
  const plan = coachSection
    ? [...START_PLAN.all, ...START_PLAN[coachSection]].filter((l) => fadeAllows(l.priority, testNumber))
    : [];

  const config = SECTION_CONFIG[section] || { name: section, timeMinutes: 45, icon: '📋' };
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
          <div className="text-4xl mb-2">{config.icon}</div>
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
              <p className="font-semibold">{config.timeMinutes} minutes</p>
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
