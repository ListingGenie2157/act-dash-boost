import { Button } from '@/components/ui/button';
import { Zap } from 'lucide-react';

interface BailBankButtonProps {
  questionId: string;
  currentAnswer: string | undefined;
  choices: string[];
  /** Letter of the day: the guess for any question the student bails on. */
  guessLetter?: string | null;
  isLastQuestion: boolean;
  onAutoGuess: (questionId: string, answer: string) => void;
  onFlag: (questionId: string) => void;
  onNext: () => void;
  onSubmit: () => void;
}

export function BailBankButton({
  questionId,
  currentAnswer,
  choices,
  guessLetter,
  isLastQuestion,
  onAutoGuess,
  onFlag,
  onNext,
  onSubmit,
}: BailBankButtonProps) {
  const handleBailBank = () => {
    // 1. Auto-guess if no answer selected
    if (!currentAnswer && choices.length > 0) {
      const guess = guessLetter && choices.includes(guessLetter)
        ? guessLetter
        : choices[Math.floor(Math.random() * choices.length)];
      onAutoGuess(questionId, guess);
    }

    // 2. Flag the question for review
    onFlag(questionId);

    // 3. Move to next question (or submit if last)
    if (isLastQuestion) {
      onSubmit();
    } else {
      onNext();
    }
  };

  return (
    <Button
      onClick={handleBailBank}
      variant="default"
      size="lg"
      className="gap-2 bg-navy text-white shadow-none hover:bg-navy-2"
    >
      <Zap className="h-5 w-5" />
      Bail + Bank
    </Button>
  );
}
