import { useState, useMemo, useEffect, useRef } from 'react';
import { createQuestionTimer } from '@/lib/questionTimer';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { CheckCircle, XCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import type { LegacyQuestion, QuizAnswers } from '@/types';
import { updateMastery } from '@/lib/mastery';
import { supabase } from '@/integrations/supabase/client';
import { seededRandom } from '@/lib/shuffle';
import { logger } from '@/lib/logger';
import { reportError } from '@/lib/errorReporter';
import { MathText } from '@/components/MathText';

interface QuizComponentProps {
  questions: LegacyQuestion[];
  title: string;
  skillCode: string;
  onComplete: (score: number, wrongAnswers: QuizAnswers) => void;
  onBack?: () => void;
  onNeedsPractice?: (skillCode: string, score: number, wrongCount: number) => void;
  /**
   * Server-side grading for questions whose answer key is not on the client.
   * Receives the ORIGINAL (unshuffled) option index; returns the original correct index.
   */
  gradeAnswer?: (questionId: string, originalIdx: number) => Promise<{ correctIdx: number; explanation?: string | null }>;
  /** Called after each graded answer (original indices), e.g. to persist attempts. */
  onAnswerGraded?: (questionId: string, selectedOriginalIdx: number, correctOriginalIdx: number, choiceOrder: number[], timeMs: number) => void;
}

export const QuizComponent = ({
  questions,
  title,
  skillCode,
  onComplete,
  onBack,
  onNeedsPractice,
  gradeAnswer,
  onAnswerGraded,
}: QuizComponentProps) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<number[]>(new Array(questions.length).fill(-1));
  // Server-graded results by question index: correct ORIGINAL index + explanation
  const [graded, setGraded] = useState<Record<number, { correctIdx: number; explanation: string | null }>>({});
  const [everWrong, setEverWrong] = useState<boolean[]>(new Array(questions.length).fill(false));
  const [showResults, setShowResults] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [isFeedbackLock, setIsFeedbackLock] = useState(false); // lock while showing "Correct/Incorrect" on button

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
    };
    void fetchUser();
  }, []);

  // Normalize and shuffle questions
  const shuffledQuestions = useMemo(() => {
    return questions.map((q, idx) => {
      const correctAnswer = q.correctAnswer as string | number;
      let normalizedAnswer: number;

      if (typeof correctAnswer === 'string') {
        normalizedAnswer = correctAnswer.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0);
      } else {
        normalizedAnswer = correctAnswer as number;
      }

      const seed = userId ? `${userId}-${q.id}-${idx}` : `${q.id}-${idx}`;
      const random = seededRandom(seed);
      const choiceOrder = [0, 1, 2, 3];

      for (let i = choiceOrder.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [choiceOrder[i], choiceOrder[j]] = [choiceOrder[j], choiceOrder[i]];
      }

      const shuffledOptions = choiceOrder.map(index => q.options[index]);
      const newCorrectIndex = choiceOrder.indexOf(normalizedAnswer);

      const gradedResult = graded[idx];
      const correctAnswerIdx = gradeAnswer
        ? (gradedResult ? choiceOrder.indexOf(gradedResult.correctIdx) : -1)
        : newCorrectIndex;

      return {
        ...q,
        options: shuffledOptions,
        correctAnswer: correctAnswerIdx,
        originalCorrectAnswer: gradeAnswer ? (gradedResult?.correctIdx ?? -1) : normalizedAnswer,
        explanation: gradeAnswer ? (gradedResult?.explanation ?? q.explanation) : q.explanation,
        choiceOrder,
      };
    });
  }, [questions, userId, graded, gradeAnswer]);

  // Time each question while it is on screen (summed across revisits)
  const questionTimer = useRef(createQuestionTimer());
  useEffect(() => {
    const q = shuffledQuestions[currentQuestion];
    if (q && !showResults && answers[currentQuestion] === -1) questionTimer.current.show(String(q.id));
    else questionTimer.current.pause();
  }, [currentQuestion, showResults, answers, shuffledQuestions]);

  const handleAnswerSelect = async (answerIndex: number) => {
    if (submitted) return;
    // one attempt per question
    if (answers[currentQuestion] !== -1) return;

    const questionIndex = currentQuestion;
    const timeMs = questionTimer.current.elapsed(String(shuffledQuestions[questionIndex].id));
    const newAnswers = [...answers];
    newAnswers[questionIndex] = answerIndex;
    setAnswers(newAnswers);

    const question = shuffledQuestions[questionIndex];
    let correctShuffledIdx = question.correctAnswer;

    if (gradeAnswer) {
      setIsFeedbackLock(true);
      const originalIdx = question.choiceOrder[answerIndex];
      try {
        const result = await gradeAnswer(String(question.id), originalIdx);
        setGraded(prev => ({ ...prev, [questionIndex]: { correctIdx: result.correctIdx, explanation: result.explanation ?? null } }));
        correctShuffledIdx = question.choiceOrder.indexOf(result.correctIdx);
        onAnswerGraded?.(String(question.id), originalIdx, result.correctIdx, question.choiceOrder, timeMs);
      } catch (error) {
        reportError(error instanceof Error ? error : new Error(String(error)), { component: 'QuizComponent', source: 'grade' });
        correctShuffledIdx = -1;
      }
    }

    const isCorrect = answerIndex === correctShuffledIdx;

    if (!isCorrect) {
      setEverWrong(prev => {
        const next = [...prev];
        next[questionIndex] = true;
        return next;
      });
    }

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    setIsFeedbackLock(true);

    const isLastQuestion = questionIndex === shuffledQuestions.length - 1;

    if (!isLastQuestion) {
      // mid-quiz: show feedback text on Next button for 2s, then clear and re-enable Next
      setTimeout(() => {
        setIsFeedbackLock(false);
        setFeedback(null);
      }, 2000);
    } else {
      // last question: keep feedback visible, but unlock Submit after 2s
      setTimeout(() => {
        setIsFeedbackLock(false);
        // keep feedback so user still sees Correct/Incorrect
      }, 2000);
    }
  };

  const handleNext = () => {
    if (currentQuestion < shuffledQuestions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      // clear any leftover feedback for new question
      setFeedback(null);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
      // feedback for that previous question doesn't matter for UX; clear it
      setFeedback(null);
    }
  };

  const handleSubmit = async () => {
    setSubmitted(true);
    setShowResults(true);

    // first-try correctness for scoring
    const firstTryCorrectCount = shuffledQuestions.reduce((acc, question, index) => {
      const userAnswer = answers[index];
      const isCorrectNow = userAnswer === question.correctAnswer;
      const wasEverWrong = everWrong[index];
      const isCorrectOnFirstTry = isCorrectNow && !wasEverWrong;
      return acc + (isCorrectOnFirstTry ? 1 : 0);
    }, 0);

    const score = Math.round((firstTryCorrectCount / shuffledQuestions.length) * 100);

    const wrongAnswers = shuffledQuestions
      .map((question, index) => ({
        questionId: question.id,
        question,
        userAnswer: answers[index],
      }))
      .filter((_item, index) => answers[index] !== shuffledQuestions[index].correctAnswer);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const masteryResults = shuffledQuestions.map((question, index) => {
          const userAnswer = answers[index];
          const isCorrectNow = userAnswer === question.correctAnswer;
          const wasEverWrong = everWrong[index];
          const isCorrectOnFirstTry = isCorrectNow && !wasEverWrong;

          return {
            skillId: skillCode,
            correct: isCorrectOnFirstTry,
            timeMs: 30000, // placeholder
          };
        });

        logger.debug('Mastery results:', { length: masteryResults.length, results: masteryResults });

        for (const result of masteryResults) {
          await updateMastery(
            user.id,
            result.skillId,
            result.correct,
            result.timeMs,
          );
        }
      }
    } catch (error) {
      reportError(error instanceof Error ? error : new Error(String(error)), { component: 'QuizComponent' });
    }

    const masteryThreshold = 80;
    const needsMorePractice = score < masteryThreshold;

    if (needsMorePractice && onNeedsPractice && skillCode) {
      onNeedsPractice(skillCode, score, wrongAnswers.length);
    }

    onComplete(score, wrongAnswers);
  };

  const currentQ = shuffledQuestions[currentQuestion];
  const progress = ((currentQuestion + 1) / shuffledQuestions.length) * 100;
  const allAnswered = answers.every(answer => answer !== -1);
  const isLastQuestion = currentQuestion === shuffledQuestions.length - 1;

  if (showResults) {
    const firstTryCorrectCount = shuffledQuestions.reduce((acc, question, index) => {
      const userAnswer = answers[index];
      const isCorrectNow = userAnswer === question.correctAnswer;
      const wasEverWrong = everWrong[index];
      const isCorrectOnFirstTry = isCorrectNow && !wasEverWrong;
      return acc + (isCorrectOnFirstTry ? 1 : 0);
    }, 0);

    const score = Math.round((firstTryCorrectCount / shuffledQuestions.length) * 100);

    return (
      <div className="space-y-6">
        <Card className="p-8 text-center shadow-medium">
          <div className="space-y-4">
            <div className="mx-auto w-16 h-16 bg-gradient-success rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-success-foreground" />
            </div>
            <h2 className="text-2xl font-bold">Quiz Complete!</h2>
            <div className="text-3xl font-bold text-primary">{score}%</div>
            <p className="text-muted-foreground">
              You got {firstTryCorrectCount} out of {shuffledQuestions.length} questions correct on your first try
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          <h3 className="font-semibold text-lg">Answer Review</h3>
          {shuffledQuestions.map((question, index) => {
            const userAnswer = answers[index];
            const isCorrect = userAnswer === question.correctAnswer;

            return (
              <Card
                key={question.id}
                className={`p-4 shadow-soft ${
                  isCorrect ? 'border-success/50' : 'border-destructive/50'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {isCorrect ? (
                      <CheckCircle className="w-5 h-5 text-success mt-1 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-destructive mt-1 flex-shrink-0" />
                    )}
                    <div className="flex-1">
                      <p className="font-medium"><MathText text={question.question} /></p>
                      <div className="mt-2 space-y-1">
                        <p className="text-sm">
                          <span className="font-medium">Your answer:</span>{' '}
                          {userAnswer >= 0 ? question.options[userAnswer] : 'No answer'}
                        </p>
                        {!isCorrect && question.correctAnswer >= 0 && (
                          <p className="text-sm">
                            <span className="font-medium">Correct answer:</span>{' '}
                            {question.options[question.correctAnswer]}
                          </p>
                        )}
                        {question.explanation && (
                          <p className="text-sm text-muted-foreground mt-2">
                            <span className="font-medium">Explanation:</span> <MathText text={question.explanation} />
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {onBack && (
          <Button onClick={onBack} variant="outline" className="w-full">
            Back to Lesson
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {currentQuestion + 1} of {shuffledQuestions.length}
            </span>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Question */}
      <Card className="p-6 shadow-medium">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded">
                Question {currentQuestion + 1}
              </span>
              <span
                className={`px-2 py-1 text-xs font-medium rounded ${
                  currentQ.difficulty === 'easy'
                    ? 'bg-success/10 text-success'
                    : currentQ.difficulty === 'medium'
                    ? 'bg-warning/10 text-warning'
                    : 'bg-destructive/10 text-destructive'
                }`}
              >
                {currentQ.difficulty}
              </span>
            </div>
            <h3 className="text-lg font-semibold">{currentQ.question}</h3>
          </div>

          {/* Inline feedback */}
          {feedback && (
            <div className="text-sm font-semibold">
              {feedback === 'correct' ? 'Correct' : 'Incorrect'}
            </div>
          )}

          {/* Answer Options */}
          <div className="space-y-3">
            {currentQ.options.map((option, index) => (
              <Button
                key={index}
                variant="outline"
                className={`w-full justify-start text-left whitespace-normal min-h-12 h-auto py-3 border-white/10 hover:border-primary hover:bg-primary/10 ${
                  answers[currentQuestion] === index ? 'border-primary bg-primary/10' : ''
                }`}
                onClick={() => handleAnswerSelect(index)}
                disabled={
                  submitted ||
                  answers[currentQuestion] !== -1 || // already answered
                  isFeedbackLock // while showing "Correct/Incorrect" on button
                }
              >
                <span className="mr-3 flex-shrink-0 w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-bold">
                  {String.fromCharCode(65 + index)}
                </span>
                <span className="flex-1 break-words"><MathText text={option} /></span>
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentQuestion === 0 || isFeedbackLock}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Previous
        </Button>

        <div className="flex gap-2">
          {!isLastQuestion ? (
            <Button
              onClick={handleNext}
              disabled={
                answers[currentQuestion] === -1 || // must answer first
                isFeedbackLock // while showing Correct/Incorrect
              }
            >
              {isFeedbackLock && feedback
                ? feedback === 'correct'
                  ? 'Correct'
                  : 'Incorrect'
                : 'Next'}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!allAnswered || isFeedbackLock}
              variant="success"
            >
              Submit Quiz
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
