// src/client/game.tsx
import './index.css';
import { StrictMode, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { context, navigateTo, showToast } from '@devvit/web/client';
import { GuessScreen } from './GuessScreen';
import { FeedbackScreen } from './FeedbackScreen';
import { CreateScreen } from './CreateScreen';
import { RedditInfoScreen } from './RedditInfoScreen';
import {
  getConceptByPostId,
  getConceptPost,
  getConceptStats,
  getDiscovered,
  getLeaderboardCreator,
  getLeaderboardScholar,
  getRandomConceptByCategory,
} from './serverApi';
import type { CreatorLeaderboardEntry, LeaderboardEntry } from '../shared/api';
import { CATEGORIES } from '../shared/categories';
// Define all screen names
type Screen = 'main' | 'guess' | 'create' | 'categories' | 'leaderboard' | 'discovered' | 'feedback' | 'reddit-info';

type NavigateFn = (screen: Screen, data?: { concept?: Concept }) => void;

// --- Main Menu Component ---
type MainMenuProps = {
  navigate: NavigateFn;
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

type CategoriesScreenProps = {
  navigate: NavigateFn;
};

const CategoriesScreen = ({ navigate }: CategoriesScreenProps) => {
  const [loadingCategory, setLoadingCategory] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (category: string) => {
    setError(null);
    setLoadingCategory(category);
    try {
      const data = await getRandomConceptByCategory(category);
      if (data && typeof data.id === 'string') {
        const concept: Concept = {
          id: data.id,
          answer: typeof data.answer === 'string' ? data.answer : '',
          category: typeof data.category === 'string' ? data.category : category,
        };
        navigate('create', { concept });
      } else {
        setError(`No concepts found for ${category}`);
      }
    } finally {
      setLoadingCategory(null);
    }
  };

  const handleGuess = async (category: string) => {
    setError(null);
    setLoadingCategory(category);
    try {
      const data = await getRandomConceptByCategory(category);
      if (data && typeof data.id === 'string') {
        const concept: Concept = {
          id: data.id,
          answer: typeof data.answer === 'string' ? data.answer : '',
          category: typeof data.category === 'string' ? data.category : category,
        };
        navigate('guess', { concept });
      } else {
        setError(`No concepts found for ${category}`);
      }
    } finally {
      setLoadingCategory(null);
    }
  };

  return (
    <div className="flex flex-col min-h-screen p-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Categories</h2>
        <button
          className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {CATEGORIES.map((category) => (
          <li
            key={category}
            className="flex items-center justify-between gap-4 py-3 px-4 rounded-lg border border-gray-200 bg-white"
          >
            <span className="font-medium text-gray-900">{category}</span>
            <div className="flex gap-2 shrink-0">
              <button
                className="px-3 py-1.5 text-sm font-medium bg-[#d93900] text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                onClick={() => void handleCreate(category)}
                disabled={loadingCategory !== null}
              >
                {loadingCategory === category ? '…' : 'Create'}
              </button>
              <button
                className="px-3 py-1.5 text-sm font-medium bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors disabled:opacity-50"
                onClick={() => void handleGuess(category)}
                disabled={loadingCategory !== null}
              >
                {loadingCategory === category ? '…' : 'Guess'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

const displayUserId = (userId: string) =>
  userId && userId !== 'anonymous' ? userId.slice(0, 8) + '…' : 'Anonymous';

const LeaderboardScreen = ({ navigate }: MainMenuProps) => {
  const [scholar, setScholar] = useState<LeaderboardEntry[]>([]);
  const [creator, setCreator] = useState<CreatorLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [scholarRes, creatorRes] = await Promise.all([
        getLeaderboardScholar(),
        getLeaderboardCreator(),
      ]);
      if (cancelled) return;
      setScholar(scholarRes?.entries ?? []);
      setCreator(creatorRes?.entries ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">Leaderboard</h2>
        <button
          className="px-4 py-2 bg-gray-800 text-white rounded-lg"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {loading ? (
        <p className="text-center text-gray-500">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold mb-2">The Scholar</h3>
            <p className="text-sm text-gray-500 mb-2">Most correct guesses</p>
            <div className="border border-gray-700 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-800 text-gray-200">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">User</th>
                    <th className="px-3 py-2 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="text-gray-300">
                  {scholar.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-gray-500">
                        No entries yet
                      </td>
                    </tr>
                  ) : (
                    scholar.map((e, i) => (
                      <tr key={e.userId} className="border-t border-gray-700">
                        <td className="px-3 py-2">{i + 1}</td>
                        <td className="px-3 py-2">{displayUserId(e.userId)}</td>
                        <td className="px-3 py-2 text-right">{e.score}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold mb-2">The Creator</h3>
            <p className="text-sm text-gray-500 mb-2">Best correct/total on their representations</p>
            <div className="border border-gray-700 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-800 text-gray-200">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">User</th>
                    <th className="px-3 py-2 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="text-gray-300">
                  {creator.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-gray-500">
                        No entries yet
                      </td>
                    </tr>
                  ) : (
                    creator.map((e, i) => (
                      <tr key={e.userId} className="border-t border-gray-700">
                        <td className="px-3 py-2">{i + 1}</td>
                        <td className="px-3 py-2">{displayUserId(e.userId)}</td>
                        <td className="px-3 py-2 text-right">
                          {e.totalGuesses > 0
                            ? `${Math.round(e.ratio * 100)}% (${e.totalCorrect}/${e.totalGuesses})`
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

type DiscoveredConcept = {
  id: string;
  answer: string;
  category: string;
};

const buildPostUrl = (postId: string, subreddit?: string | null) => {
  const shortId = postId.replace(/^t3_/, '');
  const sub =
    subreddit ??
    (context as { subredditName?: string }).subredditName ??
    'reddit';
  return `https://www.reddit.com/r/${sub}/comments/${shortId}`;
};

const DiscoveredScreen = ({ navigate }: MainMenuProps) => {
  const [concepts, setConcepts] = useState<DiscoveredConcept[]>([]);
  const [loading, setLoading] = useState(true);
  const [goToPostLoadingId, setGoToPostLoadingId] = useState<string | null>(null);

  const userId =
    (context as { userId?: string }).userId ??
    context.username ??
    'anonymous';

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const data = await getDiscovered(userId);
      if (cancelled) return;
      const list = Array.isArray(data?.concepts) ? data.concepts : [];
      setConcepts(
        list.filter((c: unknown): c is DiscoveredConcept =>
          typeof c === 'object' &&
          c !== null &&
          typeof (c as DiscoveredConcept).id === 'string' &&
          typeof (c as DiscoveredConcept).answer === 'string' &&
          typeof (c as DiscoveredConcept).category === 'string'
        )
      );
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const byCategory = concepts.reduce<Record<string, DiscoveredConcept[]>>(
    (acc, c) => {
      const cat = c.category || 'Other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(c);
      return acc;
    },
    {}
  );

  const categoriesOrdered = [
    ...CATEGORIES.filter((cat) => (byCategory[cat]?.length ?? 0) > 0),
    ...((byCategory['Other']?.length ?? 0) > 0 ? ['Other'] : []),
  ];

  return (
    <div className="flex flex-col min-h-screen p-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Discovered</h2>
        <button
          className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {loading ? (
        <div className="text-gray-500">Loading...</div>
      ) : concepts.length === 0 ? (
        <p className="text-gray-500">No discovered concepts yet. Add concepts from Create or after guessing.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {categoriesOrdered.map((category) => (
            <section key={category}>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">{category}</h3>
              <ul className="flex flex-col gap-1">
                {(byCategory[category] ?? []).map((c) => (
                  <li
                    key={c.id}
                    className="py-2 px-3 rounded-lg border border-gray-200 bg-white text-gray-900 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-medium">{c.answer}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                        onClick={() => navigate('reddit-info', { concept: c })}
                      >
                        Get more Information
                      </button>
                      <button
                        type="button"
                        className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={goToPostLoadingId === c.id}
                        onClick={async () => {
                          setGoToPostLoadingId(c.id);
                          try {
                            const data = (await getConceptPost(c.id)) as {
                              postId?: string;
                              subreddit?: string;
                            } | null;
                            const postId = data?.postId;
                            if (postId) {
                              navigateTo(
                                buildPostUrl(postId, data?.subreddit ?? null)
                              );
                            } else {
                              showToast('No post linked for this concept');
                            }
                          } finally {
                            setGoToPostLoadingId(null);
                          }
                        }}
                      >
                        {goToPostLoadingId === c.id ? '…' : 'Go to Post'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

// --- Main App ---
const App = () => {
  const [screen, setScreen] = useState<Screen>('main'); // default main page
  const [feedbackData, setFeedbackData] = useState<any>(null); // data passed to feedback
  const [postConcept, setPostConcept] = useState<Concept | null>(null);
  const [postConceptLoaded, setPostConceptLoaded] = useState(false);
  const [categoryConcept, setCategoryConcept] = useState<Concept | null>(null);
  const [redditInfoConcept, setRedditInfoConcept] = useState<Concept | null>(null);

  // Custom navigate function for GuessScreen
  const navigate = (target: Screen, data?: { concept?: Concept } & any) => {
    if (target === 'feedback' && data) {
      setFeedbackData(data); // save data for feedback screen
    }
    if (target === 'main') {
      setCategoryConcept(null);
      setRedditInfoConcept(null);
    }
    if (data?.concept && (target === 'create' || target === 'guess')) {
      setCategoryConcept(data.concept);
    }
    if (data?.concept && target === 'reddit-info') {
      setRedditInfoConcept(data.concept);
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
    guess: (() => {
      const concept = categoryConcept ?? postConcept ?? undefined;
      return concept ? (
        <GuessScreen navigate={navigate} concept={concept} />
      ) : (
        <GuessScreen navigate={navigate} />
      );
    })(),
    create: (() => {
      const concept = categoryConcept ?? postConcept ?? undefined;
      return concept ? (
        <CreateScreen navigate={navigate} concept={concept} />
      ) : (
        <CreateScreen navigate={navigate} />
      );
    })(),
    categories: <CategoriesScreen navigate={navigate} />,
    leaderboard: <LeaderboardScreen navigate={navigate} />,
    discovered: <DiscoveredScreen navigate={navigate} />,
    'reddit-info': redditInfoConcept ? (
      <RedditInfoScreen
        concept={redditInfoConcept}
        onBack={() => navigate('main')}
      />
    ) : (
      <div className="min-h-screen p-4 flex items-center justify-center">
        <button
          className="px-4 py-2 bg-gray-800 text-white rounded-lg"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
    ),
    feedback: feedbackData ? (
      <FeedbackScreen
        navigate={navigate}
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
