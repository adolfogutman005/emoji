export type Concept = {
  
  id: string;
  answer: string;
  category: string;
};

export type Kv = {
  get: <T>(key: string) => Promise<T | undefined | null>;
  set: <T>(key: string, value: T) => Promise<void>;
};

const concepts: Concept[] = [
  { id: 'godfather', answer: 'the godfather', category: 'Movie' },
  { id: 'japan', answer: 'japan', category: 'Country' },
  { id: 'gravity', answer: 'gravity', category: 'Science' },
];

export function getRandomConcept(): Concept {
  if (concepts.length === 0) {
    throw new Error('No concepts available');
  }
  const index = Math.floor(Math.random() * concepts.length);
  return concepts[index]!;
}

export function getConceptById(id: string): Concept | undefined {
  return concepts.find((c) => c.id === id);
}

export function normalize(str: string) {
  return str.trim().toLowerCase().replace(/^the\s+/, '');
}

export async function createRepresentation(
  kv: Kv,
  conceptId: string,
  userId: string,
  emojis: string[],
  answer: string
): Promise<string> {
  const repId = `${conceptId}:${Date.now()}`;
  const emojiList = emojis.slice(0, 5);

  await kv.set(`rep:${repId}`, {
    concept_id: conceptId,
    user_id: userId,
    emojis: emojiList,
    correct: 0,
    total: 0,
    answer,
  });

  const repsKey = `concept:${conceptId}:reps`;
  const existing = (await kv.get<string[]>(repsKey)) ?? [];
  if (!existing.includes(repId)) {
    existing.push(repId);
    await kv.set(repsKey, existing);
  }

  return repId;
}

export async function submitGuess(
  kv: Kv,
  repId: string,
  userId: string,
  guess: string
): Promise<{ correct: boolean } | { error: string }> {
  const guessedSet = `rep:${repId}:guessed_users`;

  const guessedUsers = (await kv.get<string[]>(guessedSet)) ?? [];
  const already = guessedUsers.includes(userId);
  if (already) {
    return { error: 'Already guessed' };
  }

  guessedUsers.push(userId);
  await kv.set(guessedSet, guessedUsers);

  const rep = await kv.get<{
    concept_id?: string;
    user_id?: string;
    emojis?: string[];
    correct?: number;
    total?: number;
    answer?: string;
  }>(`rep:${repId}`);

  if (!rep || !rep.answer || !rep.concept_id) {
    return { error: 'Representation not found' };
  }

  const isCorrect = normalize(guess) === normalize(rep.answer);

  const repKey = `rep:${repId}`;
  const updatedRep = {
    ...rep,
    correct: (rep.correct ?? 0) + (isCorrect ? 1 : 0),
    total: (rep.total ?? 0) + 1,
  };
  await kv.set(repKey, updatedRep);

  if (isCorrect) {
    const leaderboardKey = 'leaderboard:guessers';
    const leaderboard =
      (await kv.get<Record<string, number>>(leaderboardKey)) ?? {};
    leaderboard[userId] = (leaderboard[userId] ?? 0) + 1;
    await kv.set(leaderboardKey, leaderboard);
  } else {
    const learnedKey = `user:${userId}:learned`;
    const learned = (await kv.get<string[]>(learnedKey)) ?? [];
    if (!learned.includes(rep.concept_id)) {
      learned.push(rep.concept_id);
      await kv.set(learnedKey, learned);
    }
  }

  return { correct: isCorrect };
}

export async function getLeaderboard(): Promise<
  { userId: string; score: number }[]
> {
  return [];
}

export async function getLeaderboardFromKv(
  kv: Kv
): Promise<{ userId: string; score: number }[]> {
  const leaderboard =
    (await kv.get<Record<string, number>>('leaderboard:guessers')) ?? {};

  return Object.entries(leaderboard)
    .map(([userId, score]) => ({ userId, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}
