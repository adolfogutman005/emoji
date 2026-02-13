import { Hono } from 'hono';
import { reddit } from '@devvit/web/server';
import type {
  CreateRepresentationResponse,
  CreatorLeaderboardResponse,
  GuessResponse,
  LeaderboardResponse,
  RandomConceptResponse,
} from '../../shared/api';
import {
  createRepresentation,
  getConceptById,
  getLeaderboardFromKv,
  getRandomConcept,
  submitGuess,
} from '../game';
import { getKv, getKvSource } from '../kv';

const CATEGORY_SUBREDDITS: Record<string, string[]> = {
  Science: ['science', 'askscience', 'Physics'],
  History: ['history', 'AskHistorians', 'todayilearned'],
  Geography: ['geography', 'MapPorn', 'travel'],
  Sports: ['sports', 'soccer', 'nba', 'nfl'],
  Literature: ['books', 'literature', 'writing'],
  Music: ['music', 'listentothis', 'WeAreTheMusicMakers'],
  Cinema: ['movies', 'TrueFilm', 'cinema'],
};

type Env = {
  kv?: {
    get: <T>(key: string) => Promise<T | undefined | null>;
    set: <T>(key: string, value: T) => Promise<void>;
    del: (key: string) => Promise<void>;
  };
};

type ErrorResponse = {
  error: string;
};

export const api = new Hono<{ Bindings: Env }>();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const getString = (obj: Record<string, unknown>, key: string): string => {
  const value = obj[key];
  return typeof value === 'string' ? value : '';
};

const getStringArray = (
  obj: Record<string, unknown>,
  key: string
): string[] | null => {
  const value = obj[key];
  if (!Array.isArray(value)) {
    return null;
  }
  if (!value.every((e) => typeof e === 'string')) {
    return null;
  }
  return value;
};

api.get('/concept/random', async (c) => {
  const concept = getRandomConcept();
  return c.json<RandomConceptResponse>(concept);
});

api.post('/create', async (c) => {
  const kv = getKv(c.env);
  const body: unknown = await c.req.json();
  const obj = isRecord(body) ? body : {};
  const conceptId = getString(obj, 'conceptId');
  const userId = getString(obj, 'userId');
  const emojis = getStringArray(obj, 'emojis');

  if (!conceptId || !userId || !emojis) {
    return c.json<ErrorResponse>(
      { error: 'conceptId, userId and emojis are required' },
      400
    );
  }

  if (emojis.length !== 5) {
    return c.json<ErrorResponse>({ error: 'Exactly 5 emojis are required' }, 400);
  }

  const concept = getConceptById(conceptId);
  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Unknown concept' }, 400);
  }

  const repId = await createRepresentation(
    kv,
    conceptId,
    userId,
    emojis,
    concept.answer
  );

  return c.json<CreateRepresentationResponse>({ repId });
});

api.post('/guess', async (c) => {
  const kv = getKv(c.env);
  const body: unknown = await c.req.json();
  const obj = isRecord(body) ? body : {};
  const repId = getString(obj, 'repId');
  const userId = getString(obj, 'userId');
  const guess = getString(obj, 'guess');

  if (!repId || !userId || !guess) {
    return c.json<ErrorResponse>(
      { error: 'repId, userId and guess are required' },
      400
    );
  }

  const result = await submitGuess(kv, repId, userId, guess);

  if ('error' in result) {
    return c.json<GuessResponse>({
      correct: false,
      error: result.error,
    });
  }

  return c.json<GuessResponse>({
    correct: result.correct,
  });
});

api.get('/leaderboard', async (c) => {
  const kv = getKv(c.env);
  const entries = await getLeaderboardFromKv(kv);

  const response: LeaderboardResponse = {
    entries,
  };

  return c.json<LeaderboardResponse>(response);
});

const SCHOLAR_TOP_N = 50;
const CREATOR_MIN_GUESSES = 1;
const CREATOR_TOP_N = 50;

