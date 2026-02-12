export type Concept = {
  id: string;
  answer: string;
  category: string;
};

export type RandomConceptResponse = Concept;

export type CreateRepresentationRequest = {
  conceptId: string;
  userId: string;
  emojis: string[];
};

export type CreateRepresentationResponse = {
  repId: string;
};

export type GuessRequest = {
  repId: string;
  userId: string;
  guess: string;
};

export type GuessResponse =
  | {
      correct: boolean;
      error?: undefined;
    }
  | {
      correct: false;
      error: string;
    };

export type LeaderboardEntry = {
  userId: string;
  score: number;
};

export type LeaderboardResponse = {
  entries: LeaderboardEntry[];
};

export type CreatorLeaderboardEntry = {
  userId: string;
  totalCorrect: number;
  totalGuesses: number;
  ratio: number;
};

export type CreatorLeaderboardResponse = {
  entries: CreatorLeaderboardEntry[];
};
