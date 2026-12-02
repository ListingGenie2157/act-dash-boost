import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import type { Question } from '@/types';
import { shuffleQuestionChoices } from '@/lib/shuffle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Timer, BookOpen, Flame } from 'lucide-react';
import { LedgeSays, ledgeLineForToday } from '@/components/LedgeSays';
import { drillRunnerSchema, safeValidateInput } from '@/lib/validation/edgeFunctionSchemas';
import { LiveStreakCounter } from '@/components/LiveStreakCounter';
import { BreakModal } from '@/components/BreakModal';
import { getRunStyle, type RunStyle } from '@/lib/runStyles';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { reportError } from '@/lib/errorReporter';
import { completeTask } from '@/lib/supabase-client';
import { gradeBankAnswer, shuffleArray } from '@/lib/bank';
import { localDateString } from '@/lib/localDate';
import { MathText } from '@/components/MathText';

export default function DrillRunner() {
  const navigate = useNavigate();
  const { subject } = useParams<{ subject?: string }>();
  const [searchParams] = useSearchParams();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [answerTimes, setAnswerTimes] = useState<number[]>([]);
  const [lastAnswerTime, setLastAnswerTime] = useState(Date.now());
  const [correctCount, setCorrectCount] = useState(0);
  
  // Streak tracking for ADHD dopamine feedback
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [streakEvent, setStreakEvent] = useState<'scored' | 'broke' | null>(null);
  
  // Run Style state
  const [runStyle, setRunStyle] = useState<RunStyle | null>(null);
  const [showBreakModal, setShowBreakModal] = useState(false);
  const [isOnBreak, setIsOnBreak] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  // Initialize run style from URL params
  useEffect(() => {
    const styleId = searchParams.get('runStyle');
    const style = getRunStyle(styleId || 'sprint');
    if (style) {
      setRunStyle(style);
    }
    
    const timeParam = searchParams.get('time');
    if (timeParam) {
      const time = parseInt(timeParam, 10);
      if (!isNaN(time) && time > 0) {
        setTimeLeft(time);
      }
    }
  }, [searchParams]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || completed || isOnBreak) return;
    
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          toast.warning("Time's up! Drill completed.");
          setCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft, completed, isOnBreak]);

  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          setError('Not authenticated');
          setLoading(false);
          return;
        }
        setUserId(user.id);

        // Check if a taskId was passed from the study plan
        const planTaskId = searchParams.get('taskId');

        const nParam = searchParams.get('n');
        const validation = safeValidateInput(drillRunnerSchema, {
          subject: subject,
          n: nParam ? parseInt(nParam, 10) : undefined
        });

        if (!validation.success) {
          setError(validation.error);
          setLoading(false);
          return;
        }

        const { subject: validSubject, n } = validation.data;

        const formIdMap: Record<string, string> = {
          'Reading': 'DR_RD', 'RD': 'DR_RD',
          'Math': 'DR_MA', 'MA': 'DR_MA',
          'English': 'DR_EN', 'EN': 'DR_EN',
          'Science': 'DR_SC', 'SC': 'DR_SC',
        };
        const drillFormId = formIdMap[validSubject];

        if (!drillFormId) {
          setError('Invalid drill subject');
          setLoading(false);
          return;
        }

        // Optional skill filter (study-plan tasks pass ?skill=E1.F1)
        const skillParam = searchParams.get('skill');
        let query = supabase
          .from('v_staging_items_public')
          .select('staging_id, question, choice_a, choice_b, choice_c, choice_d, skill_code, form_id')
          .eq('form_id', drillFormId);
        if (skillParam) query = query.eq('skill_code', skillParam.toUpperCase());
        const { data: allData, error: qError } = await query;
        // Random selection so repeated drills don't serve the same first N questions
        const data = allData ? shuffleArray(allData).slice(0, n ?? 10) : allData;

        if (qError) {
          setError(qError.message);
        } else if (!data || data.length === 0) {
          setError('No questions found for this section');
        } else {
          const mappedQuestions: Question[] = data.map((q) => ({
            id: String(q.staging_id || ''),
            stem: q.question || '',
            choice_a: q.choice_a || '',
            choice_b: q.choice_b || '',
            choice_c: q.choice_c || '',
            choice_d: q.choice_d || '',
            answer: 'A' as const, // unused: graded per answer via get_bank_answers
            skill_code: q.skill_code ?? undefined,
            form_id: q.form_id ?? undefined,
          }));
          
          const validQuestions = mappedQuestions.filter(q => q.id !== '' && q.stem !== '');
          
          if (validQuestions.length === 0) {
            setError('No valid questions found for this section');
          } else {
            setQuestions(validQuestions);
            if (validQuestions.length < mappedQuestions.length) {
              logger.debug(`Filtered out ${mappedQuestions.length - validQuestions.length} questions with invalid answers`);
            }
            
            // Use existing plan task ID if provided, otherwise create a new one
            // study_tasks.status only allows PENDING, DONE and SKIPPED: a started drill stays PENDING
            // until complete-task marks it DONE.
            if (planTaskId) {
              setTaskId(planTaskId);
            } else {
              const { data: taskData, error: taskError } = await supabase
                .from('study_tasks')
                .insert({
                  user_id: user.id,
                  type: 'DRILL',
                  the_date: localDateString(),
                  size: validQuestions.length,
                  status: 'PENDING',
                })
                .select('id')
                .single();
              
              if (!taskError && taskData) {
                setTaskId(taskData.id);
              }
            }
            
            setLastAnswerTime(Date.now());
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load questions');
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [subject, searchParams]);

  const handleAnswer = async (selectedIdx: number, choiceOrder: number[] = [0, 1, 2, 3]) => {
    if (!userId || isSubmitting) return;
    const q = questions[current];
    if (!q) return;
    
    setIsSubmitting(true);
    let correctIdx = -1;
    try {
      correctIdx = (await gradeBankAnswer(q.id)).correctIdx;
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'DrillRunner', source: 'grade' });
    }
    const isCorrect = correctIdx !== -1 && selectedIdx === correctIdx;
    const now = Date.now();
    const timeSpent = now - lastAnswerTime;
    
    setAnswerTimes(prev => [...prev, timeSpent]);
    setLastAnswerTime(now);
    if (isCorrect) {
      setCorrectCount(prev => prev + 1);
      setCurrentStreak(prev => {
        const newStreak = prev + 1;
        if (newStreak > bestStreak) setBestStreak(newStreak);
        return newStreak;
      });
      setStreakEvent('scored');
    } else {
      if (currentStreak > 0) {
        setStreakEvent('broke');
      }
      setCurrentStreak(0);
    }
    setTimeout(() => setStreakEvent(null), 600);
    
    try {
      await supabase.from('attempts').insert({
        user_id: userId,
        question_id: Number(q.id),
        form_id: q.form_id ?? 'DR_EN',
        question_ord: current + 1,
        choice_order: choiceOrder,
        correct_idx: correctIdx,
        selected_idx: selectedIdx,
        task_id: taskId,
        time_ms: timeSpent,
      });
      
      if (!isCorrect && correctIdx !== -1) {
        const dueDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        // Upsert: a question already in review gets its date reset instead of failing (409)
        await supabase.from('review_queue').upsert({
          user_id: userId,
          question_id: Number(q.id),
          due_at: dueDate.toISOString(),
          interval_days: 2,
        }, { onConflict: 'user_id,question_id' });
        
        await supabase.rpc('increment_error_bank', {
          p_user_id: userId,
          p_question_id: q.id,
        });
      }
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'DrillRunner' });
    } finally {
      setIsSubmitting(false);
    }
    
    if (current + 1 < questions.length) {
      setCurrent(current + 1);
      
      if (runStyle?.id === 'pomodoro' && runStyle.breakAfter) {
        const questionsAnswered = current + 1;
        if (questionsAnswered === runStyle.breakAfter) {
          setShowBreakModal(true);
        }
      }
    } else {
      // Drill complete — call complete-task edge function
      const newAnswerTimes = [...answerTimes, timeSpent];
      const finalCorrectCount = correctCount + (isCorrect ? 1 : 0);
      const sortedTimes = [...newAnswerTimes].sort((a, b) => a - b);
      const medianTime = sortedTimes[Math.floor(sortedTimes.length / 2)] || 0;
      
      if (taskId) {
        try {
          await completeTask(supabase, {
            taskId,
            correctCount: finalCorrectCount,
            totalCount: questions.length,
            medianTimeMs: medianTime,
          });
        } catch (err) {
          reportError(err instanceof Error ? err : new Error(String(err)), { page: 'DrillRunner', context: 'complete-task' });
          // Fallback: at least try direct update so user sees completion
          await supabase
            .from('study_tasks')
            .update({ status: 'DONE', accuracy: finalCorrectCount / questions.length, median_time_ms: medianTime })
            .eq('id', taskId);
        }
      }
      
      setCompleted(true);
    }
  };

  // Break modal handlers
  const handleTakeBreak = () => {
    setIsOnBreak(true);
    setShowBreakModal(false);
    toast.info('Break started! Timer paused for 2 minutes. ☕');
    setTimeout(() => {
      setIsOnBreak(false);
      toast.success('Break over! Let\'s finish strong.');
    }, 120000);
  };

  const handleContinueWithoutBreak = () => {
    setShowBreakModal(false);
  };

  const shuffled = useMemo(() => {
    if (!questions[current]) return null;
    const seed = userId ? `${userId}-${questions[current].id}` : undefined;
    return shuffleQuestionChoices(questions[current], seed);
  }, [current, questions, userId]);

  if (loading) return (
    <div className="container mx-auto p-4">
      <Button variant="outline" onClick={() => navigate('/pacing-lab')}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Drills
      </Button>
      <div className="mt-4">Loading questions...</div>
    </div>
  );

  if (error) return (
    <div className="container mx-auto p-4">
      <Button variant="outline" onClick={() => navigate('/pacing-lab')}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Drills
      </Button>
      <div className="mt-8 max-w-md mx-auto">
        <div className="p-6 border rounded-lg bg-muted/30 text-center space-y-4">
          <BookOpen className="mx-auto h-10 w-10 text-contour" aria-hidden="true" />
          <h3 className="text-xl font-semibold">Content Coming Soon</h3>
          <p className="text-muted-foreground">
            {error === 'No questions found for this section' || error === 'No valid questions found for this section'
              ? 'We\'re working on adding questions for this section. Check back soon!'
              : error}
          </p>
          <Button onClick={() => navigate('/pacing-lab')} className="mt-4">
            Browse Other Drills
          </Button>
        </div>
      </div>
    </div>
  );

  if (completed) return (
    <div className="container mx-auto p-4">
      <Button variant="outline" onClick={() => navigate('/pacing-lab')}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Drills
      </Button>
      <div className="mt-8 max-w-md mx-auto text-center space-y-4">
        <LedgeSays tone="light" className="justify-center">{ledgeLineForToday()}</LedgeSays>
        <h3 className="text-2xl font-bold">Drill Complete!</h3>
        <div className="grid grid-cols-2 gap-4 mt-6">
          <div className="p-4 rounded-lg bg-muted/50">
            <div className="text-3xl font-bold text-primary">{correctCount}/{questions.length}</div>
            <div className="text-sm text-muted-foreground">Correct</div>
          </div>
          <div className="p-4 rounded-lg bg-muted/50">
            <div className="text-3xl font-bold text-primary inline-flex items-center justify-center gap-1"><Flame className="h-7 w-7" aria-hidden="true" />{bestStreak}</div>
            <div className="text-sm text-muted-foreground">Best Streak</div>
          </div>
        </div>
        <Button onClick={() => navigate('/pacing-lab')} className="mt-6">
          Back to Drills
        </Button>
      </div>
    </div>
  );

  if (questions.length === 0) return (
    <div className="container mx-auto p-4">
      <Button variant="outline" onClick={() => navigate('/pacing-lab')}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Drills
      </Button>
      <div className="mt-4">No questions found.</div>
    </div>
  );

  if (!shuffled) return <div className="p-4">Loading question...</div>;

  const handleShuffledAnswer = async (shuffledIndex: number) => {
    if (!shuffled) return;
    const originalIndex = shuffled.choiceOrder[shuffledIndex];
    await handleAnswer(originalIndex, shuffled.choiceOrder);
  };

  return (
    <div className="container mx-auto p-4">
      <BreakModal
        open={showBreakModal}
        questionsCompleted={current + 1}
        onTakeBreak={handleTakeBreak}
        onContinue={handleContinueWithoutBreak}
      />

      <div className="flex items-center justify-between mb-4">
        <Button variant="outline" onClick={() => navigate('/pacing-lab')} aria-label="Back to Drills">
          <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
          Back to Drills
        </Button>
        <div className="flex items-center gap-3">
          {timeLeft !== null && timeLeft > 0 && (
            <Badge variant={timeLeft < 60 ? 'destructive' : 'secondary'} className="font-mono flex items-center gap-1" aria-live="polite" aria-atomic="true">
              <Timer className="h-3 w-3" aria-hidden="true" />
              {formatTime(timeLeft)}
              {isOnBreak && <span className="ml-1 text-xs">(Break)</span>}
            </Badge>
          )}
          <LiveStreakCounter currentStreak={currentStreak} bestStreak={bestStreak} streakEvent={streakEvent} />
        </div>
      </div>
      <h2 className="font-bold mb-4">Drill Question {current + 1} of {questions.length}</h2>
      <p className="mb-4"><MathText text={shuffled.original.stem} /></p>
      <div className="space-y-2">
        {shuffled.choices.map((choice, i) => (
          <button
            key={i}
            className="w-full border rounded-md p-2 text-left hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={() => handleShuffledAnswer(i)}
            disabled={isSubmitting || isOnBreak}
          >
            <span className="font-semibold mr-2">{['A', 'B', 'C', 'D'][i]})</span>
            <MathText text={choice} />
          </button>
        ))}
      </div>
    </div>
  );
}
