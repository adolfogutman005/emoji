// src/client/game.tsx
import './index.css';
import { StrictMode, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { context } from '@devvit/web/client';
import { GuessScreen } from './GuessScreen';
import { FeedbackScreen } from './FeedbackScreen'; 
import { CreateScreen } from './CreateScreen';
import { getConceptByPostId, getConceptStats } from './serverApi';
// Define all screen names
type Screen = 'main' | 'guess' | 'create' | 'categories' | 'leaderboard' | 'discovered' | 'feedback';

// --- Main Menu Component ---
type MainMenuProps = {
  navigate: (screen: Screen) => void;
};

type Concept = {
  id: string;
  answer: string;
  category: string;
};

const MainMenu = ({ navigate }: MainMenuProps) => (
  <div className="flex flex-col items-center justify-center min-h-screen gap-6 p-4">
    {/* Title */}
    <h1 className="text-3xl font-bold text-gray-900">The Emoji Academia</h1>

    {/* Big buttons */}
    <div className="flex flex-col gap-4 w-full max-w-xs">
      <button
        className="w-full py-4 text-lg font-semibold bg-[#d93900] text-white rounded-lg hover:bg-red-700 transition-colors"
        onClick={() => navigate('guess')}
      >
        Guess
      </button>
      <button
        className="w-full py-4 text-lg font-semibold bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
        onClick={() => navigate('create')}
      >
        Create
      </button>
    </div>

    {/* Smaller buttons */}
    <div className="flex flex-col gap-2 w-full max-w-xs mt-6">
      <button
        className="w-full py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
        onClick={() => navigate('categories')}
      >
        Categories
      </button>
      <button
        className="w-full py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
        onClick={() => navigate('leaderboard')}
      >
        Leaderboard
      </button>
      <button
        className="w-full py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
        onClick={() => navigate('discovered')}
      >
        Discovered
      </button>
    </div>
  </div>
);

type PostHomeProps = {
  navigate: (screen: Screen) => void;
  concept: Concept;
};

const PostHome = ({ navigate, concept }: PostHomeProps) => {
  const [statsText, setStatsText] = useState<string>('Loading stats...');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const data = await getConceptStats(concept.id);
      if (cancelled) return;
      if (data && typeof data.percentCorrect === 'number') {
        const guesses =
          typeof data.totalGuesses === 'number' ? data.totalGuesses : 0;
        setStatsText(`${data.percentCorrect}% have answered correctly (${guesses} guesses)`);
      } else {
        setStatsText('No stats yet');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [concept.id]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 p-4">
      <h1 className="text-4xl font-bold text-gray-900 text-center">
        {concept.category}
      </h1>
      <div className="text-gray-600 text-center">{statsText}</div>

      <div className="flex flex-col gap-4 w-full max-w-xs">
        <button
          className="w-full py-4 text-lg font-semibold bg-[#d93900] text-white rounded-lg hover:bg-red-700 transition-colors"
          onClick={() => navigate('guess')}
        >
          Guess
        </button>
        <button
          className="w-full py-4 text-lg font-semibold bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          onClick={() => navigate('create')}
        >
          Create
        </button>
      </div>
    </div>
  );
};

const CategoriesScreen = ({ navigate }: MainMenuProps) => (
  <div className="flex flex-col items-center justify-center min-h-screen gap-4">
    <h2 className="text-2xl font-bold">Categories Screen</h2>
    <button className="px-4 py-2 bg-gray-800 text-white rounded-lg" onClick={() => navigate('main')}>
      Back
    </button>
  </div>
);

const LeaderboardScreen = ({ navigate }: MainMenuProps) => (
  <div className="flex flex-col items-center justify-center min-h-screen gap-4">
    <h2 className="text-2xl font-bold">Leaderboard Screen</h2>
    <button className="px-4 py-2 bg-gray-800 text-white rounded-lg" onClick={() => navigate('main')}>
      Back
    </button>
  </div>
);

const DiscoveredScreen = ({ navigate }: MainMenuProps) => (
  <div className="flex flex-col items-center justify-center min-h-screen gap-4">
    <h2 className="text-2xl font-bold">Discovered Screen</h2>
    <button className="px-4 py-2 bg-gray-800 text-white rounded-lg" onClick={() => navigate('main')}>
      Back
    </button>
  </div>
);

// --- Main App ---
const App = () => {
  const [screen, setScreen] = useState<Screen>('main'); // default main page
  const [feedbackData, setFeedbackData] = useState<any>(null); // data passed to feedback
  const [postConcept, setPostConcept] = useState<Concept | null>(null);
  const [postConceptLoaded, setPostConceptLoaded] = useState(false);

  // Custom navigate function for GuessScreen
  const navigate = (target: Screen, data?: any) => {
    if (target === 'feedback' && data) {
      setFeedbackData(data); // save data for feedback screen
    }
    setScreen(target);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const postId = context.postId;
        const data = await getConceptByPostId(postId);
        if (cancelled) return;
        if (data && typeof data.id === 'string') {
          setPostConcept({
            id: data.id,
            answer: typeof data.answer === 'string' ? data.answer : '',
            category: typeof data.category === 'string' ? data.category : '',
          });
        }
      } finally {
        if (!cancelled) {
          setPostConceptLoaded(true);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const screens: Record<Screen, ReactElement> = {
    main:
      postConceptLoaded && postConcept ? (
        <PostHome navigate={navigate} concept={postConcept} />
      ) : (
        <MainMenu navigate={navigate} />
      ),
    guess: postConcept ? (
      <GuessScreen navigate={navigate} concept={postConcept} />
    ) : (
      <GuessScreen navigate={navigate} />
    ),
    create: postConcept ? (
      <CreateScreen navigate={navigate} concept={postConcept} />
    ) : (
      <CreateScreen navigate={navigate} />
    ),
    categories: <CategoriesScreen navigate={navigate} />,
    leaderboard: <LeaderboardScreen navigate={navigate} />,
    discovered: <DiscoveredScreen navigate={navigate} />,
    feedback: feedbackData ? (
      <FeedbackScreen
        navigate={setScreen}
        concept={feedbackData.concept}
        userGuessedWord={feedbackData.userGuessedWord}
        correct={feedbackData.correct}
      />
    ) : (
      <div>Loading...</div>
    ),
  };

  return screens[screen];
};

// --- Render ---
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
