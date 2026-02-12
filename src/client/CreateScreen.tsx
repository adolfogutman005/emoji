// src/client/CreateScreen.tsx
import { useEffect, useRef, useState } from 'react';
import { context } from '@devvit/web/client';
import { EMOJI_CATEGORIES } from './emojiData';
import { addToDiscovered, createRepresentation, getRandomCreatedConcept } from './serverApi';

type Screen =
  | 'main'
  | 'guess'
  | 'create'
  | 'categories'
  | 'leaderboard'
  | 'discovered'
  | 'feedback';

type CreateScreenProps = {
  navigate: (screen: Screen) => void;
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

  const allFilled = emojis.every((e) => e !== '');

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

      alert('Representation saved!');
      setEmojis(['', '', '', '', '']);
      setActiveIndex(null);
      navigate('main');
    } catch (err) {
      console.error(err);
      alert('Error saving representation');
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
    <div className="flex flex-col items-center justify-start min-h-screen p-4 bg-white">
      {/* Concept */}
      {conceptLoading ? (
        <h2 className="text-2xl font-bold text-center mb-4">Loading...</h2>
      ) : concept ? (
        <h2 className="text-2xl font-bold text-center mb-4">{concept.answer}</h2>
      ) : (
        <h2 className="text-2xl font-bold text-center mb-4">
          No concepts yet
        </h2>
      )}

      {/* Add to Discovered + placeholders (only when concept is loaded) */}
      {concept && (
        <div className="flex flex-wrap gap-2 justify-center mb-4">
          <button
            className="px-3 py-1.5 text-sm font-medium bg-amber-100 text-amber-800 border border-amber-300 rounded-lg hover:bg-amber-200 disabled:opacity-50"
            onClick={async () => {
              if (discoveredAdded || discoveredAdding) return;
              setDiscoveredAdding(true);
              const userId =
                (context as { userId?: string }).userId ??
                context.username ??
                'anonymous';
              const res = await addToDiscovered({
                conceptId: concept.id,
                userId,
              });
              setDiscoveredAdding(false);
              if (res?.ok) setDiscoveredAdded(true);
            }}
            disabled={discoveredAdding || discoveredAdded}
          >
            {discoveredAdded ? 'Added to Discovered' : discoveredAdding ? '…' : 'Add to Discovered'}
          </button>
          <button
            className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            onClick={() => {}}
          >
            Get more Information
          </button>
          <button
            className="px-3 py-1.5 text-sm font-medium bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            onClick={() => {}}
          >
            Go to Post
          </button>
        </div>
      )}

      {/* Emoji input boxes */}
      <div className="flex justify-center gap-4 mb-4">
        {emojis.map((e, i) => (
          <div
            key={i}
            onClick={() => (e ? handleClearBox(i) : handleBoxClick(i))}
            className={`w-16 h-16 flex items-center justify-center text-3xl border-2 rounded-xl cursor-pointer ${
              activeIndex === i ? 'border-blue-500' : 'border-gray-400'
            }`}
          >
            {e || '⬜'}
          </div>
        ))}
      </div>

      {/* Emoji categories with scroll buttons */}
      {showCategories && (
        <div className="flex items-center gap-1 mb-2 w-full max-w-md">
          <button
            onClick={() => scrollCategory('left')}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            ◀
          </button>
          <div
            ref={categoryRef}
            className="flex gap-2 overflow-x-auto scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200 flex-1"
          >
            {Object.entries(EMOJI_CATEGORIES).map(([catName, catEmojis]) => (
              <button
                key={catName}
                onClick={() => setSelectedCategory(catName)}
                className={`px-3 py-1 rounded-lg min-w-[50px] flex justify-center items-center text-xl flex-shrink-0 ${
                  selectedCategory === catName
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-800'
                }`}
              >
                {catEmojis[0]}
              </button>
            ))}
          </div>
          <button
            onClick={() => scrollCategory('right')}
            className="px-2 py-1 bg-gray-300 rounded"
          >
            ▶
          </button>
        </div>
      )}

      {/* Emoji grid with scroll buttons */}
      {activeIndex !== null && (
        <div className="relative mb-6 max-w-md w-full">
          <button
            onClick={() => scrollEmojiGrid('up')}
            className="absolute top-0 left-1/2 transform -translate-x-1/2 z-10 bg-gray-300 px-2 py-1 rounded"
          >
            ▲
          </button>
          <div
            ref={emojiGridRef}
            className="grid grid-cols-6 gap-2 overflow-y-auto h-64 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200"
          >
            {(EMOJI_CATEGORIES[selectedCategory] ?? []).map((emoji: string) => (
              <div
                key={emoji}
                onClick={() => handleSelectEmoji(emoji)}
                className="w-12 h-12 flex items-center justify-center text-2xl border rounded-lg cursor-pointer hover:bg-gray-200"
              >
                {emoji}
              </div>
            ))}
          </div>
          <button
            onClick={() => scrollEmojiGrid('down')}
            className="absolute bottom-0 left-1/2 transform -translate-x-1/2 z-10 bg-gray-300 px-2 py-1 rounded"
          >
            ▼
          </button>
        </div>
      )}

      {/* Submit button */}
      <button
        className={`w-full max-w-md py-4 text-lg font-semibold text-white rounded-lg ${
          allFilled ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-400 cursor-not-allowed'
        }`}
        disabled={!allFilled}
        onClick={handleSubmit}
      >
        Submit
      </button>

      {/* Back button */}
      <button
        className="mt-4 px-4 py-2 bg-gray-800 text-white rounded-lg"
        onClick={() => navigate('main')}
      >
        Back
      </button>
    </div>
  );
};
