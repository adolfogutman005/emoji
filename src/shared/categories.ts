export const CATEGORIES = [
  'Science',
  'History',
  'Geography',
  'Sports',
  'Literature',
  'Music',
  'Cinema',
] as const;

export type Category = (typeof CATEGORIES)[number];