api.get('/leaderboard/scholar', async (c) => {
  const kv = getKv(c.env);
  const userIds = (await kv.get<string[]>('leaderboard:scholar:userIds')) ?? [];
  const entries = await Promise.all(
    userIds.map(async (userId) => {
      const score = (await kv.get<number>(`user:${userId}:correctGuesses`)) ?? 0;
      return { userId, score };
    })
  );
  const sorted = entries
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, SCHOLAR_TOP_N);

  return c.json<LeaderboardResponse>({ entries: sorted });
});

api.get('/leaderboard/creator', async (c) => {
  const kv = getKv(c.env);
  const userIds = (await kv.get<string[]>('leaderboard:creator:userIds')) ?? [];
  const entries = await Promise.all(
    userIds.map(async (userId) => {
      const stats =
        (await kv.get<{ totalCorrect: number; totalGuesses: number }>(
          `user:${userId}:creatorStats`
        )) ?? { totalCorrect: 0, totalGuesses: 0 };
      const ratio =
        stats.totalGuesses > 0
          ? Math.round((stats.totalCorrect / stats.totalGuesses) * 100) / 100
          : 0;
      return {
        userId,
        totalCorrect: stats.totalCorrect,
        totalGuesses: stats.totalGuesses,
        ratio,
      };
    })
  );
  const sorted = entries
    .filter((e) => e.totalGuesses >= CREATOR_MIN_GUESSES)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, CREATOR_TOP_N);

  return c.json<CreatorLeaderboardResponse>({ entries: sorted });
});

api.get('/concept/by-post/:postId', async (c) => {
  const kv = getKv(c.env);
  const postId = c.req.param('postId');
  if (!postId) {
    return c.json<ErrorResponse>({ error: 'postId is required' }, 400);
  }

  const conceptId = await kv.get<string>(`post:${postId}:conceptId`);
  if (!conceptId) {
    return c.json<ErrorResponse>({ error: 'No concept for this post' }, 404);
  }

  const concept = await kv.get<{
    id: string;
    answer: string;
    category: string;
  }>(`concept:${conceptId}`);

  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Concept not found' }, 404);
  }

  return c.json(concept);
});

api.get('/concept/:conceptId/stats', async (c) => {
  const kv = getKv(c.env);
  const conceptId = c.req.param('conceptId');
  if (!conceptId) {
    return c.json<ErrorResponse>({ error: 'conceptId is required' }, 400);
  }

  const repIds = (await kv.get<string[]>(`concept:${conceptId}:reps`)) ?? [];
  const reps = await Promise.all(
    repIds.map(async (id) => {
      const rep = await kv.get<{ correct?: number; total?: number }>(`rep:${id}`);
      return {
        correct: rep?.correct ?? 0,
        total: rep?.total ?? 0,
      };
    })
  );

  const total = reps.reduce((acc, r) => acc + r.total, 0);
  const correct = reps.reduce((acc, r) => acc + r.correct, 0);
  const percentCorrect = total > 0 ? Math.round((correct / total) * 100) : 0;

  return c.json({ percentCorrect, totalGuesses: total });
});

api.get('/concept/:conceptId/post', async (c) => {
  const kv = getKv(c.env);
  const conceptId = c.req.param('conceptId');
  if (!conceptId) {
    return c.json<ErrorResponse>({ error: 'conceptId is required' }, 400);
  }
  const postId = await kv.get<string>(`concept:${conceptId}:postId`);
  if (!postId) {
    return c.json<ErrorResponse>({ error: 'No post for this concept' }, 404);
  }
  const subreddit = await kv.get<string>(`concept:${conceptId}:subreddit`);
  return c.json({ postId, subreddit: subreddit ?? undefined });
});

type RedditInfoSubreddit = {
  name: string;
  url: string;
  searchConceptUrl: string;
};

type RedditInfoPost = {
  title: string;
  url: string;
  subredditName: string;
  score: number;
  numberOfComments: number;
};

function buildPostUrl(permalink: string): string {
  if (!permalink) return '';
  const path = permalink.startsWith('http') ? permalink : permalink.startsWith('/') ? permalink : `/${permalink}`;
  return path.startsWith('http') ? path : `https://www.reddit.com${path}`;
}

