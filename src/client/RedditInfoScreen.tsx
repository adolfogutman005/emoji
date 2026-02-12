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
      <div className="min-h-screen p-6 bg-page flex flex-col items-center justify-center">
        <p className="text-text-muted">Loading Reddit info…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 bg-page flex flex-col screen-enter">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-text">
          Learn more: {concept.answer}
        </h2>
        <button className="btn-back" onClick={onBack}>
          Back
        </button>
      </div>

      {searchUrl && (
        <section className="mb-6">
          <button
            type="button"
            className="btn-primary w-full"
            onClick={() => openUrl(searchUrl)}
          >
            Search Reddit for &quot;{concept.answer}&quot;
          </button>
        </section>
      )}

      {subreddits.length > 0 && (
        <section className="mb-6">
          <h3 className="text-base font-semibold text-text mb-3">
            Related subreddits &amp; discussions
          </h3>
          <ul className="flex flex-col gap-2">
            {subreddits.map((sr) => (
              <li key={sr.name} className="flex flex-col gap-2">
                <div className="flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="card flex-1 min-w-0 py-2.5 px-3 rounded-lg text-left hover:border-accent/40 transition-colors"
                    onClick={() => openUrl(sr.url)}
                  >
                    <span className="font-medium text-text">r/{sr.name}</span>
                  </button>
                  {sr.searchConceptUrl && (
                    <button
                      type="button"
                      className="flex-1 min-w-0 py-2.5 px-3 rounded-lg border-2 border-accent text-accent bg-accent/5 font-medium text-sm hover:bg-accent/10 transition-colors text-left"
                      onClick={() => openUrl(sr.searchConceptUrl)}
                    >
                      Search r/{sr.name}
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
          <h3 className="text-base font-semibold text-text mb-3">
            Posts about &quot;{concept.answer}&quot;
          </h3>
          <ul className="flex flex-col gap-2">
            {posts.map((post, i) => (
              <li key={`${post.subredditName}-${i}-${post.url}`}>
                <button
                  type="button"
                  className="card w-full text-left py-3 px-4 rounded-lg hover:border-accent/30 transition-colors"
                  onClick={() => openUrl(post.url)}
                >
                  <div className="font-medium text-text line-clamp-2">
                    {post.title}
                  </div>
                  <div className="text-xs text-text-muted mt-1">
                    r/{post.subredditName} · {post.score} ↑ · {post.numberOfComments} comments
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && subreddits.length === 0 && posts.length === 0 && !searchUrl && (
        <p className="text-text-muted">No Reddit results available.</p>
      )}
    </div>
  );
};
