// src/client/CreateScreen.tsx
import { useEffect, useRef, useState } from 'react';
import { context, navigateTo, showToast } from '@devvit/web/client';
import { EMOJI_CATEGORIES } from './emojiData';
import { addToDiscovered, createRepresentation, getConceptPost, getRandomCreatedConcept } from './serverApi';

type Screen =
  | 'main'
  | 'guess'
  | 'create'
  | 'categories'
  | 'leaderboard'
  | 'discovered'
  | 'feedback'
  | 'reddit-info';

type CreateScreenProps = {
  navigate: (screen: Screen, data?: { concept?: Concept }) => void;
  concept?: Concept;
};

type Concept = {
  id: string;
  answer: string;
  category: string;
};

export const CreateScreen = ({ navigate, concept: conceptProp }: CreateScreenProps) => {
  const [concept, setConcept] = useState<Concept | null>(conceptProp ?? null);
  const [conceptLoading, setConceptLoading] = useState(conceptProp ? false : true);
  const [emojis, setEmojis] = useState(['', '', '', '', '']);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const categoryKeys = Object.keys(EMOJI_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    categoryKeys[0] ?? ''
  );
  const [discoveredAdding, setDiscoveredAdding] = useState(false);
  const [discoveredAdded, setDiscoveredAdded] = useState(false);
  const [conceptPostId, setConceptPostId] = useState<string | null | 'none'>(null);
  const [conceptSubreddit, setConceptSubreddit] = useState<string | null>(null);

  const allFilled = emojis.every((e) => e !== '');
  const currentPostId = (context as { postId?: string }).postId ?? undefined;
  const buildPostUrl = (postId: string) => {
    const shortId = postId.replace(/^t3_/, '');
    const sub =
      conceptSubreddit ??
      (context as { subredditName?: string }).subredditName ??
      'reddit';
    return `https://www.reddit.com/r/${sub}/comments/${shortId}`;
  };
  const isOnConceptPost =
    concept &&
    conceptPostId &&
    conceptPostId !== 'none' &&
    currentPostId != null &&
    currentPostId === conceptPostId;

  const categoryRef = useRef<HTMLDivElement>(null);
  const emojiGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (conceptProp) {
      setConcept(conceptProp);
      setConceptLoading(false);
      setDiscoveredAdded(false);
      return;
    }
    const load = async () => {
      setConceptLoading(true);
      try {
        const data = await getRandomCreatedConcept();
        if (data && typeof data.id === 'string') {
          setConcept({
            id: data.id,
            answer: typeof data.answer === 'string' ? data.answer : '',
            category: typeof data.category === 'string' ? data.category : '',
          });
        } else {
          setConcept(null);
        }
      } finally {
        setConceptLoading(false);
      }
    };
    load();
  }, [conceptProp]);

  useEffect(() => {
    if (!concept) {
      setConceptPostId(null);
      setConceptSubreddit(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setConceptPostId(null);
      setConceptSubreddit(null);
      const data = await getConceptPost(concept.id);
      if (cancelled) return;
      const raw = data as { postId?: string; subreddit?: string } | null;
      const postId =
        raw && typeof raw.postId === 'string' ? raw.postId : null;
      const subreddit =
        raw && typeof raw.subreddit === 'string' ? raw.subreddit : null;
      setConceptPostId(postId ?? 'none');
      setConceptSubreddit(subreddit);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [concept?.id]);

  const handleSelectEmoji = (emoji: string) => {
    if (activeIndex === null) return;
    const newEmojis = [...emojis];
    newEmojis[activeIndex] = emoji;
    setEmojis(newEmojis);

    if (activeIndex < emojis.length - 1) setActiveIndex(activeIndex + 1);
    else setActiveIndex(null);
  };

  const handleBoxClick = (index: number) => {
    setActiveIndex(index);
  };

  const handleClearBox = (index: number) => {
    const newEmojis = [...emojis];
    newEmojis[index] = '';
    setEmojis(newEmojis);
    setActiveIndex(index);
  };

  const handleSubmit = async () => {
    if (!allFilled || !concept) return;

    const userId =
      (context as { userId?: string }).userId ?? context.username ?? 'anonymous';

    try {
      await createRepresentation({
        concept_id: concept.id,
        user_id: userId,
        emojis,
      });
      showToast('Representation saved!');
      setEmojis(['', '', '', '', '']);
      setActiveIndex(null);
      navigate('main');
    } catch (err) {
      console.error(err);
      showToast('Error saving representation');
    }
  };

  const scrollCategory = (dir: 'left' | 'right') => {
    if (!categoryRef.current) return;
    const scrollAmount = 100;
    categoryRef.current.scrollBy({
      left: dir === 'right' ? scrollAmount : -scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollEmojiGrid = (dir: 'up' | 'down') => {
    if (!emojiGridRef.current) return;
    const scrollAmount = 100;
    emojiGridRef.current.scrollBy({
      top: dir === 'down' ? scrollAmount : -scrollAmount,
      behavior: 'smooth',
    });
  };

  const showCategories = activeIndex !== null;

  return (
    <div className="flex flex-col items-center justify-start min-h-screen p-6 bg-page screen-enter">
      {conceptLoading ? (
        <h2 className="text-xl font-bold text-text text-center mb-4">Loading…</h2>
      ) : concept ? (
        <h2 className="text-xl font-bold text-text text-center mb-1">{concept.answer}</h2>
      ) : (
        <h2 className="text-xl font-bold text-text text-center mb-4">No concepts yet</h2>
      )}
      {concept && (
        <p className="text-sm text-text-muted mb-4">Pick 5 emojis to represent this concept</p>
      )}

      {concept && (
        <div className="flex flex-wrap gap-2 justify-center mb-5">
          <button
            className="px-3 py-2 text-sm font-medium rounded-lg transition-colors bg-amber-900/60 text-amber-200 border border-amber-700/50 hover:bg-amber-800/60 disabled:opacity-50"
            onClick={async () => {
              if (discoveredAdded || discoveredAdding) return;
              setDiscoveredAdding(true);
              const uid =
                (context as { userId?: string }).userId ??
                context.username ??
                'anonymous';
              const res = await addToDiscovered({ conceptId: concept.id, userId: uid });
              setDiscoveredAdding(false);
              if (res?.ok) setDiscoveredAdded(true);
            }}
            disabled={discoveredAdding || discoveredAdded}
          >
            {discoveredAdded ? 'Added to Discovered' : discoveredAdding ? '…' : 'Add to Discovered'}
          </button>
          <button
            className="btn-ghost px-3 py-2"
            onClick={() => concept && navigate('reddit-info', { concept })}
          >
            Get more Information
          </button>
          {conceptPostId === 'none' ? (
            <button className="btn-ghost px-3 py-2 opacity-60 cursor-not-allowed" disabled title="No post linked">
              Go to Post
            </button>
          ) : isOnConceptPost ? (
            <span className="px-3 py-2 text-sm text-text-muted">You&apos;re on this post</span>
          ) : conceptPostId ? (
            <button className="btn-secondary py-2 px-3 w-auto" onClick={() => navigateTo(buildPostUrl(conceptPostId))}>
              Go to Post
            </button>
          ) : (
            <button className="btn-ghost px-3 py-2 animate-pulse" disabled>Go to Post</button>
          )}
        </div>
      )}

      <div className="flex justify-center gap-3 mb-5">
        {emojis.map((e, i) => (
          <div
            key={i}
            onClick={() => (e ? handleClearBox(i) : handleBoxClick(i))}
            className={`input-soft w-16 h-16 flex items-center justify-center text-[2rem] cursor-pointer transition-all ${
              activeIndex === i
                ? 'ring-2 ring-accent border-accent shadow-md'
                : 'hover:border-[var(--color-text-muted)]'
            }`}
          >
            {e || '⬜'}
          </div>
        ))}
      </div>

      {showCategories && (
        <div className="flex items-center gap-1 mb-3 w-full max-w-md">
          <button
            onClick={() => scrollCategory('left')}
            className="p-2 rounded-lg border border-border bg-surface text-text hover:bg-[var(--color-border)]/50 transition-colors"
          >
            ◀
          </button>
          <div
            ref={categoryRef}
            className="flex gap-2 overflow-x-auto scrollable-x scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200 flex-1 py-1"
          >
            {Object.entries(EMOJI_CATEGORIES).map(([catName, catEmojis]) => (
              <button
                key={catName}
                onClick={() => setSelectedCategory(catName)}
                className={`px-3 py-2 rounded-lg min-w-[52px] flex justify-center items-center text-xl flex-shrink-0 transition-colors ${
                  selectedCategory === catName
                    ? 'bg-accent text-white shadow-md'
                    : 'card text-text hover:border-accent/30'
                }`}
              >
                {catEmojis[0]}
              </button>
            ))}
          </div>
          <button
            onClick={() => scrollCategory('right')}
            className="p-2 rounded-lg border border-border bg-surface text-text hover:bg-[var(--color-border)]/50 transition-colors"
          >
            ▶
          </button>
        </div>
      )}

      {activeIndex !== null && (
        <div className="relative mb-6 max-w-md w-full">
          <button
            onClick={() => scrollEmojiGrid('up')}
            className="absolute top-0 left-1/2 -translate-x-1/2 z-10 p-2 rounded-lg border border-border bg-surface text-text hover:bg-[var(--color-border)]/50 transition-colors"
          >
            ▲
          </button>
          <div
            ref={emojiGridRef}
            className="card grid grid-cols-6 gap-2 overflow-y-auto emoji-grid scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200 p-2"
          >
            {(EMOJI_CATEGORIES[selectedCategory] ?? []).map((emoji: string) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleSelectEmoji(emoji)}
                className="emoji-display w-12 h-12 rounded-lg cursor-pointer hover:bg-[var(--color-border)]/50 transition-colors border border-transparent hover:border-border"
              >
                {emoji}
              </button>
            ))}
          </div>
          <button
            onClick={() => scrollEmojiGrid('down')}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 z-10 p-2 rounded-lg border border-border bg-surface text-text hover:bg-[var(--color-border)]/50 transition-colors"
          >
            ▼
          </button>
        </div>
      )}

      <div className="w-full max-w-md flex flex-col gap-3">
        <button
          className={`w-full py-3.5 text-base font-semibold text-white rounded-lg transition-all duration-200 ${
            allFilled ? 'bg-accent hover:opacity-90 shadow-md' : 'bg-[var(--color-input-border)] cursor-not-allowed'
          }`}
          disabled={!allFilled}
          onClick={handleSubmit}
        >
          Submit
        </button>
        <button className="btn-back w-full" onClick={() => navigate('main')}>
          Back
        </button>
      </div>
    </div>
  );
};