api.get('/concept/:conceptId/reddit-info', async (c) => {
  const kv = getKv(c.env);
  const conceptId = c.req.param('conceptId');
  if (!conceptId) {
    return c.json<ErrorResponse>({ error: 'conceptId is required' }, 400);
  }

  const cacheKey = `reddit-info:v2:${conceptId}`;
  const cached = await kv.get<{
    subreddits: RedditInfoSubreddit[];
    posts: RedditInfoPost[];
    searchUrl: string;
  }>(cacheKey);
  if (cached) {
    return c.json(cached);
  }

  const concept =
    (await kv.get<{ id: string; answer: string; category: string }>(
      `concept:${conceptId}`
    )) ?? getConceptById(conceptId);
  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Concept not found' }, 404);
  }

  const query = encodeURIComponent(concept.answer);
  const searchUrl = `https://www.reddit.com/search/?q=${query}`;
  const subredditNames =
    CATEGORY_SUBREDDITS[concept.category] ?? CATEGORY_SUBREDDITS['Science'] ?? ['reddit'];
  const subreddits: RedditInfoSubreddit[] = subredditNames.map((name) => ({
    name,
    url: `https://www.reddit.com/r/${encodeURIComponent(name)}`,
    searchConceptUrl: `https://www.reddit.com/r/${encodeURIComponent(name)}/search/?q=${query}&restrict_sr=on`,
  }));

  const conceptLower = concept.answer.toLowerCase().trim();
  const posts: RedditInfoPost[] = [];

  for (const subredditName of subredditNames.slice(0, 5)) {
    try {
      const listing = reddit.getTopPosts({
        subredditName,
        limit: 15,
        timeframe: 'year',
      });
      const page = await listing.get(15);
      for (const post of page) {
        const title = (post.title ?? '').toLowerCase();
        if (!conceptLower || title.includes(conceptLower)) {
          const permalink = post.permalink ?? '';
          const url = buildPostUrl(permalink);
          if (url) {
            posts.push({
              title: post.title ?? '',
              url,
              subredditName: post.subredditName ?? subredditName,
              score: post.score ?? 0,
              numberOfComments: post.numberOfComments ?? 0,
            });
          }
        }
      }
    } catch {
      // skip if subreddit fails (private, etc.)
    }
  }

  const result = {
    subreddits,
    posts: posts.slice(0, 20),
    searchUrl,
  };
  await kv.set(cacheKey, result);
  return c.json(result);
});

api.get('/concept/random-by-category/:category', async (c) => {
  const kv = getKv(c.env);
  const category = c.req.param('category');
  console.log('KV source:', getKvSource(c.env));

  const all = (await kv.get<string[]>('concepts:all')) ?? [];
  const candidates = [];

  for (const id of all) {
    const raw = await kv.get(`concept:${id}`);
    if (raw && typeof raw === 'object' && raw !== null) {
      const obj = raw as any;
      if (obj.category === category) {
        candidates.push(obj);
      }
    }
  }

  if (candidates.length === 0) {
    return c.json({ error: 'No concepts found for this category' }, 404);
  }

  const random = candidates[Math.floor(Math.random() * candidates.length)];
  return c.json(random);
});

api.get('/concept/random-created', async (c) => {
  const kv = getKv(c.env);
  console.log('/api/concept/random-created kv source:', getKvSource(c.env));
  const allIds = (await kv.get<string[]>('concepts:all')) ?? [];
  console.log('/api/concept/random-created concepts:all:', allIds);
  if (allIds.length === 0) {
    return c.json<ErrorResponse>({ error: 'No concepts available' }, 404);
  }

  const conceptId = allIds[Math.floor(Math.random() * allIds.length)]!;
  const concept = await kv.get<{
    id: string;
    answer: string;
    category: string;
  }>(`concept:${conceptId}`);

  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Concept not found' }, 404);
  }

  return c.json(concept);
});

