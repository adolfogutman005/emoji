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
      <div className="min-h-screen p-6 flex items-center justify-center bg-page">
        <p className="text-muted">Loading...</p>
      </div>
    );
  }

  if (!concept) {
    return (
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center gap-4">
        <p className="text-fg">{error || 'No concept available'}</p>
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
    );
  }

  if (!rep) {
    return (
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center gap-4">
        <p className="text-fg">{error || 'No representation available'}</p>
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-start min-h-screen p-6 relative bg-page">
      <div className="w-full flex justify-between items-center mb-6">
        <div className="text-lg font-semibold text-fg">{concept.category}</div>
        <div className="flex items-center gap-3">
          <div className="font-mono text-muted text-sm tabular-nums">{timeLeft}s</div>
          <button
            className={`px-4 py-2 rounded-xl font-medium text-white transition-all ${
              allFilled
                ? 'bg-success hover:bg-success-hover shadow-sm'
                : 'bg-border text-muted cursor-not-allowed'
            }`}
            onClick={handleSubmit}
            disabled={!allFilled}
          >
            Submit
          </button>
        </div>
      </div>

      <div className="flex justify-center gap-4 text-5xl mb-10 [font-size:2.5rem]">
        {rep.emojis.map((e: string, i: number) => (
          <span key={i} className="select-none">{e}</span>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap justify-center">
        {userInput.map((char, i) =>
          answerChars[i] === ' ' ? (
            <div key={i} className="w-4" />
          ) : (
            <input
              key={i}
              type="text"
              maxLength={1}
              value={char}
              ref={(el) => {
                if (el) {
                  inputRefs.current[i] = el;
                }
              }}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="input-field w-11 h-14 text-center text-xl font-semibold"
            />
          )
        )}
      </div>

      <button
        className="absolute bottom-6 left-6 px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
        onClick={() => navigate('main')}
      >
        Back
      </button>
    </div>
  );
};
