import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';
import { CATEGORIES } from '../core/categories';



export const menu = new Hono();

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
