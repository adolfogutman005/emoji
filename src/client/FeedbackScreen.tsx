import { useEffect, useState } from 'react';
import { context, navigateTo } from '@devvit/web/client';
import { addToDiscovered, getConceptPost, getFeedbackData } from './serverApi';

type Screen = 'main' | 'guess' | 'feedback' | 'discovered' | 'reddit-info';
type FeedbackScreenProps = {
  navigate: (screen: Screen, data?: { concept?: { id: string; answer: string; category: string } }) => void;
  concept: { id: string; answer: string; category: string };
  userGuessedWord: string;
  correct: boolean;
};

export const FeedbackScreen = ({
  navigate,
  concept,
  userGuessedWord: _userGuessedWord,
  correct,
}: FeedbackScreenProps) => {
  const [allAnswers, setAllAnswers] = useState<{ answer: string; count: number }[]>([]);
  const [allRepresentations, setAllRepresentations] = useState<
    { emojis: string[]; correct: number; total: number }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [discoveredAdding, setDiscoveredAdding] = useState(false);
  const [discoveredAdded, setDiscoveredAdded] = useState(false);
  const [conceptPostId, setConceptPostId] = useState<string | null | 'none'>(null);
  const [conceptSubreddit, setConceptSubreddit] = useState<string | null>(null);

  const currentPostId = (context as { postId?: string }).postId ?? undefined;
  const isOnConceptPost =
    conceptPostId &&
    conceptPostId !== 'none' &&
    currentPostId != null &&
    currentPostId === conceptPostId;

  useEffect(() => {
    const fetchFeedback = async () => {
      setLoading(true);
      try {
        const data = await getFeedbackData(concept.id);
        setAllAnswers(Array.isArray(data?.answers) ? data.answers : []);
        setAllRepresentations(Array.isArray(data?.reps) ? data.reps : []);;
      } catch (err) {
        console.error('Error fetching feedback data:', err);
        setAllAnswers([]);
        setAllRepresentations([]);
      }
      setLoading(false);
    };
    fetchFeedback();
  }, [concept.id]);

  const buildPostUrl = (postId: string) => {
    const shortId = postId.replace(/^t3_/, '');
    const sub =
      conceptSubreddit ??
      (context as { subredditName?: string }).subredditName ??
      'reddit';
    return `https://www.reddit.com/r/${sub}/comments/${shortId}`;
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const data = await getConceptPost(concept.id);
      if (cancelled) return;
      const raw = data as { postId?: string; subreddit?: string } | null;
      const postId = raw && typeof raw.postId === 'string' ? raw.postId : null;
      const subreddit =
        raw && typeof raw.subreddit === 'string' ? raw.subreddit : null;
      setConceptPostId(postId ?? 'none');
      setConceptSubreddit(subreddit);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [concept.id]);

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center bg-page">
        <p className="text-muted">Loading feedback...</p>
      </div>
    );
  }

  // Compute percentages
  const totalAnswers = allAnswers.reduce((acc, a) => acc + a.count, 0) || 1;
  const answersWithPercent = allAnswers.map((a) => ({
    ...a,
    percent: ((a.count / totalAnswers) * 100).toFixed(1),
  }));

  const representationsWithPercent = allRepresentations
    .map((r) => ({
      ...r,
      percent: ((r.correct / (r.total || 1)) * 100).toFixed(1),
    }))
    .sort((a, b) => parseFloat(b.percent) - parseFloat(a.percent)); // descending %

  return (
    <div className="min-h-screen p-6 bg-page flex flex-col items-center gap-6">
      <h1
        className={`text-3xl font-bold tracking-tight ${
          correct ? 'text-success' : 'text-error'
        }`}
      >
        {correct ? 'Correct!' : 'Incorrect'}
      </h1>

      <p className="text-lg text-fg">
        The word was: <span className="font-semibold">{concept.answer}</span>
      </p>

      <div className="flex flex-wrap gap-2 justify-center">
        <button
          className="px-3 py-2 text-sm font-medium rounded-lg bg-card border border-border text-fg hover:bg-card-hover disabled:opacity-50 transition-colors"
          onClick={async () => {
            if (discoveredAdded || discoveredAdding) return;
            setDiscoveredAdding(true);
            const userId =
              (context as { userId?: string }).userId ??
              context.username ??
              'anonymous';
            const res = await addToDiscovered({
              conceptId: concept.id,
              userId,
            });
            setDiscoveredAdding(false);
            if (res?.ok) setDiscoveredAdded(true);
          }}
          disabled={discoveredAdding || discoveredAdded}
        >
          {discoveredAdded ? 'Added to Discovered' : discoveredAdding ? '…' : 'Add to Discovered'}
        </button>
        <button
          className="px-3 py-2 text-sm font-medium rounded-lg bg-card border border-border text-fg hover:bg-card-hover transition-colors"
          onClick={() => navigate('reddit-info', { concept })}
        >
          Get more Information
        </button>
        {conceptPostId === 'none' ? (
          <button
            className="px-3 py-2 text-sm font-medium rounded-lg bg-card border border-border text-muted cursor-not-allowed"
            disabled
            title="No post linked for this concept"
          >
            Go to Post
          </button>
        ) : isOnConceptPost ? (
          <span className="px-3 py-2 text-sm text-muted">You&apos;re on this post</span>
        ) : conceptPostId ? (
          <button
            className="px-3 py-2 text-sm font-medium rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors"
            onClick={() => {
              navigateTo(buildPostUrl(conceptPostId));
            }}
          >
            Go to Post
          </button>
        ) : (
          <button
            className="px-3 py-2 text-sm font-medium rounded-lg bg-card border border-border text-muted animate-pulse"
            disabled
          >
            Go to Post
          </button>
        )}
      </div>

      <div className="flex w-full gap-8 justify-center flex-wrap">
        <div className="flex-1 min-w-[250px]">
          <h2 className="text-xl font-semibold text-fg mb-2">Most Common Answers</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-card-hover text-fg">
                <tr>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">Answer</th>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">Count</th>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">%</th>
                </tr>
              </thead>
              <tbody className="text-fg">
                {answersWithPercent.map((a, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">{a.answer}</td>
                    <td className="px-3 py-2">{a.count}</td>
                    <td className="px-3 py-2">{a.percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex-1 min-w-[250px]">
          <h2 className="text-xl font-semibold text-fg mb-2">Representations</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-card-hover text-fg">
                <tr>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">Emojis</th>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">Guessed</th>
                  <th className="border-b border-border px-3 py-2.5 font-medium text-left">%</th>
                </tr>
              </thead>
              <tbody className="text-fg">
                {representationsWithPercent.map((r, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">{r.emojis.join(' ')}</td>
                    <td className="px-3 py-2">
                      {r.correct}/{r.total}
                    </td>
                    <td className="px-3 py-2">{r.percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <button
        className="mt-4 px-5 py-2.5 rounded-xl font-medium bg-accent text-white hover:bg-accent-hover transition-colors shadow-sm"
        onClick={() => navigate('main')}
      >
        Back to Main
      </button>
    </div>
  );
};
