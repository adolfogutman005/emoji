import type { LeaderboardEntry } from '../shared/api';

type Props = {
  entries: LeaderboardEntry[];
  loading: boolean;
};

export const Leaderboard = ({ entries, loading }: Props) => {
  return (
    <div className="flex flex-col gap-3">
      <div className="text-xs text-gray-500">Top guessers</div>
      <div className="rounded-lg border border-gray-200 p-3">
        {loading && <div className="text-sm">Loading…</div>}
        {!loading && entries.length === 0 && (
          <div className="text-sm text-gray-500">No guesses yet.</div>
        )}
        {!loading && entries.length > 0 && (
          <ol className="text-sm list-decimal list-inside">
            {entries.map((entry, index) => (
              <li key={entry.userId ?? index} className="flex justify-between">
                <span className="truncate max-w-[120px]">{entry.userId}</span>
                <span className="font-semibold">{entry.score}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};

