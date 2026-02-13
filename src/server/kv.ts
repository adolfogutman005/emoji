export type Kv = {
  get: <T>(key: string) => Promise<T | undefined | null>;
  set: <T>(key: string, value: T) => Promise<void>;
  del: (key: string) => Promise<void>;
};

import { redis } from '@devvit/web/server';

type EnvWithOptionalKv = {
  kv?: Kv;
};

type EnvWithKv = {
  kv: Kv;
};

export const getKvSource = (env: EnvWithOptionalKv | EnvWithKv): 'env' | 'redis' => {
  return env.kv ? 'env' : 'redis';
};

const redisKv: Kv = {
  get: async <T,>(key: string) => {
    const raw = await redis.get(key);
    if (raw == null) {
      return undefined;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  },
  set: async <T,>(key: string, value: T) => {
    await redis.set(key, JSON.stringify(value));
  },
  del: async (key: string) => {
    await redis.del(key);
  },
};

export const getKv = (env: EnvWithOptionalKv | EnvWithKv): Kv => {
  return env.kv ?? redisKv;
};
