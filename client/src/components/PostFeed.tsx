import { useState } from 'react';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import type { BoardSummary, Post } from '../types';
import { Composer } from './Composer';
import { PostItem } from './PostItem';
import { EmptyState, ErrorNotice, Loading } from './Status';

const MAX_POST_LENGTH = 2000;

interface PostPage {
  posts: Post[];
  nextCursor: string | null;
}

export function PostFeed({ board, emptyHint }: { board: BoardSummary; emptyHint: string }) {
  const feed = useResource(() => api<PostPage>(`/boards/${board.id}/posts`), board.id);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  async function publish(body: string) {
    const created = await api<Post>(`/boards/${board.id}/posts`, { body: { body } });
    if (feed.data) feed.setData({ ...feed.data, posts: [created, ...feed.data.posts] });
  }

  async function loadOlder() {
    if (!feed.data?.nextCursor) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const older = await api<PostPage>(`/boards/${board.id}/posts?cursor=${feed.data.nextCursor}`);
      feed.setData({ posts: [...feed.data.posts, ...older.posts], nextCursor: older.nextCursor });
    } catch (caught) {
      setLoadMoreError(errorMessage(caught));
    } finally {
      setIsLoadingMore(false);
    }
  }

  function markHidden(postId: string) {
    if (!feed.data) return;
    const posts = feed.data.posts.map((post) =>
      post.id === postId ? { ...post, isHidden: true, body: null } : post,
    );
    feed.setData({ ...feed.data, posts });
  }

  return (
    <section aria-label="Posts">
      {board.canPost && (
        <Composer
          label="Write a post"
          placeholder="Share something…"
          maxLength={MAX_POST_LENGTH}
          onSubmit={publish}
        />
      )}
      {feed.isLoading && !feed.data && <Loading label="Loading posts" />}
      {feed.error != null && <ErrorNotice error={feed.error} onRetry={feed.reload} />}
      {feed.data && feed.data.posts.length === 0 && (
        <EmptyState title="Nothing here yet">{emptyHint}</EmptyState>
      )}
      {feed.data && (
        <ol className="feed">
          {feed.data.posts.map((post) => (
            <li key={post.id}>
              <PostItem post={post} onHidden={markHidden} />
            </li>
          ))}
        </ol>
      )}
      {loadMoreError && (
        <p className="notice notice--error" role="alert">
          {loadMoreError}
        </p>
      )}
      {feed.data?.nextCursor && (
        <button
          type="button"
          className="button button--outline feed__more"
          onClick={() => void loadOlder()}
          disabled={isLoadingMore}
        >
          {isLoadingMore ? 'Loading…' : 'Load older posts'}
        </button>
      )}
    </section>
  );
}
