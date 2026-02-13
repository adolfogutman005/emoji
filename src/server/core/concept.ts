import { v4 as uuidv4 } from 'uuid';
import type { Kv } from '../kv';
import { createPost } from './post';
import { normalizeAnswer } from '../../shared/conceptList';

export type CreateConceptResult = { conceptId: string; postId: string };

/**
 * Check if a concept with this answer (and category) already exists in KV.
 * Uses by-answer index first; falls back to scanning concepts:all if index was not set (e.g. pre-existing concepts).
 */
export async function isConceptAlreadyCreated(
  kv: Kv,
  category: string,
  answer: string
): Promise<boolean> {
  const norm = normalizeAnswer(answer);
  const key = `concept:by-answer:${category}:${norm}`;
  const existingId = await kv.get<string>(key);
  if (existingId) return true;

  const allIds = (await kv.get<string[]>('concepts:all')) ?? [];
  for (const id of allIds) {
    const concept = await kv.get<{ answer?: string; category?: string }>(`concept:${id}`);
    if (
      concept &&
      concept.category === category &&
      normalizeAnswer(concept.answer ?? '') === norm
    ) {
      await kv.set(key, id);
      return true;
    }
  }
  return false;
}

/**
 * Create a concept in KV, create a Reddit post, and link them.
 * Same logic as the create-concept form. Sets concept:by-answer for deduplication.
 * Caller must ensure the concept is not already created (use isConceptAlreadyCreated).
 */
export async function createConceptWithPost(
  kv: Kv,
  answer: string,
  category: string,
  subredditName: string | undefined
): Promise<CreateConceptResult> {
  const normalizedCategory = category.trim();
  const id = uuidv4();
  const now = Date.now();

  await kv.set(`concept:${id}`, {
    id,
    answer: answer.trim(),
    category: normalizedCategory,
    created_at: now.toString(),
  });

  const byAnswerKey = `concept:by-answer:${normalizedCategory}:${normalizeAnswer(answer)}`;
  await kv.set(byAnswerKey, id);

  const allKey = 'concepts:all';
  const all = (await kv.get<string[]>(allKey)) ?? [];
  if (!all.includes(id)) {
    all.push(id);
    await kv.set(allKey, all);
  }

  const post = await createPost(`${normalizedCategory} question`);
  if (!post?.id) {
    throw new Error('Post created but no ID returned');
  }

  await kv.set(`post:${post.id}:conceptId`, id);
  await kv.set(`concept:${id}:postId`, post.id);
  if (subredditName) {
    await kv.set(`concept:${id}:subreddit`, subredditName);
  }

  return { conceptId: id, postId: post.id };
}

/**
 * When a post is deleted, clean all KV entries for the concept linked to that post.
 * This allows the same concept to be uploaded again (seed/daily/form).
 */
export async function deleteConceptByPostId(
  kv: Kv,
  postId: string
): Promise<void> {
  let conceptId = await kv.get<string>(`post:${postId}:conceptId`);
  if (!conceptId && !postId.startsWith('t3_')) {
    conceptId = await kv.get<string>(`post:t3_${postId}:conceptId`);
  }
  if (!conceptId) return;

  const concept = await kv.get<{ answer?: string; category?: string }>(
    `concept:${conceptId}`
  );
  const category = concept?.category ?? '';
  const answer = concept?.answer ?? '';
  const byAnswerKey = `concept:by-answer:${category}:${normalizeAnswer(answer)}`;

  await kv.del(`concept:${conceptId}`);
  await kv.del(byAnswerKey);
  await kv.del(`post:${postId}:conceptId`);
  if (!postId.startsWith('t3_')) {
    await kv.del(`post:t3_${postId}:conceptId`);
  }
  await kv.del(`concept:${conceptId}:postId`);
  await kv.del(`concept:${conceptId}:subreddit`);
  await kv.del(`concept:${conceptId}:reps`);
  await kv.del(`concept:${conceptId}:answers`);

  const allKey = 'concepts:all';
  const all = (await kv.get<string[]>(allKey)) ?? [];
  const next = all.filter((id) => id !== conceptId);
  if (next.length !== all.length) {
    await kv.set(allKey, next);
  }
}

/**
 * Delete a concept and all related KV entries by concept id.
 * Handles both concepts with a linked post and orphans (no post).
 */
export async function deleteConceptByConceptId(
  kv: Kv,
  conceptId: string
): Promise<void> {
  const concept = await kv.get<{ answer?: string; category?: string }>(
    `concept:${conceptId}`
  );
  if (!concept) return;

  const category = concept.category ?? '';
  const answer = concept.answer ?? '';
  const byAnswerKey = `concept:by-answer:${category}:${normalizeAnswer(answer)}`;
  const postId = await kv.get<string>(`concept:${conceptId}:postId`);

  await kv.del(`concept:${conceptId}`);
  await kv.del(byAnswerKey);
  if (postId) {
    await kv.del(`post:${postId}:conceptId`);
    if (!postId.startsWith('t3_')) {
      await kv.del(`post:t3_${postId}:conceptId`);
    }
  }
  await kv.del(`concept:${conceptId}:postId`);
  await kv.del(`concept:${conceptId}:subreddit`);
  await kv.del(`concept:${conceptId}:reps`);
  await kv.del(`concept:${conceptId}:answers`);

  const allKey = 'concepts:all';
  const all = (await kv.get<string[]>(allKey)) ?? [];
  const next = all.filter((id) => id !== conceptId);
  if (next.length !== all.length) {
    await kv.set(allKey, next);
  }
}

/**
 * Delete all concepts from KV. Use with caution (e.g. moderator reset).
 */
export async function resetAllConcepts(kv: Kv): Promise<number> {
  const allIds = (await kv.get<string[]>('concepts:all')) ?? [];
  for (const id of allIds) {
    await deleteConceptByConceptId(kv, id);
  }
  await kv.set('concepts:all', []);
  return allIds.length;
}
