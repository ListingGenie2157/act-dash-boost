import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { FormPicker } from '@/components/FormPicker';
import { SimulationStartDialog } from '@/components/SimulationStartDialog';
import { TimerBar } from '@/components/TimerBar';
import { ChunkTimerBar } from '@/components/ChunkTimerBar';
import { TwoPassIndicator, PassMode, shouldTransitionToDeepDive } from '@/components/TwoPassIndicator';
import { QuestionCard } from '@/components/QuestionCard';
import { PassageLayout } from '@/components/PassageLayout';
import { EnglishPassageLayout } from '@/components/EnglishPassageLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  sessionStartSchema, 
  submitResponseSchema, 
  sessionFinishSchema,
  validateInput 
} from '@/lib/validation/edgeFunctionSchemas';
import { reportError } from '@/lib/errorReporter';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useCoach } from '@/hooks/useCoach';
import { LedgeLine } from '@/components/LedgeLine';
import { TestCalculator } from '@/components/calculator/TestCalculator';
import { buildPointsReport, type ReportQuestion } from '@/lib/coach/pointsReport';
import { toCoachSection } from '@/lib/coach/pace';
import { Loader2, Home, Flag, Calculator } from 'lucide-react';
import { BailBankButton } from '@/components/BailBankButton';
import { toast as sonnerToast } from 'sonner';

interface Question {
  id: string;
  ord?: number;
  question: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  choice_e?: string | null;
  passage_id?: string;
  image_url?: string | null;
  image_caption?: string | null;
  image_position?: 'above_question' | 'inline' | 'between' | null;
  underlined_text?: string | null;
  reference_number?: number | null;
  position_in_passage?: number | null;
  calculator_allowed?: boolean | null;
  skill_code?: string | null;
  difficulty?: string | null;
}

interface MarkedTextReference {
  start: number;
  end: number;
  label?: string;
  text?: string;
}

type MarkedText = Record<string, MarkedTextReference>;

interface Passage {
  title: string;
  passage_text: string;
  marked_text?: MarkedText | null;
  passage_format?: string | null;
  passage_type?: string | null;
  has_charts?: boolean | null;
  chart_images?: string[] | null;
}

interface SessionData {
  session_id: string;
  time_limit_sec: number;
  /** Extended time the server applied: 1, 1.5 or 2. */
  time_multiplier: number;
  questions: Question[];
  passages: Record<string, Passage>;
}

type SimulationState = 'form-picker' | 'start-dialog' | 'loading' | 'active' | 'finished';

