import './index.css';

import { context } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type {
  Concept,
  CreateRepresentationResponse,
  GuessResponse,
  LeaderboardEntry,
  RandomConceptResponse,
} from '../shared/api';
import { CreateScreen } from './CreateScreen';
import { GuessScreen } from './GuessScreen';
import { Leaderboard } from './Leaderboard';
type Screen = 'home' | 'create' | 'guess' | 'leaderboard';

export const App = () => {
  const [screen, setScreen] = useState<Screen>('home');
  const [concept, setConcept] = useState<Concept | null>(null);
  const [repId, setRepId] = useState<string | null>(null);
  const [emojis, setEmojis] = useState<string[]>([]);
  const [guessResult, setGuessResult] = useState<GuessResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingConcept, setLoadingConcept] = useState(false);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const userId =
    (context as { userId?: string }).userId ??
    context.username ??
    'anonymous';

  const loadRandomConcept = async () => {
    setLoadingConcept(true);
    try {
      const res = await fetch('/api/concept/random');
      if (!res.ok) return;
      const data = (await res.json()) as RandomConceptResponse;
      setConcept(data);
    } finally {
      setLoadingConcept(false);
    }
  };

  useEffect(() => {
    void loadRandomConcept();
  }, []);

  const loadLeaderboard = async () => {
    setLoadingLeaderboard(true);
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) return;
      const data = (await res.json()) as { entries: LeaderboardEntry[] };
      setLeaderboard(data.entries);
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  const handleCreate = async (emojiInputs: string[]) => {
    if (!concept) return;

    const res = await fetch('/api/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conceptId: concept.id,
        userId,
        emojis: emojiInputs,
      }),
    });

    if (!res.ok) {
      return;
    }

    const data = (await res.json()) as CreateRepresentationResponse;
    setRepId(data.repId);
    setEmojis(emojiInputs);
    setGuessResult(null);
    setScreen('guess');
  };

  const handleGuess = async (guess: string) => {
    if (!repId) return;

    const res = await fetch('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repId,
        userId,
        guess,
      }),
    });

    if (!res.ok) {
      return;
    }

    const data = (await res.json()) as GuessResponse;
    setGuessResult(data);
  };

  const showLeaderboard = () => {
    void loadLeaderboard();
    setScreen('leaderboard');
  };

  const showHome = () => {
    setScreen('home');
  };

  const showCreate = () => {
    if (!concept) {
      void loadRandomConcept();
    }
    setScreen('create');
  };

  return (
    <div className="flex flex-col min-h-screen bg-white text-gray-900">
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <div className="text-sm">
          <div className="font-semibold">Emoji Guess</div>
          <div className="text-xs text-gray-500">
            {userId ? `Signed in as ${userId}` : ''}
          </div>
        </div>
        <nav className="flex gap-2 text-xs">
          <button
            className="px-2 py-1 rounded border border-gray-200"
            onClick={showHome}
          >
            Home
          </button>
          <button
            className="px-2 py-1 rounded border border-gray-200"
            onClick={showCreate}
          >
            Create
          </button>
          <button
            className="px-2 py-1 rounded border border-gray-200"
            onClick={() => setScreen('guess')}
            disabled={!repId}
          >
            Guess
          </button>
          <button
            className="px-2 py-1 rounded border border-gray-200"
            onClick={showLeaderboard}
          >
            Top guessers
          </button>
        </nav>
      </header>

      <main className="flex-1 px-4 py-3 text-sm">
        {screen === 'home' && (
          <div className="flex flex-col gap-3">
            <div className="text-xs text-gray-500">Random concept</div>
            <div className="rounded-lg border border-gray-200 p-3">
              {loadingConcept && <div>Loading concept…</div>}
              {!loadingConcept && concept && (
                <>
                  <div className="text-xs text-gray-500 mb-1">Category</div>
                  <div className="text-lg font-semibold">{concept.category}</div>
                </>
              )}
            </div>
            <button
              className="mt-2 inline-flex items-center justify-center rounded-md bg-[#d93900] px-4 py-2 text-sm font-medium text-white"
              onClick={showCreate}
            >
              Create emoji clue
            </button>
          </div>
        )}

        {screen === 'create' && concept && (
          <CreateScreen
            concept={concept}
            onCreate={handleCreate}
            loading={false}
          />
        )}

        {screen === 'guess' && repId && (
          <GuessScreen
            emojis={emojis}
            onGuess={handleGuess}
            result={guessResult}
          />
        )}

        {screen === 'leaderboard' && (
          <Leaderboard entries={leaderboard} loading={loadingLeaderboard} />
        )}
      </main>
    </div>
  );
};

