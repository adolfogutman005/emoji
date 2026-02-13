import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';
import { CATEGORIES } from '../core/categories';
import { getKv } from '../kv';
import {
  createConceptWithPost,
  isConceptAlreadyCreated,
  resetAllConcepts,
} from '../core/concept';
import { getAllConcepts } from '../../shared/conceptList';

type Env = {
  kv?: {
    get: <T>(key: string) => Promise<T | undefined | null>;
    set: <T>(key: string, value: T) => Promise<void>;
    del: (key: string) => Promise<void>;
  };
};

const SEED_LIMIT = 30;

export const menu = new Hono<{ Bindings: Env }>();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost('emojis-game');

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create post',
      },
      400
    );
  }
});


menu.post('/create-concept', async (c) => {
  return c.json<UiResponse>({
    showForm: {
      name: 'createConceptForm',
      form: {
        title: 'Create New Concept',
        fields: [
          {
            type: 'string',
            name: 'answer',
            label: 'Concept Answer',
            required: true,
          },
          {
            type: 'select',
            name: 'category',
            label: 'Category',
            required: true,
            options: CATEGORIES.map((cat) => ({
              label: cat,
              value: cat,
            })),
          }
        ],
        acceptLabel: 'Create',
        cancelLabel: 'Cancel',
      },
    },
  });
});

menu.post('/seed-concepts', async (c) => {
  try {
    const kv = getKv(c.env);
    const subredditName = (context as { subredditName?: string }).subredditName;
    if (!subredditName) {
      return c.json<UiResponse>({
        showToast: { text: 'No subreddit context' },
      }, 400);
    }

    const all = getAllConcepts();
    let created = 0;

    for (const { category, answer } of all) {
      if (created >= SEED_LIMIT) break;

      const exists = await isConceptAlreadyCreated(kv, category, answer);
      if (exists) continue;

      try {
        await createConceptWithPost(kv, answer, category, subredditName);
        created++;
      } catch (err) {
        console.error('Seed: failed to create concept:', answer, err);
      }
    }

    return c.json<UiResponse>({
      showToast: {
        text: created > 0
          ? `Seeded ${created} concept(s). Run again to add more.`
          : 'No new concepts to seed (all from the list already exist).',
        appearance: 'success',
      },
    });
  } catch (err) {
    console.error('Seed concepts error:', err);
    return c.json<UiResponse>({
      showToast: { text: 'Seed failed. Check server logs.' },
    }, 500);
  }
});

menu.post('/reset-concepts', async (c) => {
  try {
    const kv = getKv(c.env);
    const count = await resetAllConcepts(kv);
    return c.json<UiResponse>({
      showToast: {
        text: `Reset complete. Removed ${count} concept(s). You can seed again.`,
        appearance: 'success',
      },
    });
  } catch (err) {
    console.error('Reset concepts error:', err);
    return c.json<UiResponse>({
      showToast: { text: 'Reset failed. Check server logs.' },
    }, 500);
  }
});
