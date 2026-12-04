import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Clock, Award } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  getEnhancedLesson, 
  type EnhancedLesson,
  parseConceptRules,
  parseGuidedPractice,
  parseCommonTraps,
  parseIndependentPractice
} from '@/lib/lessons';
import { useSkillMastery } from '@/hooks/useMastery';
import { MasteryBadge } from '@/components/MasteryBadge';
import { MasteryProgressBar } from '@/components/MasteryProgressBar';
import { sanitizeHTML } from '@/lib/sanitize';
import { RuleCard } from '@/components/lesson/RuleCard';
import { GuidedExampleCard } from '@/components/lesson/GuidedExampleCard';
import { CommonTrapsAlert } from '@/components/lesson/CommonTrapsAlert';
import { IndependentPracticeCard } from '@/components/lesson/IndependentPracticeCard';
import { QuizComponent } from '@/components/QuizComponent';
import { AlertCircle, Target, FlaskConical } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { PeriodicTable } from '@/components/lesson/PeriodicTable';
import { YouTubeEmbed, extractYouTubeId } from '@/components/lesson/YouTubeEmbed';
import { TutorTrigger } from '@/components/tutor/TutorTrigger';
import { mapToTutorSubject } from '@/lib/tutorSubjectMapper';
import { logger } from '@/lib/logger';
import { reportError } from '@/lib/errorReporter';
import { supabase } from '@/integrations/supabase/client';
import { completeTask } from '@/lib/supabase-client';
import { getRandomBankQuestions, gradeBankAnswer, recordBankAttempt, subjectFromSkillCode, toLegacyQuestions } from '@/lib/bank';
import type { LegacyQuestion } from '@/types';

/** Checkpoint quiz size, and the minimum bank size before falling back to the lesson's fixed quiz */
const CHECKPOINT_SIZE = 10;
const MIN_BANK_QUESTIONS = 5;

