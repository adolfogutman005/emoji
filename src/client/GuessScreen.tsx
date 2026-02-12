import { useState, useEffect, useRef } from 'react';
import { context } from '@devvit/web/client';
import { getRandomCreatedConcept, getRandomRepresentation, submitGuess } from './serverApi';

type Screen = 'main' | 'guess' | 'feedback';
type GuessScreenProps = {
  navigate: (screen: Screen, data?: any) => void;
  concept?: { id: string; answer: string; category: string };
};

export const GuessScreen = ({ navigate, concept: conceptProp }: GuessScreenProps) => {
  const [rep, setRep] = useState<any | null>(null); // <-- will hold random representation
  const [loading, setLoading] = useState(true);     // <-- loading state
  const [concept, setConcept] = useState<
    { id: string; answer: string; category: string } | null
  >(null);
  const [error, setError] = useState<string>('');
  const [userInput, setUserInput] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(60);
  const [submitted, setSubmitted] = useState(false);

  const inputRefs = useRef<HTMLInputElement[]>([]);

 
  const userId =
    (context as { userId?: string }).userId ?? context.username ?? 'anonymous';

  useEffect(() => {
    let cancelled = false;
    const fetchRep = async () => {
      setLoading(true);
      setError('');
      setSubmitted(false);
      setTimeLeft(60);
      setRep(null);
      try {
        const resolvedConcept =
          conceptProp ??
          (() => {
            return null;
          })();

        let nextConcept = resolvedConcept;
        if (!nextConcept) {
          const c = await getRandomCreatedConcept();
          if (cancelled) return;
          if (!c || typeof c.id !== 'string') {
            setConcept(null);
            setError('No concepts available');
            return;
          }
          nextConcept = {
            id: c.id,
            answer: typeof c.answer === 'string' ? c.answer : '',
            category: typeof c.category === 'string' ? c.category : '',
          };
        }

        setConcept(nextConcept);

        const data = await getRandomRepresentation(nextConcept.id);
        if (cancelled) return;
        if (!data || typeof data.answer !== 'string' || !Array.isArray(data.emojis)) {
          setError('No representations available');
          return;
        }

        setRep(data);
        setUserInput(
          data.answer.split('').map((ch: string) => (ch === ' ' ? ' ' : ''))
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void fetchRep();
    return () => {
      cancelled = true;
    };
  }, [conceptProp]);

  // --- Timer ---
  useEffect(() => {
    if (timeLeft <= 0 || submitted) return;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, submitted]);

  // --- Input handling ---
  const answerChars = rep?.answer.split('') || [];

  const handleChange = (index: number, value: string) => {
    if (!/^[A-Za-z]$/.test(value)) return;
    const newInput = [...userInput];
    newInput[index] = value.toUpperCase();
    setUserInput(newInput);

    let nextIndex = index + 1;
    while (nextIndex < newInput.length && answerChars[nextIndex] === ' ') nextIndex++;
    inputRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const newInput = [...userInput];
      newInput[index] = '';
      setUserInput(newInput);
      if (index > 0) inputRefs.current[index - 1]?.focus();
    }
  };

  // --- Submit ---
  const handleSubmit = async () => {
    if (!rep || !concept) return;
    if (typeof rep.repId !== 'string' || rep.repId.length === 0) {
      setError('Invalid representation');
      return;
    }
    setSubmitted(true);

    const guessedWord = userInput.join('');
    const correctAnswer = rep.answer || concept.answer || '';
    const normalizeForCompare = (value: string) =>
      value.replace(/\s+/g, '').toUpperCase();
    const correct =
      normalizeForCompare(guessedWord) === normalizeForCompare(correctAnswer);

    await submitGuess({
      user_id: userId,
      rep_id: rep.repId,
      guessed_word: guessedWord,
    });

    navigate('feedback', {
      correct,
      concept: { id: concept.id, answer: concept.answer, category: concept.category },
      userGuessedWord: guessedWord,
    });
  };

  const allFilled = userInput.every((c, i) => c !== '' || answerChars[i] === ' ');

  if (loading) {
    return (
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center">
        <p className="text-text-muted">Loading…</p>
      </div>
    );
  }

  if (!concept) {
    return (
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center gap-4">
        <p className="text-text">{error || 'No concept available'}</p>
        <button className="btn-back" onClick={() => navigate('main')}>Back</button>
      </div>
    );
  }

  if (!rep) {
    return (
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center gap-4">
        <p className="text-text">{error || 'No representation available'}</p>
        <button className="btn-back" onClick={() => navigate('main')}>Back</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-start min-h-screen p-6 relative bg-page screen-enter">
      <div className="w-full flex justify-between items-center mb-6">
        <span className="text-base font-semibold text-text">{concept.category}</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm text-text-muted tabular-nums">{timeLeft}s</span>
          <button
            className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-all duration-200 ${
              allFilled ? 'bg-accent hover:opacity-90 shadow-md' : 'bg-[var(--color-input-border)] cursor-not-allowed'
            }`}
            onClick={handleSubmit}
            disabled={!allFilled}
          >
            Submit
          </button>
        </div>
      </div>

      <div className="flex justify-center gap-4 mb-8 flex-wrap">
        {rep.emojis.map((e: string, i: number) => (
          <span key={i} className="emoji-display text-[2.5rem]">{e}</span>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap justify-center mb-8">
        {userInput.map((char, i) =>
          answerChars[i] === ' ' ? (
            <div key={i} className="w-4" aria-hidden />
          ) : (
            <input
              key={i}
              type="text"
              maxLength={1}
              value={char}
              ref={(el) => {
                if (el) inputRefs.current[i] = el;
              }}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="input-soft w-11 h-12 text-center text-xl font-medium text-text"
              aria-label={`Letter ${i + 1}`}
            />
          )
        )}
      </div>

      <button className="absolute bottom-6 left-6 btn-back" onClick={() => navigate('main')}>
        Back
      </button>
    </div>
  );
};
