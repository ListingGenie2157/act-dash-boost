import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Target, GraduationCap, RotateCcw, Zap, Clock, Play, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { PlanTaskJson } from '@/types/studyPlan';
import { reportError } from '@/lib/errorReporter';
import { planSummaryText, type PlanSummaryRow } from '@/lib/planSummary';
import { localDateString } from '@/lib/localDate';

interface StudyTask {
  type: 'LEARN' | 'DRILL' | 'REVIEW' | 'SIM' | 'FLASH' | 'WARMUP';
  skill_id: string | null;
  size: number;
  skill_name?: string;
  subject?: string;
}

const TASK_CONFIG = {
  LEARN: {
    icon: GraduationCap,
    label: 'Lesson',
    gradient: 'from-primary to-primary/80',
    description: 'Learn New Concepts'
  },
  DRILL: {
    icon: Target,
    label: 'Timed Drill',
    gradient: 'from-secondary to-cyan-500',
    description: 'Timed Practice'
  },
  REVIEW: {
    icon: RotateCcw,
    label: 'Review',
    gradient: 'from-success to-emerald-500',
    description: 'Spaced Repetition'
  },
  FLASH: {
    icon: Zap,
    label: 'Flash Cards',
    gradient: 'from-warning to-amber-500',
    description: 'Quick Practice'
  },
  SIM: {
    icon: Clock,
    label: 'Full Test',
    gradient: 'from-destructive to-rose-500',
    description: 'Full Section Simulation'
  },
  WARMUP: {
    icon: Zap,
    label: 'Warm-up',
    gradient: 'from-warning to-amber-500',
    description: 'Light practice before test day'
  }
};

interface StudyPlanWidgetProps {
  hasStudyPlan?: boolean;
}