export default function EnhancedLessonViewer() {
  const { topic } = useParams<{ topic?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState<EnhancedLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState('learn');
  const [showPracticeQuiz, setShowPracticeQuiz] = useState(false);
  const [practiceQuestions, setPracticeQuestions] = useState<LegacyQuestion[]>([]);
  // Random checkpoint quiz drawn from the question bank (null = still loading)
  const [checkpointQuestions, setCheckpointQuestions] = useState<LegacyQuestion[] | null>(null);
  const [quizRound, setQuizRound] = useState(0);
  const [needsMorePractice, setNeedsMorePractice] = useState(false);
  const [lastScore, setLastScore] = useState<number>(0);

  const { data: mastery } = useSkillMastery(topic);
  const { toast } = useToast();

  // Determine back link based on where user came from
  const date = searchParams.get('date');
  const backLink = date ? '/plan' : '/lessons';
  const backText = date ? 'Back to Plan' : 'Back to Lessons';

  const parsedRules = useMemo(() => {
    try {
      return lesson?.concept_explanation ? parseConceptRules(lesson.concept_explanation) : [];
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'parseConceptRules' });
      return [];
    }
  }, [lesson?.concept_explanation]);

  const parsedExamples = useMemo(() => {
    try {
      return lesson?.guided_practice ? parseGuidedPractice(lesson.guided_practice) : [];
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'parseGuidedPractice' });
      return [];
    }
  }, [lesson?.guided_practice]);

  const parsedTraps = useMemo(() => {
    try {
      return lesson?.common_traps ? parseCommonTraps(lesson.common_traps) : [];
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'parseCommonTraps' });
      return [];
    }
  }, [lesson?.common_traps]);

  const parsedIndependentPractice = useMemo(() => {
    try {
      return lesson?.independent_practice 
        ? parseIndependentPractice(lesson.independent_practice, lesson.independent_practice_answers || null)
        : [];
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'parseIndependentPractice' });
      return [];
    }
  }, [lesson?.independent_practice, lesson?.independent_practice_answers]);

  useEffect(() => {
    const fetchLesson = async () => {
      setLoading(true);
      setError(null);
      try {
        const code = topic ?? '';
        logger.debug('Fetching lesson for skill code:', code);
        const { data, error: fetchError } = await getEnhancedLesson(code);
        logger.debug('Lesson fetch result:', { data, fetchError });
        
        if (fetchError) {
          setError(fetchError.message || 'Failed to load lesson');
          setLesson(null);
        } else if (!data) {
          setError('Lesson content not found');
          setLesson(null);
        } else {
          setLesson(data);
        }
      } catch (err: unknown) {
        reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'fetchLesson' });
        const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
        setError(errorMessage);
        setLesson(null);
      } finally {
        setLoading(false);
      }
    };
    void fetchLesson();
  }, [topic]);

  // Draw a fresh random checkpoint quiz from the bank for this skill (new set on every round)
  useEffect(() => {
    if (!topic) return;
    let cancelled = false;
    setCheckpointQuestions(null);
    getRandomBankQuestions(topic.toUpperCase(), CHECKPOINT_SIZE)
      .then(qs => { if (!cancelled) setCheckpointQuestions(toLegacyQuestions(qs)); })
      .catch(err => {
        reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'checkpointBank' });
        if (!cancelled) setCheckpointQuestions([]);
      });
    return () => { cancelled = true; };
  }, [topic, quizRound]);

  const useBankCheckpoint = (checkpointQuestions?.length ?? 0) >= MIN_BANK_QUESTIONS;
  const fixedCheckpointQuestions = useMemo<LegacyQuestion[]>(
    () => (lesson?.checkpoint_quiz_questions ?? []).map(q => {
      const answer = q.correctAnswer as unknown;
      return {
        ...q,
        correctAnswer: typeof answer === 'string'
          ? answer.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0)
          : q.correctAnswer,
      } as LegacyQuestion;
    }),
    [lesson?.checkpoint_quiz_questions]
  );

  // Opened from the study plan: finishing the checkpoint quiz checks the lesson off
  const planTaskId = searchParams.get('taskId');
  const completePlanTask = async (scorePercent: number) => {
    if (!planTaskId) return;
    try {
      await completeTask(supabase, { taskId: planTaskId, correctCount: scorePercent, totalCount: 100, medianTimeMs: 0 });
    } catch (err) {
      reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'completePlanTask' });
    }
  };

  // Save each graded bank answer with its time (feeds skill buckets in the study plan)
  const saveBankAnswer = (questionList: LegacyQuestion[]) =>
    (questionId: string, selectedIdx: number, correctIdx: number, choiceOrder: number[], timeMs: number) => {
      void (async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session?.user) return;
          await recordBankAttempt({
            userId: session.user.id,
            questionId,
            skillCode: topic || '',
            questionOrd: questionList.findIndex(q => String(q.id) === questionId) + 1,
            choiceOrder,
            selectedIdx,
            correctIdx,
            timeMs,
          });
        } catch (err) {
          reportError(err instanceof Error ? err : new Error(String(err)), { page: 'EnhancedLessonViewer', source: 'saveBankAnswer' });
        }
      })();
    };

  const handleNeedsPractice = async (_skillCode: string, score: number, wrongCount: number) => {
    setLastScore(score);
    setNeedsMorePractice(true);
    
    toast({
      title: 'Keep Practicing!',
      description: `Score: ${score}%. Let's practice ${wrongCount} more questions to master this skill.`,
    });
  };
  
  const handlePracticeMore = async () => {
    try {
      const questions = await getRandomBankQuestions((topic || '').toUpperCase(), 10);
      if (questions.length === 0) throw new Error('No bank questions for this skill');
      setPracticeQuestions(toLegacyQuestions(questions));
      setShowPracticeQuiz(true);
      setNeedsMorePractice(false);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load practice questions',
        variant: 'destructive',
      });
    }
  };
  
  const handlePracticeComplete = (score: number) => {
    setShowPracticeQuiz(false);
    
    if (score >= 80) {
      toast({
        title: 'Mastery Achieved! 🎉',
        description: `Great job! You scored ${score}% and mastered this skill.`,
        action: (
          <Button 
            size="sm" 
            onClick={() => {
              // Navigate to the correct drill route pattern: /drill/:subject/setup
              const subject = subjectFromSkillCode(topic || '') ?? 'Math';
              navigate(`/drill/${subject}/setup?skill=${topic}&mode=learned`);
            }}
          >
            Practice More
          </Button>
        ),
      });
      setNeedsMorePractice(false);
    } else {
      setNeedsMorePractice(true);
      toast({
        title: 'Keep Going!',
        description: `Score: ${score}%. Try a few more questions.`,
      });
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3" />
          <div className="h-4 bg-muted rounded w-1/2" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Error Loading Lesson</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to={backLink}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {backText}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="container mx-auto p-6 max-w-3xl">
        <Button variant="outline" size="default" asChild className="mb-6">
          <Link to={backLink}>
            <ArrowLeft className="h-5 w-5 mr-2" />
            {backText}
          </Link>
        </Button>
        
        <Card className="border-warning bg-warning/5">
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 rounded-lg bg-warning/20">
                <BookOpen className="h-6 w-6 text-warning" />
              </div>
              <div>
                <CardTitle>Lesson Content Coming Soon</CardTitle>
                <CardDescription className="mt-1">
                  Detailed lesson content for this skill is being prepared.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              While we're working on comprehensive lesson content, you can still practice this skill through:
            </p>
            <div className="grid gap-3">
              <Link to="/drills">
                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-2 hover:border-primary">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-secondary/10">
                      <Clock className="h-5 w-5 text-contour" />
                    </div>
                    <div>
                      <p className="font-medium">Practice with Timed Drills</p>
                      <p className="text-xs text-muted-foreground">Build speed and accuracy</p>
                    </div>
                  </div>
                </Card>
              </Link>
              <Link to="/lessons">
                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-2 hover:border-primary">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <BookOpen className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Browse Other Lessons</p>
                      <p className="text-xs text-muted-foreground">Explore available content</p>
                    </div>
                  </div>
                </Card>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      <div className="mb-6">
        <Button variant="outline" size="default" asChild className="mb-6">
          <Link to={backLink}>
            <ArrowLeft className="h-5 w-5 mr-2" />
            {backText}
          </Link>
        </Button>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="secondary">{lesson.subject}</Badge>
              {lesson.section && lesson.section.toLowerCase() !== String(lesson.subject).toLowerCase() && (
                <Badge variant="outline">{lesson.section}</Badge>
              )}
            </div>
            <h1 className="text-3xl font-bold mb-2">{lesson.skill_name}</h1>
          </div>

          {mastery && mastery.total > 0 && (
            <div className="flex-shrink-0">
              <MasteryBadge 
                level={mastery.level}
                accuracy={mastery.accuracy}
                total={mastery.total}
                size="lg"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 mt-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            ~{lesson.estimatedMinutes} minutes
          </div>
          <div className="flex items-center gap-1">
            <Award className="h-4 w-4" />
            {lesson.difficulty}
          </div>
        </div>

        {mastery && mastery.total > 0 && (
          <div className="mt-4">
            <MasteryProgressBar 
              accuracy={mastery.accuracy}
              level={mastery.level}
              total={mastery.total}
            />
          </div>
        )}
      </div>

      <Separator className="my-6" />

      <Tabs value={currentTab} onValueChange={setCurrentTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="learn">
            <BookOpen className="h-4 w-4 mr-2" />
            Learn
          </TabsTrigger>
          <TabsTrigger value="practice">Practice</TabsTrigger>
          <TabsTrigger value="test">Test Yourself</TabsTrigger>
          <TabsTrigger value="resources">
            <FlaskConical className="h-4 w-4 mr-2" />
            Resources
          </TabsTrigger>
        </TabsList>

        <TabsContent value="learn" className="space-y-6 mt-6">
          <TutorTrigger
            subject={mapToTutorSubject(lesson.subject)}
            topic={lesson.skill_code}
            mode="practice"
            variant="floating"
          />
          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: sanitizeHTML(lesson.overview) }} />
            </CardContent>
          </Card>

          {parsedRules.length > 0 ? (
            <>
              <h2 className="text-xl font-semibold">Key Rules</h2>
              {parsedRules.map((rule) => (
                <RuleCard key={rule.number} number={rule.number} title={rule.title} content={rule.content} />
              ))}
            </>
          ) : lesson.concept_explanation && (
            <Card>
              <CardHeader>
                <CardTitle>Concept Explanation</CardTitle>
              </CardHeader>
              <CardContent>
                <div 
                  className="prose prose-sm max-w-none dark:prose-invert" 
                  dangerouslySetInnerHTML={{ __html: sanitizeHTML(lesson.concept_explanation) }} 
                />
              </CardContent>
            </Card>
          )}

          {parsedExamples.length > 0 && (
            <>
              <h2 className="text-xl font-semibold mt-8">Guided Examples</h2>
              {parsedExamples.map((example) => (
                <GuidedExampleCard key={example.number} number={example.number} content={example.content} />
              ))}
            </>
          )}
        </TabsContent>

        <TabsContent value="practice" className="space-y-6 mt-6">
          <TutorTrigger
            subject={mapToTutorSubject(lesson.subject)}
            topic={lesson.skill_code}
            mode="practice"
            variant="floating"
          />
          {lesson.common_traps && <CommonTrapsAlert traps={parsedTraps} />}

          {parsedIndependentPractice.length > 0 ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Practice Questions</CardTitle>
                  <CardDescription>Try these on your own. Click to reveal answers.</CardDescription>
                </CardHeader>
              </Card>
              {parsedIndependentPractice.map((q) => (
                <IndependentPracticeCard key={q.number} number={q.number} question={q.question} answer={q.answer} />
              ))}
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Practice questions coming soon!</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="test" className="space-y-6 mt-6">
          {showPracticeQuiz ? (
            <Card>
              <CardHeader>
                <CardTitle>Practice: {lesson?.skill_name}</CardTitle>
                <CardDescription>Additional practice questions to master this skill</CardDescription>
              </CardHeader>
              <CardContent>
                <QuizComponent
                  gradeAnswer={(id) => gradeBankAnswer(id)}
                  onAnswerGraded={saveBankAnswer(practiceQuestions)}
                  questions={practiceQuestions}
                  title={`Practice: ${lesson?.skill_name}`}
                  skillCode={topic || ''}
                  onComplete={handlePracticeComplete}
                  onBack={() => setShowPracticeQuiz(false)}
                />
              </CardContent>
            </Card>
          ) : checkpointQuestions === null ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">Loading quiz…</CardContent>
            </Card>
          ) : useBankCheckpoint || fixedCheckpointQuestions.length > 0 ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Checkpoint Quiz</CardTitle>
                  <CardDescription>Test your mastery</CardDescription>
                </CardHeader>
                <CardContent>
                  <QuizComponent
                    key={`checkpoint-${quizRound}`}
                    questions={useBankCheckpoint ? (checkpointQuestions ?? []) : fixedCheckpointQuestions}
                    gradeAnswer={useBankCheckpoint ? (id) => gradeBankAnswer(id) : undefined}
                    onAnswerGraded={useBankCheckpoint ? saveBankAnswer(checkpointQuestions ?? []) : undefined}
                    title="Checkpoint Quiz"
                    skillCode={topic || ''}
                    onComplete={(score) => { setLastScore(score); void completePlanTask(score); }}
                    onNeedsPractice={handleNeedsPractice}
                  />
                  {useBankCheckpoint && (
                    <Button variant="ghost" className="w-full mt-4" onClick={() => setQuizRound(r => r + 1)}>
                      Take a new set of questions
                    </Button>
                  )}
                </CardContent>
              </Card>
              
              {needsMorePractice && (
                <Card className="border-warning">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-3">
                      <AlertCircle className="h-6 w-6 text-warning" />
                      <div>
                        <h4 className="font-semibold">Practice More to Master This Skill</h4>
                        <p className="text-sm text-muted-foreground">
                          You scored {lastScore}%. Complete additional practice to reach mastery (80%+).
                        </p>
                      </div>
                    </div>
                    <Button onClick={handlePracticeMore} className="w-full" variant="outline">
                      <Target className="h-4 w-4 mr-2" />
                      Practice More Questions
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : null}

          {lesson.recap && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader>
                <CardTitle>Lesson Recap</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: sanitizeHTML(lesson.recap) }} />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="resources" className="space-y-6 mt-6">
          <PeriodicTable />
          
          {/* Example of how to embed YouTube videos in lesson content */}
          {lesson.overview.includes('youtube.com') || lesson.overview.includes('youtu.be') ? (
            <Card>
              <CardHeader>
                <CardTitle>Video Resources</CardTitle>
                <CardDescription>Supplementary video content for this lesson</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {(() => {
                  const urlPattern = /(https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+)/g;
                  const matches = lesson.overview.match(urlPattern) || [];
                  return matches.map((url, idx) => {
                    const videoId = extractYouTubeId(url);
                    return videoId ? (
                      <YouTubeEmbed key={idx} videoId={videoId} title={`Video ${idx + 1}`} />
                    ) : null;
                  });
                })()}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Additional Resources</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <BookOpen className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Practice Problems</p>
                  <p className="text-muted-foreground text-xs">Work through the practice tab for hands-on experience</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Target className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Checkpoint Quiz</p>
                  <p className="text-muted-foreground text-xs">Test your understanding in the Test Yourself tab</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
