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

  if (loading) return <div>Loading feedback...</div>;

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
    <div className="min-h-screen p-4 bg-white flex flex-col items-center gap-6">
      <h1 className={`text-3xl font-bold ${correct ? 'text-green-600' : 'text-red-600'}`}>
        {correct ? 'Correct!' : 'Incorrect'}
      </h1>

      <p className="text-lg">
        The Word was: <span className="font-semibold">{concept.answer}</span>
      </p>

      <div className="flex flex-wrap gap-2 justify-center">
        <button
          className="px-3 py-1.5 text-sm font-medium bg-amber-100 text-amber-800 border border-amber-300 rounded-lg hover:bg-amber-200 disabled:opacity-50"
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
          className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
          onClick={() => navigate('reddit-info', { concept })}
        >
          Get more Information
        </button>
        {conceptPostId === 'none' ? (
          <button
            className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-400 rounded-lg cursor-not-allowed"
            disabled
            title="No post linked for this concept"
          >
            Go to Post
          </button>
        ) : isOnConceptPost ? (
          <span className="px-3 py-1.5 text-sm text-gray-500">
            You&apos;re on this post
          </span>
        ) : conceptPostId ? (
          <button
            className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            onClick={() => {
              navigateTo(buildPostUrl(conceptPostId));
            }}
          >
            Go to Post
          </button>
        ) : (
          <button
            className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-400 rounded-lg animate-pulse"
            disabled
          >
            Go to Post
          </button>
        )}
      </div>

      <div className="flex w-full gap-8 justify-center flex-wrap">
        {/* Most common answers */}
        <div className="flex-1 min-w-[250px]">
          <h2 className="text-xl font-semibold mb-2">Most Common Answers</h2>
          <table className="w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="border px-2 py-1">Answer</th>
                <th className="border px-2 py-1">Count</th>
                <th className="border px-2 py-1">%</th>
              </tr>
            </thead>
            <tbody>
              {answersWithPercent.map((a, i) => (
                <tr key={i}>
                  <td className="border px-2 py-1">{a.answer}</td>
                  <td className="border px-2 py-1">{a.count}</td>
                  <td className="border px-2 py-1">{a.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Representations */}
        <div className="flex-1 min-w-[250px]">
          <h2 className="text-xl font-semibold mb-2">Representations</h2>
          <table className="w-full border border-gray-300">
            <thead>
              <tr className="bg-gray-100">
                <th className="border px-2 py-1">Emojis</th>
                <th className="border px-2 py-1">Guessed</th>
                <th className="border px-2 py-1">%</th>
              </tr>
            </thead>
            <tbody>
              {representationsWithPercent.map((r, i) => (
                <tr key={i}>
                  <td className="border px-2 py-1">{r.emojis.join(' ')}</td>
                  <td className="border px-2 py-1">
                    {r.correct}/{r.total}
                  </td>
                  <td className="border px-2 py-1">{r.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <button
        className="mt-6 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        onClick={() => navigate('main')}
      >
        Back to Main
      </button>
    </div>
  );
};
