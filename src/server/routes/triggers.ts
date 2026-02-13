import { Hono } from 'hono';
import type {
  OnAppInstallRequest,
  OnPostDeleteRequest,
  TriggerResponse,
} from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { deleteConceptByPostId } from '../core/concept';
import { createPost } from '../core/post';
import { getKv } from '../kv';

type Env = {
  kv?: {
    get: <T>(key: string) => Promise<T | undefined | null>;
    set: <T>(key: string, value: T) => Promise<void>;
    del: (key: string) => Promise<void>;
  };
};

export const triggers = new Hono<{ Bindings: Env }>();

triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createPost('The Emoji Academia');
    const input = await c.req.json<OnAppInstallRequest>();

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Post created in subreddit ${context.subredditName} with id ${post.id} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create post',
      },
      400
    );
  }
});

triggers.post('/on-post-delete', async (c) => {
  try {
    const input = await c.req.json<OnPostDeleteRequest>();
    const postId = input.postId;
    if (!postId) {
      return c.json<TriggerResponse>({ status: 'success' }, 200);
    }
    const kv = getKv(c.env);
    await deleteConceptByPostId(kv, postId);
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  } catch (error) {
    console.error('On post delete error:', error);
    return c.json<TriggerResponse>({ status: 'error' }, 500);
  }
});