api.post('/create-representation', async (c) => {
  const kv = getKv(c.env);
  const body: unknown = await c.req.json();
  const obj = isRecord(body) ? body : {};
  const concept_id = getString(obj, 'concept_id');
  const user_id = getString(obj, 'user_id');
  const emojis = getStringArray(obj, 'emojis');

  if (!concept_id || !user_id || !emojis || emojis.length !== 5) {
    return c.json<ErrorResponse>({ error: 'Invalid payload' }, 400);
  }

  const concept =
    (await kv.get<{
      id: string;
      answer: string;
      category: string;
    }>(`concept:${concept_id}`)) ?? getConceptById(concept_id);

  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Unknown concept' }, 400);
  }

  const repId = await createRepresentation(
    kv,
    concept_id,
    user_id,
    emojis,
    concept.answer
  );

  return c.json({ repId });
});

api.get('/random-representation/:concept_id', async (c) => {
  const kv = getKv(c.env);
  const conceptId = c.req.param('concept_id');
  const repsKey = `concept:${conceptId}:reps`;
  const repIds = (await kv.get<string[]>(repsKey)) ?? [];
  

  if (repIds.length === 0) {
    return c.json<ErrorResponse>(
      { error: 'No representations found for this concept' },
      404
    );
  }

  const repId = repIds[Math.floor(Math.random() * repIds.length)]!;

  const rep = await kv.get<{
    concept_id: string;
    user_id: string;
    emojis: string[];
    correct: number;
    total: number;
    answer: string;
  }>(`rep:${repId}`);

  if (!rep) {
    return c.json<ErrorResponse>({ error: 'Representation data not found' }, 404);
  }

  const concept =
    (await kv.get<{
      id: string;
      answer: string;
      category: string;
    }>(`concept:${rep.concept_id}`)) ?? getConceptById(rep.concept_id);

  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Representation data not found' }, 404);
  }

  return c.json({
    repId,
    concept_id: rep.concept_id,
    user_id: rep.user_id,
    emojis: Array.isArray(rep.emojis) ? rep.emojis : [],
    correct: rep.correct ?? 0,
    total: rep.total ?? 0,
    answer: concept.answer,
    category: concept.category,
  });
});

api.post('/submit-guess', async (c) => {
  const kv = getKv(c.env);
  const body: unknown = await c.req.json();
  const obj = isRecord(body) ? body : {};
  const user_id = getString(obj, 'user_id');
  const rep_id = getString(obj, 'rep_id');
  const guessed_word = getString(obj, 'guessed_word');

  if (!user_id || !rep_id || !guessed_word) {
    return c.json<ErrorResponse>({ error: 'Invalid payload' }, 400);
  }

  const repKey = `rep:${rep_id}`;
  const repData = await kv.get<{
    concept_id: string;
    user_id: string;
    emojis: string[];
    correct: number;
    total: number;
    answer: string;
  }>(repKey);

  if (!repData || !repData.concept_id) {
    return c.json<ErrorResponse>({ error: 'Representation not found' }, 404);
  }

  const conceptId = repData.concept_id;
  const conceptData =
    (await kv.get<{ answer: string }>(`concept:${conceptId}`)) ??
    undefined;
  const canonicalAnswer = (conceptData?.answer || repData.answer || '').toString();
  if (!canonicalAnswer) {
    return c.json<ErrorResponse>({ error: 'Concept answer missing on server' }, 500);
  }

  const normalize = (s: string) => s.replace(/\s+/g, '').toUpperCase();
  const isCorrect = normalize(guessed_word) === normalize(canonicalAnswer);

  const guessedUsersKey = `${repKey}:guessed_users`;
  const guessedUsers = (await kv.get<string[]>(guessedUsersKey)) ?? [];
  if (!guessedUsers.includes(user_id)) {
    guessedUsers.push(user_id);
    await kv.set(guessedUsersKey, guessedUsers);
  }

  const updatedRep = {
    ...repData,
    correct: (repData.correct ?? 0) + (isCorrect ? 1 : 0),
    total: (repData.total ?? 0) + 1,
  };
  await kv.set(repKey, updatedRep);

  const answersKey = `concept:${conceptId}:answers`;
  const answers =
    (await kv.get<Record<string, number>>(answersKey)) ?? {};
  const ans = guessed_word.toUpperCase();
  answers[ans] = (answers[ans] ?? 0) + 1;
  await kv.set(answersKey, answers);

  // Scholar leaderboard: correct guesses per user
  if (isCorrect) {
    const scholarScoreKey = `user:${user_id}:correctGuesses`;
    const scholarScore = (await kv.get<number>(scholarScoreKey)) ?? 0;
    await kv.set(scholarScoreKey, scholarScore + 1);
    const scholarIdsKey = 'leaderboard:scholar:userIds';
    const scholarIds = (await kv.get<string[]>(scholarIdsKey)) ?? [];
    if (!scholarIds.includes(user_id)) {
      await kv.set(scholarIdsKey, [...scholarIds, user_id]);
    }
  }

  // Creator leaderboard: correct/total on their representations
  const creatorId = repData.user_id;
  if (creatorId) {
    const creatorStatsKey = `user:${creatorId}:creatorStats`;
    const creatorStats = (await kv.get<{ totalCorrect: number; totalGuesses: number }>(creatorStatsKey)) ?? {
      totalCorrect: 0,
      totalGuesses: 0,
    };
    const updated = {
      totalCorrect: creatorStats.totalCorrect + (isCorrect ? 1 : 0),
      totalGuesses: creatorStats.totalGuesses + 1,
    };
    await kv.set(creatorStatsKey, updated);
    const creatorIdsKey = 'leaderboard:creator:userIds';
    const creatorIds = (await kv.get<string[]>(creatorIdsKey)) ?? [];
    if (!creatorIds.includes(creatorId)) {
      await kv.set(creatorIdsKey, [...creatorIds, creatorId]);
    }
  }

  return c.json({ correct: isCorrect, concept_id: conceptId });
});

