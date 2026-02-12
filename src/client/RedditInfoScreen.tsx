import { useEffect, useState } from 'react';
import { navigateTo } from '@devvit/web/client';
import { getRedditInfo, type RedditInfoPost, type RedditInfoSubreddit } from './serverApi';

type RedditInfoScreenProps = {
  concept: { id: string; answer: string; category: string };
  onBack: () => void;
};

const openUrl = (url: string) => {
  const full = url.startsWith('http') ? url : `https://www.reddit.com${url.startsWith('/') ? '' : '/'}${url}`;
  navigateTo(full);
};

export const RedditInfoScreen = ({ concept, onBack }: RedditInfoScreenProps) => {
  const [subreddits, setSubreddits] = useState<RedditInfoSubreddit[]>([]);
  const [posts, setPosts] = useState<RedditInfoPost[]>([]);
  const [searchUrl, setSearchUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const data = await getRedditInfo(concept.id);
      if (cancelled) return;
      if (data && typeof data === 'object') {
        const d = data as {
          subreddits?: RedditInfoSubreddit[];
          posts?: RedditInfoPost[];
          searchUrl?: string;
        };
        setSubreddits(Array.isArray(d.subreddits) ? d.subreddits : []);
        setPosts(Array.isArray(d.posts) ? d.posts : []);
        setSearchUrl(typeof d.searchUrl === 'string' ? d.searchUrl : '');
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [concept.id]);

  if (loading) {
    return (
      <div className="min-h-screen p-4 flex flex-col items-center justify-center">
        <p className="text-gray-500">Loading Reddit info…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-white flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">
          Learn more: {concept.answer}
        </h2>
        <button
          className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900"
          onClick={onBack}
        >
          Back
        </button>
      </div>

      {searchUrl && (
        <section className="mb-6">
          <button
            type="button"
            className="block w-full py-3 px-4 rounded-lg bg-[#ff4500] text-white font-medium text-center hover:bg-[#e03c00]"
            onClick={() => openUrl(searchUrl)}
          >
            Search Reddit for &quot;{concept.answer}&quot;
          </button>
        </section>
      )}

      {subreddits.length > 0 && (
        <section className="mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-2">
            Related subreddits &amp; discussions about &quot;{concept.answer}&quot;
          </h3>
          <ul className="flex flex-col gap-2">
            {subreddits.map((sr) => (
              <li key={sr.name} className="flex flex-col gap-1">
                <div className="flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="flex-1 min-w-0 py-2 px-3 rounded-lg border border-gray-200 hover:bg-gray-50 text-left"
                    onClick={() => openUrl(sr.url)}
                  >
                    <span className="font-medium text-gray-900">r/{sr.name}</span>
                  </button>
                  {sr.searchConceptUrl && (
                    <button
                      type="button"
                      className="flex-1 min-w-0 py-2 px-3 rounded-lg border border-[#ff4500] text-[#ff4500] hover:bg-orange-50 text-left text-sm"
                      onClick={() => openUrl(sr.searchConceptUrl)}
                    >
                      Search r/{sr.name} for &quot;{concept.answer}&quot;
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {posts.length > 0 && (
        <section className="mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-2">
            Posts about &quot;{concept.answer}&quot;
          </h3>
          <ul className="flex flex-col gap-2">
            {posts.map((post, i) => (
              <li key={`${post.subredditName}-${i}-${post.url}`}>
                <button
                  type="button"
                  className="w-full text-left py-3 px-3 rounded-lg border border-gray-200 hover:bg-gray-50"
                  onClick={() => openUrl(post.url)}
                >
                  <div className="font-medium text-gray-900 line-clamp-2">
                    {post.title}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    r/{post.subredditName} · {post.score} ↑ · {post.numberOfComments} comments
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && subreddits.length === 0 && posts.length === 0 && !searchUrl && (
        <p className="text-gray-500">
          No Reddit results available.
        </p>
      )}
    </div>
  );
};
