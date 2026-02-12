import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { v4 as uuidv4 } from 'uuid';
import { context } from '@devvit/web/server';
import { getKv, getKvSource } from '../kv';
import { CATEGORIES } from '../core/categories';
import { createPost } from '../core/post';



type Env = {
  kv: {
    get: <T>(key: string) => Promise<T | undefined | null>;
    set: <T>(key: string, value: T) => Promise<void>;
  };
};

export const form = new Hono<{ Bindings: Env }>();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;


form.post('/createConceptForm', async (c) => {
  try {
    console.log('FORM HIT');

    const body: unknown = await c.req.json();
    console.log('Raw form body:', JSON.stringify(body));

    const readString = (v: unknown) =>
      typeof v === 'string'
        ? v
        : Array.isArray(v) && v.length && typeof v[0] === 'string'
        ? v[0]
        : '';

    const obj = isRecord(body) ? body : {};

    const answer = readString(obj['answer']).trim();

    const category =
      readString(obj['category']) ||
      readString((obj as any)?.values?.category) ||
      readString((obj as any)?.form?.category) ||
      readString((obj as any)?.data?.category) ||
      '';

    const normalizedCategory = category.trim();

    console.log('Parsed answer:', answer);
    console.log('Parsed category:', normalizedCategory);
    console.log('Server CATEGORIES:', CATEGORIES);

    // ✅ Validate once — not twice
    const validCategory = CATEGORIES.some(
      (c) =>
        String(c).trim().toLowerCase() ===
        normalizedCategory.toLowerCase()
    );

    if (!answer) {
      return c.json<UiResponse>({
        showToast: { text: 'Answer cannot be empty' },
      }, 400);
    }

    if (!validCategory) {
      return c.json<UiResponse>({
        showToast: { text: 'Invalid category selected' },
      }, 400);
    }

    const id = uuidv4();
    const now = Date.now();

    const kv = getKv(c.env);
    console.log('KV source:', getKvSource(c.env));

    // ✅ Save concept FIRST
    await kv.set(`concept:${id}`, {
      id,
      answer,
      category: normalizedCategory,
      created_at: now.toString(),
    });

    const allKey = 'concepts:all';
    const all = (await kv.get<string[]>(allKey)) ?? [];

    if (!all.includes(id)) {
      all.push(id);
      await kv.set(allKey, all);
    }

    console.log('Concept saved. Creating Reddit post...');

    // 🔥 This is where failures usually happen
    const post = await createPost(`${normalizedCategory} question`);

    if (!post?.id) {
      throw new Error('Post created but no ID returned');
    }

    console.log('Post created successfully:', post.id);

    await kv.set(`post:${post.id}:conceptId`, id);
    await kv.set(`concept:${id}:postId`, post.id);
    const subredditName = (context as { subredditName?: string }).subredditName;
    if (subredditName) {
      await kv.set(`concept:${id}:subreddit`, subredditName);
    }

    return c.json<UiResponse>({
      showToast: {
        text: `Concept created: ${answer} (${normalizedCategory})`,
        appearance: 'success',
      },
    });

  } catch (err) {
    console.error('CREATE CONCEPT ERROR:', err);

    return c.json<UiResponse>({
      showToast: {
        text: 'Failed to create concept. Check server logs.',
      },
    }, 500);
  }
});
