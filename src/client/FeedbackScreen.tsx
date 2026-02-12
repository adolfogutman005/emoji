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
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center">
        <p className="text-text-muted">Loading feedback…</p>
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
    <div className="min-h-screen p-6 bg-page flex flex-col items-center gap-6 screen-enter">
      <div className={`rounded-xl px-6 py-4 text-center ${correct ? 'bg-correct-subtle' : 'bg-incorrect-subtle'}`}>
        <h1 className={`text-2xl font-bold ${correct ? 'text-correct' : 'text-incorrect'}`}>
          {correct ? 'Correct!' : 'Incorrect'}
        </h1>
        <p className="text-text mt-1">
          The word was: <span className="font-semibold">{concept.answer}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2 justify-center">
        <button
          className="px-3 py-2 text-sm font-medium rounded-lg transition-colors bg-amber-900/60 text-amber-200 border border-amber-700/50 hover:bg-amber-800/60 disabled:opacity-50"
          onClick={async () => {
            if (discoveredAdded || discoveredAdding) return;
            setDiscoveredAdding(true);
            const userId =
              (context as { userId?: string }).userId ??
              context.username ??
              'anonymous';
            const res = await addToDiscovered({ conceptId: concept.id, userId });
            setDiscoveredAdding(false);
            if (res?.ok) setDiscoveredAdded(true);
          }}
          disabled={discoveredAdding || discoveredAdded}
        >
          {discoveredAdded ? 'Added to Discovered' : discoveredAdding ? '…' : 'Add to Discovered'}
        </button>
        <button className="btn-ghost px-3 py-2" onClick={() => navigate('reddit-info', { concept })}>
          Get more Information
        </button>
        {conceptPostId === 'none' ? (
          <button className="btn-ghost px-3 py-2 opacity-60 cursor-not-allowed" disabled title="No post linked">
            Go to Post
          </button>
        ) : isOnConceptPost ? (
          <span className="px-3 py-2 text-sm text-text-muted">You&apos;re on this post</span>
        ) : conceptPostId ? (
          <button className="btn-secondary py-2 px-3 w-auto" onClick={() => navigateTo(buildPostUrl(conceptPostId))}>
            Go to Post
          </button>
        ) : (
          <button className="btn-ghost px-3 py-2 animate-pulse" disabled>Go to Post</button>
        )}
      </div>

      <div className="flex w-full gap-6 justify-center flex-wrap max-w-4xl">
        <div className="flex-1 min-w-[260px] card overflow-hidden">
          <h2 className="text-base font-semibold text-text px-4 py-3 border-b border-border">Most Common Answers</h2>
          <table className="w-full text-sm text-text">
            <thead>
              <tr className="bg-[var(--color-border)]/50">
                <th className="px-3 py-2 text-left font-medium">Answer</th>
                <th className="px-3 py-2 text-left font-medium">Count</th>
                <th className="px-3 py-2 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {answersWithPercent.map((a, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-3 py-2">{a.answer}</td>
                  <td className="px-3 py-2">{a.count}</td>
                  <td className="px-3 py-2 text-right">{a.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex-1 min-w-[260px] card overflow-hidden">
          <h2 className="text-base font-semibold text-text px-4 py-3 border-b border-border">Representations</h2>
          <table className="w-full text-sm text-text">
            <thead>
              <tr className="bg-[var(--color-border)]/50">
                <th className="px-3 py-2 text-left font-medium">Emojis</th>
                <th className="px-3 py-2 text-left font-medium">Guessed</th>
                <th className="px-3 py-2 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {representationsWithPercent.map((r, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-3 py-2">{r.emojis.join(' ')}</td>
                  <td className="px-3 py-2">{r.correct}/{r.total}</td>
                  <td className="px-3 py-2 text-right">{r.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <button className="btn-back" onClick={() => navigate('main')}>
        Back to Main
      </button>
    </div>
  );
};