api.get('/concept-data/:concept_id', async (c) => {
  const kv = getKv(c.env);
  const conceptId = c.req.param('concept_id');
  const repIds =
    (await kv.get<string[]>(`concept:${conceptId}:reps`)) ?? [];

  const reps = await Promise.all(
    repIds.map(async (id) => {
      const data = await kv.get<{
        emojis: string[];
        correct: number;
        total: number;
      }>(`rep:${id}`);

      return {
        repId: id,
        emojis: Array.isArray(data?.emojis) ? data.emojis : [],
        correct: data?.correct ?? 0,
        total: data?.total ?? 0,
      };
    })
  );

  const allAnswers =
    (await kv.get<Record<string, number>>(
      `concept:${conceptId}:answers`
    )) ?? {};
  const answersArr = Object.entries(allAnswers).map(([answer, count]) => ({
    answer,
    count,
  }));

  return c.json({ reps, answers: answersArr });
});

type DiscoveredConcept = {
  id: string;
  answer: string;
  category: string;
};

api.post('/discovered', async (c) => {
  const kv = getKv(c.env);
  const body: unknown = await c.req.json();
  const obj = isRecord(body) ? body : {};
  const conceptId = getString(obj, 'conceptId');
  const userId = getString(obj, 'userId');

  if (!conceptId || !userId) {
    return c.json<ErrorResponse>(
      { error: 'conceptId and userId are required' },
      400
    );
  }

  const concept =
    (await kv.get<DiscoveredConcept>(`concept:${conceptId}`)) ??
    getConceptById(conceptId);
  if (!concept) {
    return c.json<ErrorResponse>({ error: 'Concept not found' }, 404);
  }

  const key = `discovered:${userId}`;
  const existing =
    (await kv.get<string[]>(key)) ?? [];
  if (existing.includes(conceptId)) {
    return c.json({ ok: true, added: false });
  }
  await kv.set(key, [...existing, conceptId]);
  return c.json({ ok: true, added: true });
});

api.get('/discovered', async (c) => {
  const kv = getKv(c.env);
  const userId = c.req.query('userId');
  if (!userId) {
    return c.json<ErrorResponse>({ error: 'userId query is required' }, 400);
  }

  const key = `discovered:${userId}`;
  const conceptIds = (await kv.get<string[]>(key)) ?? [];
  const concepts: DiscoveredConcept[] = [];

  for (const id of conceptIds) {
    const concept =
      (await kv.get<DiscoveredConcept>(`concept:${id}`)) ??
      getConceptById(id);
    if (concept) {
      concepts.push({
        id: concept.id,
        answer: concept.answer,
        category: concept.category,
      });
    }
  }

  return c.json({ concepts });
});
