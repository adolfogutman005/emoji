import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import { getKv } from '../kv';
import {
  createConceptWithPost,
  isConceptAlreadyCreated,
} from '../core/concept';
import { getAllConcepts } from '../../shared/conceptList';

type Env = {
  kv?: {
    get: <T>(key: string) => Promise<T | undefined | null>;
    set: <T>(key: string, value: T) => Promise<void>;
    del: (key: string) => Promise<void>;
  };
};

const DAILY_CONCEPT_LIMIT = 3;

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
}

export const scheduler = new Hono<{ Bindings: Env }>();

scheduler.post('/daily-concepts', async (c) => {
  try {
    const kv = getKv(c.env);
    const subredditName = (context as { subredditName?: string }).subredditName;
    if (!subredditName) {
      return c.json(
        { status: 'error', message: 'No subreddit context' },
        400
      );
    }

    const all = shuffle(getAllConcepts());
    let created = 0;

    for (const { category, answer } of all) {
      if (created >= DAILY_CONCEPT_LIMIT) break;

      const exists = await isConceptAlreadyCreated(kv, category, answer);
      if (exists) continue;

      try {
        await createConceptWithPost(kv, answer, category, subredditName);
        created++;
      } catch (err) {
        console.error('Failed to create concept:', answer, err);
      }
    }

    return c.json({
      status: 'success',
      message: `Created ${created} concept(s)`,
      created,
    });
  } catch (err) {
    console.error('Daily concepts scheduler error:', err);
    return c.json(
      { status: 'error', message: 'Daily concepts job failed' },
      500
    );
  }
});
