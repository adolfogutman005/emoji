import type {
  CreatorLeaderboardResponse,
  LeaderboardResponse,
} from '../shared/api';

const API_BASE = '/api';

export const sendToServer = async (endpoint: string, payload: any) => {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error('Server request failed:', {
        endpoint,
        status: res.status,
        statusText: res.statusText,
        body: text,
      });
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error('Server request failed', err);
    return null;
  }
};

export const getFromServer = async (endpoint: string) => {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error('Server request failed:', {
        endpoint,
        status: res.status,
        statusText: res.statusText,
        body: text,
      });
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error('Server request failed', err);
    return null;
  }
};

export const createRepresentation = async (payload: {
  concept_id: string;
  user_id: string;
  emojis: string[];
}) => {
  return await sendToServer('/create-representation', payload);
  
};

export const getRandomRepresentation = async (conceptId: string) => {
  return await getFromServer(`/random-representation/${conceptId}`);
};

export const submitGuess = async (payload: {
  user_id: string;
  rep_id: string;
  guessed_word: string;
}) => {
  return await sendToServer('/submit-guess', payload);
};


export const getFeedbackData = async (conceptId: string) => {
  return await getFromServer(`/concept-data/${conceptId}`);
};

export const getRandomCreatedConcept = async () => {
  return await getFromServer('/concept/random-created');
};

export const getConceptByPostId = async (postId: string) => {
  return await getFromServer(`/concept/by-post/${postId}`);
};

export const getRandomConceptByCategory = async (category: string) => {
  return await getFromServer(`/concept/random-by-category/${encodeURIComponent(category)}`);
};

export const getConceptStats = async (conceptId: string) => {
  return await getFromServer(`/concept/${conceptId}/stats`);
};

export const addToDiscovered = async (payload: {
  conceptId: string;
  userId: string;
}) => {
  return await sendToServer('/discovered', payload);
};

export const getDiscovered = async (userId: string) => {
  return await getFromServer(
    `/discovered?userId=${encodeURIComponent(userId)}`
  );
};

export const getConceptPost = async (conceptId: string) => {
  return await getFromServer(`/concept/${conceptId}/post`);
};

export type RedditInfoSubreddit = {
  name: string;
  url: string;
  searchConceptUrl: string;
};

export type RedditInfoPost = {
  title: string;
  url: string;
  subredditName: string;
  score: number;
  numberOfComments: number;
};

export const getRedditInfo = async (conceptId: string) => {
  return await getFromServer(`/concept/${conceptId}/reddit-info`);
};

export const getLeaderboardScholar = async () => {
  return (await getFromServer('/leaderboard/scholar')) as LeaderboardResponse | null;
};

export const getLeaderboardCreator = async () => {
  return (await getFromServer('/leaderboard/creator')) as CreatorLeaderboardResponse | null;
};