export function StudyPlanWidget({ hasStudyPlan = true }: StudyPlanWidgetProps) {
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [summaryLine, setSummaryLine] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadTodaysTasks();
  }, []);

  const loadTodaysTasks = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = localDateString();

      const { data: profile } = await supabase.from('profiles').select('plan_summary').eq('id', user.id).maybeSingle();
      const summary = profile?.plan_summary as unknown as PlanSummaryRow | null;
      setSummaryLine(summary ? planSummaryText(summary).headline : null);

      // Load directly from study_plan_days table (source of truth)
      const { data: planDay, error: planError } = await supabase
        .from('study_plan_days')
        .select('tasks_json')
        .eq('user_id', user.id)
        .eq('the_date', today)
        .maybeSingle();

      if (planError) {
        if (planError.code !== 'PGRST116') { // Not a "no rows" error
          throw planError;
        }
      }

      // Parse raw tasks from today's plan
      const rawTasks = planDay?.tasks_json && Array.isArray(planDay.tasks_json) 
        ? (planDay.tasks_json as unknown as PlanTaskJson[])
        : [];

      // If no tasks for today, check if we need to auto-regenerate
      if (rawTasks.length === 0) {
        // Check if there are ANY future plans scheduled
        const { data: futurePlans } = await supabase
          .from('study_plan_days')
          .select('the_date')
          .eq('user_id', user.id)
          .gte('the_date', today)
          .limit(1);

        // If no future plans exist at all, auto-regenerate the plan
        if (!futurePlans || futurePlans.length === 0) {
          console.log('[StudyPlanWidget] No future plans found, auto-regenerating...');
          setLoading(false);
          await generatePlan();
          return; // generatePlan already calls loadTodaysTasks after success
        }
        
        // There are future plans but none for today - just show empty state
        setTasks([]);
        return;
      }
      
      // Fetch skill details to get subject information
      const skillIds = rawTasks
        .map((task: PlanTaskJson) => task.skill_id)
        .filter((id): id is string => Boolean(id));
      
      const skillsMap = new Map<string, { name: string; subject: string }>();
      if (skillIds.length > 0) {
        const { data: skillsData } = await supabase
          .from('skills')
          .select('id, name, subject')
          .in('id', skillIds);
        
        if (skillsData) {
          skillsData.forEach(skill => {
            skillsMap.set(skill.id, { name: skill.name, subject: skill.subject });
          });
        }
      }
      
      const mappedTasks: StudyTask[] = rawTasks.map((task: PlanTaskJson) => {
        const skillInfo = task.skill_id ? skillsMap.get(task.skill_id) : null;
        return {
          type: (task.type || 'LEARN') as 'LEARN' | 'DRILL' | 'REVIEW' | 'SIM' | 'FLASH' | 'WARMUP',
          skill_id: task.skill_id ?? null,
          size: task.size ?? 0,
          skill_name: skillInfo?.name || task.title || undefined,
          subject: skillInfo?.subject || undefined,
        };
      });

      setTasks(mappedTasks);
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { component: 'StudyPlanWidget' });
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const generatePlan = async () => {
    try {
      setGenerating(true);
      const { error } = await supabase.functions.invoke('generate-study-plan', {
        body: { force: true } // Always force regeneration
      });

      if (error) throw error;

      toast({
        title: 'Study Plan Regenerated',
        description: 'Your 7-day plan has been updated with fresh tasks.',
      });

      await loadTodaysTasks();
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { component: 'StudyPlanWidget', source: 'generatePlan' });
      toast({
        title: 'Generation Failed',
        description: 'Could not generate study plan. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setGenerating(false);
    }
  };

  const totalCount = tasks.length;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse space-y-3">
          <div className="h-32 bg-muted rounded-xl" />
          <div className="h-32 bg-muted rounded-xl" />
          <div className="h-32 bg-muted rounded-xl" />
        </div>
      </div>
    );
  }

  if (tasks.length === 0 && hasStudyPlan) {
    return (
      <div className="space-y-4">
        <div className="text-center py-12 bg-card border rounded-xl">
          <Play className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <h3 className="font-semibold mb-2">No Study Plan Yet</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Generate your personalized 7-day study plan
          </p>
          <Button 
            onClick={generatePlan} 
            disabled={generating}
            className="gap-2"
          >
            <Play className="h-4 w-4" />
            {generating ? 'Generating...' : 'Generate 7-Day Plan'}
          </Button>
        </div>
      </div>
    );
  }
  
  // Don't render anything if user doesn't have study plan mode
  if (!hasStudyPlan) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl">Today’s plan</h2>
            <p className="text-muted-foreground text-sm mt-1">
              {totalCount} {totalCount === 1 ? 'task' : 'tasks'}, in order
            </p>
            {summaryLine && <p className="text-sm mt-1">{summaryLine}</p>}
          </div>
        </div>

        {/* Today's route: an ordered list, because the order is the plan */}
        <ol className="glass-card divide-y divide-border">
          {tasks.map((task, idx) => {
            const config = TASK_CONFIG[task.type];
            if (!config) return null;
            const Icon = config.icon;
            const today = localDateString();
            const isNext = idx === 0;

            return (
              <li key={idx}>
                <Link
                  to={`/task/${today}/${idx}`}
                  className={`group flex items-center gap-4 px-5 sm:px-6 py-4 min-h-[76px] transition-colors hover:bg-sky focus-visible:bg-sky ${isNext ? 'bg-trail-soft/60' : ''}`}
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-sm font-bold tabular-nums ${
                      isNext ? 'bg-trail text-navy' : 'bg-sky text-navy'
                    }`}
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-bold text-foreground line-clamp-1">
                        {task.skill_name || config.description}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky px-2 py-0.5 text-xs font-bold text-ink-soft">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {config.label}
                      </span>
                    </span>
                    <span className="block text-sm text-muted-foreground line-clamp-1">
                      {task.subject ? `${task.subject} · ` : ''}{config.description}
                    </span>
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-primary">
                    {isNext ? 'Start' : 'Open'}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                  <ArrowRight className="sm:hidden h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/plan">See the whole week</Link>
          </Button>
          <Button
            variant="ghost"
            className="gap-2"
            onClick={generatePlan}
            disabled={generating}
          >
            <RotateCcw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Rebuilding…' : 'Rebuild plan'}
          </Button>
        </div>
      </div>

    </div>
  );
}
