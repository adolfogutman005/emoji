import { useEffect, useState } from 'react';
import { getFeedbackData } from './serverApi'; // fetch reps + answers from backend

type Screen = 'main' | 'guess' | 'feedback';
type FeedbackScreenProps = {
  navigate: (screen: Screen) => void;
  concept: { id: string; answer: string; category: string };
  userGuessedWord: string;
  correct: boolean;
};

export const FeedbackScreen = ({
  navigate,
  concept,
  userGuessedWord,
  correct,
}: FeedbackScreenProps) => {
  const [allAnswers, setAllAnswers] = useState<{ answer: string; count: number }[]>([]);
  const [allRepresentations, setAllRepresentations] = useState<
    { emojis: string[]; correct: number; total: number }[]
  >([]);
  const [loading, setLoading] = useState(true);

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
