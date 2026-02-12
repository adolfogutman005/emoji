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
  <div className="flex flex-col items-center justify-center min-h-screen gap-8 p-6 bg-page">
    <h1 className="text-3xl font-bold text-fg tracking-tight">The Emoji Academia</h1>

    <div className="flex flex-col gap-4 w-full max-w-sm">
      <button
        className="btn-primary"
        onClick={() => navigate('guess')}
      >
        Guess
      </button>
      <button
        className="btn-secondary"
        onClick={() => navigate('create')}
      >
        Create
      </button>
    </div>

    <div className="flex flex-col gap-2 w-full max-w-sm mt-2">
      <button
        className="btn-ghost"
        onClick={() => navigate('categories')}
      >
        Categories
      </button>
      <button
        className="btn-ghost"
        onClick={() => navigate('leaderboard')}
      >
        Leaderboard
      </button>
      <button
        className="btn-ghost"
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
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 p-6 bg-page">
      <h1 className="text-4xl font-bold text-fg text-center tracking-tight">
        {concept.category}
      </h1>
      <div className="text-muted text-center">{statsText}</div>

      <div className="flex flex-col gap-4 w-full max-w-sm">
        <button
          className="btn-primary"
          onClick={() => navigate('guess')}
        >
          Guess
        </button>
        <button
          className="btn-secondary"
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
    <div className="flex flex-col min-h-screen p-6 bg-page">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-fg tracking-tight">Categories</h2>
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-error/15 text-error text-sm border border-error/30">
          {error}
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {CATEGORIES.map((category) => (
          <li
            key={category}
            className="card flex items-center justify-between gap-4 py-3 px-4"
          >
            <span className="font-medium text-fg">{category}</span>
            <div className="flex gap-2 shrink-0">
              <button
                className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-all disabled:opacity-50 shadow-sm"
                onClick={() => void handleCreate(category)}
                disabled={loadingCategory !== null}
              >
                {loadingCategory === category ? '…' : 'Create'}
              </button>
              <button
                className="px-4 py-2 text-sm font-medium bg-purple text-white rounded-lg hover:bg-purple-hover transition-all disabled:opacity-50 shadow-sm"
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
    <div className="flex flex-col min-h-screen p-6 bg-page">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-fg tracking-tight">Leaderboard</h2>
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {loading ? (
        <p className="text-center text-muted">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold text-fg mb-1">The Scholar</h3>
            <p className="text-sm text-muted mb-3">Most correct guesses</p>
            <div className="card overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-card-hover text-fg">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">#</th>
                    <th className="px-3 py-2.5 font-medium">User</th>
                    <th className="px-3 py-2.5 text-right font-medium">Score</th>
                  </tr>
                </thead>
                <tbody className="text-fg">
                  {scholar.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-muted">
                        No entries yet
                      </td>
                    </tr>
                  ) : (
                    scholar.map((e, i) => (
                      <tr key={e.userId} className="border-t border-border">
                        <td className="px-3 py-2.5">{i + 1}</td>
                        <td className="px-3 py-2.5">{displayUserId(e.userId)}</td>
                        <td className="px-3 py-2.5 text-right">{e.score}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold text-fg mb-1">The Creator</h3>
            <p className="text-sm text-muted mb-3">Best correct/total on their representations</p>
            <div className="card overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-card-hover text-fg">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">#</th>
                    <th className="px-3 py-2.5 font-medium">User</th>
                    <th className="px-3 py-2.5 text-right font-medium">Score</th>
                  </tr>
                </thead>
                <tbody className="text-fg">
                  {creator.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-muted">
                        No entries yet
                      </td>
                    </tr>
                  ) : (
                    creator.map((e, i) => (
                      <tr key={e.userId} className="border-t border-border">
                        <td className="px-3 py-2.5">{i + 1}</td>
                        <td className="px-3 py-2.5">{displayUserId(e.userId)}</td>
                        <td className="px-3 py-2.5 text-right">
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
    <div className="flex flex-col min-h-screen p-6 bg-page">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-fg tracking-tight">Discovered</h2>
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('main')}
        >
          Back
        </button>
      </div>
      {loading ? (
        <div className="text-muted">Loading...</div>
      ) : concepts.length === 0 ? (
        <p className="text-muted">No discovered concepts yet. Add concepts from Create or after guessing.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {categoriesOrdered.map((category) => (
            <section key={category}>
              <h3 className="text-lg font-semibold text-fg mb-2">{category}</h3>
              <ul className="flex flex-col gap-2">
                {(byCategory[category] ?? []).map((c) => (
                  <li
                    key={c.id}
                    className="card py-3 px-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <span className="font-medium text-fg">{c.answer}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="px-3 py-2 text-sm font-medium rounded-lg bg-card-hover border border-border text-fg hover:bg-border transition-colors"
                        onClick={() => navigate('reddit-info', { concept: c })}
                      >
                        Get more Information
                      </button>
                      <button
                        type="button"
                        className="px-3 py-2 text-sm font-medium rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
      <div className="min-h-screen p-4 flex items-center justify-center bg-page">
        <button
          className="px-4 py-2 rounded-xl font-medium bg-card border border-border text-fg hover:bg-card-hover transition-colors"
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