export default function Simulation() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [authChecking, setAuthChecking] = useState(true);
  const [searchParams] = useSearchParams();
  const planForm = searchParams.get('form'); // practice test scheduled by the study plan
  const [state, setState] = useState<SimulationState>('form-picker');
  const [selectedForm, setSelectedForm] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [selectedQuestionCount, setSelectedQuestionCount] = useState<number>(0);
  const [isCoachMode, setIsCoachMode] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<string>>(new Set());
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  // When the section clock hits zero (wall-clock ms). The timer bars count down on their own.
  const [deadlineMs, setDeadlineMs] = useState<number | null>(null);
  const [crossedOut, setCrossedOut] = useState<Record<string, string[]>>({});
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [guessLetter, setGuessLetter] = useState<string | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  // For "Where your points are hidden"
  const timeByQuestion = useRef<Record<string, number>>({});
  const visitStartedAt = useRef<number>(Date.now());
  const flaggedEver = useRef<Set<string>>(new Set());
  const answeredOnPassTwo = useRef<Set<string>>(new Set());
  
  // Failed answer queue for retry on finish
  const [failedSaves, setFailedSaves] = useState<Array<{
    question_id: string;
    selected: string;
    time_ms: number;
  }>>([]);
  
  // Two-Pass Strategy State (Coached Mode)
  const [currentPass, setCurrentPass] = useState<PassMode>('quick');
  const [hasTransitionedToDeep, setHasTransitionedToDeep] = useState(false);

  const handleToggleFlag = useCallback((questionId: string) => {
    setFlaggedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
        flaggedEver.current.add(questionId);
      }
      return newSet;
    });
  }, []);

  const handleToggleCrossOut = useCallback((questionId: string, letter: string) => {
    setCrossedOut(prev => {
      const cur = prev[questionId] ?? [];
      const next = cur.includes(letter) ? cur.filter(l => l !== letter) : [...cur, letter];
      return { ...prev, [questionId]: next };
    });
  }, []);

  // Flagged count for Two-Pass and companion
  const flaggedCount = flaggedQuestions.size;
  const answeredCount = Object.keys(answers).length;

  // Coach Mode: Ledge's lines (see src/lib/coach and the founder's prompt master list)
  const coach = useCoach({
    enabled: isCoachMode,
    section: selectedSection,
    questions: sessionData?.questions ?? [],
    passages: sessionData?.passages ?? {},
    currentIndex: currentQuestionIndex,
    answers,
    flagged: flaggedQuestions,
    crossedOut,
    deadlineMs,
    totalSec: sessionData?.time_limit_sec || 0,
    timeMultiplier: sessionData?.time_multiplier ?? 1,
    pass: currentPass === 'deep' ? 'deep' : 'quick',
    letter: guessLetter,
  });

  // Two-Pass transition detection (Coached Mode)
  useEffect(() => {
    if (!isCoachMode || hasTransitionedToDeep || !sessionData) return;
    
    const shouldTransition = shouldTransitionToDeepDive(
      currentPass,
      currentQuestionIndex,
      sessionData.questions.length,
      flaggedCount,
      timeLeft,
      sessionData.time_limit_sec
    );

    if (shouldTransition) {
      setCurrentPass('deep');
      setHasTransitionedToDeep(true);
      
      // Find first flagged question to navigate to
      const firstFlaggedIndex = sessionData.questions.findIndex(q => flaggedQuestions.has(q.id));
      
      // Ledge says "End reached. Flagged ones now, easiest first." (U-22); no pop-up here.
      if (firstFlaggedIndex !== -1) {
        navigateToQuestion(firstFlaggedIndex);
      }
    }
  }, [isCoachMode, currentPass, currentQuestionIndex, sessionData, flaggedCount, timeLeft, hasTransitionedToDeep, flaggedQuestions]);

  // Keep the calculator panel just below the sticky test header
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setHeaderHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [state, sessionData]);

  // Explicit auth header helper (temporary until we confirm automatic header attach works reliably on all browsers)
  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : {};
  };

  // Authentication check
  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!mounted) return;
      
      if (!session) {
        navigate('/login', { replace: true });
        return;
      }
      setAuthChecking(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        
        if (!session) {
          navigate('/login', { replace: true });
        }
      }
    );

    checkAuth();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  // Load existing session or responses if user refreshes
  useEffect(() => {
    const loadExistingSession = async () => {
      if (state !== 'active' || !sessionData) return;

      try {
        const { data: responses } = await supabase
          .from('responses')
          .select('question_id, selected')
          .eq('session_id', sessionData.session_id);

        if (responses) {
          const existingAnswers: Record<string, string> = {};
          responses.forEach(r => {
            existingAnswers[r.question_id] = r.selected;
          });
          setAnswers(existingAnswers);

          // Find first unanswered question
          const firstUnansweredIndex = sessionData.questions.findIndex(
            q => !existingAnswers[q.id]
          );
          if (firstUnansweredIndex !== -1) {
            setCurrentQuestionIndex(firstUnansweredIndex);
          }
        }
      } catch (error) {
        reportError(error instanceof Error ? error : new Error(String(error)), { page: 'Simulation', source: 'loadExistingResponses' });
      }
    };

    loadExistingSession();
  }, [sessionData, state]);

  const startSession = async (formId: string, section: string, coached: boolean = false) => {
    setLoading(true);
    try {
      // Validate inputs before calling edge function
      const validatedInput = validateInput(
        sessionStartSchema,
        {
          form_id: formId,
          section: section,
          coached: coached
        },
        'Invalid session parameters'
      );

      const { data, error } = await supabase.functions.invoke('session-start', {
        headers: await getAuthHeaders(),
        body: {
          ...validatedInput,
          mode: 'simulation'
        }
      });

      if (error) throw error;

      const { session_id, time_limit_sec } = data;
      const time_multiplier = data.time_multiplier === 1.5 || data.time_multiplier === 2 ? data.time_multiplier : 1;

      // Fetch questions and passages
      const { data: fetchData, error: fetchError } = await supabase.functions.invoke('session-fetch', {
        headers: await getAuthHeaders(),
        body: { session_id }
      });

      if (fetchError) throw fetchError;

      const { questions, passages } = fetchData;

      setSessionData({
        session_id,
        time_limit_sec,
        time_multiplier,
        questions,
        passages
      });
      
      // Calculate actual time remaining based on started_at from database
      const { data: sessionRecord } = await supabase
        .from('sessions')
        .select('started_at')
        .eq('id', session_id)
        .single();

      if (sessionRecord) {
        const startedAt = new Date(sessionRecord.started_at).getTime();
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        const remaining = Math.max(0, time_limit_sec - elapsed);
        setTimeLeft(remaining);
        setDeadlineMs(Date.now() + remaining * 1000);
      } else {
        setTimeLeft(time_limit_sec);
        setDeadlineMs(Date.now() + time_limit_sec * 1000);
      }
      timeByQuestion.current = {};
      visitStartedAt.current = Date.now();
      flaggedEver.current = new Set();
      answeredOnPassTwo.current = new Set();
      
      setState('active');

      toast({
        title: "Session Started",
        description: `${section} section loaded with ${questions.length} questions.`,
      });

    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { page: 'Simulation', source: 'startSession' });
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start session. Please try again.",
        variant: "destructive",
      });
      setState('start-dialog'); // Reset to start dialog on error
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = useCallback(async (questionId: string, selectedAnswer: string) => {
    if (!sessionData) return;

    // Track answer locally for UI responsiveness
    setAnswers(prev => ({ ...prev, [questionId]: selectedAnswer }));

    // Calculate time taken for this question
    const timeMs = Date.now() - questionStartTime;

    // Validate inputs before calling edge function
    try {
      const validatedInput = validateInput(
        submitResponseSchema,
        {
          session_id: sessionData.session_id,
          question_id: questionId,
          selected: selectedAnswer,
          time_ms: timeMs
        },
        'Invalid response data'
      );

      // Save to database via edge function
      const { error } = await supabase.functions.invoke('submit-response', {
        headers: await getAuthHeaders(),
        body: validatedInput
      });

      if (error) {
        reportError(error instanceof Error ? error : new Error(String(error)), { page: 'Simulation', source: 'submitAnswer' });
        // Queue for retry on finish
        setFailedSaves(prev => [...prev.filter(f => f.question_id !== questionId), { question_id: questionId, selected: selectedAnswer, time_ms: timeMs }]);
        sonnerToast.warning('Answer may not have saved. It will be retried when you finish.', {
          duration: 3000,
        });
      } else {
        // Clear from failed queue if re-save succeeded
        setFailedSaves(prev => prev.filter(f => f.question_id !== questionId));
      }
    } catch (validationError) {
      reportError(validationError instanceof Error ? validationError : new Error(String(validationError)), { page: 'Simulation', source: 'submitAnswer-validation' });
      setFailedSaves(prev => [...prev.filter(f => f.question_id !== questionId), { question_id: questionId, selected: selectedAnswer, time_ms: timeMs }]);
      sonnerToast.warning('Answer format issue — will retry when you finish.', {
        duration: 3000,
      });
    }
  }, [sessionData, questionStartTime]);

  const handleAnswerSelect = (questionId: string, answer: string) => {
    // Picking a crossed-out choice brings it back
    setCrossedOut(prev => (prev[questionId]?.includes(answer)
      ? { ...prev, [questionId]: prev[questionId].filter(l => l !== answer) }
      : prev));
    if (currentPass === 'deep') answeredOnPassTwo.current.add(questionId);
    submitAnswer(questionId, answer);
  };

  const recordVisitTime = () => {
    const q = sessionData?.questions[currentQuestionIndex];
    if (!q) return;
    const now = Date.now();
    timeByQuestion.current[q.id] = (timeByQuestion.current[q.id] ?? 0) + (now - visitStartedAt.current);
    visitStartedAt.current = now;
  };

  const navigateToQuestion = (index: number) => {
    recordVisitTime();
    setCurrentQuestionIndex(index);
    setQuestionStartTime(Date.now()); // Reset timer for new question
  };

  const handleNext = () => {
    if (sessionData && currentQuestionIndex < sessionData.questions.length - 1) {
      navigateToQuestion(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      navigateToQuestion(currentQuestionIndex - 1);
    }
  };

  /** Submit button: in Coach Mode, Ledge may warn first (blanks, time left); a second tap submits. */
  const requestFinish = () => {
    if (isCoachMode && !coach.requestSubmit()) return;
    finishSession();
  };

  const finishSession = async () => {
    if (!sessionData) return;
    recordVisitTime();

    setLoading(true);
    try {
      // Retry any failed saves before finishing
      if (failedSaves.length > 0) {
        const retryResults = await Promise.allSettled(
          failedSaves.map(async (fs) =>
            supabase.functions.invoke('submit-response', {
              headers: await getAuthHeaders(),
              body: {
                session_id: sessionData.session_id,
                question_id: fs.question_id,
                selected: fs.selected,
                time_ms: fs.time_ms,
              },
            })
          )
        );
        const stillFailed = retryResults.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.error));
        if (stillFailed.length > 0) {
          reportError(new Error(`${stillFailed.length} answer(s) failed to save after retry`), { page: 'Simulation', source: 'finishSession-retry' });
          sonnerToast.error(`${stillFailed.length} answer(s) could not be saved. Your score may be affected.`, { duration: 6000 });
        }
      }

      // Validate input before calling edge function
      const validatedInput = validateInput(
        sessionFinishSchema,
        { session_id: sessionData.session_id },
        'Invalid session ID'
      );

      const { data, error } = await supabase.functions.invoke('session-finish', {
        headers: await getAuthHeaders(),
        body: validatedInput
      });

      if (error) throw error;

      // "Where your points are hidden", from this test's own times and answers
      const coachSection = toCoachSection(selectedSection);
      let pointsReport = null;
      if (coachSection) {
        const missedIds = new Set<string>((data.missed_questions || []).map((m: { question_id: string }) => m.question_id));
        const reportQuestions: ReportQuestion[] = sessionData.questions.map((q, i) => ({
          id: q.id,
          number: i + 1,
          difficulty: q.difficulty ?? null,
          timeSec: (timeByQuestion.current[q.id] ?? 0) / 1000,
          answered: !!answers[q.id],
          correct: !!answers[q.id] && !missedIds.has(q.id),
          flagged: flaggedEver.current.has(q.id),
          answeredOnPassTwo: answeredOnPassTwo.current.has(q.id),
        }));
        pointsReport = buildPointsReport(coachSection, reportQuestions, sessionData.time_multiplier);
      }

      // Map snake_case edge fn response → camelCase SimulationSummary expected by results page
      navigate('/simulation-results', { 
        state: { 
          sessionId: sessionData.session_id,
          // Blanks count as wrong, like the ACT: score against every question in the section
          totalQuestions: Math.max(sessionData.questions.length, data.summary.total_questions),
          correctAnswers: data.summary.correct_answers,
          accuracy: sessionData.questions.length > 0
            ? (data.summary.correct_answers / Math.max(sessionData.questions.length, data.summary.total_questions)) * 100
            : data.summary.accuracy,
          blanks: sessionData.questions.filter(q => !answers[q.id]).length,
          questionNumbers: Object.fromEntries(sessionData.questions.map((q, i) => [q.id, i + 1])),
          avgTimeMs: data.summary.avg_time_ms,
          perSkill: data.per_skill,
          missedQuestions: data.missed_questions || [],
          coached: isCoachMode,
          pointsReport,
          coachLog: isCoachMode ? coach.log : [],
        }
      });

    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { page: 'Simulation', source: 'finishSession' });
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit test. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTimeEnd = () => {
    toast({
      title: "Time's Up!",
      description: "The test has been automatically submitted.",
    });
    finishSession();
  };

  const handleFormSelect = (formId: string, section: string, questionCount: number) => {
    setSelectedForm(formId);
    setSelectedSection(section);
    setSelectedQuestionCount(questionCount);
    setState('start-dialog');
  };

  const handleStartTest = (coached: boolean, letter: string | null = null) => {
    setIsCoachMode(coached);
    setGuessLetter(coached ? letter : null);
    setCrossedOut({});
    setCalculatorOpen(false);
    setState('loading');
    startSession(selectedForm, selectedSection, coached);
  };

  const handleBackToForms = () => {
    setState('form-picker');
    setSelectedForm('');
    setSelectedSection('');
    setSelectedQuestionCount(0);
  };

  // Show loading while checking authentication
  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-lg">Loading your test session...</p>
        </div>
      </div>
    );
  }

  if (state === 'form-picker') {
    return <FormPicker onFormSelect={handleFormSelect} highlightPrefix={planForm} />;
  }

  if (state === 'start-dialog') {
    return (
      <SimulationStartDialog
        formId={selectedForm}
        section={selectedSection}
        questionCount={selectedQuestionCount}
        onStart={handleStartTest}
        onBack={handleBackToForms}
      />
    );
  }

  if (state === 'active' && sessionData) {
    // Handle empty questions array - show user-friendly message
    if (sessionData.questions.length === 0) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <Card className="p-8 text-center max-w-md">
            <h2 className="text-xl font-semibold mb-4">No Questions Available</h2>
            <p className="text-muted-foreground mb-6">
              No questions were found for this form and section combination. 
              Please try a different section or contact support.
            </p>
            <Button onClick={() => setState('form-picker')}>
              Choose Another Test
            </Button>
          </Card>
        </div>
      );
    }

    const currentQuestion = sessionData.questions[currentQuestionIndex];
    const isEnglishSection = selectedSection === 'EN';
    const isPassageSection = selectedSection === 'RD' || selectedSection === 'SCI';

    return (
      <div className="min-h-screen bg-background">
        {/* Header with Timer */}
        <div ref={headerRef} className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
          <div className="container mx-auto px-4 py-3">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-4">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowExitDialog(true)}
                >
                  <Home className="h-4 w-4 mr-2" />
                  Exit Test
                </Button>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline">{selectedSection}</Badge>
                  <Badge variant="secondary">{selectedForm}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* Bail + Bank Button - Coached Mode Only */}
                {isCoachMode && (
                  <BailBankButton
                    questionId={currentQuestion.id}
                    currentAnswer={answers[currentQuestion.id]}
                    choices={['A', 'B', 'C', 'D']}
                    guessLetter={guessLetter}
                    isLastQuestion={currentQuestionIndex === sessionData.questions.length - 1}
                    onAutoGuess={handleAnswerSelect}
                    onFlag={(qId) => {
                      if (!flaggedQuestions.has(qId)) {
                        handleToggleFlag(qId);
                      }
                    }}
                    onNext={handleNext}
                    onSubmit={requestFinish}
                  />
                )}
                {/* Calculator - Math only */}
                {selectedSection === 'MATH' && (
                  <Button
                    variant={calculatorOpen ? 'default' : 'outline'}
                    size="sm"
                    aria-pressed={calculatorOpen}
                    onClick={() => {
                      if (!calculatorOpen) coach.markCalculatorOpened();
                      setCalculatorOpen(o => !o);
                    }}
                  >
                    <Calculator className="h-4 w-4 mr-2" />
                    Calculator
                  </Button>
                )}
                {/* Two-Pass Indicator - Coached Mode Only */}
                {isCoachMode && (
                  <TwoPassIndicator
                    currentPass={currentPass}
                    flaggedCount={flaggedCount}
                    totalQuestions={sessionData.questions.length}
                    answeredCount={answeredCount}
                  />
                )}
                <div className="text-sm text-muted-foreground">
                  Question {currentQuestionIndex + 1} of {sessionData.questions.length}
                </div>
              </div>
            </div>
            {/* Ledge: still icon, one fading line (Coach Mode only) */}
            {isCoachMode && (
              <div className="mb-2">
                <LedgeLine line={coach.line} />
              </div>
            )}
            {/* Chunk Timer for Coached Mode, Standard Timer otherwise */}
            {isCoachMode ? (
              <ChunkTimerBar
                timeLeftSec={timeLeft}
                totalTimeSec={sessionData.time_limit_sec}
                currentQuestionIndex={currentQuestionIndex}
                totalQuestions={sessionData.questions.length}
                onTimeEnd={handleTimeEnd}
                isActive={true}
              />
            ) : (
              <TimerBar
                timeLeftSec={timeLeft}
                totalTimeSec={sessionData.time_limit_sec}
                onTimeEnd={handleTimeEnd}
                isActive={true}
              />
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className={`${isEnglishSection || isPassageSection ? '' : 'container mx-auto px-4 py-6'} ${calculatorOpen ? 'sm:pr-[420px]' : ''}`}>
          {isEnglishSection ? (
            <EnglishPassageLayout
              questions={sessionData.questions}
              passages={sessionData.passages}
              currentQuestionIndex={currentQuestionIndex}
              answers={answers}
              onAnswerSelect={handleAnswerSelect}
              onQuestionChange={navigateToQuestion}
              onNext={handleNext}
              onPrevious={handlePrevious}
              onSubmit={requestFinish}
              flaggedQuestions={flaggedQuestions}
              onToggleFlag={handleToggleFlag}
              crossedOut={crossedOut}
              onToggleCrossOut={handleToggleCrossOut}
            />
          ) : isPassageSection ? (
            <PassageLayout
              questions={sessionData.questions}
              passages={sessionData.passages}
              currentQuestionIndex={currentQuestionIndex}
              answers={answers}
              onAnswerSelect={handleAnswerSelect}
              onQuestionChange={navigateToQuestion}
              onNext={handleNext}
              onPrevious={handlePrevious}
              onSubmit={requestFinish}
              flaggedQuestions={flaggedQuestions}
              onToggleFlag={handleToggleFlag}
              crossedOut={crossedOut}
              onToggleCrossOut={handleToggleCrossOut}
            />
          ) : (
            <div className="max-w-4xl mx-auto">
              <QuestionCard
                question={currentQuestion}
                currentIndex={currentQuestionIndex}
                totalQuestions={sessionData.questions.length}
                selectedAnswer={answers[currentQuestion.id]}
                onAnswerSelect={handleAnswerSelect}
                onNext={handleNext}
                onPrevious={handlePrevious}
                onSubmit={requestFinish}
                showCalculatorBadge={selectedSection === 'MATH'}
                isFlagged={flaggedQuestions.has(currentQuestion.id)}
                onToggleFlag={handleToggleFlag}
                crossedOut={crossedOut[currentQuestion.id]}
                onToggleCrossOut={handleToggleCrossOut}
              />
            </div>
          )}
        </div>

        {/* Question Navigation (for Math only - English and passage sections have their own navigation) */}
        {!isPassageSection && !isEnglishSection && (
          <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2">
            <Card className="p-4 bg-background/95 backdrop-blur">
              <div className="flex flex-wrap gap-1 max-w-lg">
                {sessionData.questions.map((q, index) => {
                  const isAnswered = !!answers[q.id];
                  const isCurrent = index === currentQuestionIndex;
                  const isFlagged = flaggedQuestions.has(q.id);
                  
                  return (
                    <Button
                      key={q.id}
                      size="sm"
                      variant={isCurrent ? 'default' : isAnswered ? 'secondary' : 'outline'}
                      className={`h-8 w-8 p-0 text-xs relative ${isFlagged ? 'ring-2 ring-amber-500' : ''}`}
                      onClick={() => navigateToQuestion(index)}
                    >
                      {index + 1}
                      {isFlagged && (
                        <Flag className="h-2.5 w-2.5 absolute -top-1 -right-1 text-amber-500 fill-amber-500" />
                      )}
                    </Button>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {selectedSection === 'MATH' && (
          <TestCalculator open={calculatorOpen} onClose={() => setCalculatorOpen(false)} top={headerHeight} />
        )}

        <AlertDialog open={showExitDialog} onOpenChange={setShowExitDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Exit Test?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to exit? Your progress will be saved and the test will end.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Continue Test</AlertDialogCancel>
              <AlertDialogAction onClick={async () => {
                await finishSession();
                navigate('/');
              }}>
                Exit & Save
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return null;
}